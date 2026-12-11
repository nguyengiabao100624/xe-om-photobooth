import { describe, expect, it } from 'vitest';
import {
  ALL_CHECKIN_STATUS_IDS,
  ALL_STAMP_STYLES,
  DEFAULT_CHECKIN,
} from '@/core/checkin/checkinDomain';
import {
  boothReducer,
  createInitialBoothState,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  verifyBoothInvariants,
} from '@/core/fsm/boothMachine';
import {
  ALL_LAYOUT_IDS,
  computeCoverCrop,
  LAYOUT_CATALOG,
  solveLayoutGeometry,
} from '@/core/layouts/layoutSolver';
import { ALL_FRAME_IDS } from '@/engine/compositor/frameStyles';
import { ALL_FILTER_IDS } from '@/engine/webgl/filterPresets';
import type {
  CaptureMode,
  CheckInStampStyle,
  CheckInStatusId,
  CountdownSeconds,
  ExportFormat,
  FilterPresetId,
  FrameStyleId,
  LayoutId,
  Locale,
  MirrorExportMode,
  RingLightPresetId,
  ThemeMode,
} from '@/core/types';

function generatePairwiseCoveringArray(domains: readonly (readonly unknown[])[]): unknown[][] {
  const numParams = domains.length;
  const uncoveredPairs = new Set<string>();
  for (let i = 0; i < numParams; i++) {
    for (let j = i + 1; j < numParams; j++) {
      for (let vi = 0; vi < domains[i]!.length; vi++) {
        for (let vj = 0; vj < domains[j]!.length; vj++) {
          uncoveredPairs.add(`${i}:${vi}|${j}:${vj}`);
        }
      }
    }
  }

  const rows: number[][] = [];
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  while (uncoveredPairs.size > 0) {
    let bestCandidate: number[] | null = null;
    let bestGain = -1;

    const firstKey = uncoveredPairs.values().next().value as string;
    const [left, right] = firstKey.split('|') as [string, string];
    const [p1, v1] = left.split(':').map(Number) as [number, number];
    const [p2, v2] = right.split(':').map(Number) as [number, number];

    const trials = 48;
    for (let t = 0; t < trials; t++) {
      const candidate = new Array<number>(numParams);
      for (let p = 0; p < numParams; p++) {
        if (p === p1) candidate[p] = v1;
        else if (p === p2) candidate[p] = v2;
        else candidate[p] = Math.floor(nextRand() * domains[p]!.length);
      }

      let gain = 0;
      for (let i = 0; i < numParams; i++) {
        for (let j = i + 1; j < numParams; j++) {
          if (uncoveredPairs.has(`${i}:${candidate[i]}|${j}:${candidate[j]}`)) {
            gain += 1;
          }
        }
      }

      if (gain > bestGain) {
        bestGain = gain;
        bestCandidate = candidate;
      }
    }

    const chosen = bestCandidate!;
    rows.push(chosen);
    for (let i = 0; i < numParams; i++) {
      for (let j = i + 1; j < numParams; j++) {
        uncoveredPairs.delete(`${i}:${chosen[i]}|${j}:${chosen[j]}`);
      }
    }
  }

  return rows.map((row) => row.map((valIdx, paramIdx) => domains[paramIdx]![valIdx]));
}

describe('Layer 2: Pairwise (2-wise) Combinatorial Matrix across >8.27 BILLION Configuration Space', () => {
  it('When generating and executing 100% 2-wise covering array over all 14 real photobooth + xe-om + check-in axes (8,279,040,000 Cartesian configs: 7 layouts × 20 filters × 25 frames × ...), then every pair is covered and every end-to-end lifecycle passes', () => {
    const layouts: LayoutId[] = ALL_LAYOUT_IDS;
    const filters: FilterPresetId[] = ALL_FILTER_IDS;
    const frames: FrameStyleId[] = ALL_FRAME_IDS;
    const ringLights: RingLightPresetId[] = [
      'off',
      'daylight-5600k',
      'korean-peach',
      'haru-ice',
      'soft-rose',
      'studio-warm',
    ];
    const countdowns: CountdownSeconds[] = [0, 1, 3, 5, 10];
    const captureModes: CaptureMode[] = ['exact', 'pick-best'];
    const mirrorModes: MirrorExportMode[] = ['mirror-as-preview', 'unmirror-true-text'];
    const exportFormats: ExportFormat[] = [
      'png-300dpi',
      'jpg-high',
      'webp-high',
      'print-4x6-png',
      'print-4x6-pdf',
      'story-9x16-png',
      'gif-boomerang',
      'video-live',
    ];
    const locales: Locale[] = ['vi', 'en'];
    const themes: ThemeMode[] = ['darkroom', 'lightbox'];
    const sourceDims: Array<[number, number]> = [
      [160, 120],
      [640, 640],
      [1280, 720],
      [720, 1280],
      [2560, 1080],
      [3840, 2160],
      [1920, 1440],
    ];
    const dpis: Array<150 | 300> = [150, 300];
    const checkInStatuses: CheckInStatusId[] = ALL_CHECKIN_STATUS_IDS;
    const stampStyles: CheckInStampStyle[] = ALL_STAMP_STYLES;

    const domains = [
      layouts,
      filters,
      frames,
      ringLights,
      countdowns,
      captureModes,
      mirrorModes,
      exportFormats,
      locales,
      themes,
      sourceDims,
      dpis,
      checkInStatuses,
      stampStyles,
    ];

    const cartesianSize = domains.reduce((acc, d) => acc * d.length, 1);
    expect(cartesianSize).toBe(8_279_040_000); // > 8.27 BILLION distinct configs!

    const vectors = generatePairwiseCoveringArray(domains);
    expect(vectors.length).toBeGreaterThanOrEqual(500);

    // Independently prove 100.00% pairwise coverage
    const expectedPairs = new Set<string>();
    const observedPairs = new Set<string>();
    for (let i = 0; i < domains.length; i++) {
      for (let j = i + 1; j < domains.length; j++) {
        for (const vi of domains[i]!) {
          for (const vj of domains[j]!) {
            expectedPairs.add(`${i}:${JSON.stringify(vi)}|${j}:${JSON.stringify(vj)}`);
          }
        }
      }
    }
    for (const v of vectors) {
      for (let i = 0; i < domains.length; i++) {
        for (let j = i + 1; j < domains.length; j++) {
          observedPairs.add(`${i}:${JSON.stringify(v[i])}|${j}:${JSON.stringify(v[j])}`);
        }
      }
    }
    expect(observedPairs.size).toBe(expectedPairs.size);

    for (let idx = 0; idx < vectors.length; idx++) {
      const [
        layoutId,
        filter,
        frame,
        ringLight,
        countdownSeconds,
        captureMode,
        mirrorExportMode,
        exportFormat,
        locale,
        theme,
        [srcW, srcH],
        highResDpi,
        checkInStatus,
        stampStyle,
      ] = vectors[idx] as [
        LayoutId,
        FilterPresetId,
        FrameStyleId,
        RingLightPresetId,
        CountdownSeconds,
        CaptureMode,
        MirrorExportMode,
        ExportFormat,
        Locale,
        ThemeMode,
        [number, number],
        150 | 300,
        CheckInStatusId,
        CheckInStampStyle,
      ];

      let state = createInitialBoothState({
        layoutId,
        countdownSeconds,
        captureMode,
        ringLight,
        mirrorExportMode,
        locale,
        theme,
        highResDpi,
      });

      state = boothReducer(state, {
        type: 'UPDATE_CHECKIN',
        patch: {
          enabled: true,
          status: checkInStatus,
          stampStyle,
          customLabel: checkInStatus === 'custom' ? 'Đi hẹn hò cuối tuần' : '',
          personName: 'Gia Bảo',
          locationTag: 'Quận 1, TP.HCM',
          energyPct: (idx * 17) % 101,
        },
      }).state;

      state = boothReducer(state, { type: 'ACTIVATE_DEMO_MODE' }).state;
      state = boothReducer(state, { type: 'START_CAPTURE_SESSION' }).state;

      let guard = 0;
      while (
        (state.fsm.phase === 'countdown' || state.fsm.phase === 'shutter_flash') &&
        guard < 200
      ) {
        if (state.fsm.phase === 'countdown') {
          state = boothReducer(state, { type: 'COUNTDOWN_TICK' }).state;
        } else {
          state = boothReducer(state, {
            type: 'SHUTTER_COMPLETE',
            photo: {
              id: `vec-${idx}-${guard}`,
              dataUrl: 'data:image/png;base64,OK',
              width: srcW,
              height: srcH,
              capturedAt: 1_765_460_000_000 + guard * 5000,
              mirrored: true,
              source: 'demo',
              crop: { offsetX: 0, offsetY: 0, zoom: 1 },
            },
          }).state;
        }
        guard += 1;
      }

      if (state.fsm.phase === 'select_shots') {
        state = boothReducer(state, { type: 'CONFIRM_SELECTION' }).state;
      }

      expect(state.fsm.phase).toBe('studio_edit');
      expect(state.capturedPool[0]?.checkInSnapshot?.status).toBe(checkInStatus);

      state = boothReducer(state, {
        type: 'UPDATE_STUDIO',
        studio: {
          ...state.studio,
          filter: { ...DEFAULT_FILTER, preset: filter },
          frame: { ...DEFAULT_FRAME, style: frame },
          checkIn: { ...DEFAULT_CHECKIN, enabled: true, status: checkInStatus, stampStyle },
          mirrorExportMode,
        },
      }).state;

      const scale = highResDpi === 300 ? 1 : 0.6;
      const geom = solveLayoutGeometry(layoutId, scale);
      expect(geom.slots.length).toBe(LAYOUT_CATALOG[layoutId].slotCount);
      for (const slot of geom.slots) {
        const crop = computeCoverCrop(srcW, srcH, slot.width, slot.height);
        const dstAspect = slot.width / slot.height;
        const cropAspect = crop.sw / crop.sh;
        expect(Math.abs(cropAspect - dstAspect) / dstAspect).toBeLessThan(0.02);
      }

      state = boothReducer(state, { type: 'START_EXPORT', format: exportFormat }).state;
      const jobId = state.fsm.phase === 'exporting' ? state.fsm.jobId : -1;
      state = boothReducer(state, {
        type: 'EXPORT_SUCCESS',
        jobId,
        fileName: `kroma-${idx}`,
        byteSize: 64000,
        width: geom.width,
        height: geom.height,
        previewUrl: 'blob:ok',
        mimeType: 'image/png',
        isInAppBrowserFallback: false,
      }).state;

      expect(state.fsm.phase).toBe('export_done');
      expect(verifyBoothInvariants(state)).toEqual([]);
    }
  });
});
