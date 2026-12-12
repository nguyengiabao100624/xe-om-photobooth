import { create } from 'zustand';
import {
  getDefaultDonateProfile,
  type DonateBankProfile,
} from '@/config/donateConfig';
import {
  resolveCheckInDisplayLabel,
  toLocalDayKey,
} from '@/core/checkin/checkinDomain';
import {
  boothReducer,
  createInitialBoothState,
  type BoothEffect,
} from '@/core/fsm/boothMachine';
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  resetHistory,
  undoHistory,
  type HistoryStack,
} from '@/core/history/historyStack';
import type {
  BoothConfig,
  BoothEvent,
  BoothState,
  CapturedPhoto,
  CheckInLogEntry,
  CheckInMeta,
  CheckInStatusId,
  ExportFormat,
  FilterPresetId,
  FrameStyleId,
  SavedSessionRecord,
  StudioDocument,
} from '@/core/types';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import {
  CameraManager,
  DEFAULT_CAMERA_CAPS,
  type CameraHardwareCapabilities,
} from '@/engine/camera/cameraManager';
import { composeStripCanvas } from '@/engine/compositor/stripCompositor';
import { runStripExport, type ExportResult } from '@/engine/export/mediaExporter';
import { darkroomVault, type StorageStatus } from '@/engine/storage/darkroomVault';
import { FILTER_PRESETS } from '@/engine/webgl/filterPresets';

export const cameraManager = new CameraManager();

interface BoothStoreState {
  booth: BoothState;
  history: HistoryStack<StudioDocument>;
  cameraStream: MediaStream | null;
  cameraCaps: CameraHardwareCapabilities;
  digitalZoomFactor: number;
  lastExportResult: ExportResult | null;
  savedSessions: SavedSessionRecord[];
  checkInLogs: CheckInLogEntry[];
  donateProfile: DonateBankProfile;
  storageStatus: StorageStatus;
  timelineOpen: boolean;
  decalModalOpen: boolean;
  supportModalOpen: boolean;
  toastMessage: string | null;
  hasRestorableDraft: boolean;

  // Core dispatch & lifecycle
  dispatch: (event: BoothEvent) => void;
  initApp: () => Promise<void>;
  restoreDraft: () => Promise<void>;
  dismissDraft: () => Promise<void>;

  // High-level studio helpers
  quickLaunchWithPreset: (opts: {
    filter?: FilterPresetId;
    frame?: FrameStyleId;
    checkInStatus?: CheckInStatusId;
    enableCheckIn?: boolean;
    uploadMode?: boolean;
  }) => void;
  updateStudioWithHistory: (updater: (prev: StudioDocument) => StudioDocument) => void;
  undoStudio: () => void;
  redoStudio: () => void;
  canUndoStudio: () => boolean;
  canRedoStudio: () => boolean;
  switchCamera: () => Promise<void>;
  cycleCameraLens: () => Promise<void>;
  setCameraZoomTarget: (zoom: number, opts?: { notifyWideFallback?: boolean }) => Promise<void>;
  saveCurrentToGallery: () => Promise<void>;
  logCurrentCheckIn: () => Promise<void>;
  reopenSavedSession: (record: SavedSessionRecord) => void;
  deleteSavedSession: (id: string) => Promise<void>;
  deleteCheckInEntry: (id: string) => Promise<void>;
  wipeVaultPrivacy: () => Promise<void>;
  updateDonateProfile: (profile: DonateBankProfile) => Promise<void>;
  setTimelineOpen: (open: boolean) => void;
  setDecalModalOpen: (open: boolean) => void;
  setSupportModalOpen: (open: boolean) => void;
  showToast: (msg: string) => void;
}

let activeExportAbort: AbortController | null = null;
let draftSaveTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let captureFrameTriggerHandler: ((shotIndex: number, retakeSlotIndex: number | null) => void) | null =
  null;
let pendingCaptureTrigger: { shotIndex: number; retakeSlotIndex: number | null } | null = null;

export function registerCaptureFrameHandler(
  fn: ((shotIndex: number, retakeSlotIndex: number | null) => void) | null,
): void {
  captureFrameTriggerHandler = fn;
  if (fn && pendingCaptureTrigger) {
    const pending = pendingCaptureTrigger;
    pendingCaptureTrigger = null;
    // Allow freshly-mounted viewfinder canvas/video one brief frame to initialize before snapping
    window.setTimeout(() => {
      if (captureFrameTriggerHandler === fn) {
        fn(pending.shotIndex, pending.retakeSlotIndex);
      }
    }, 140);
  }
}

function syncDocumentThemeAndLang(config: BoothConfig): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = config.theme;
  document.documentElement.lang = config.locale;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', config.theme === 'darkroom' ? '#080808' : '#ffffff');
  }
}

export const useBoothStore = create<BoothStoreState>((set, get) => {
  const initialBooth = createInitialBoothState();

  const runEffects = (effects: BoothEffect[]) => {
    for (const eff of effects) {
      switch (eff.type) {
        case 'PLAY_SOUND': {
          shutterAudio.setEnabled(get().booth.config.soundEnabled);
          shutterAudio.play(eff.sound);
          break;
        }
        case 'STOP_CAMERA_HARDWARE': {
          cameraManager.stop();
          set({
            cameraStream: null,
            cameraCaps: { ...DEFAULT_CAMERA_CAPS },
            digitalZoomFactor: 1.0,
          });
          break;
        }
        case 'REQUEST_CAMERA_HARDWARE': {
          const reqId = eff.requestId;
          cameraManager.setOnTrackLost((reason, message) => {
            get().dispatch({ type: 'CAMERA_LOST', reason, message });
          });
          void cameraManager
            .acquire()
            .then((res) => {
              set({
                cameraStream: res.stream,
                cameraCaps: res.capabilities,
                digitalZoomFactor: 1.0,
              });
              get().dispatch({
                type: 'CAMERA_READY',
                requestId: reqId,
                deviceId: res.deviceId,
                deviceCount: res.devices.length,
              });
            })
            .catch((err) => {
              const kind =
                err && typeof err === 'object' && 'kind' in err
                  ? (err.kind as BoothEvent extends { type: 'CAMERA_FAILED'; error: infer E } ? E : never)
                  : 'unknown';
              const msg = err instanceof Error ? err.message : 'Camera error';
              set({
                cameraStream: null,
                cameraCaps: { ...DEFAULT_CAMERA_CAPS },
                digitalZoomFactor: 1.0,
              });
              get().dispatch({
                type: 'CAMERA_FAILED',
                requestId: reqId,
                error: kind,
                message: msg,
              });
            });
          break;
        }
        case 'TRIGGER_CAPTURE_FRAME': {
          if (captureFrameTriggerHandler) {
            pendingCaptureTrigger = null;
            captureFrameTriggerHandler(eff.shotIndex, eff.retakeSlotIndex);
          } else {
            // CaptureBoothView is mounting right now (e.g., instant 0s Per-Slot Retake from StudioEditorView)
            pendingCaptureTrigger = {
              shotIndex: eff.shotIndex,
              retakeSlotIndex: eff.retakeSlotIndex,
            };
          }
          break;
        }
        case 'START_EXPORT_JOB': {
          if (activeExportAbort) {
            activeExportAbort.abort();
          }
          const controller = new AbortController();
          activeExportAbort = controller;
          const jobId = eff.jobId;
          const { booth, lastExportResult } = get();

          // Revoke old preview URL to prevent blob memory leak
          if (lastExportResult?.previewUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(lastExportResult.previewUrl);
          }

          void runStripExport({
            format: eff.format,
            studio: booth.studio,
            capturedPool: booth.capturedPool,
            locale: booth.config.locale,
            theme: booth.config.theme,
            highResDpi: booth.config.highResDpi,
            signal: controller.signal,
            onProgress: (pct) => {
              get().dispatch({ type: 'EXPORT_PROGRESS', jobId, progressPct: pct });
            },
          })
            .then((result) => {
              set({ lastExportResult: result });
              get().dispatch({
                type: 'EXPORT_SUCCESS',
                jobId,
                fileName: result.fileName,
                byteSize: result.byteSize,
                width: result.width,
                height: result.height,
                previewUrl: result.previewUrl,
                mimeType: result.mimeType,
                isInAppBrowserFallback: result.isInAppBrowserFallback,
              });
            })
            .catch((err) => {
              if (err instanceof DOMException && err.name === 'AbortError') return;
              get().dispatch({
                type: 'EXPORT_FAILED',
                jobId,
                message: err instanceof Error ? err.message : 'Xuất file thất bại',
              });
            });
          break;
        }
        case 'CANCEL_EXPORT_JOB': {
          activeExportAbort?.abort();
          activeExportAbort = null;
          break;
        }
        case 'PERSIST_DRAFT': {
          if (draftSaveTimer) clearTimeout(draftSaveTimer);
          draftSaveTimer = setTimeout(() => {
            const { booth } = get();
            if (booth.capturedPool.length > 0) {
              void darkroomVault
                .saveDraft({
                  capturedPool: booth.capturedPool,
                  studio: booth.studio,
                  savedAt: Date.now(),
                })
                .then(async () => {
                  const status = await darkroomVault.getStorageStatus();
                  set({ storageStatus: status });
                });
            }
          }, 350);
          break;
        }
      }
    }
  };

  return {
    booth: initialBooth,
    history: createHistory(initialBooth.studio, 50),
    cameraStream: null,
    cameraCaps: { ...DEFAULT_CAMERA_CAPS },
    digitalZoomFactor: 1.0,
    lastExportResult: null,
    savedSessions: [],
    checkInLogs: [],
    donateProfile: getDefaultDonateProfile(),
    storageStatus: { mode: 'indexeddb', usageBytes: null, quotaBytes: null, quotaExceeded: false },
    timelineOpen: false,
    decalModalOpen: false,
    supportModalOpen: false,
    toastMessage: null,
    hasRestorableDraft: false,

    dispatch(event: BoothEvent) {
      const prev = get().booth;
      const { state: next, effects } = boothReducer(prev, event);
      if (next.fsm.phase !== 'shutter_flash') {
        pendingCaptureTrigger = null;
      }
      syncDocumentThemeAndLang(next.config);
      shutterAudio.setEnabled(next.config.soundEnabled);

      // Keep Undo/Redo history synced when session resets or new shots enter studio
      let nextHistory = get().history;
      if (
        event.type === 'RESET_SESSION' ||
        event.type === 'START_CAPTURE_SESSION' ||
        event.type === 'LOAD_DAY_IN_LIFE_PHOTOS'
      ) {
        nextHistory = resetHistory(next.studio, 50);
      } else if (
        event.type === 'UPDATE_CHECKIN' ||
        event.type === 'REORDER_SELECTED_SLOTS' ||
        event.type === 'SHUTTER_COMPLETE'
      ) {
        nextHistory = pushHistory(nextHistory, next.studio);
      }

      set({ booth: next, history: nextHistory });
      runEffects(effects);
    },

    async initApp() {
      syncDocumentThemeAndLang(get().booth.config);
      const [sessions, checkins, draft, status] = await Promise.all([
        darkroomVault.listSessions(),
        darkroomVault.listCheckInLogs(),
        darkroomVault.loadDraft(),
        darkroomVault.getStorageStatus(),
      ]);
      set({
        savedSessions: sessions,
        checkInLogs: checkins,
        hasRestorableDraft: Boolean(draft && draft.capturedPool.length > 0),
        donateProfile: getDefaultDonateProfile(),
        storageStatus: status,
      });

      darkroomVault.subscribeCrossTab(() => {
        void Promise.all([
          darkroomVault.listSessions(),
          darkroomVault.listCheckInLogs(),
        ]).then(([s, c]) => set({ savedSessions: s, checkInLogs: c }));
      });
    },

    async restoreDraft() {
      const draft = await darkroomVault.loadDraft();
      if (!draft || draft.capturedPool.length === 0) {
        set({ hasRestorableDraft: false });
        return;
      }
      const prev = get().booth;
      const next: BoothState = {
        ...prev,
        capturedPool: draft.capturedPool,
        studio: draft.studio,
        config: { ...prev.config, layoutId: draft.studio.layoutId },
        fsm: { phase: 'studio_edit', sourceMode: 'upload' },
      };
      set({
        booth: next,
        history: resetHistory(next.studio, 50),
        hasRestorableDraft: false,
      });
    },

    async dismissDraft() {
      await darkroomVault.clearDraft();
      set({ hasRestorableDraft: false });
    },

    quickLaunchWithPreset(opts) {
      shutterAudio.unlock();
      const { dispatch, booth } = get();
      if (opts.filter) {
        const spec = FILTER_PRESETS[opts.filter];
        dispatch({
          type: 'UPDATE_STUDIO',
          studio: {
            ...booth.studio,
            filter: {
              ...booth.studio.filter,
              preset: opts.filter,
              glow: spec.defaultGlow,
              skinSmooth: spec.defaultSkinSmooth,
              grain: spec.defaultGrain,
              vignette: spec.defaultVignette,
            },
          },
        });
      }
      if (opts.frame) {
        const latest = get().booth;
        dispatch({
          type: 'UPDATE_STUDIO',
          studio: {
            ...latest.studio,
            frame: { ...latest.studio.frame, style: opts.frame },
          },
        });
      }
      if (opts.enableCheckIn || opts.checkInStatus) {
        const patch: Partial<CheckInMeta> = { enabled: true };
        if (opts.checkInStatus) patch.status = opts.checkInStatus;
        dispatch({ type: 'UPDATE_CHECKIN', patch });
      }
      if (opts.uploadMode) {
        dispatch({ type: 'ACTIVATE_UPLOAD_MODE' });
      } else {
        dispatch({ type: 'ENTER_BOOTH' });
      }
    },

    updateStudioWithHistory(updater) {
      const prevBooth = get().booth;
      const candidate = updater(prevBooth.studio);
      const { state: nextBooth, effects } = boothReducer(prevBooth, {
        type: 'UPDATE_STUDIO',
        studio: candidate,
      });
      const nextHistory = pushHistory(get().history, nextBooth.studio);
      set({ booth: nextBooth, history: nextHistory });
      runEffects(effects);
    },

    undoStudio() {
      const h = get().history;
      if (!canUndo(h)) return;
      const nextH = undoHistory(h);
      const { state: nextBooth, effects } = boothReducer(get().booth, {
        type: 'UPDATE_STUDIO',
        studio: nextH.present,
      });
      set({ booth: nextBooth, history: nextH });
      runEffects(effects);
    },

    redoStudio() {
      const h = get().history;
      if (!canRedo(h)) return;
      const nextH = redoHistory(h);
      const { state: nextBooth, effects } = boothReducer(get().booth, {
        type: 'UPDATE_STUDIO',
        studio: nextH.present,
      });
      set({ booth: nextBooth, history: nextH });
      runEffects(effects);
    },

    canUndoStudio() {
      return canUndo(get().history);
    },

    canRedoStudio() {
      return canRedo(get().history);
    },

    async switchCamera() {
      const { booth, dispatch } = get();
      if (booth.fsm.phase !== 'preview' || booth.fsm.sourceMode !== 'camera' || booth.cameraSwitching) {
        return;
      }
      dispatch({ type: 'SWITCH_CAMERA_START' });
      try {
        const res = await cameraManager.switchCamera();
        set({
          cameraStream: res.stream,
          cameraCaps: res.capabilities,
          digitalZoomFactor: 1.0,
        });
        // Auto-sync mirror: mirror ON for selfie front cam, OFF for rear cam so text isn't reversed!
        dispatch({
          type: 'UPDATE_CONFIG',
          patch: {
            mirrorPreview: res.capabilities.facing !== 'environment',
            cameraZoom: 1.0,
          },
        });
        dispatch({ type: 'SWITCH_CAMERA_DONE', deviceId: res.deviceId, ok: true });
      } catch (err) {
        dispatch({
          type: 'SWITCH_CAMERA_DONE',
          deviceId: null,
          ok: false,
          message: err instanceof Error ? err.message : 'Không thể đổi camera',
        });
      }
    },

    async cycleCameraLens() {
      const { booth, dispatch, showToast } = get();
      if (booth.fsm.phase !== 'preview' || booth.fsm.sourceMode !== 'camera' || booth.cameraSwitching) {
        return;
      }
      dispatch({ type: 'SWITCH_CAMERA_START' });
      try {
        const res = await cameraManager.cycleSameFacingLens();
        if (!res) {
          dispatch({ type: 'SWITCH_CAMERA_DONE', deviceId: booth.activeCameraId, ok: true });
          showToast(
            booth.config.locale === 'vi'
              ? 'Trình duyệt chỉ thấy 1 ống kính ở mặt camera này'
              : 'Browser exposes only 1 lens on this camera side',
          );
          return;
        }
        set({
          cameraStream: res.stream,
          cameraCaps: res.capabilities,
          digitalZoomFactor: 1.0,
        });
        dispatch({ type: 'UPDATE_CONFIG', patch: { cameraZoom: 1.0 } });
        dispatch({ type: 'SWITCH_CAMERA_DONE', deviceId: res.deviceId, ok: true });
        const idx = res.capabilities.sameFacingLenses.findIndex((d) => d.deviceId === res.deviceId);
        const total = res.capabilities.sameFacingLenses.length;
        showToast(
          booth.config.locale === 'vi'
            ? `Đã chuyển ống kính ${idx >= 0 ? `${idx + 1}/${total}` : ''}`.trim()
            : `Switched lens ${idx >= 0 ? `${idx + 1}/${total}` : ''}`.trim(),
        );
      } catch (err) {
        dispatch({
          type: 'SWITCH_CAMERA_DONE',
          deviceId: null,
          ok: false,
          message: err instanceof Error ? err.message : 'Không thể đổi ống kính',
        });
      }
    },

    async setCameraZoomTarget(zoom: number, opts?: { notifyWideFallback?: boolean }) {
      const { booth, dispatch, cameraCaps, showToast } = get();
      const clamped = Math.min(2.5, Math.max(0.5, Number.isFinite(zoom) ? zoom : 1.0));
      const isLiveCam = booth.fsm.phase === 'preview' && booth.fsm.sourceMode === 'camera';

      // When user explicitly requests ultra-wide (< 0.99x):
      if (clamped < 0.99) {
        // 1. If real hardware optical wide (< 1.0x) is supported on the active track, use it!
        if (isLiveCam && cameraCaps.hwZoomSupported && cameraCaps.hwZoomMin < 0.99) {
          const plan = await cameraManager.applyOpticalZoom(clamped);
          set({
            cameraCaps: cameraManager.getHardwareCapabilities(),
            digitalZoomFactor: plan.digitalZoom,
          });
          dispatch({ type: 'UPDATE_CONFIG', patch: { cameraZoom: plan.opticalZoom } });
          return;
        }

        // 2. If another physical lens (e.g. 0.5x ultra-wide rear/front) is exposed on the same facing side, switch to it!
        if (
          isLiveCam &&
          cameraCaps.sameFacingLenses.length >= 2 &&
          !booth.cameraSwitching &&
          opts?.notifyWideFallback
        ) {
          dispatch({ type: 'SWITCH_CAMERA_START' });
          try {
            const switched = await cameraManager.selectWideLensForCurrentFacing();
            if (switched) {
              set({
                cameraStream: switched.stream,
                cameraCaps: switched.capabilities,
                digitalZoomFactor: 1.0,
              });
              dispatch({ type: 'SWITCH_CAMERA_DONE', deviceId: switched.deviceId, ok: true });
              dispatch({ type: 'UPDATE_CONFIG', patch: { cameraZoom: 0.5 } });
              showToast(
                booth.config.locale === 'vi'
                  ? 'Đã chuyển sang ống kính góc rộng trên máy!'
                  : 'Switched to secondary wide-angle lens!',
              );
              return;
            }
          } catch {
            dispatch({ type: 'SWITCH_CAMERA_DONE', deviceId: booth.activeCameraId, ok: true });
          }
        }

        // 3. Fallback when browser HAL locks front camera optical zoom at 1.0x:
        //    Unlock MAXIMUM full-sensor uncropped field of view (3:4 portrait on phone / 4:3 landscape)
        //    so ZERO percent of the sensor is cropped away!
        const isPortraitPhone =
          typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
        const widestAspect = isPortraitPhone ? '3:4' : '4:3';
        set({ digitalZoomFactor: 1.0 });
        dispatch({
          type: 'UPDATE_CONFIG',
          patch: { cameraZoom: 0.5, viewfinderAspect: widestAspect },
        });
        if (opts?.notifyWideFallback) {
          showToast(
            booth.config.locale === 'vi'
              ? isPortraitPhone
                ? 'Đã mở góc rộng toàn cảm biến 3:4 (Chrome khóa lens 0.5× cam trước — bấm lật cam sau nếu máy hỗ trợ 0.5×)'
                : 'Đã mở góc rộng tối đa cảm biến (không cắt khung)'
              : 'Max full-sensor wide framing enabled (browser locks 0.5× optical front lens)',
          );
        }
        return;
      }

      // Standard >= 1.0x zoom: split cleanly between hardware optical zoom + WebGL digital zoom
      if (isLiveCam) {
        const plan = await cameraManager.applyOpticalZoom(clamped);
        set({
          cameraCaps: cameraManager.getHardwareCapabilities(),
          digitalZoomFactor: plan.digitalZoom,
        });
      } else {
        set({ digitalZoomFactor: Math.max(1.0, clamped) });
      }
      dispatch({ type: 'UPDATE_CONFIG', patch: { cameraZoom: clamped } });
    },

    async saveCurrentToGallery() {
      const { booth, showToast } = get();
      if (booth.studio.selectedSlotIds.length === 0) return;
      const thumbCanvas = await composeStripCanvas({
        studio: booth.studio,
        capturedPool: booth.capturedPool,
        locale: booth.config.locale,
        scale: 0.3,
      });
      const thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.8);
      thumbCanvas.width = 0;
      thumbCanvas.height = 0;

      const record: SavedSessionRecord = {
        id: `ses-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        title: booth.studio.frame.caption || 'HARUKI STUDIO',
        thumbnailDataUrl: thumbUrl,
        capturedPool: booth.capturedPool,
        studio: booth.studio,
      };
      const ok = await darkroomVault.saveSession(record);
      const [sessions, status] = await Promise.all([
        darkroomVault.listSessions(),
        darkroomVault.getStorageStatus(),
      ]);
      set({ savedSessions: sessions, storageStatus: status });
      showToast(
        ok
          ? booth.config.locale === 'vi'
            ? 'Đã lưu vào Tủ ảnh cục bộ'
            : 'Saved locally to Vault'
          : booth.config.locale === 'vi'
            ? 'Bộ nhớ trình duyệt gần đầy — ảnh vẫn an toàn để tải về!'
            : 'Browser storage nearly full — photo is still safe to download!',
      );
    },

    async logCurrentCheckIn() {
      const { booth, showToast } = get();
      const firstId = booth.studio.selectedSlotIds[0];
      const photo: CapturedPhoto | undefined =
        booth.capturedPool.find((p) => p.id === firstId) ?? booth.capturedPool[0];
      if (!photo) return;

      const ci = booth.studio.checkIn;
      const nowTs = photo.capturedAt || Date.now();
      const label = resolveCheckInDisplayLabel(ci, booth.config.locale);
      const entry: CheckInLogEntry = {
        id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowTs,
        dayKey: toLocalDayKey(nowTs),
        status: ci.status,
        label,
        personName: ci.personName,
        locationTag: ci.locationTag,
        note: ci.note,
        energyPct: ci.energyPct,
        shiftCode: ci.shiftCode,
        thumbnailDataUrl: photo.dataUrl,
        photoDataUrl: photo.dataUrl,
        width: photo.width,
        height: photo.height,
      };
      // Optimistically update Timeline state immediately (zero IndexedDB wait!) then persist to Vault
      set((state) => ({ checkInLogs: [entry, ...state.checkInLogs] }));
      showToast(
        booth.config.locale === 'vi'
          ? `Đã chấm công "${label}" vào Nhật ký!`
          : `Logged "${label}" to Daily Timeline!`,
      );
      await darkroomVault.saveCheckInLog(entry);
      const logs = await darkroomVault.listCheckInLogs();
      if (logs.length >= get().checkInLogs.length) {
        set({ checkInLogs: logs });
      }
    },

    reopenSavedSession(record) {
      const prev = get().booth;
      const next: BoothState = {
        ...prev,
        capturedPool: record.capturedPool,
        studio: record.studio,
        config: { ...prev.config, layoutId: record.studio.layoutId },
        fsm: { phase: 'studio_edit', sourceMode: 'upload' },
      };
      set({
        booth: next,
        history: resetHistory(next.studio, 50),
        timelineOpen: false,
      });
    },

    async deleteSavedSession(id) {
      await darkroomVault.deleteSession(id);
      set({ savedSessions: await darkroomVault.listSessions() });
    },

    async deleteCheckInEntry(id) {
      await darkroomVault.deleteCheckInLog(id);
      set({ checkInLogs: await darkroomVault.listCheckInLogs() });
    },

    async wipeVaultPrivacy() {
      await darkroomVault.wipeAllData();
      set({
        savedSessions: [],
        checkInLogs: [],
        hasRestorableDraft: false,
      });
      get().dispatch({ type: 'RESET_SESSION' });
      get().showToast(
        get().booth.config.locale === 'vi'
          ? 'Đã xóa sạch 100% ảnh & nhật ký khỏi thiết bị'
          : 'Wiped 100% of local photos & logs',
      );
    },

    async updateDonateProfile(profile) {
      await darkroomVault.saveDonateProfile(profile);
      set({ donateProfile: profile });
      get().showToast(
        get().booth.config.locale === 'vi'
          ? 'Đã cập nhật thông tin QR nhận ủng hộ'
          : 'Updated creator QR bank details',
      );
    },

    setTimelineOpen(open) {
      set({ timelineOpen: open });
    },

    setDecalModalOpen(open) {
      set({ decalModalOpen: open });
    },

    setSupportModalOpen(open) {
      set({ supportModalOpen: open });
    },

    showToast(msg) {
      if (toastTimer) clearTimeout(toastTimer);
      set({ toastMessage: msg });
      toastTimer = setTimeout(() => set({ toastMessage: null }), 3200);
    },
  };
});

export type { ExportFormat };
