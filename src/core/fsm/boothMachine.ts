import {
  ALL_CHECKIN_STATUS_IDS,
  ALL_STAMP_STYLES,
  DEFAULT_CHECKIN,
  resolveCheckInDisplayLabel,
  sanitizeCheckInMeta,
} from '@/core/checkin/checkinDomain';
import {
  clamp,
  getTargetShotCount,
  LAYOUT_CATALOG,
} from '@/core/layouts/layoutSolver';
import { MAX_OVERLAYS, sanitizeOverlayItem } from '@/core/overlays/overlayOps';
import type {
  BoothConfig,
  BoothEvent,
  BoothState,
  CapturedPhoto,
  ExportFormat,
  FilterAdjustments,
  FrameConfig,
  LayoutId,
  StudioDocument,
} from '@/core/types';

export type BoothEffect =
  | { type: 'REQUEST_CAMERA_HARDWARE'; requestId: number }
  | { type: 'STOP_CAMERA_HARDWARE' }
  | { type: 'PLAY_SOUND'; sound: 'tick' | 'shutter' | 'complete' | 'error' }
  | { type: 'TRIGGER_CAPTURE_FRAME'; shotIndex: number; retakeSlotIndex: number | null }
  | { type: 'START_EXPORT_JOB'; jobId: number; format: ExportFormat }
  | { type: 'CANCEL_EXPORT_JOB'; jobId: number }
  | { type: 'PERSIST_DRAFT' };

export interface TransitionResult {
  state: BoothState;
  effects: BoothEffect[];
}

export const DEFAULT_FILTER: FilterAdjustments = {
  preset: 'life4cut-vivid',
  intensity: 0.78,
  glow: 0.18,
  skinSmooth: 0.22,
  grain: 0.08,
  brightness: 0,
  contrast: 0.04,
  warmth: 0.02,
  vignette: 0.12,
};

export const DEFAULT_FRAME: FrameConfig = {
  style: 'classic-white',
  customColor: null,
  showDateStamp: true,
  dateStampFormat: 'YYYY.MM.DD',
  caption: 'HARUKI STUDIO',
  showLogoMark: true,
  customOverlayDataUrl: null,
  customOverlayName: null,
};

export const DEFAULT_CONFIG: BoothConfig = {
  layoutId: 'strip-1x4',
  captureMode: 'exact',
  pickBestExtraShots: 2,
  cameraZoom: 1.0,
  viewfinderAspect: '4:3',
  countdownSeconds: 3,
  mirrorPreview: true,
  mirrorExportMode: 'mirror-as-preview',
  ringLight: 'daylight-5600k',
  ringLightIntensity: 0.55,
  shutterFlashEnabled: true,
  soundEnabled: true,
  locale: 'vi',
  theme: 'lightbox',
  highResDpi: 300,
};

export function createInitialStudio(layoutId: LayoutId = 'strip-1x4'): StudioDocument {
  return {
    layoutId,
    selectedSlotIds: [],
    filter: { ...DEFAULT_FILTER },
    frame: { ...DEFAULT_FRAME },
    checkIn: { ...DEFAULT_CHECKIN },
    overlays: [],
    mirrorExportMode: DEFAULT_CONFIG.mirrorExportMode,
  };
}

export function createInitialBoothState(overrides?: Partial<BoothConfig>): BoothState {
  const config: BoothConfig = { ...DEFAULT_CONFIG, ...overrides };
  return {
    fsm: { phase: 'landing' },
    config,
    capturedPool: [],
    studio: createInitialStudio(config.layoutId),
    activeCameraId: null,
    availableCameraCount: 0,
    webglActive: true,
    cameraSwitching: false,
    nextRequestId: 1,
    nextJobId: 1,
    lastError: null,
  };
}

export const MAX_CAPTURED_POOL = 24;

function sanitizeFilter(f: FilterAdjustments): FilterAdjustments {
  return {
    ...f,
    intensity: clamp(f.intensity, 0, 1),
    glow: clamp(f.glow, 0, 1),
    skinSmooth: clamp(f.skinSmooth, 0, 1),
    grain: clamp(f.grain, 0, 1),
    brightness: clamp(f.brightness, -0.3, 0.3),
    contrast: clamp(f.contrast, -0.3, 0.3),
    warmth: clamp(f.warmth, -0.3, 0.3),
    vignette: clamp(f.vignette, 0, 1),
  };
}

function sanitizePhoto(p: CapturedPhoto): CapturedPhoto {
  const safeCrop = {
    offsetX: clamp(p.crop.offsetX, -0.5, 0.5),
    offsetY: clamp(p.crop.offsetY, -0.5, 0.5),
    zoom: clamp(p.crop.zoom, 1.0, 3.0),
  };
  const safeSnap = p.checkInSnapshot
    ? {
        ...p.checkInSnapshot,
        timestamp:
          Number.isFinite(p.checkInSnapshot.timestamp) && p.checkInSnapshot.timestamp > 0
            ? p.checkInSnapshot.timestamp
            : Date.now(),
        energyPct: Math.round(
          clamp(
            Number.isFinite(p.checkInSnapshot.energyPct) ? p.checkInSnapshot.energyPct : 85,
            0,
            100,
          ),
        ),
        label: Array.from(String(p.checkInSnapshot.label ?? '')).slice(0, 36).join(''),
        locationTag: Array.from(String(p.checkInSnapshot.locationTag ?? '')).slice(0, 44).join(''),
      }
    : undefined;
  return {
    ...p,
    crop: safeCrop,
    ...(safeSnap ? { checkInSnapshot: safeSnap } : {}),
  };
}

function sanitizeStudio(studio: StudioDocument, pool: readonly CapturedPhoto[]): StudioDocument {
  const poolIds = new Set(pool.map((p) => p.id));
  const slotCap = LAYOUT_CATALOG[studio.layoutId].slotCount;
  const seen = new Set<string>();
  const validSelected: string[] = [];
  for (const id of studio.selectedSlotIds) {
    if (poolIds.has(id) && !seen.has(id) && validSelected.length < slotCap) {
      seen.add(id);
      validSelected.push(id);
    }
  }
  const safeOverlays = studio.overlays.slice(-MAX_OVERLAYS).map(sanitizeOverlayItem);
  return {
    ...studio,
    selectedSlotIds: validSelected,
    filter: sanitizeFilter(studio.filter),
    frame: {
      ...studio.frame,
      caption: Array.from(studio.frame.caption ?? '').slice(0, 64).join(''),
    },
    checkIn: sanitizeCheckInMeta(studio.checkIn ?? DEFAULT_CHECKIN),
    overlays: safeOverlays,
  };
}

function autoFillSelectedSlots(
  currentSelected: readonly string[],
  pool: readonly CapturedPhoto[],
  slotCap: number,
): string[] {
  const poolIds = new Set(pool.map((p) => p.id));
  const result: string[] = [];
  const seen = new Set<string>();
  for (const id of currentSelected) {
    if (poolIds.has(id) && !seen.has(id) && result.length < slotCap) {
      seen.add(id);
      result.push(id);
    }
  }
  for (const photo of pool) {
    if (result.length >= slotCap) break;
    if (!seen.has(photo.id)) {
      seen.add(photo.id);
      result.push(photo.id);
    }
  }
  return result;
}

function getSourceMode(state: BoothState): 'camera' | 'demo' | 'upload' {
  switch (state.fsm.phase) {
    case 'preview':
    case 'countdown':
    case 'shutter_flash':
    case 'select_shots':
    case 'studio_edit':
    case 'exporting':
    case 'export_done':
      return state.fsm.sourceMode;
    default:
      return 'camera';
  }
}

/**
 * Pure deterministic Finite State Machine reducer for the entire Photobooth + Check-in lifecycle.
 * EVERY (State x Event) combination is explicitly handled without throwing, leaving
 * dangling state, or violating any of the 22 mathematical invariants.
 */
export function boothReducer(state: BoothState, event: BoothEvent): TransitionResult {
  const effects: BoothEffect[] = [];

  switch (event.type) {
    case 'CLEAR_ERROR': {
      return { state: { ...state, lastError: null }, effects };
    }

    case 'WEBGL_STATUS_CHANGED': {
      return { state: { ...state, webglActive: event.active }, effects };
    }

    case 'UPDATE_CONFIG': {
      const nextLayout = event.patch.layoutId ?? state.config.layoutId;
      const nextRingIntensity =
        event.patch.ringLightIntensity !== undefined
          ? clamp(event.patch.ringLightIntensity, 0.2, 1.0)
          : state.config.ringLightIntensity;
      const nextCameraZoom =
        event.patch.cameraZoom !== undefined
          ? clamp(event.patch.cameraZoom, 0.5, 2.5)
          : (state.config.cameraZoom ?? 1.0);

      const nextConfig: BoothConfig = {
        ...state.config,
        ...event.patch,
        ringLightIntensity: nextRingIntensity,
        cameraZoom: nextCameraZoom,
      };

      const layoutLocked =
        state.fsm.phase === 'countdown' ||
        state.fsm.phase === 'shutter_flash' ||
        state.fsm.phase === 'exporting';
      const effectiveLayout = layoutLocked ? state.config.layoutId : nextLayout;
      nextConfig.layoutId = effectiveLayout;

      const slotCap = LAYOUT_CATALOG[effectiveLayout].slotCount;
      const nextSelected =
        effectiveLayout !== state.studio.layoutId
          ? autoFillSelectedSlots(state.studio.selectedSlotIds, state.capturedPool, slotCap)
          : state.studio.selectedSlotIds;

      const nextStudio = sanitizeStudio(
        {
          ...state.studio,
          layoutId: effectiveLayout,
          selectedSlotIds: nextSelected,
          mirrorExportMode: nextConfig.mirrorExportMode,
          frame: {
            ...state.studio.frame,
            ...(event.patch.viewfinderAspect !== undefined
              ? { slotAspect: event.patch.viewfinderAspect }
              : {}),
          },
        },
        state.capturedPool,
      );

      return {
        state: {
          ...state,
          config: nextConfig,
          studio: nextStudio,
        },
        effects,
      };
    }

    case 'UPDATE_CHECKIN': {
      if (state.fsm.phase === 'exporting') {
        return { state, effects };
      }
      const nextCheckIn = sanitizeCheckInMeta({
        ...state.studio.checkIn,
        ...event.patch,
      });
      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: {
          ...state,
          studio: sanitizeStudio(
            { ...state.studio, checkIn: nextCheckIn },
            state.capturedPool,
          ),
        },
        effects,
      };
    }

    case 'ENTER_BOOTH': {
      if (state.fsm.phase !== 'landing') {
        return { state, effects };
      }
      const reqId = state.nextRequestId;
      effects.push({ type: 'REQUEST_CAMERA_HARDWARE', requestId: reqId });
      return {
        state: {
          ...state,
          fsm: { phase: 'camera_requesting', requestId: reqId },
          nextRequestId: reqId + 1,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'RETURN_LANDING': {
      if (state.fsm.phase === 'exporting') {
        effects.push({ type: 'CANCEL_EXPORT_JOB', jobId: state.fsm.jobId });
      }
      effects.push({ type: 'STOP_CAMERA_HARDWARE' });
      return {
        state: {
          ...state,
          fsm: { phase: 'landing' },
          activeCameraId: null,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'REQUEST_CAMERA': {
      if (
        state.fsm.phase !== 'landing' &&
        state.fsm.phase !== 'camera_error' &&
        state.fsm.phase !== 'preview'
      ) {
        return { state, effects };
      }
      const reqId = state.nextRequestId;
      effects.push({ type: 'REQUEST_CAMERA_HARDWARE', requestId: reqId });
      return {
        state: {
          ...state,
          fsm: { phase: 'camera_requesting', requestId: reqId },
          nextRequestId: reqId + 1,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'CAMERA_READY': {
      if (
        state.fsm.phase !== 'camera_requesting' ||
        state.fsm.requestId !== event.requestId
      ) {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: { phase: 'preview', sourceMode: 'camera' },
          activeCameraId: event.deviceId,
          availableCameraCount: Math.max(0, event.deviceCount),
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'CAMERA_FAILED': {
      if (
        state.fsm.phase !== 'camera_requesting' ||
        state.fsm.requestId !== event.requestId
      ) {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: {
            phase: 'camera_error',
            error: event.error,
            message: event.message,
          },
          activeCameraId: null,
          cameraSwitching: false,
          lastError: event.message,
        },
        effects,
      };
    }

    case 'CAMERA_LOST': {
      if (
        (state.fsm.phase === 'preview' ||
          state.fsm.phase === 'countdown' ||
          state.fsm.phase === 'shutter_flash') &&
        state.fsm.sourceMode === 'camera'
      ) {
        effects.push({ type: 'STOP_CAMERA_HARDWARE' });
        effects.push({ type: 'PLAY_SOUND', sound: 'error' });
        return {
          state: {
            ...state,
            fsm: {
              phase: 'camera_error',
              error: event.reason,
              message: event.message,
            },
            activeCameraId: null,
            cameraSwitching: false,
            lastError: event.message,
          },
          effects,
        };
      }
      return { state, effects };
    }

    case 'SWITCH_CAMERA_START': {
      if (
        state.fsm.phase !== 'preview' ||
        state.fsm.sourceMode !== 'camera' ||
        state.cameraSwitching
      ) {
        return { state, effects };
      }
      return {
        state: { ...state, cameraSwitching: true, lastError: null },
        effects,
      };
    }

    case 'SWITCH_CAMERA_DONE': {
      if (!state.cameraSwitching) return { state, effects };
      if (!event.ok) {
        return {
          state: {
            ...state,
            cameraSwitching: false,
            lastError: event.message ?? 'Không thể chuyển camera',
          },
          effects,
        };
      }
      return {
        state: {
          ...state,
          activeCameraId: event.deviceId,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'ACTIVATE_DEMO_MODE': {
      if (
        state.fsm.phase === 'countdown' ||
        state.fsm.phase === 'shutter_flash' ||
        state.fsm.phase === 'exporting'
      ) {
        return { state, effects };
      }
      effects.push({ type: 'STOP_CAMERA_HARDWARE' });
      return {
        state: {
          ...state,
          fsm: { phase: 'preview', sourceMode: 'demo' },
          activeCameraId: null,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'ACTIVATE_UPLOAD_MODE': {
      if (
        state.fsm.phase === 'countdown' ||
        state.fsm.phase === 'shutter_flash' ||
        state.fsm.phase === 'exporting'
      ) {
        return { state, effects };
      }
      effects.push({ type: 'STOP_CAMERA_HARDWARE' });
      return {
        state: {
          ...state,
          fsm: { phase: 'preview', sourceMode: 'upload' },
          activeCameraId: null,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'START_CAPTURE_SESSION': {
      if (state.fsm.phase !== 'preview' || state.cameraSwitching) {
        return { state, effects };
      }
      if (state.fsm.sourceMode === 'upload') {
        return { state, effects };
      }
      const targetShots = getTargetShotCount(
        state.config.layoutId,
        state.config.captureMode,
        state.config.pickBestExtraShots ?? 2,
      );
      const totalSeconds = state.config.countdownSeconds;

      const freshStudio = sanitizeStudio(
        {
          ...state.studio,
          layoutId: state.config.layoutId,
          selectedSlotIds: [],
          frame: {
            ...state.studio.frame,
            slotAspect: state.config.viewfinderAspect ?? state.studio.frame.slotAspect,
          },
        },
        [],
      );

      if (totalSeconds === 0) {
        effects.push({ type: 'PLAY_SOUND', sound: 'shutter' });
        effects.push({ type: 'TRIGGER_CAPTURE_FRAME', shotIndex: 0, retakeSlotIndex: null });
        return {
          state: {
            ...state,
            capturedPool: [],
            studio: freshStudio,
            cameraSwitching: false,
            fsm: {
              phase: 'shutter_flash',
              sourceMode: state.fsm.sourceMode,
              shotIndex: 0,
              targetShots,
              retakeSlotIndex: null,
            },
            lastError: null,
          },
          effects,
        };
      }

      effects.push({ type: 'PLAY_SOUND', sound: 'tick' });
      return {
        state: {
          ...state,
          capturedPool: [],
          studio: freshStudio,
          cameraSwitching: false,
          fsm: {
            phase: 'countdown',
            sourceMode: state.fsm.sourceMode,
            secondsRemaining: totalSeconds,
            totalSeconds,
            shotIndex: 0,
            targetShots,
            retakeSlotIndex: null,
            pausedByHiddenTab: false,
          },
          lastError: null,
        },
        effects,
      };
    }

    case 'START_RETAKE_SLOT': {
      if (
        state.fsm.phase !== 'select_shots' &&
        state.fsm.phase !== 'studio_edit'
      ) {
        return { state, effects };
      }
      const sourceMode = state.fsm.sourceMode;
      if (sourceMode === 'upload') {
        return { state, effects };
      }
      const slotCap = LAYOUT_CATALOG[state.studio.layoutId].slotCount;
      if (
        !Number.isInteger(event.slotIndex) ||
        event.slotIndex < 0 ||
        event.slotIndex >= slotCap
      ) {
        return { state, effects };
      }

      const totalSeconds = state.config.countdownSeconds;
      if (totalSeconds === 0) {
        effects.push({ type: 'PLAY_SOUND', sound: 'shutter' });
        effects.push({
          type: 'TRIGGER_CAPTURE_FRAME',
          shotIndex: event.slotIndex,
          retakeSlotIndex: event.slotIndex,
        });
        return {
          state: {
            ...state,
            cameraSwitching: false,
            fsm: {
              phase: 'shutter_flash',
              sourceMode,
              shotIndex: event.slotIndex,
              targetShots: 1,
              retakeSlotIndex: event.slotIndex,
            },
          },
          effects,
        };
      }

      effects.push({ type: 'PLAY_SOUND', sound: 'tick' });
      return {
        state: {
          ...state,
          cameraSwitching: false,
          fsm: {
            phase: 'countdown',
            sourceMode,
            secondsRemaining: totalSeconds,
            totalSeconds,
            shotIndex: event.slotIndex,
            targetShots: 1,
            retakeSlotIndex: event.slotIndex,
            pausedByHiddenTab: false,
          },
        },
        effects,
      };
    }

    case 'TAB_VISIBILITY_CHANGED': {
      if (state.fsm.phase !== 'countdown') {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: {
            ...state.fsm,
            pausedByHiddenTab: event.hidden,
          },
        },
        effects,
      };
    }

    case 'COUNTDOWN_TICK': {
      if (state.fsm.phase !== 'countdown' || state.fsm.pausedByHiddenTab) {
        return { state, effects };
      }
      if (state.fsm.secondsRemaining > 1) {
        effects.push({ type: 'PLAY_SOUND', sound: 'tick' });
        return {
          state: {
            ...state,
            fsm: {
              ...state.fsm,
              secondsRemaining: state.fsm.secondsRemaining - 1,
            },
          },
          effects,
        };
      }
      effects.push({ type: 'PLAY_SOUND', sound: 'shutter' });
      effects.push({
        type: 'TRIGGER_CAPTURE_FRAME',
        shotIndex: state.fsm.shotIndex,
        retakeSlotIndex: state.fsm.retakeSlotIndex,
      });
      return {
        state: {
          ...state,
          fsm: {
            phase: 'shutter_flash',
            sourceMode: state.fsm.sourceMode,
            shotIndex: state.fsm.shotIndex,
            targetShots: state.fsm.targetShots,
            retakeSlotIndex: state.fsm.retakeSlotIndex,
          },
        },
        effects,
      };
    }

    case 'CANCEL_CAPTURE': {
      if (state.fsm.phase !== 'countdown' && state.fsm.phase !== 'shutter_flash') {
        return { state, effects };
      }
      const sourceMode = state.fsm.sourceMode;
      if (state.fsm.retakeSlotIndex !== null && state.capturedPool.length > 0) {
        return {
          state: {
            ...state,
            fsm: { phase: 'studio_edit', sourceMode },
          },
          effects,
        };
      }
      return {
        state: {
          ...state,
          fsm: { phase: 'preview', sourceMode },
        },
        effects,
      };
    }

    case 'SHUTTER_COMPLETE': {
      if (state.fsm.phase !== 'shutter_flash') {
        return { state, effects };
      }
      const { sourceMode, shotIndex, targetShots, retakeSlotIndex } = state.fsm;
      const slotCap = LAYOUT_CATALOG[state.studio.layoutId].slotCount;

      // Stamp check-in snapshot onto captured photo automatically if Check-in mode is enabled
      const stampedPhoto = sanitizePhoto(
        state.studio.checkIn.enabled && !event.photo.checkInSnapshot
          ? {
              ...event.photo,
              checkInSnapshot: {
                status: state.studio.checkIn.status,
                label: resolveCheckInDisplayLabel(state.studio.checkIn, state.config.locale),
                timestamp: event.photo.capturedAt,
                locationTag: state.studio.checkIn.locationTag,
                energyPct: state.studio.checkIn.energyPct,
              },
            }
          : event.photo,
      );

      if (retakeSlotIndex !== null) {
        const nextPool = [...state.capturedPool, stampedPhoto].slice(-MAX_CAPTURED_POOL);
        const nextSelected = [...state.studio.selectedSlotIds];
        if (retakeSlotIndex < nextSelected.length) {
          nextSelected[retakeSlotIndex] = stampedPhoto.id;
        } else if (nextSelected.length < slotCap) {
          nextSelected.push(stampedPhoto.id);
        }
        effects.push({ type: 'PLAY_SOUND', sound: 'complete' });
        effects.push({ type: 'PERSIST_DRAFT' });
        return {
          state: {
            ...state,
            capturedPool: nextPool,
            studio: sanitizeStudio(
              { ...state.studio, selectedSlotIds: nextSelected },
              nextPool,
            ),
            fsm: { phase: 'studio_edit', sourceMode },
          },
          effects,
        };
      }

      const nextPool = [...state.capturedPool, stampedPhoto].slice(-MAX_CAPTURED_POOL);
      const nextShotIndex = shotIndex + 1;

      if (nextShotIndex < targetShots) {
        const totalSeconds = state.config.countdownSeconds;
        if (totalSeconds === 0) {
          effects.push({ type: 'PLAY_SOUND', sound: 'shutter' });
          effects.push({
            type: 'TRIGGER_CAPTURE_FRAME',
            shotIndex: nextShotIndex,
            retakeSlotIndex: null,
          });
          return {
            state: {
              ...state,
              capturedPool: nextPool,
              fsm: {
                phase: 'shutter_flash',
                sourceMode,
                shotIndex: nextShotIndex,
                targetShots,
                retakeSlotIndex: null,
              },
            },
            effects,
          };
        }
        effects.push({ type: 'PLAY_SOUND', sound: 'tick' });
        return {
          state: {
            ...state,
            capturedPool: nextPool,
            fsm: {
              phase: 'countdown',
              sourceMode,
              secondsRemaining: totalSeconds,
              totalSeconds,
              shotIndex: nextShotIndex,
              targetShots,
              retakeSlotIndex: null,
              pausedByHiddenTab: false,
            },
          },
          effects,
        };
      }

      const autoSelected = autoFillSelectedSlots([], nextPool, slotCap);
      const nextStudio = sanitizeStudio(
        { ...state.studio, selectedSlotIds: autoSelected },
        nextPool,
      );
      effects.push({ type: 'PLAY_SOUND', sound: 'complete' });
      effects.push({ type: 'PERSIST_DRAFT' });

      const nextPhase =
        state.config.captureMode === 'pick-best' && nextPool.length > slotCap
          ? ({ phase: 'select_shots', sourceMode } as const)
          : ({ phase: 'studio_edit', sourceMode } as const);

      return {
        state: {
          ...state,
          capturedPool: nextPool,
          studio: nextStudio,
          fsm: nextPhase,
        },
        effects,
      };
    }

    case 'ADD_UPLOADED_PHOTOS': {
      if (
        event.photos.length === 0 ||
        state.fsm.phase === 'countdown' ||
        state.fsm.phase === 'shutter_flash' ||
        state.fsm.phase === 'exporting'
      ) {
        return { state, effects };
      }
      const safeIncoming = event.photos.map(sanitizePhoto);
      const nextPool = [...state.capturedPool, ...safeIncoming].slice(-MAX_CAPTURED_POOL);
      const slotCap = LAYOUT_CATALOG[state.studio.layoutId].slotCount;
      const nextSelected = autoFillSelectedSlots(
        state.studio.selectedSlotIds,
        nextPool,
        slotCap,
      );
      const sourceMode =
        state.fsm.phase === 'landing' ||
        state.fsm.phase === 'camera_error' ||
        state.fsm.phase === 'camera_requesting'
          ? 'upload'
          : getSourceMode(state);

      if (
        state.fsm.phase === 'landing' ||
        state.fsm.phase === 'camera_error' ||
        state.fsm.phase === 'camera_requesting'
      ) {
        effects.push({ type: 'STOP_CAMERA_HARDWARE' });
      }
      effects.push({ type: 'PERSIST_DRAFT' });

      const nextPhase =
        nextPool.length > slotCap && state.fsm.phase !== 'studio_edit'
          ? ({ phase: 'select_shots', sourceMode } as const)
          : nextSelected.length >= slotCap || state.fsm.phase === 'studio_edit'
            ? ({ phase: 'studio_edit', sourceMode } as const)
            : ({ phase: 'preview', sourceMode } as const);

      const leavingPreview = nextPhase.phase !== 'preview';
      return {
        state: {
          ...state,
          capturedPool: nextPool,
          studio: sanitizeStudio(
            { ...state.studio, selectedSlotIds: nextSelected },
            nextPool,
          ),
          fsm: nextPhase,
          // FIX caught by fast-check fuzz #594: clear cameraSwitching whenever leaving preview or entering upload!
          cameraSwitching: leavingPreview || sourceMode !== 'camera' ? false : state.cameraSwitching,
          activeCameraId: sourceMode !== 'camera' ? null : state.activeCameraId,
          lastError: null,
        },
        effects,
      };
    }

    case 'REMOVE_UPLOADED_PHOTO': {
      if (state.fsm.phase !== 'preview' || state.fsm.sourceMode !== 'upload') {
        return { state, effects };
      }
      const nextPool = state.capturedPool.filter((p) => p.id !== event.photoId);
      const slotCap = LAYOUT_CATALOG[state.studio.layoutId].slotCount;
      const nextSelected = autoFillSelectedSlots(
        state.studio.selectedSlotIds.filter((id) => id !== event.photoId),
        nextPool,
        slotCap,
      );
      return {
        state: {
          ...state,
          capturedPool: nextPool,
          studio: sanitizeStudio({ ...state.studio, selectedSlotIds: nextSelected }, nextPool),
        },
        effects,
      };
    }

    case 'ENTER_STUDIO_FROM_UPLOAD': {
      if (state.fsm.phase !== 'preview' || state.capturedPool.length === 0) {
        return { state, effects };
      }
      const poolLen = state.capturedPool.length;
      const currentCap = LAYOUT_CATALOG[state.config.layoutId].slotCount;
      // If user uploaded 1–3 photos while on a 4-shot layout, adapt cleanly so Studio opens with ZERO empty slots!
      const targetLayout: LayoutId =
        poolLen >= currentCap
          ? state.config.layoutId
          : poolLen === 1
            ? 'polaroid-1x1'
            : poolLen === 2
              ? 'duo-1x2'
              : poolLen === 3
                ? 'strip-1x3'
                : 'strip-1x4';
      const slotCap = LAYOUT_CATALOG[targetLayout].slotCount;
      const selected = autoFillSelectedSlots(state.studio.selectedSlotIds, state.capturedPool, slotCap);
      effects.push({ type: 'PLAY_SOUND', sound: 'complete' });
      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: {
          ...state,
          config: { ...state.config, layoutId: targetLayout },
          studio: sanitizeStudio(
            { ...state.studio, layoutId: targetLayout, selectedSlotIds: selected },
            state.capturedPool,
          ),
          fsm: { phase: 'studio_edit', sourceMode: 'upload' },
          cameraSwitching: false,
          activeCameraId: null,
          lastError: null,
        },
        effects,
      };
    }

    case 'LOAD_DAY_IN_LIFE_PHOTOS': {
      if (
        event.photos.length === 0 ||
        state.fsm.phase === 'countdown' ||
        state.fsm.phase === 'shutter_flash' ||
        state.fsm.phase === 'exporting'
      ) {
        return { state, effects };
      }
      const targetLayout: LayoutId =
        event.layoutId ??
        (event.photos.length === 1
          ? 'polaroid-1x1'
          : event.photos.length === 2
            ? 'duo-1x2'
            : event.photos.length === 3
              ? 'strip-1x3'
              : 'strip-1x4');

      const safePhotos = event.photos.slice(0, MAX_CAPTURED_POOL).map(sanitizePhoto);
      const slotCap = LAYOUT_CATALOG[targetLayout].slotCount;
      const selected = autoFillSelectedSlots([], safePhotos, slotCap);
      const sourceMode =
        state.fsm.phase === 'landing' ||
        state.fsm.phase === 'camera_error' ||
        state.fsm.phase === 'camera_requesting'
          ? 'upload'
          : getSourceMode(state);

      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: {
          ...state,
          config: { ...state.config, layoutId: targetLayout },
          capturedPool: safePhotos,
          studio: sanitizeStudio(
            {
              ...state.studio,
              layoutId: targetLayout,
              selectedSlotIds: selected,
              checkIn: { ...state.studio.checkIn, enabled: true },
            },
            safePhotos,
          ),
          fsm: { phase: 'studio_edit', sourceMode },
          cameraSwitching: false,
          activeCameraId: sourceMode !== 'camera' ? null : state.activeCameraId,
          lastError: null,
        },
        effects,
      };
    }

    case 'TOGGLE_SELECT_PHOTO': {
      if (state.fsm.phase !== 'select_shots' && state.fsm.phase !== 'studio_edit') {
        return { state, effects };
      }
      const existsInPool = state.capturedPool.some((p) => p.id === event.photoId);
      if (!existsInPool) return { state, effects };

      const slotCap = LAYOUT_CATALOG[state.studio.layoutId].slotCount;
      const idx = state.studio.selectedSlotIds.indexOf(event.photoId);
      let nextSelected: string[];
      if (idx >= 0) {
        nextSelected = [
          ...state.studio.selectedSlotIds.slice(0, idx),
          ...state.studio.selectedSlotIds.slice(idx + 1),
        ];
      } else if (state.studio.selectedSlotIds.length < slotCap) {
        nextSelected = [...state.studio.selectedSlotIds, event.photoId];
      } else {
        return { state, effects };
      }

      return {
        state: {
          ...state,
          studio: sanitizeStudio(
            { ...state.studio, selectedSlotIds: nextSelected },
            state.capturedPool,
          ),
        },
        effects,
      };
    }

    case 'REORDER_SELECTED_SLOTS': {
      if (state.fsm.phase !== 'select_shots' && state.fsm.phase !== 'studio_edit') {
        return { state, effects };
      }
      const list = [...state.studio.selectedSlotIds];
      if (
        !Number.isInteger(event.fromIndex) ||
        !Number.isInteger(event.toIndex) ||
        event.fromIndex < 0 ||
        event.toIndex < 0 ||
        event.fromIndex >= list.length ||
        event.toIndex >= list.length ||
        event.fromIndex === event.toIndex
      ) {
        return { state, effects };
      }
      const [moved] = list.splice(event.fromIndex, 1);
      list.splice(event.toIndex, 0, moved!);
      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: {
          ...state,
          studio: sanitizeStudio({ ...state.studio, selectedSlotIds: list }, state.capturedPool),
        },
        effects,
      };
    }

    case 'CONFIRM_SELECTION': {
      if (state.fsm.phase !== 'select_shots') {
        return { state, effects };
      }
      if (state.studio.selectedSlotIds.length === 0) {
        return {
          state: {
            ...state,
            lastError:
              state.config.locale === 'vi'
                ? 'Hãy chọn ít nhất 1 ảnh để tiếp tục.'
                : 'Select at least 1 photo to continue.',
          },
          effects,
        };
      }
      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: {
          ...state,
          fsm: { phase: 'studio_edit', sourceMode: state.fsm.sourceMode },
          lastError: null,
        },
        effects,
      };
    }

    case 'BACK_TO_SELECT': {
      if (state.fsm.phase !== 'studio_edit' || state.capturedPool.length === 0) {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: { phase: 'select_shots', sourceMode: state.fsm.sourceMode },
        },
        effects,
      };
    }

    case 'BACK_TO_PREVIEW': {
      if (
        state.fsm.phase !== 'select_shots' &&
        state.fsm.phase !== 'studio_edit' &&
        state.fsm.phase !== 'export_done'
      ) {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: { phase: 'preview', sourceMode: state.fsm.sourceMode },
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }

    case 'UPDATE_STUDIO': {
      if (state.fsm.phase !== 'studio_edit' && state.fsm.phase !== 'preview') {
        return { state, effects };
      }
      const nextStudio = sanitizeStudio(event.studio, state.capturedPool);
      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: {
          ...state,
          config: {
            ...state.config,
            layoutId: nextStudio.layoutId,
            mirrorExportMode: nextStudio.mirrorExportMode,
          },
          studio: nextStudio,
        },
        effects,
      };
    }

    case 'UPDATE_PHOTO_CROP': {
      const exists = state.capturedPool.some((p) => p.id === event.photoId);
      if (!exists) return { state, effects };
      const nextPool = state.capturedPool.map((p) => {
        if (p.id !== event.photoId) return p;
        return {
          ...p,
          crop: {
            offsetX: clamp(event.crop.offsetX ?? p.crop.offsetX, -0.5, 0.5),
            offsetY: clamp(event.crop.offsetY ?? p.crop.offsetY, -0.5, 0.5),
            zoom: clamp(event.crop.zoom ?? p.crop.zoom, 1.0, 3.0),
          },
        };
      });
      effects.push({ type: 'PERSIST_DRAFT' });
      return {
        state: { ...state, capturedPool: nextPool },
        effects,
      };
    }

    case 'START_EXPORT': {
      if (
        state.fsm.phase !== 'studio_edit' &&
        state.fsm.phase !== 'export_done'
      ) {
        return { state, effects };
      }
      if (state.studio.selectedSlotIds.length === 0) {
        return {
          state: {
            ...state,
            lastError:
              state.config.locale === 'vi'
                ? 'Chưa có ảnh nào trong khung để xuất.'
                : 'No photos in strip to export.',
          },
          effects,
        };
      }
      const jobId = state.nextJobId;
      effects.push({ type: 'START_EXPORT_JOB', jobId, format: event.format });
      return {
        state: {
          ...state,
          fsm: {
            phase: 'exporting',
            sourceMode: state.fsm.sourceMode,
            format: event.format,
            progressPct: 0,
            jobId,
          },
          nextJobId: jobId + 1,
          lastError: null,
        },
        effects,
      };
    }

    case 'EXPORT_PROGRESS': {
      if (state.fsm.phase !== 'exporting' || state.fsm.jobId !== event.jobId) {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: {
            ...state.fsm,
            progressPct: clamp(Math.round(event.progressPct), 0, 100),
          },
        },
        effects,
      };
    }

    case 'EXPORT_SUCCESS': {
      if (state.fsm.phase !== 'exporting' || state.fsm.jobId !== event.jobId) {
        return { state, effects };
      }
      effects.push({ type: 'PLAY_SOUND', sound: 'complete' });
      return {
        state: {
          ...state,
          fsm: {
            phase: 'export_done',
            sourceMode: state.fsm.sourceMode,
            format: state.fsm.format,
            fileName: event.fileName,
            byteSize: Math.max(0, event.byteSize),
            width: Math.max(1, event.width),
            height: Math.max(1, event.height),
            previewUrl: event.previewUrl,
            mimeType: event.mimeType,
            isInAppBrowserFallback: event.isInAppBrowserFallback,
          },
          lastError: null,
        },
        effects,
      };
    }

    case 'EXPORT_FAILED': {
      if (state.fsm.phase !== 'exporting' || state.fsm.jobId !== event.jobId) {
        return { state, effects };
      }
      effects.push({ type: 'PLAY_SOUND', sound: 'error' });
      return {
        state: {
          ...state,
          fsm: { phase: 'studio_edit', sourceMode: state.fsm.sourceMode },
          lastError: event.message,
        },
        effects,
      };
    }

    case 'CANCEL_EXPORT': {
      if (state.fsm.phase !== 'exporting') {
        return { state, effects };
      }
      effects.push({ type: 'CANCEL_EXPORT_JOB', jobId: state.fsm.jobId });
      return {
        state: {
          ...state,
          fsm: { phase: 'studio_edit', sourceMode: state.fsm.sourceMode },
        },
        effects,
      };
    }

    case 'CLOSE_EXPORT_DONE': {
      if (state.fsm.phase !== 'export_done') {
        return { state, effects };
      }
      return {
        state: {
          ...state,
          fsm: { phase: 'studio_edit', sourceMode: state.fsm.sourceMode },
        },
        effects,
      };
    }

    case 'RESET_SESSION': {
      if (state.fsm.phase === 'exporting') {
        effects.push({ type: 'CANCEL_EXPORT_JOB', jobId: state.fsm.jobId });
      }
      const sourceMode = getSourceMode(state);
      const nextPhase =
        state.fsm.phase === 'landing' ||
        state.fsm.phase === 'camera_error' ||
        state.fsm.phase === 'camera_requesting'
          ? state.fsm
          : ({ phase: 'preview', sourceMode } as const);

      return {
        state: {
          ...state,
          capturedPool: [],
          studio: {
            ...createInitialStudio(state.config.layoutId),
            checkIn: state.studio.checkIn, // Preserve user's active Check-in preferences across retakes!
          },
          fsm: nextPhase,
          cameraSwitching: false,
          lastError: null,
        },
        effects,
      };
    }
  }
}

/**
 * 22 Mathematical Invariants checked after EVERY state transition in FSM Matrix & Stateful Fuzzing.
 * Returns an array of violation strings (must ALWAYS be empty []).
 */
export function verifyBoothInvariants(state: BoothState): string[] {
  const violations: string[] = [];
  const slotCap = LAYOUT_CATALOG[state.studio.layoutId].slotCount;
  const poolIds = new Set(state.capturedPool.map((p) => p.id));

  if (state.capturedPool.length > MAX_CAPTURED_POOL) {
    violations.push(`I1: capturedPool length ${state.capturedPool.length} > ${MAX_CAPTURED_POOL}`);
  }
  if (state.studio.selectedSlotIds.length > slotCap) {
    violations.push(`I2: selectedSlotIds ${state.studio.selectedSlotIds.length} > slotCap ${slotCap}`);
  }
  if (new Set(state.studio.selectedSlotIds).size !== state.studio.selectedSlotIds.length) {
    violations.push('I3: duplicate IDs in selectedSlotIds');
  }
  for (const id of state.studio.selectedSlotIds) {
    if (!poolIds.has(id)) {
      violations.push(`I4: dangling selectedSlotId ${id}`);
    }
  }
  if (state.studio.overlays.length > MAX_OVERLAYS) {
    violations.push(`I5: overlays length ${state.studio.overlays.length} > ${MAX_OVERLAYS}`);
  }
  for (const item of state.studio.overlays) {
    if (item.kind === 'sticker' || item.kind === 'text') {
      if (item.xPct < 0.02 || item.xPct > 0.98 || item.yPct < 0.02 || item.yPct > 0.98) {
        violations.push(`I6a: overlay ${item.id} out of bounds (${item.xPct}, ${item.yPct})`);
      }
      if (item.scale < 0.25 || item.scale > 3.0) {
        violations.push(`I6b: overlay ${item.id} invalid scale ${item.scale}`);
      }
      if (item.rotationDeg < -180 || item.rotationDeg > 180) {
        violations.push(`I6c: overlay ${item.id} unnormalized rotation ${item.rotationDeg}`);
      }
    } else {
      if (item.points.length === 0) {
        violations.push(`I6d: empty brush stroke ${item.id}`);
      }
      for (const pt of item.points) {
        if (pt.xPct < 0 || pt.xPct > 1 || pt.yPct < 0 || pt.yPct > 1) {
          violations.push(`I6e: brush point out of bounds in ${item.id}`);
        }
      }
    }
  }

  const f = state.studio.filter;
  const bounded01 = [f.intensity, f.glow, f.skinSmooth, f.grain, f.vignette];
  if (bounded01.some((v) => !Number.isFinite(v) || v < 0 || v > 1)) {
    violations.push('I7a: filter [0,1] parameter out of bounds');
  }
  const boundedSigned = [f.brightness, f.contrast, f.warmth];
  if (boundedSigned.some((v) => !Number.isFinite(v) || v < -0.3 || v > 0.3)) {
    violations.push('I7b: filter [-0.3,0.3] parameter out of bounds');
  }
  if (
    !Number.isFinite(state.config.ringLightIntensity) ||
    state.config.ringLightIntensity < 0.2 ||
    state.config.ringLightIntensity > 1.0
  ) {
    violations.push(`I8: ringLightIntensity out of bounds ${state.config.ringLightIntensity}`);
  }
  for (const photo of state.capturedPool) {
    if (
      photo.crop.zoom < 1 ||
      photo.crop.zoom > 3 ||
      photo.crop.offsetX < -0.5 ||
      photo.crop.offsetX > 0.5 ||
      photo.crop.offsetY < -0.5 ||
      photo.crop.offsetY > 0.5
    ) {
      violations.push(`I9: invalid crop on photo ${photo.id}`);
    }
  }
  if (state.fsm.phase === 'countdown') {
    if (state.fsm.secondsRemaining < 1 || state.fsm.secondsRemaining > state.fsm.totalSeconds) {
      violations.push(
        `I10a: invalid secondsRemaining ${state.fsm.secondsRemaining}/${state.fsm.totalSeconds}`,
      );
    }
    if (state.fsm.retakeSlotIndex === null && state.fsm.shotIndex >= state.fsm.targetShots) {
      violations.push(`I10b: shotIndex ${state.fsm.shotIndex} >= targetShots ${state.fsm.targetShots}`);
    }
    if (state.fsm.sourceMode === 'upload') {
      violations.push('I10c: countdown cannot run in upload mode');
    }
  }
  if (state.fsm.phase === 'shutter_flash' && state.fsm.sourceMode === 'upload') {
    violations.push('I11: shutter_flash cannot run in upload mode');
  }
  if (state.fsm.phase === 'exporting') {
    if (state.fsm.progressPct < 0 || state.fsm.progressPct > 100) {
      violations.push(`I12a: invalid progressPct ${state.fsm.progressPct}`);
    }
    if (state.studio.selectedSlotIds.length === 0) {
      violations.push('I12b: exporting with 0 selected photos');
    }
  }
  if (state.fsm.phase === 'export_done' && (state.fsm.width < 1 || state.fsm.height < 1)) {
    violations.push('I13: invalid export_done dimensions');
  }
  if (state.nextRequestId < 1 || state.nextJobId < 1) {
    violations.push('I14: monotonic IDs corrupted');
  }
  if (state.config.layoutId !== state.studio.layoutId) {
    violations.push(
      `I15: config.layoutId (${state.config.layoutId}) !== studio.layoutId (${state.studio.layoutId})`,
    );
  }
  if (
    state.cameraSwitching &&
    (state.fsm.phase !== 'preview' || state.fsm.sourceMode !== 'camera')
  ) {
    violations.push(`I16: cameraSwitching true during phase ${state.fsm.phase}`);
  }
  if (
    (state.fsm.phase === 'camera_error' ||
      ((state.fsm.phase === 'preview' || state.fsm.phase === 'studio_edit') &&
        state.fsm.sourceMode !== 'camera')) &&
    state.activeCameraId !== null
  ) {
    violations.push('I17: activeCameraId leaked outside camera mode');
  }
  if (Array.from(state.studio.frame.caption).length > 64) {
    violations.push('I18: frame caption exceeds 64 code points');
  }

  // I19–I22: Check-in Time-Card Domain Invariants
  const ci = state.studio.checkIn;
  if (!Number.isInteger(ci.energyPct) || ci.energyPct < 0 || ci.energyPct > 100) {
    violations.push(`I19: invalid checkIn.energyPct ${ci.energyPct}`);
  }
  if (!ALL_CHECKIN_STATUS_IDS.includes(ci.status) || !ALL_STAMP_STYLES.includes(ci.stampStyle)) {
    violations.push('I20: invalid checkIn status or stampStyle');
  }
  if (
    Array.from(ci.customLabel).length > 32 ||
    Array.from(ci.personName).length > 36 ||
    Array.from(ci.locationTag).length > 44 ||
    Array.from(ci.note).length > 64 ||
    Array.from(ci.shiftCode).length < 1 ||
    Array.from(ci.shiftCode).length > 16
  ) {
    violations.push('I21: checkIn text fields out of bounds');
  }
  for (const photo of state.capturedPool) {
    if (photo.checkInSnapshot) {
      if (
        !Number.isFinite(photo.checkInSnapshot.timestamp) ||
        photo.checkInSnapshot.timestamp <= 0 ||
        photo.checkInSnapshot.energyPct < 0 ||
        photo.checkInSnapshot.energyPct > 100
      ) {
        violations.push(`I22: invalid checkInSnapshot on photo ${photo.id}`);
      }
    }
  }

  return violations;
}
