import { afterEach, describe, expect, it, vi } from 'vitest';
import { boothReducer, createInitialBoothState } from '@/core/fsm/boothMachine';
import {
  ALL_LAYOUT_IDS,
  getTargetShotCount,
  getViewfinderAspectRatio,
  solveLayoutGeometry,
} from '@/core/layouts/layoutSolver';
import { shutterAudio, type BoothSoundKind } from '@/engine/audio/shutterSynth';
import { computeSplitZoom } from '@/engine/camera/cameraManager';
import { AR_CATEGORIES, AR_EFFECT_CATALOG, LIVE_FX_OPTIONS } from '@/engine/ar/arCatalog';
import { SLOT_BORDER_CATALOG, SLOT_BORDER_SWATCHES } from '@/engine/compositor/slotBorders';
import {
  buildDecalElementsForLayout,
  computeHexContrastRatio,
  DECAL_EDGE_PATTERNS,
  DECAL_LAYOUT_PRESETS,
  DECAL_SIZE_PRESETS,
  resolveDecalPixelSize,
} from '@/engine/export/driverDecalMaker';

interface RecordedGain {
  peak: number;
}

function installMockAudioContext(initialState: AudioContextState = 'suspended') {
  const scheduledOscs: number[] = [];
  const scheduledGains: RecordedGain[] = [];
  const resumeSpy = vi.fn().mockResolvedValue(undefined);

  class FakeAudioContext {
    public state: AudioContextState = initialState;
    public currentTime = 1.0;
    public sampleRate = 44100;
    public destination = {};
    public resume = resumeSpy;
    public close = vi.fn().mockResolvedValue(undefined);

    public createOscillator() {
      return {
        type: 'sine',
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: (t: number) => scheduledOscs.push(t),
        stop: vi.fn(),
      };
    }

    public createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      };
    }

    public createGain() {
      const rec: RecordedGain = { peak: 0 };
      scheduledGains.push(rec);
      return {
        gain: {
          setValueAtTime: (v: number) => {
            rec.peak = Math.max(rec.peak, v);
          },
          linearRampToValueAtTime: (v: number) => {
            rec.peak = Math.max(rec.peak, v);
          },
          exponentialRampToValueAtTime: (v: number) => {
            rec.peak = Math.max(rec.peak, v);
          },
        },
        connect: vi.fn(),
      };
    }

    public createBuffer(_ch: number, len: number, sr: number) {
      const data = new Float32Array(len);
      return {
        sampleRate: sr,
        getChannelData: () => data,
      };
    }

    public createBufferSource() {
      return {
        buffer: null as unknown,
        connect: vi.fn(),
        start: (t: number) => scheduledOscs.push(t),
      };
    }
  }

  vi.stubGlobal('AudioContext', FakeAudioContext);
  return { scheduledOscs, scheduledGains, resumeSpy };
}

describe('V5 Audible Studio Audio Engine, Booth Zoom/Framing & Pick-Best 4/6/8 Proofs', () => {
  afterEach(() => {
    shutterAudio.dispose();
    shutterAudio.setEnabled(true);
    vi.unstubAllGlobals();
  });

  it('When clicking buttons on FIRST interaction (AudioContext suspended), then resumes and schedules clearly audible warm gain (>= 0.16) across ALL 9 sound kinds', () => {
    const { scheduledOscs, scheduledGains, resumeSpy } = installMockAudioContext('suspended');
    const kinds: BoothSoundKind[] = [
      'click',
      'tab',
      'toggle-on',
      'toggle-off',
      'tick',
      'shutter',
      'print',
      'complete',
      'error',
    ];

    shutterAudio.setEnabled(true);
    let prevCount = shutterAudio.playCount;

    // Advance performance.now mock past 35ms debounce between UI sounds
    let fakeNow = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => {
      fakeNow += 120;
      return fakeNow;
    });

    for (const kind of kinds) {
      const beforeNodes = scheduledOscs.length;
      const beforeGains = scheduledGains.length;
      const played = shutterAudio.play(kind);
      expect(played, `Sound "${kind}" must schedule successfully`).toBe(true);
      expect(shutterAudio.playCount).toBe(prevCount + 1);
      prevCount = shutterAudio.playCount;
      expect(scheduledOscs.length, `Sound "${kind}" must start >=1 audio source`).toBeGreaterThan(beforeNodes);

      const maxPeak = Math.max(...scheduledGains.slice(beforeGains).map((g) => g.peak));
      expect(maxPeak, `Sound "${kind}" peak gain must be clearly audible (>= 0.16)`).toBeGreaterThanOrEqual(0.16);
    }
    expect(resumeSpy).toHaveBeenCalled();

    // When muted, ZERO sounds schedule
    shutterAudio.setEnabled(false);
    const mutedBefore = scheduledOscs.length;
    expect(shutterAudio.play('click')).toBe(false);
    expect(scheduledOscs.length).toBe(mutedBefore);
  });

  it('When switching Booth Zoom, Viewfinder Aspect & Pick-Best 4/6/8 modes, then FSM clamps safely and layout solver computes exact shots & borders', () => {
    let state = createInitialBoothState();

    // Zoom clamps strictly to [0.5, 2.5] (supporting 0.5x optical ultra-wide & full-sensor wide mode)
    state = boothReducer(state, { type: 'UPDATE_CONFIG', patch: { cameraZoom: 9.5 } }).state;
    expect(state.config.cameraZoom).toBe(2.5);
    state = boothReducer(state, { type: 'UPDATE_CONFIG', patch: { cameraZoom: 0.2 } }).state;
    expect(state.config.cameraZoom).toBe(0.5);
    state = boothReducer(state, { type: 'UPDATE_CONFIG', patch: { cameraZoom: 0.5 } }).state;
    expect(state.config.cameraZoom).toBe(0.5);
    state = boothReducer(state, { type: 'UPDATE_CONFIG', patch: { cameraZoom: 1.75, viewfinderAspect: '1:1' } }).state;
    expect(state.config.cameraZoom).toBe(1.75);

    // Hardware optical + WebGL digital zoom splitter math
    const hwUltraWide = computeSplitZoom(0.5, { hwZoomSupported: true, hwZoomMin: 0.5, hwZoomMax: 3.0 });
    expect(hwUltraWide).toEqual({ opticalZoom: 0.5, digitalZoom: 1, hitHardwareFloor: false });

    const hwFloorLocked = computeSplitZoom(0.5, { hwZoomSupported: true, hwZoomMin: 1.0, hwZoomMax: 4.0 });
    expect(hwFloorLocked).toEqual({ opticalZoom: 1, digitalZoom: 1, hitHardwareFloor: true });

    const hwExceeded = computeSplitZoom(2.5, { hwZoomSupported: true, hwZoomMin: 0.5, hwZoomMax: 2.0 });
    expect(hwExceeded).toEqual({ opticalZoom: 2, digitalZoom: 1.25, hitHardwareFloor: false });

    const noHwZoom = computeSplitZoom(0.5, { hwZoomSupported: false, hwZoomMin: 1.0, hwZoomMax: 1.0 });
    expect(noHwZoom).toEqual({ opticalZoom: 1, digitalZoom: 1, hitHardwareFloor: true });
    expect(getViewfinderAspectRatio(state.config.viewfinderAspect)).toBe(1);
    expect(getViewfinderAspectRatio('4:3')).toBeCloseTo(4 / 3, 4);
    expect(getViewfinderAspectRatio('3:4')).toBeCloseTo(3 / 4, 4);
    expect(getViewfinderAspectRatio('16:9')).toBeCloseTo(16 / 9, 4);

    // Pick-Best 4 / 6 / 8 exact counts
    expect(getTargetShotCount('strip-1x4', 'exact', 2)).toBe(4);
    expect(getTargetShotCount('strip-1x4', 'pick-best', 2)).toBe(6);
    expect(getTargetShotCount('strip-1x4', 'pick-best', 4)).toBe(8);

    // Frame border thickness & slot corner radius across ALL 7 layouts
    for (const lid of ALL_LAYOUT_IDS) {
      const thin = solveLayoutGeometry(lid, 1, { borderScale: 'thin', slotCornerStyle: 'sharp' });
      const normal = solveLayoutGeometry(lid, 1, { borderScale: 'normal', slotCornerStyle: 'soft' });
      const thick = solveLayoutGeometry(lid, 1, { borderScale: 'thick', slotCornerStyle: 'pill' });
      const extraThick = solveLayoutGeometry(lid, 1, { borderScale: 'extra-thick', slotCornerStyle: 'pill' });

      expect(thin.outerPaddingX).toBeLessThan(normal.outerPaddingX);
      expect(normal.outerPaddingX).toBeLessThan(thick.outerPaddingX);
      expect(thick.outerPaddingX).toBeLessThan(extraThick.outerPaddingX);
      expect(thin.slotRadius).toBe(0);
      expect(thick.slotRadius).toBeGreaterThan(normal.slotRadius);
      for (const s of [...thin.slots, ...extraThick.slots]) {
        expect(s.width).toBeGreaterThan(20);
        expect(s.height).toBeGreaterThan(20);
      }

      // Exact slotAspect fidelity: 3:4 -> 0.75 portrait, 16:9 -> 1.78 landscape across ALL 7 layouts!
      const geom34 = solveLayoutGeometry(lid, 1, { slotAspect: '3:4' });
      const geom169 = solveLayoutGeometry(lid, 1, { slotAspect: '16:9' });
      for (const s of geom34.slots) {
        expect(s.width / s.height).toBeCloseTo(3 / 4, 1);
      }
      for (const s of geom169.slots) {
        expect(s.width / s.height).toBeCloseTo(16 / 9, 1);
      }
    }
  });

  it('V6 Catalog Proof: 109 distinct Studio AR Effects (incl. 14 Live FX), 14 Game-Avatar Slot Borders & Upload Studio FSM enter flow', () => {
    expect(AR_EFFECT_CATALOG.length).toBe(109);
    const ids = new Set(AR_EFFECT_CATALOG.map((e) => e.id));
    expect(ids.size).toBe(109);
    expect(LIVE_FX_OPTIONS.length).toBe(15); // none + 14 live FX
    expect(AR_CATEGORIES.length).toBe(11);

    for (const eff of AR_EFFECT_CATALOG) {
      expect(eff.labelVi.trim().length).toBeGreaterThan(0);
      expect(eff.labelEn.trim().length).toBeGreaterThan(0);
    }

    expect(SLOT_BORDER_CATALOG.length).toBe(14);
    expect(SLOT_BORDER_SWATCHES.length).toBeGreaterThanOrEqual(8);

    // Partial upload (2 photos for 4-slot layout) stays in upload preview, then ENTER_STUDIO_FROM_UPLOAD auto-adapts to duo-1x2!
    let s = createInitialBoothState();
    s = boothReducer(s, { type: 'ACTIVATE_UPLOAD_MODE' }).state;
    s = boothReducer(s, {
      type: 'ADD_UPLOADED_PHOTOS',
      photos: [
        { id: 'up1', dataUrl: 'data:image/png;base64,AAA', width: 800, height: 1066, capturedAt: 1, mirrored: false, source: 'upload', crop: { offsetX: 0, offsetY: 0, zoom: 1 } },
        { id: 'up2', dataUrl: 'data:image/png;base64,BBB', width: 800, height: 1066, capturedAt: 2, mirrored: false, source: 'upload', crop: { offsetX: 0, offsetY: 0, zoom: 1 } },
      ],
    }).state;
    expect(s.fsm.phase).toBe('preview');
    expect(s.capturedPool.length).toBe(2);

    s = boothReducer(s, { type: 'ENTER_STUDIO_FROM_UPLOAD' }).state;
    expect(s.fsm.phase).toBe('studio_edit');
    expect(s.studio.layoutId).toBe('duo-1x2');
    expect(s.studio.selectedSlotIds).toEqual(['up1', 'up2']);

    // Custom Decal Studio geometry, size clamping, 5 layouts (incl. 01-02-03 full-guide), 5 edge patterns & QR contrast
    expect(DECAL_SIZE_PRESETS.length).toBe(6);
    expect(DECAL_LAYOUT_PRESETS.length).toBe(5);
    expect(DECAL_EDGE_PATTERNS.length).toBe(5);
    const customBig = resolveDecalPixelSize('custom', 999, 999);
    expect(customBig.width * customBig.height).toBeLessThanOrEqual(4_600_000);
    expect(customBig.widthCm).toBe(40);
    const landscape = resolveDecalPixelSize('landscape-18x12');
    expect(landscape.width).toBeGreaterThan(landscape.height);
    const fullGuide = buildDecalElementsForLayout('full-guide');
    expect(fullGuide.steps.visible).toBe(true);
    expect(fullGuide.featureStrip.visible).toBe(true);
    expect(computeHexContrastRatio('#0f172a', '#ffffff')).toBeGreaterThan(15);
    expect(computeHexContrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 2);
  });
});
