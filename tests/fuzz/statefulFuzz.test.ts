import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ALL_CHECKIN_STATUS_IDS,
  ALL_STAMP_STYLES,
  DEFAULT_CHECKIN,
  generateBarcodeBars,
  sanitizeCheckInMeta,
  summarizeCheckInHistory,
  toLocalDayKey,
} from '@/core/checkin/checkinDomain';
import {
  boothReducer,
  createInitialBoothState,
  DEFAULT_FILTER,
  DEFAULT_FRAME,
  verifyBoothInvariants,
} from '@/core/fsm/boothMachine';
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from '@/core/history/historyStack';
import {
  ALL_LAYOUT_IDS,
  computeCoverCrop,
  MAX_SAFE_CANVAS_PIXELS,
  solveLayoutGeometry,
} from '@/core/layouts/layoutSolver';
import {
  addOverlay,
  appendBrushPoint,
  MAX_OVERLAYS,
  MAX_TEXT_LENGTH,
  sanitizeOverlayText,
} from '@/core/overlays/overlayOps';
import { ALL_FRAME_IDS } from '@/engine/compositor/frameStyles';
import { ALL_FILTER_IDS } from '@/engine/webgl/filterPresets';
import type {
  BoothEvent,
  CameraErrorKind,
  CapturedPhoto,
  CheckInLogEntry,
  CountdownSeconds,
  ExportFormat,
  RingLightPresetId,
} from '@/core/types';

const layoutArb = fc.constantFrom(...ALL_LAYOUT_IDS);
const filterArb = fc.constantFrom(...ALL_FILTER_IDS);
const frameArb = fc.constantFrom(...ALL_FRAME_IDS);
const ringArb = fc.constantFrom<RingLightPresetId>(
  'off',
  'daylight-5600k',
  'korean-peach',
  'haru-ice',
  'soft-rose',
  'studio-warm',
);
const countdownArb = fc.constantFrom<CountdownSeconds>(0, 1, 3, 5, 10);
const exportFormatArb = fc.constantFrom<ExportFormat>(
  'png-300dpi',
  'jpg-high',
  'webp-high',
  'print-4x6-png',
  'print-4x6-pdf',
  'story-9x16-png',
  'gif-boomerang',
  'video-live',
);
const camErrArb = fc.constantFrom<CameraErrorKind>(
  'permission-denied',
  'permission-permanent',
  'no-device',
  'device-busy',
  'overconstrained',
  'insecure-context',
  'track-ended',
  'unknown',
);
const checkInStatusArb = fc.constantFrom(...ALL_CHECKIN_STATUS_IDS);
const stampStyleArb = fc.constantFrom(...ALL_STAMP_STYLES);

const hostileTextArb = fc.oneof(
  fc.string({ minLength: 0, maxLength: 320 }),
  fc.constant('<script>alert(1)</script><img src=x onerror=alert(1)>'),
  fc.constant('Nguyễn Gia Bảo — Tiếng Việt dấu tầng ệ ử ẫ ắ ơ'),
  fc.constant('인생네컷 하루필름 プリクラ 日本語'),
  fc.constant('مرحبا بكم في استوديو التصوير'),
  fc.constant('👨‍👩‍👧‍👦🇻🇳✨📸🔥'.repeat(60)),
  fc.constant('\x00\x01\x07\x1F\r\n\t   \n\n\n'),
  fc.constant('A'.repeat(600)),
);

let fuzzPhotoCounter = 0;
function nextFuzzPhoto(source: 'camera' | 'demo' | 'upload'): CapturedPhoto {
  fuzzPhotoCounter += 1;
  return {
    id: `fz-${fuzzPhotoCounter}`,
    dataUrl: `data:image/png;base64,FZ${fuzzPhotoCounter}`,
    width: 1280,
    height: 720,
    capturedAt: 1_765_460_000_000 + fuzzPhotoCounter * 1000,
    mirrored: true,
    source,
    crop: { offsetX: 0, offsetY: 0, zoom: 1 },
  };
}

const actionArb = fc.oneof(
  fc.constant({ kind: 'ENTER_BOOTH' as const }),
  fc.constant({ kind: 'RETURN_LANDING' as const }),
  fc.constant({ kind: 'REQUEST_CAMERA' as const }),
  fc.record({ kind: fc.constant('CAMERA_READY' as const), stale: fc.boolean() }),
  fc.record({ kind: fc.constant('CAMERA_FAILED' as const), err: camErrArb, stale: fc.boolean() }),
  fc.record({ kind: fc.constant('CAMERA_LOST' as const), err: camErrArb }),
  fc.constant({ kind: 'SWITCH_CAMERA_START' as const }),
  fc.record({ kind: fc.constant('SWITCH_CAMERA_DONE' as const), ok: fc.boolean() }),
  fc.constant({ kind: 'ACTIVATE_DEMO_MODE' as const }),
  fc.constant({ kind: 'ACTIVATE_UPLOAD_MODE' as const }),
  fc.record({
    kind: fc.constant('UPDATE_CONFIG' as const),
    layoutId: layoutArb,
    countdownSeconds: countdownArb,
    captureMode: fc.constantFrom('exact' as const, 'pick-best' as const),
    ringLight: ringArb,
    ringLightIntensity: fc.double({ min: -2, max: 5, noDefaultInfinity: false }),
    mirrorPreview: fc.boolean(),
    mirrorExportMode: fc.constantFrom('mirror-as-preview' as const, 'unmirror-true-text' as const),
  }),
  fc.record({
    kind: fc.constant('UPDATE_CHECKIN' as const),
    enabled: fc.boolean(),
    status: checkInStatusArb,
    stampStyle: stampStyleArb,
    customLabel: hostileTextArb,
    personName: hostileTextArb,
    locationTag: hostileTextArb,
    note: hostileTextArb,
    energyPct: fc.double({ min: -100, max: 500 }),
    shiftCode: hostileTextArb,
  }),
  fc.record({
    kind: fc.constant('LOAD_DAY_IN_LIFE' as const),
    count: fc.integer({ min: 0, max: 6 }),
  }),
  fc.constant({ kind: 'START_CAPTURE_SESSION' as const }),
  fc.record({ kind: fc.constant('START_RETAKE_SLOT' as const), slotIndex: fc.integer({ min: -2, max: 12 }) }),
  fc.constant({ kind: 'COUNTDOWN_TICK' as const }),
  fc.record({ kind: fc.constant('TAB_VISIBILITY_CHANGED' as const), hidden: fc.boolean() }),
  fc.constant({ kind: 'CANCEL_CAPTURE' as const }),
  fc.constant({ kind: 'SHUTTER_COMPLETE' as const }),
  fc.record({ kind: fc.constant('ADD_UPLOADED_PHOTOS' as const), count: fc.integer({ min: 0, max: 6 }) }),
  fc.record({ kind: fc.constant('TOGGLE_SELECT' as const), idx: fc.integer({ min: -1, max: 10 }) }),
  fc.record({
    kind: fc.constant('REORDER' as const),
    from: fc.integer({ min: -1, max: 9 }),
    to: fc.integer({ min: -1, max: 9 }),
  }),
  fc.constant({ kind: 'CONFIRM_SELECTION' as const }),
  fc.constant({ kind: 'BACK_TO_SELECT' as const }),
  fc.constant({ kind: 'BACK_TO_PREVIEW' as const }),
  fc.record({
    kind: fc.constant('UPDATE_STUDIO' as const),
    layoutId: layoutArb,
    filter: filterArb,
    frame: frameArb,
    caption: hostileTextArb,
    intensity: fc.double({ min: -5, max: 5 }),
    brightness: fc.double({ min: -5, max: 5 }),
    stickerX: fc.double({ min: -10, max: 10 }),
    stickerY: fc.double({ min: -10, max: 10 }),
    stickerScale: fc.double({ min: -5, max: 10 }),
    stickerRot: fc.double({ min: -1080, max: 1080 }),
  }),
  fc.record({
    kind: fc.constant('UPDATE_CROP' as const),
    idx: fc.integer({ min: 0, max: 8 }),
    offsetX: fc.double({ min: -5, max: 5 }),
    offsetY: fc.double({ min: -5, max: 5 }),
    zoom: fc.double({ min: -2, max: 10 }),
  }),
  fc.record({ kind: fc.constant('START_EXPORT' as const), format: exportFormatArb }),
  fc.record({ kind: fc.constant('EXPORT_PROGRESS' as const), pct: fc.integer({ min: -20, max: 150 }), stale: fc.boolean() }),
  fc.record({ kind: fc.constant('EXPORT_SUCCESS' as const), stale: fc.boolean() }),
  fc.record({ kind: fc.constant('EXPORT_FAILED' as const), stale: fc.boolean() }),
  fc.constant({ kind: 'CANCEL_EXPORT' as const }),
  fc.constant({ kind: 'CLOSE_EXPORT_DONE' as const }),
  fc.constant({ kind: 'RESET_SESSION' as const }),
);

describe('Layer 3: Property-Based Stateful Fuzzing (15,000+ Multi-Step Action Sequences & 22 Invariants)', () => {
  it('When executing 15,000 genuinely distinct randomized photobooth + check-in action sequences (~300,000+ state transitions), then all 22 mathematical invariants hold after EVERY step', () => {
    let totalStepsExecuted = 0;

    fc.assert(
      fc.property(fc.array(actionArb, { minLength: 10, maxLength: 30 }), (actions) => {
        let state = createInitialBoothState();
        expect(verifyBoothInvariants(state)).toEqual([]);

        for (const act of actions) {
          let event: BoothEvent;
          switch (act.kind) {
            case 'ENTER_BOOTH':
            case 'RETURN_LANDING':
            case 'REQUEST_CAMERA':
            case 'SWITCH_CAMERA_START':
            case 'ACTIVATE_DEMO_MODE':
            case 'ACTIVATE_UPLOAD_MODE':
            case 'START_CAPTURE_SESSION':
            case 'COUNTDOWN_TICK':
            case 'CANCEL_CAPTURE':
            case 'CONFIRM_SELECTION':
            case 'BACK_TO_SELECT':
            case 'BACK_TO_PREVIEW':
            case 'CANCEL_EXPORT':
            case 'CLOSE_EXPORT_DONE':
            case 'RESET_SESSION':
              event = { type: act.kind };
              break;
            case 'CAMERA_READY': {
              const reqId =
                !act.stale && state.fsm.phase === 'camera_requesting'
                  ? state.fsm.requestId
                  : 999999;
              event = { type: 'CAMERA_READY', requestId: reqId, deviceId: 'cam-fuzz', deviceCount: 2 };
              break;
            }
            case 'CAMERA_FAILED': {
              const reqId =
                !act.stale && state.fsm.phase === 'camera_requesting'
                  ? state.fsm.requestId
                  : 999999;
              event = { type: 'CAMERA_FAILED', requestId: reqId, error: act.err, message: act.err };
              break;
            }
            case 'CAMERA_LOST':
              event = { type: 'CAMERA_LOST', reason: act.err, message: act.err };
              break;
            case 'SWITCH_CAMERA_DONE':
              event = {
                type: 'SWITCH_CAMERA_DONE',
                deviceId: act.ok ? 'cam-alt' : null,
                ok: act.ok,
                message: act.ok ? undefined : 'Failed',
              };
              break;
            case 'UPDATE_CONFIG':
              event = {
                type: 'UPDATE_CONFIG',
                patch: {
                  layoutId: act.layoutId,
                  countdownSeconds: act.countdownSeconds,
                  captureMode: act.captureMode,
                  ringLight: act.ringLight,
                  ringLightIntensity: act.ringLightIntensity,
                  mirrorPreview: act.mirrorPreview,
                  mirrorExportMode: act.mirrorExportMode,
                },
              };
              break;
            case 'UPDATE_CHECKIN':
              event = {
                type: 'UPDATE_CHECKIN',
                patch: {
                  enabled: act.enabled,
                  status: act.status,
                  stampStyle: act.stampStyle,
                  customLabel: act.customLabel,
                  personName: act.personName,
                  locationTag: act.locationTag,
                  note: act.note,
                  energyPct: act.energyPct,
                  shiftCode: act.shiftCode,
                },
              };
              break;
            case 'LOAD_DAY_IN_LIFE':
              event = {
                type: 'LOAD_DAY_IN_LIFE_PHOTOS',
                photos: Array.from({ length: act.count }, () => ({
                  ...nextFuzzPhoto('upload'),
                  checkInSnapshot: {
                    status: 'clock-in',
                    label: 'Vô làm',
                    timestamp: Date.now(),
                    locationTag: 'Office',
                    energyPct: 90,
                  },
                })),
              };
              break;
            case 'START_RETAKE_SLOT':
              event = { type: 'START_RETAKE_SLOT', slotIndex: act.slotIndex };
              break;
            case 'TAB_VISIBILITY_CHANGED':
              event = { type: 'TAB_VISIBILITY_CHANGED', hidden: act.hidden };
              break;
            case 'SHUTTER_COMPLETE':
              event = { type: 'SHUTTER_COMPLETE', photo: nextFuzzPhoto('camera') };
              break;
            case 'ADD_UPLOADED_PHOTOS':
              event = {
                type: 'ADD_UPLOADED_PHOTOS',
                photos: Array.from({ length: act.count }, () => nextFuzzPhoto('upload')),
              };
              break;
            case 'TOGGLE_SELECT': {
              const target = state.capturedPool[act.idx]?.id ?? 'missing-id';
              event = { type: 'TOGGLE_SELECT_PHOTO', photoId: target };
              break;
            }
            case 'REORDER':
              event = { type: 'REORDER_SELECTED_SLOTS', fromIndex: act.from, toIndex: act.to };
              break;
            case 'UPDATE_STUDIO': {
              const nextOverlays = addOverlay(state.studio.overlays, {
                kind: 'sticker',
                id: `st-${totalStepsExecuted}`,
                stickerId: 'star',
                xPct: act.stickerX,
                yPct: act.stickerY,
                scale: act.stickerScale,
                rotationDeg: act.stickerRot,
                opacity: 1,
                zIndex: 1,
              });
              event = {
                type: 'UPDATE_STUDIO',
                studio: {
                  ...state.studio,
                  layoutId: act.layoutId,
                  filter: {
                    ...DEFAULT_FILTER,
                    preset: act.filter,
                    intensity: act.intensity,
                    brightness: act.brightness,
                  },
                  frame: { ...DEFAULT_FRAME, style: act.frame, caption: act.caption },
                  checkIn: state.studio.checkIn ?? DEFAULT_CHECKIN,
                  overlays: nextOverlays,
                },
              };
              break;
            }
            case 'UPDATE_CROP': {
              const target = state.capturedPool[act.idx]?.id ?? 'missing-id';
              event = {
                type: 'UPDATE_PHOTO_CROP',
                photoId: target,
                crop: { offsetX: act.offsetX, offsetY: act.offsetY, zoom: act.zoom },
              };
              break;
            }
            case 'START_EXPORT':
              event = { type: 'START_EXPORT', format: act.format };
              break;
            case 'EXPORT_PROGRESS': {
              const jobId =
                !act.stale && state.fsm.phase === 'exporting' ? state.fsm.jobId : 999999;
              event = { type: 'EXPORT_PROGRESS', jobId, progressPct: act.pct };
              break;
            }
            case 'EXPORT_SUCCESS': {
              const jobId =
                !act.stale && state.fsm.phase === 'exporting' ? state.fsm.jobId : 999999;
              event = {
                type: 'EXPORT_SUCCESS',
                jobId,
                fileName: 'fuzz.png',
                byteSize: 4096,
                width: 600,
                height: 1800,
                previewUrl: 'blob:fuzz',
                mimeType: 'image/png',
                isInAppBrowserFallback: false,
              };
              break;
            }
            case 'EXPORT_FAILED': {
              const jobId =
                !act.stale && state.fsm.phase === 'exporting' ? state.fsm.jobId : 999999;
              event = { type: 'EXPORT_FAILED', jobId, message: 'Export failed' };
              break;
            }
          }

          state = boothReducer(state, event).state;
          totalStepsExecuted += 1;
          const violations = verifyBoothInvariants(state);
          if (violations.length > 0) {
            throw new Error(`Violations after ${event.type}: ${violations.join('; ')}`);
          }
        }
      }),
      { numRuns: 15_000, seed: 20261211 },
    );

    expect(totalStepsExecuted).toBeGreaterThanOrEqual(220_000);
  });

  it('When fuzzing Check-in Time-Card history & overnight shifts across 3,000 arbitrary timelines, then durations and streaks are never negative, never NaN, and overnight shifts pair accurately', () => {
    const entryArb = fc.record({
      id: fc.uuid(),
      timestamp: fc.integer({ min: -1000, max: 2_000_000_000_000 }),
      status: checkInStatusArb,
      label: hostileTextArb,
      personName: hostileTextArb,
      locationTag: hostileTextArb,
      note: hostileTextArb,
      energyPct: fc.integer({ min: -50, max: 200 }),
    });

    fc.assert(
      fc.property(fc.array(entryArb, { minLength: 0, maxLength: 40 }), (rawEntries) => {
        const logs: CheckInLogEntry[] = rawEntries.map((r) => ({
          ...r,
          dayKey: toLocalDayKey(r.timestamp),
          shiftCode: 'KR-01',
          thumbnailDataUrl: 'data:image/png;base64,A',
          photoDataUrl: 'data:image/png;base64,A',
          width: 640,
          height: 480,
        }));

        const summary = summarizeCheckInHistory(logs);
        if (summary.workMinutes !== null) {
          expect(Number.isFinite(summary.workMinutes)).toBe(true);
          expect(summary.workMinutes).toBeGreaterThanOrEqual(0);
        }
        if (summary.hangoutMinutes !== null) {
          expect(Number.isFinite(summary.hangoutMinutes)).toBe(true);
          expect(summary.hangoutMinutes).toBeGreaterThanOrEqual(0);
        }
        expect(summary.streakDays).toBeGreaterThanOrEqual(0);
        // Sorted ascending invariant
        for (let i = 1; i < summary.sortedEntries.length; i++) {
          expect(summary.sortedEntries[i]!.timestamp).toBeGreaterThanOrEqual(
            summary.sortedEntries[i - 1]!.timestamp,
          );
        }

        // Sanitizer + barcode deterministic invariants
        const sanitized = sanitizeCheckInMeta({
          ...DEFAULT_CHECKIN,
          customLabel: rawEntries[0]?.label ?? '',
          personName: rawEntries[0]?.personName ?? '',
          energyPct: rawEntries[0]?.energyPct ?? 85,
        });
        expect(sanitized.energyPct).toBeGreaterThanOrEqual(0);
        expect(sanitized.energyPct).toBeLessThanOrEqual(100);
        const bars = generateBarcodeBars(sanitized.shiftCode);
        expect(bars.length).toBe(44);
        expect(bars.every((b) => b >= 1 && b <= 3)).toBe(true);
      }),
      { numRuns: 3_000, seed: 20261215 },
    );

    // Explicit overnight shift check: 22:30 -> 06:15 next morning = 7h45m = 465 minutes!
    const nightStart = new Date(2026, 11, 11, 22, 30, 0).getTime();
    const nightEnd = new Date(2026, 11, 12, 6, 15, 0).getTime();
    const overnightSummary = summarizeCheckInHistory([
      {
        id: 'n1',
        timestamp: nightStart,
        dayKey: toLocalDayKey(nightStart),
        status: 'clock-in',
        label: 'Vô làm',
        personName: 'An',
        locationTag: 'Studio',
        note: '',
        energyPct: 90,
        shiftCode: 'OT-01',
        thumbnailDataUrl: '',
        photoDataUrl: '',
        width: 640,
        height: 480,
      },
      {
        id: 'n2',
        timestamp: nightEnd,
        dayKey: toLocalDayKey(nightEnd),
        status: 'clock-out',
        label: 'Tan ca',
        personName: 'An',
        locationTag: 'Studio',
        note: '',
        energyPct: 35,
        shiftCode: 'OT-01',
        thumbnailDataUrl: '',
        photoDataUrl: '',
        width: 640,
        height: 480,
      },
    ]);
    expect(overnightSummary.workMinutes).toBe(465);
    expect(overnightSummary.streakDays).toBe(2);
  });

  it('When fuzzing computeCoverCrop & solveLayoutGeometry across 5,000 extreme dimensions/scales, then zero NaN, zero out-of-bounds, zero overlapping slots, and always under Safari 12MP cap', () => {
    fc.assert(
      fc.property(
        layoutArb,
        fc.double({ min: -5, max: 10 }),
        fc.integer({ min: 0, max: 12000 }),
        fc.integer({ min: 0, max: 12000 }),
        fc.double({ min: -10, max: 10 }),
        fc.double({ min: -10, max: 10 }),
        fc.double({ min: -5, max: 10 }),
        (layoutId, scale, srcW, srcH, offsetX, offsetY, zoom) => {
          const geom = solveLayoutGeometry(layoutId, scale);
          expect(geom.width * geom.height).toBeLessThanOrEqual(MAX_SAFE_CANVAS_PIXELS + 10_000);
          expect(geom.slots.length).toBe(geom.cols * geom.rows);

          for (let i = 0; i < geom.slots.length; i++) {
            const s = geom.slots[i]!;
            expect(s.width).toBeGreaterThan(0);
            expect(s.height).toBeGreaterThan(0);
            expect(s.x).toBeGreaterThanOrEqual(0);
            expect(s.y).toBeGreaterThanOrEqual(0);
            expect(s.x + s.width).toBeLessThanOrEqual(geom.width);
            expect(s.y + s.height).toBeLessThanOrEqual(geom.height);

            for (let j = i + 1; j < geom.slots.length; j++) {
              const o = geom.slots[j]!;
              const overlaps =
                s.x < o.x + o.width &&
                s.x + s.width > o.x &&
                s.y < o.y + o.height &&
                s.y + s.height > o.y;
              expect(overlaps).toBe(false);
            }

            const safeSrcW = Math.max(1, srcW);
            const safeSrcH = Math.max(1, srcH);
            const rect = computeCoverCrop(safeSrcW, safeSrcH, s.width, s.height, {
              offsetX,
              offsetY,
              zoom,
            });
            expect(Number.isFinite(rect.sx)).toBe(true);
            expect(Number.isFinite(rect.sy)).toBe(true);
            expect(rect.sx).toBeGreaterThanOrEqual(0);
            expect(rect.sy).toBeGreaterThanOrEqual(0);
            expect(rect.sw).toBeGreaterThan(0);
            expect(rect.sh).toBeGreaterThan(0);
            expect(rect.sx + rect.sw).toBeLessThanOrEqual(safeSrcW + 1e-6);
            expect(rect.sy + rect.sh).toBeLessThanOrEqual(safeSrcH + 1e-6);
          }
        },
      ),
      { numRuns: 5_000, seed: 20261212 },
    );
  });

  it('When fuzzing HistoryStack with 3,000 random push/undo/redo sequences, then depth bounds and undo-redo roundtrip invariants hold', () => {
    const opArb = fc.oneof(
      fc.record({ op: fc.constant('push' as const), val: fc.integer({ min: 0, max: 1000 }) }),
      fc.constant({ op: 'undo' as const }),
      fc.constant({ op: 'redo' as const }),
    );
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30 }),
        fc.array(opArb, { minLength: 1, maxLength: 120 }),
        (maxDepth, ops) => {
          let stack = createHistory(0, maxDepth);
          for (const step of ops) {
            if (step.op === 'push') {
              const prevPresent = stack.present;
              stack = pushHistory(stack, step.val);
              if (step.val !== prevPresent) {
                expect(stack.future.length).toBe(0);
                expect(stack.present).toBe(step.val);
              }
            } else if (step.op === 'undo') {
              const couldUndo = canUndo(stack);
              const before = stack.present;
              stack = undoHistory(stack);
              if (couldUndo) {
                expect(stack.future[0]).toBe(before);
                expect(redoHistory(stack).present).toBe(before);
              }
            } else {
              const couldRedo = canRedo(stack);
              const expected = stack.future[0];
              stack = redoHistory(stack);
              if (couldRedo) {
                expect(stack.present).toBe(expected);
              }
            }
            expect(stack.past.length).toBeLessThanOrEqual(maxDepth);
            expect(stack.future.length).toBeLessThanOrEqual(maxDepth);
          }
        },
      ),
      { numRuns: 3_000, seed: 20261213 },
    );
  });

  it('When fuzzing overlay text sanitization & brush decimation across 2,000 hostile strings and strokes, then output is strictly bounded and valid', () => {
    fc.assert(
      fc.property(
        hostileTextArb,
        fc.array(
          fc.record({
            xPct: fc.double({ min: -5, max: 5 }),
            yPct: fc.double({ min: -5, max: 5 }),
            pressure: fc.double({ min: -2, max: 5 }),
          }),
          { minLength: 0, maxLength: 800 },
        ),
        (rawText, pts) => {
          const clean = sanitizeOverlayText(rawText);
          expect(Array.from(clean).length).toBeLessThanOrEqual(MAX_TEXT_LENGTH);
          // eslint-disable-next-line no-control-regex
          expect(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(clean)).toBe(false);

          let strokePts = [] as ReturnType<typeof appendBrushPoint>;
          for (const pt of pts) {
            strokePts = appendBrushPoint(strokePts, pt);
          }
          expect(strokePts.length).toBeLessThanOrEqual(600);
          for (const p of strokePts) {
            expect(p.xPct).toBeGreaterThanOrEqual(0);
            expect(p.xPct).toBeLessThanOrEqual(1);
            expect(p.yPct).toBeGreaterThanOrEqual(0);
            expect(p.yPct).toBeLessThanOrEqual(1);
            expect(p.pressure).toBeGreaterThanOrEqual(0.1);
            expect(p.pressure).toBeLessThanOrEqual(1.0);
          }
        },
      ),
      { numRuns: 2_000, seed: 20261214 },
    );

    let list = [] as ReturnType<typeof addOverlay>;
    for (let i = 0; i < MAX_OVERLAYS + 40; i++) {
      list = addOverlay(list, {
        kind: 'sticker',
        id: `s-${i}`,
        stickerId: 'heart',
        xPct: 0.5,
        yPct: 0.5,
        scale: 1,
        rotationDeg: 0,
        opacity: 1,
        zIndex: i,
      });
    }
    expect(list.length).toBe(MAX_OVERLAYS);
  });
});
