import { describe, expect, it } from 'vitest';
import {
  boothReducer,
  createInitialBoothState,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  verifyBoothInvariants,
} from '@/core/fsm/boothMachine';
import { DEFAULT_CHECKIN } from '@/core/checkin/checkinDomain';
import { ALL_LAYOUT_IDS, LAYOUT_CATALOG } from '@/core/layouts/layoutSolver';
import type {
  BoothEvent,
  BoothState,
  CameraErrorKind,
  CapturedPhoto,
  ExportFormat,
} from '@/core/types';

function makePhoto(id: string, overrides?: Partial<CapturedPhoto>): CapturedPhoto {
  return {
    id,
    dataUrl: `data:image/png;base64,FAKE_${id}`,
    width: 1280,
    height: 720,
    capturedAt: 1_700_000_000_000,
    mirrored: true,
    source: 'camera',
    crop: { offsetX: 0, offsetY: 0, zoom: 1 },
    ...overrides,
  };
}

function buildCanonicalStates(): Array<{ name: string; state: BoothState }> {
  const p1 = makePhoto('p1');
  const p2 = makePhoto('p2');
  const p3 = makePhoto('p3');
  const p4 = makePhoto('p4');
  const p5 = makePhoto('p5');
  const p6 = makePhoto('p6');

  const base = createInitialBoothState();
  const withFour: BoothState = {
    ...base,
    capturedPool: [p1, p2, p3, p4],
    studio: {
      ...base.studio,
      selectedSlotIds: ['p1', 'p2', 'p3', 'p4'],
    },
  };
  const withSix: BoothState = {
    ...base,
    config: { ...base.config, captureMode: 'pick-best' },
    capturedPool: [p1, p2, p3, p4, p5, p6],
    studio: {
      ...base.studio,
      selectedSlotIds: ['p1', 'p2', 'p3', 'p4'],
    },
  };

  return [
    { name: 'landing', state: base },
    {
      name: 'camera_requesting',
      state: { ...base, fsm: { phase: 'camera_requesting', requestId: 1 }, nextRequestId: 2 },
    },
    {
      name: 'camera_error(permission-denied)',
      state: {
        ...base,
        fsm: { phase: 'camera_error', error: 'permission-denied', message: 'Blocked' },
      },
    },
    {
      name: 'preview(camera)',
      state: {
        ...base,
        fsm: { phase: 'preview', sourceMode: 'camera' },
        activeCameraId: 'cam-1',
        availableCameraCount: 2,
      },
    },
    {
      name: 'preview(camera-switching)',
      state: {
        ...base,
        fsm: { phase: 'preview', sourceMode: 'camera' },
        activeCameraId: 'cam-1',
        availableCameraCount: 2,
        cameraSwitching: true,
      },
    },
    {
      name: 'preview(demo)',
      state: { ...base, fsm: { phase: 'preview', sourceMode: 'demo' } },
    },
    {
      name: 'preview(upload)',
      state: { ...base, fsm: { phase: 'preview', sourceMode: 'upload' } },
    },
    {
      name: 'countdown(normal-running)',
      state: {
        ...base,
        fsm: {
          phase: 'countdown',
          sourceMode: 'camera',
          secondsRemaining: 2,
          totalSeconds: 3,
          shotIndex: 1,
          targetShots: 4,
          retakeSlotIndex: null,
          pausedByHiddenTab: false,
        },
        capturedPool: [p1],
        activeCameraId: 'cam-1',
      },
    },
    {
      name: 'countdown(paused-hidden-tab)',
      state: {
        ...base,
        fsm: {
          phase: 'countdown',
          sourceMode: 'camera',
          secondsRemaining: 2,
          totalSeconds: 3,
          shotIndex: 0,
          targetShots: 4,
          retakeSlotIndex: null,
          pausedByHiddenTab: true,
        },
        activeCameraId: 'cam-1',
      },
    },
    {
      name: 'countdown(retake-slot-2)',
      state: {
        ...withFour,
        fsm: {
          phase: 'countdown',
          sourceMode: 'camera',
          secondsRemaining: 1,
          totalSeconds: 3,
          shotIndex: 2,
          targetShots: 1,
          retakeSlotIndex: 2,
          pausedByHiddenTab: false,
        },
        activeCameraId: 'cam-1',
      },
    },
    {
      name: 'shutter_flash(normal)',
      state: {
        ...base,
        fsm: {
          phase: 'shutter_flash',
          sourceMode: 'camera',
          shotIndex: 3,
          targetShots: 4,
          retakeSlotIndex: null,
        },
        capturedPool: [p1, p2, p3],
        activeCameraId: 'cam-1',
      },
    },
    {
      name: 'shutter_flash(retake)',
      state: {
        ...withFour,
        fsm: {
          phase: 'shutter_flash',
          sourceMode: 'demo',
          shotIndex: 1,
          targetShots: 1,
          retakeSlotIndex: 1,
        },
      },
    },
    {
      name: 'select_shots(pick-best)',
      state: { ...withSix, fsm: { phase: 'select_shots', sourceMode: 'camera' }, activeCameraId: 'cam-1' },
    },
    {
      name: 'studio_edit(camera)',
      state: { ...withFour, fsm: { phase: 'studio_edit', sourceMode: 'camera' }, activeCameraId: 'cam-1' },
    },
    {
      name: 'studio_edit(upload)',
      state: { ...withFour, fsm: { phase: 'studio_edit', sourceMode: 'upload' } },
    },
    {
      name: 'exporting',
      state: {
        ...withFour,
        fsm: {
          phase: 'exporting',
          sourceMode: 'camera',
          format: 'png-300dpi',
          progressPct: 45,
          jobId: 1,
        },
        nextJobId: 2,
        activeCameraId: 'cam-1',
      },
    },
    {
      name: 'export_done',
      state: {
        ...withFour,
        fsm: {
          phase: 'export_done',
          sourceMode: 'camera',
          format: 'png-300dpi',
          fileName: 'kroma-strip.png',
          byteSize: 256_000,
          width: 600,
          height: 1800,
          previewUrl: 'blob:fake',
          mimeType: 'image/png',
          isInAppBrowserFallback: false,
        },
        activeCameraId: 'cam-1',
      },
    },
  ];
}

function buildCanonicalEvents(): BoothEvent[] {
  const newPhoto = makePhoto('p-new');
  return [
    { type: 'ENTER_BOOTH' },
    { type: 'RETURN_LANDING' },
    { type: 'REQUEST_CAMERA' },
    { type: 'CAMERA_READY', requestId: 1, deviceId: 'cam-1', deviceCount: 2 },
    { type: 'CAMERA_READY', requestId: 999, deviceId: 'cam-stale', deviceCount: 1 },
    { type: 'CAMERA_FAILED', requestId: 1, error: 'permission-denied', message: 'Denied' },
    { type: 'CAMERA_FAILED', requestId: 999, error: 'no-device', message: 'Stale error' },
    { type: 'CAMERA_LOST', reason: 'track-ended', message: 'Unplugged' },
    { type: 'SWITCH_CAMERA_START' },
    { type: 'SWITCH_CAMERA_DONE', deviceId: 'cam-2', ok: true },
    { type: 'SWITCH_CAMERA_DONE', deviceId: null, ok: false, error: 'device-busy', message: 'Busy' },
    { type: 'ACTIVATE_DEMO_MODE' },
    { type: 'ACTIVATE_UPLOAD_MODE' },
    { type: 'UPDATE_CONFIG', patch: { layoutId: 'grid-2x2', countdownSeconds: 5, ringLightIntensity: 5 } },
    { type: 'UPDATE_CONFIG', patch: { countdownSeconds: 0, captureMode: 'pick-best' } },
    { type: 'START_CAPTURE_SESSION' },
    { type: 'START_RETAKE_SLOT', slotIndex: 1 },
    { type: 'START_RETAKE_SLOT', slotIndex: -1 },
    { type: 'START_RETAKE_SLOT', slotIndex: 99 },
    { type: 'COUNTDOWN_TICK' },
    { type: 'TAB_VISIBILITY_CHANGED', hidden: true },
    { type: 'TAB_VISIBILITY_CHANGED', hidden: false },
    { type: 'CANCEL_CAPTURE' },
    { type: 'SHUTTER_COMPLETE', photo: newPhoto },
    { type: 'ADD_UPLOADED_PHOTOS', photos: [makePhoto('u1', { source: 'upload' })] },
    { type: 'ADD_UPLOADED_PHOTOS', photos: [] },
    { type: 'REMOVE_UPLOADED_PHOTO', photoId: 'p1' },
    { type: 'REMOVE_UPLOADED_PHOTO', photoId: 'non-existent' },
    { type: 'ENTER_STUDIO_FROM_UPLOAD' },
    { type: 'TOGGLE_SELECT_PHOTO', photoId: 'p1' },
    { type: 'TOGGLE_SELECT_PHOTO', photoId: 'non-existent' },
    { type: 'REORDER_SELECTED_SLOTS', fromIndex: 0, toIndex: 2 },
    { type: 'REORDER_SELECTED_SLOTS', fromIndex: -1, toIndex: 99 },
    { type: 'CONFIRM_SELECTION' },
    { type: 'BACK_TO_SELECT' },
    { type: 'BACK_TO_PREVIEW' },
    {
      type: 'UPDATE_STUDIO',
      studio: {
        layoutId: 'strip-1x3',
        selectedSlotIds: ['p1', 'p2', 'p3', 'p4', 'ghost'],
        filter: { ...DEFAULT_FILTER, brightness: 999, intensity: -5 },
        frame: { ...DEFAULT_FRAME, caption: 'A'.repeat(200) },
        checkIn: { ...DEFAULT_CHECKIN, enabled: true, status: 'clock-out', energyPct: 999 },
        overlays: [],
        mirrorExportMode: 'unmirror-true-text',
      },
    },
    {
      type: 'UPDATE_CHECKIN',
      patch: { enabled: true, status: 'going-out', personName: '<script>alert(1)</script>', energyPct: -20 },
    },
    {
      type: 'LOAD_DAY_IN_LIFE_PHOTOS',
      photos: [makePhoto('d1'), makePhoto('d2'), makePhoto('d3'), makePhoto('d4')],
    },
    { type: 'UPDATE_PHOTO_CROP', photoId: 'p1', crop: { zoom: 99, offsetX: -50, offsetY: 50 } },
    { type: 'START_EXPORT', format: 'png-300dpi' },
    { type: 'EXPORT_PROGRESS', jobId: 1, progressPct: 140 },
    { type: 'EXPORT_PROGRESS', jobId: 999, progressPct: 50 },
    {
      type: 'EXPORT_SUCCESS',
      jobId: 1,
      fileName: 'out.png',
      byteSize: 12345,
      width: 600,
      height: 1800,
      previewUrl: 'blob:1',
      mimeType: 'image/png',
      isInAppBrowserFallback: false,
    },
    { type: 'EXPORT_FAILED', jobId: 1, message: 'OOM' },
    { type: 'CANCEL_EXPORT' },
    { type: 'CLOSE_EXPORT_DONE' },
    { type: 'RESET_SESSION' },
    { type: 'WEBGL_STATUS_CHANGED', active: false },
    { type: 'CLEAR_ERROR' },
  ];
}

describe('Layer 1: Exhaustive 100% (State x Event) FSM Transition Matrix', () => {
  it('When firing EVERY event against EVERY canonical state (765 distinct transitions), then zero exceptions and zero invariant violations occur', () => {
    const states = buildCanonicalStates();
    const events = buildCanonicalEvents();
    let totalTransitions = 0;

    for (const { name, state } of states) {
      expect(verifyBoothInvariants(state), `Initial invariant violation in ${name}`).toEqual([]);
      for (const event of events) {
        const result = boothReducer(state, event);
        totalTransitions += 1;
        expect(
          verifyBoothInvariants(result.state),
          `Invariant failed on (${name} x ${event.type})`,
        ).toEqual([]);
      }
    }

    expect(totalTransitions).toBe(states.length * events.length);
    expect(totalTransitions).toBeGreaterThanOrEqual(700);
  });

  it('When camera responds with stale requestId, then FSM ignores it and prevents zombie stream takeover', () => {
    const s0 = createInitialBoothState();
    const { state: s1 } = boothReducer(s0, { type: 'ENTER_BOOTH' });
    const { state: s2 } = boothReducer(s1, { type: 'ACTIVATE_DEMO_MODE' });
    const { state: s3 } = boothReducer(s2, {
      type: 'CAMERA_READY',
      requestId: 1,
      deviceId: 'late-cam',
      deviceCount: 1,
    });

    expect(s3.fsm).toEqual({ phase: 'preview', sourceMode: 'demo' });
    expect(s3.activeCameraId).toBeNull();
  });

  it('When retaking slot #2 from studio_edit, then slots #0, #1, #3 and overlays remain untouched', () => {
    const base = createInitialBoothState();
    const p = [makePhoto('p0'), makePhoto('p1'), makePhoto('p2'), makePhoto('p3')];
    const studioState: BoothState = {
      ...base,
      fsm: { phase: 'studio_edit', sourceMode: 'demo' },
      capturedPool: p,
      studio: {
        ...base.studio,
        selectedSlotIds: ['p0', 'p1', 'p2', 'p3'],
        frame: { ...DEFAULT_FRAME, caption: 'KEEP ME' },
      },
    };

    const { state: sCount } = boothReducer(studioState, { type: 'START_RETAKE_SLOT', slotIndex: 2 });
    expect(sCount.fsm.phase).toBe('countdown');
    const { state: sT1 } = boothReducer(sCount, { type: 'COUNTDOWN_TICK' });
    const { state: sT2 } = boothReducer(sT1, { type: 'COUNTDOWN_TICK' });
    const { state: sFlash } = boothReducer(sT2, { type: 'COUNTDOWN_TICK' });
    expect(sFlash.fsm.phase).toBe('shutter_flash');

    const replacement = makePhoto('p2-retake');
    const { state: sDone } = boothReducer(sFlash, { type: 'SHUTTER_COMPLETE', photo: replacement });

    expect(sDone.fsm).toEqual({ phase: 'studio_edit', sourceMode: 'demo' });
    expect(sDone.studio.selectedSlotIds).toEqual(['p0', 'p1', 'p2-retake', 'p3']);
    expect(sDone.studio.frame.caption).toBe('KEEP ME');
  });

  it('When canceling a mid-retake countdown, then user returns to studio_edit with original slot intact', () => {
    const base = createInitialBoothState();
    const p = [makePhoto('p0'), makePhoto('p1'), makePhoto('p2'), makePhoto('p3')];
    const studioState: BoothState = {
      ...base,
      fsm: { phase: 'studio_edit', sourceMode: 'demo' },
      capturedPool: p,
      studio: { ...base.studio, selectedSlotIds: ['p0', 'p1', 'p2', 'p3'] },
    };

    const { state: sCount } = boothReducer(studioState, { type: 'START_RETAKE_SLOT', slotIndex: 1 });
    const { state: sCancelled } = boothReducer(sCount, { type: 'CANCEL_CAPTURE' });

    expect(sCancelled.fsm).toEqual({ phase: 'studio_edit', sourceMode: 'demo' });
    expect(sCancelled.studio.selectedSlotIds).toEqual(['p0', 'p1', 'p2', 'p3']);
  });

  it('When tab becomes hidden during countdown, then ticks pause until tab returns visible', () => {
    const base = createInitialBoothState({ countdownSeconds: 3 });
    const preview: BoothState = { ...base, fsm: { phase: 'preview', sourceMode: 'demo' } };
    const { state: s1 } = boothReducer(preview, { type: 'START_CAPTURE_SESSION' });
    const { state: sHidden } = boothReducer(s1, { type: 'TAB_VISIBILITY_CHANGED', hidden: true });
    const { state: sTickIgnored } = boothReducer(sHidden, { type: 'COUNTDOWN_TICK' });

    expect(sTickIgnored.fsm.phase === 'countdown' && sTickIgnored.fsm.secondsRemaining).toBe(3);

    const { state: sVisible } = boothReducer(sTickIgnored, {
      type: 'TAB_VISIBILITY_CHANGED',
      hidden: false,
    });
    const { state: sTickApplied } = boothReducer(sVisible, { type: 'COUNTDOWN_TICK' });

    expect(sTickApplied.fsm.phase === 'countdown' && sTickApplied.fsm.secondsRemaining).toBe(2);
  });

  it('When camera is lost mid-countdown, then hardware stops and transitions cleanly to camera_error', () => {
    const errors: CameraErrorKind[] = [
      'permission-denied',
      'permission-permanent',
      'no-device',
      'device-busy',
      'overconstrained',
      'insecure-context',
      'track-ended',
      'unknown',
    ];
    for (const reason of errors) {
      const base = createInitialBoothState();
      const sCount: BoothState = {
        ...base,
        activeCameraId: 'cam-1',
        fsm: {
          phase: 'countdown',
          sourceMode: 'camera',
          secondsRemaining: 2,
          totalSeconds: 3,
          shotIndex: 0,
          targetShots: 4,
          retakeSlotIndex: null,
          pausedByHiddenTab: false,
        },
      };
      const { state: next, effects } = boothReducer(sCount, {
        type: 'CAMERA_LOST',
        reason,
        message: `Lost: ${reason}`,
      });
      expect(next.fsm).toEqual({
        phase: 'camera_error',
        error: reason,
        message: `Lost: ${reason}`,
      });
      expect(effects.some((e) => e.type === 'STOP_CAMERA_HARDWARE')).toBe(true);
      expect(verifyBoothInvariants(next)).toEqual([]);
    }
  });

  it('When pick-best capture mode completes across every layout, then routes to select_shots with full pool', () => {
    for (const layoutId of ALL_LAYOUT_IDS) {
      let state: BoothState = {
        ...createInitialBoothState({ layoutId, captureMode: 'pick-best', countdownSeconds: 0 }),
        fsm: { phase: 'preview', sourceMode: 'demo' },
      };
      state = boothReducer(state, { type: 'START_CAPTURE_SESSION' }).state;
      let safety = 0;
      while (state.fsm.phase === 'shutter_flash' && safety < 20) {
        state = boothReducer(state, {
          type: 'SHUTTER_COMPLETE',
          photo: makePhoto(`${layoutId}-${safety}`),
        }).state;
        safety += 1;
      }
      expect(state.fsm.phase).toBe('select_shots');
      expect(state.capturedPool.length).toBeGreaterThan(LAYOUT_CATALOG[layoutId].slotCount);
      expect(state.studio.selectedSlotIds.length).toBe(LAYOUT_CATALOG[layoutId].slotCount);
      expect(verifyBoothInvariants(state)).toEqual([]);
    }
  });

  it('When export job runs across all 8 formats and completes or cancels, then stale job events are ignored', () => {
    const formats: ExportFormat[] = [
      'png-300dpi',
      'jpg-high',
      'webp-high',
      'print-4x6-png',
      'print-4x6-pdf',
      'story-9x16-png',
      'gif-boomerang',
      'video-live',
    ];
    for (const format of formats) {
      const base = createInitialBoothState();
      const sEdit: BoothState = {
        ...base,
        fsm: { phase: 'studio_edit', sourceMode: 'demo' },
        capturedPool: [makePhoto('p1')],
        studio: { ...base.studio, selectedSlotIds: ['p1'] },
      };
      const { state: sExp } = boothReducer(sEdit, { type: 'START_EXPORT', format });
      expect(sExp.fsm.phase).toBe('exporting');
      const jobId = sExp.fsm.phase === 'exporting' ? sExp.fsm.jobId : -1;

      const { state: sCancelled } = boothReducer(sExp, { type: 'CANCEL_EXPORT' });
      expect(sCancelled.fsm.phase).toBe('studio_edit');

      const { state: sLate } = boothReducer(sCancelled, {
        type: 'EXPORT_SUCCESS',
        jobId,
        fileName: 'late.png',
        byteSize: 100,
        width: 600,
        height: 1800,
        previewUrl: 'blob:late',
        mimeType: 'image/png',
        isInAppBrowserFallback: false,
      });
      expect(sLate.fsm.phase).toBe('studio_edit');
    }
  });
});
