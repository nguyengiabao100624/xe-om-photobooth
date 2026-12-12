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

      expect(thin.outerPaddingX).toBeLessThan(normal.outerPaddingX);
      expect(normal.outerPaddingX).toBeLessThan(thick.outerPaddingX);
      expect(thin.slotRadius).toBe(0);
      expect(thick.slotRadius).toBeGreaterThan(normal.slotRadius);
      for (const s of [...thin.slots, ...thick.slots]) {
        expect(s.width).toBeGreaterThan(20);
        expect(s.height).toBeGreaterThan(20);
      }
    }
  });
});
