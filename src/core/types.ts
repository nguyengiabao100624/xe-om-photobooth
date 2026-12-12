export type LayoutId =
  | 'strip-1x4'
  | 'grid-2x2'
  | 'strip-1x3'
  | 'grid-2x3'
  | 'duo-1x2'
  | 'polaroid-1x1'
  | 'sheet-3x3';

export type FilterPresetId =
  | 'original'
  | 'life4cut-vivid'
  | 'harufilm-dreamy'
  | 'seoul-pastel'
  | 'soft-porcelain'
  | 'strawberry-milk'
  | 'tokyo-mint'
  | 'photoism-bw'
  | 'ilford-hp5'
  | 'photomatic-editorial'
  | 'kodak-warm'
  | 'portra-400'
  | 'fuji-pro400h'
  | 'cinestill-800t'
  | 'disposable-flash'
  | 'sunset-saigon'
  | 'neon-midnight'
  | 'y2k-chrome'
  | 'cyber-cool'
  | 'sepia-archival';

export type FrameStyleId =
  | 'xeom-hivis'
  | 'xeom-be-yellow'
  | 'xeom-xanh-cyan'
  | 'xeom-trip-ticket'
  | 'saigon-night'
  | 'coffee-sua-da'
  | 'timecard-paper'
  | 'thermal-receipt'
  | 'id-lanyard'
  | 'ot-midnight'
  | 'classic-white'
  | 'obsidian-noir'
  | 'haru-sky'
  | 'blush-milk'
  | 'matcha-latte'
  | 'butter-lemon'
  | 'lavender-mist'
  | 'cherry-soda'
  | 'cobalt-studio'
  | 'film-perforation'
  | 'y2k-silver'
  | 'checkered-retro'
  | 'polaroid-cream'
  | 'editorial-margin'
  | 'custom-png';

export type CheckInStatusId =
  | 'clock-in'
  | 'working'
  | 'break'
  | 'clock-out'
  | 'on-ride'
  | 'arrived'
  | 'going-out'
  | 'home-safe'
  | 'overtime'
  | 'day-off'
  | 'custom';

export type CheckInStampStyle =
  | 'ink-stamp'
  | 'id-badge'
  | 'thermal-receipt'
  | 'minimal-pill';

export interface CheckInMeta {
  enabled: boolean;
  status: CheckInStatusId;
  customLabel: string;
  stampStyle: CheckInStampStyle;
  personName: string;
  locationTag: string;
  note: string;
  /** Energy / social battery in [0, 100] */
  energyPct: number;
  showTimeSeconds: boolean;
  showBarcode: boolean;
  shiftCode: string;
}

export interface PhotoCheckInSnapshot {
  status: CheckInStatusId;
  label: string;
  timestamp: number;
  locationTag: string;
  energyPct: number;
}

export interface CheckInLogEntry {
  id: string;
  timestamp: number;
  dayKey: string; // YYYY-MM-DD in local time
  status: CheckInStatusId;
  label: string;
  personName: string;
  locationTag: string;
  note: string;
  energyPct: number;
  shiftCode: string;
  thumbnailDataUrl: string;
  photoDataUrl: string;
  width: number;
  height: number;
}

export type RingLightPresetId =
  | 'off'
  | 'daylight-5600k'
  | 'korean-peach'
  | 'haru-ice'
  | 'soft-rose'
  | 'studio-warm';

export type CountdownSeconds = 0 | 1 | 3 | 5 | 10;

export type CaptureMode = 'exact' | 'pick-best';
export type ViewfinderAspect = '4:3' | '3:4' | '1:1' | '16:9';
export type FrameBorderScale = 'thin' | 'normal' | 'thick' | 'extra-thick';
export type SlotCornerStyle = 'sharp' | 'soft' | 'rounded' | 'pill';
export type SlotBorderStyleId =
  | 'none'
  | 'solid-glow'
  | 'cute-hearts'
  | 'sakura-petal'
  | 'starlight-idol'
  | 'cat-ears-frame'
  | 'bunny-ribbon'
  | 'pearl-princess'
  | 'game-gold-rpg'
  | 'game-cyber-neon'
  | 'cloud-pastel'
  | 'polaroid-tape'
  | 'film-sprocket'
  | 'stitch-scrapbook';

export type MirrorExportMode = 'mirror-as-preview' | 'unmirror-true-text';

export type ExportFormat =
  | 'png-300dpi'
  | 'jpg-high'
  | 'webp-high'
  | 'print-4x6-png'
  | 'print-4x6-pdf'
  | 'story-9x16-png'
  | 'gif-boomerang'
  | 'video-live';

export type Locale = 'vi' | 'en';
export type ThemeMode = 'darkroom' | 'lightbox';

export type CameraErrorKind =
  | 'permission-denied'
  | 'permission-permanent'
  | 'no-device'
  | 'device-busy'
  | 'overconstrained'
  | 'insecure-context'
  | 'track-ended'
  | 'unknown';

export type CaptureSourceMode = 'camera' | 'demo' | 'upload';

export interface CropTransform {
  /** Normalized pan X in [-0.5, 0.5] */
  offsetX: number;
  /** Normalized pan Y in [-0.5, 0.5] */
  offsetY: number;
  /** Zoom multiplier in [1.0, 3.0] */
  zoom: number;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
  capturedAt: number;
  mirrored: boolean;
  source: CaptureSourceMode;
  /** Short burst frames captured right before shutter for Live Moment Video / GIF */
  liveFrames?: string[];
  crop: CropTransform;
  /** Optional check-in badge snapshot captured at the exact moment of this photo (for Day-in-a-Life strips) */
  checkInSnapshot?: PhotoCheckInSnapshot;
}

export interface StickerOverlay {
  kind: 'sticker';
  id: string;
  stickerId: string;
  /** Normalized [0.02, 0.98] relative to strip canvas */
  xPct: number;
  yPct: number;
  /** Scale multiplier [0.25, 3.0] */
  scale: number;
  /** Degrees normalized to [-180, 180] */
  rotationDeg: number;
  opacity: number;
  zIndex: number;
}

export interface TextOverlay {
  kind: 'text';
  id: string;
  text: string;
  xPct: number;
  yPct: number;
  scale: number;
  rotationDeg: number;
  color: string;
  bgColor: string | null;
  fontFamily: 'sans' | 'display' | 'mono';
  fontSizePct: number;
  align: 'left' | 'center' | 'right';
  opacity: number;
  zIndex: number;
}

export interface BrushPoint {
  xPct: number;
  yPct: number;
  pressure: number;
}

export interface BrushStroke {
  kind: 'brush';
  id: string;
  points: BrushPoint[];
  color: string;
  widthPct: number;
  style: 'pen' | 'highlighter' | 'neon';
  opacity: number;
  zIndex: number;
}

export type OverlayItem = StickerOverlay | TextOverlay | BrushStroke;

export interface FilterAdjustments {
  preset: FilterPresetId;
  intensity: number; // [0, 1]
  glow: number; // [0, 1]
  skinSmooth: number; // [0, 1]
  grain: number; // [0, 1]
  brightness: number; // [-0.3, 0.3]
  contrast: number; // [-0.3, 0.3]
  warmth: number; // [-0.3, 0.3]
  vignette: number; // [0, 1]
}

export interface FrameConfig {
  style: FrameStyleId;
  customColor: string | null;
  showDateStamp: boolean;
  dateStampFormat: 'YYYY.MM.DD' | 'DD/MM/YYYY' | 'YY.MM.DD HH:mm';
  caption: string;
  showLogoMark: boolean;
  customOverlayDataUrl: string | null;
  customOverlayName: string | null;
  borderScale?: FrameBorderScale;
  slotCornerStyle?: SlotCornerStyle;
  /** Decorative border/avatar frame drawn around EACH individual photo slot */
  slotBorderStyle?: SlotBorderStyleId;
  /** Custom tint color for per-slot decorative border */
  slotBorderColor?: string | null;
  /** Exact per-slot photo aspect ratio synced from Booth framing (3:4, 4:3, 1:1, 16:9) */
  slotAspect?: ViewfinderAspect;
}

export interface StudioDocument {
  layoutId: LayoutId;
  selectedSlotIds: string[];
  filter: FilterAdjustments;
  frame: FrameConfig;
  checkIn: CheckInMeta;
  overlays: OverlayItem[];
  mirrorExportMode: MirrorExportMode;
  /** Optional animated Live Atmosphere FX rendered smoothly in Live Moment Video 24 FPS & Boomerang GIF */
  liveFxId?: string;
}

export interface BoothConfig {
  layoutId: LayoutId;
  captureMode: CaptureMode;
  pickBestExtraShots?: 2 | 4;
  cameraZoom?: number; // [0.5, 2.5] (0.5x = hardware ultra-wide / full-sensor wide)
  viewfinderAspect?: ViewfinderAspect;
  countdownSeconds: CountdownSeconds;
  mirrorPreview: boolean;
  mirrorExportMode: MirrorExportMode;
  ringLight: RingLightPresetId;
  ringLightIntensity: number; // [0.2, 1.0]
  shutterFlashEnabled: boolean;
  soundEnabled: boolean;
  locale: Locale;
  theme: ThemeMode;
  highResDpi: 150 | 300;
}

export type BoothPhaseState =
  | { phase: 'landing' }
  | { phase: 'camera_requesting'; requestId: number }
  | { phase: 'camera_error'; error: CameraErrorKind; message: string }
  | { phase: 'preview'; sourceMode: CaptureSourceMode }
  | {
      phase: 'countdown';
      sourceMode: CaptureSourceMode;
      secondsRemaining: number;
      totalSeconds: number;
      shotIndex: number;
      targetShots: number;
      retakeSlotIndex: number | null;
      pausedByHiddenTab: boolean;
    }
  | {
      phase: 'shutter_flash';
      sourceMode: CaptureSourceMode;
      shotIndex: number;
      targetShots: number;
      retakeSlotIndex: number | null;
    }
  | { phase: 'select_shots'; sourceMode: CaptureSourceMode }
  | { phase: 'studio_edit'; sourceMode: CaptureSourceMode }
  | {
      phase: 'exporting';
      sourceMode: CaptureSourceMode;
      format: ExportFormat;
      progressPct: number;
      jobId: number;
    }
  | {
      phase: 'export_done';
      sourceMode: CaptureSourceMode;
      format: ExportFormat;
      fileName: string;
      byteSize: number;
      width: number;
      height: number;
      previewUrl: string;
      mimeType: string;
      isInAppBrowserFallback: boolean;
    };

export interface BoothState {
  fsm: BoothPhaseState;
  config: BoothConfig;
  capturedPool: CapturedPhoto[];
  studio: StudioDocument;
  activeCameraId: string | null;
  availableCameraCount: number;
  webglActive: boolean;
  cameraSwitching: boolean;
  nextRequestId: number;
  nextJobId: number;
  lastError: string | null;
}

export type BoothEvent =
  | { type: 'ENTER_BOOTH' }
  | { type: 'RETURN_LANDING' }
  | { type: 'REQUEST_CAMERA' }
  | { type: 'CAMERA_READY'; requestId: number; deviceId: string | null; deviceCount: number }
  | { type: 'CAMERA_FAILED'; requestId: number; error: CameraErrorKind; message: string }
  | { type: 'CAMERA_LOST'; reason: CameraErrorKind; message: string }
  | { type: 'SWITCH_CAMERA_START' }
  | { type: 'SWITCH_CAMERA_DONE'; deviceId: string | null; ok: boolean; error?: CameraErrorKind; message?: string }
  | { type: 'ACTIVATE_DEMO_MODE' }
  | { type: 'ACTIVATE_UPLOAD_MODE' }
  | { type: 'UPDATE_CONFIG'; patch: Partial<BoothConfig> }
  | { type: 'START_CAPTURE_SESSION' }
  | { type: 'START_RETAKE_SLOT'; slotIndex: number }
  | { type: 'COUNTDOWN_TICK' }
  | { type: 'TAB_VISIBILITY_CHANGED'; hidden: boolean }
  | { type: 'CANCEL_CAPTURE' }
  | { type: 'SHUTTER_COMPLETE'; photo: CapturedPhoto }
  | { type: 'ADD_UPLOADED_PHOTOS'; photos: CapturedPhoto[] }
  | { type: 'REMOVE_UPLOADED_PHOTO'; photoId: string }
  | { type: 'ENTER_STUDIO_FROM_UPLOAD' }
  | { type: 'TOGGLE_SELECT_PHOTO'; photoId: string }
  | { type: 'REORDER_SELECTED_SLOTS'; fromIndex: number; toIndex: number }
  | { type: 'CONFIRM_SELECTION' }
  | { type: 'BACK_TO_SELECT' }
  | { type: 'BACK_TO_PREVIEW' }
  | { type: 'UPDATE_STUDIO'; studio: StudioDocument }
  | { type: 'UPDATE_CHECKIN'; patch: Partial<CheckInMeta> }
  | { type: 'LOAD_DAY_IN_LIFE_PHOTOS'; photos: CapturedPhoto[]; layoutId?: LayoutId }
  | { type: 'UPDATE_PHOTO_CROP'; photoId: string; crop: Partial<CropTransform> }
  | { type: 'START_EXPORT'; format: ExportFormat }
  | { type: 'EXPORT_PROGRESS'; jobId: number; progressPct: number }
  | {
      type: 'EXPORT_SUCCESS';
      jobId: number;
      fileName: string;
      byteSize: number;
      width: number;
      height: number;
      previewUrl: string;
      mimeType: string;
      isInAppBrowserFallback: boolean;
    }
  | { type: 'EXPORT_FAILED'; jobId: number; message: string }
  | { type: 'CANCEL_EXPORT' }
  | { type: 'CLOSE_EXPORT_DONE' }
  | { type: 'RESET_SESSION' }
  | { type: 'WEBGL_STATUS_CHANGED'; active: boolean }
  | { type: 'CLEAR_ERROR' };

export interface LayoutSlotRect {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio: number;
}

export interface LayoutGeometry {
  id: LayoutId;
  slotCount: number;
  cols: number;
  rows: number;
  /** Canvas dimensions at base scale (300 DPI print basis) */
  width: number;
  height: number;
  aspectRatio: number;
  outerPaddingX: number;
  outerPaddingTop: number;
  footerHeight: number;
  gapX: number;
  gapY: number;
  slotRadius: number;
  slots: LayoutSlotRect[];
  footerRect: { x: number; y: number; width: number; height: number };
}

export interface SavedSessionRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;
  thumbnailDataUrl: string;
  capturedPool: CapturedPhoto[];
  studio: StudioDocument;
}
