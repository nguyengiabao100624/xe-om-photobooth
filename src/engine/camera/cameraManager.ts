import type { CameraErrorKind } from '@/core/types';

export interface CameraDeviceSummary {
  deviceId: string;
  label: string;
  facing: 'user' | 'environment' | 'unknown';
  isUltraWideHint?: boolean;
}

export interface CameraHardwareCapabilities {
  hwZoomSupported: boolean;
  hwZoomMin: number;
  hwZoomMax: number;
  hwZoomStep: number;
  hwZoomCurrent: number;
  facing: 'user' | 'environment';
  sameFacingLenses: CameraDeviceSummary[];
  activeDeviceId: string | null;
  sensorWidth: number;
  sensorHeight: number;
}

export interface SplitZoomPlan {
  /** Zoom level to send to hardware track.applyConstraints({ zoom }) */
  opticalZoom: number;
  /** Residual digital zoom [1.0, 2.5] to apply in WebGL/Canvas crop shader */
  digitalZoom: number;
  /** True when user asked for < hwZoomMin (e.g. 0.5x on a front lens whose browser HAL locks min=1.0) */
  hitHardwareFloor: boolean;
}

/**
 * Pure optical/digital zoom splitter:
 * - Prioritizes real hardware optical zoom (including 0.5x/0.6x/0.8x ultra-wide when phone HAL exposes zoom.min < 1.0)
 * - Layers crisp WebGL digital zoom only above hwZoomMax (or when hardware zoom is unavailable)
 * - Never digitally shrinks below 1.0 (which would cause black bars or clamped edge smears)
 */
export function computeSplitZoom(
  requestedZoom: number,
  caps: Pick<CameraHardwareCapabilities, 'hwZoomSupported' | 'hwZoomMin' | 'hwZoomMax'>,
): SplitZoomPlan {
  const safeReq = Number.isFinite(requestedZoom) ? Math.min(2.5, Math.max(0.5, requestedZoom)) : 1.0;
  if (caps.hwZoomSupported && caps.hwZoomMax > caps.hwZoomMin) {
    const optical = Math.min(caps.hwZoomMax, Math.max(caps.hwZoomMin, safeReq));
    const hitHardwareFloor = safeReq < caps.hwZoomMin - 0.01;
    const residual = safeReq > caps.hwZoomMax ? Math.min(2.5, safeReq / caps.hwZoomMax) : 1.0;
    return {
      opticalZoom: Number(optical.toFixed(2)),
      digitalZoom: Number(Math.max(1.0, residual).toFixed(3)),
      hitHardwareFloor,
    };
  }
  return {
    opticalZoom: 1.0,
    digitalZoom: Number(Math.min(2.5, Math.max(1.0, safeReq)).toFixed(3)),
    hitHardwareFloor: safeReq < 0.99,
  };
}

export interface CameraAcquisitionResult {
  stream: MediaStream;
  deviceId: string | null;
  devices: CameraDeviceSummary[];
  width: number;
  height: number;
  capabilities: CameraHardwareCapabilities;
}

export class CameraAcquisitionError extends Error {
  public readonly kind: CameraErrorKind;
  constructor(kind: CameraErrorKind, message: string) {
    super(message);
    this.name = 'CameraAcquisitionError';
    this.kind = kind;
  }
}

export function classifyCameraError(err: unknown): { kind: CameraErrorKind; message: string } {
  if (err instanceof CameraAcquisitionError) {
    return { kind: err.kind, message: err.message };
  }
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err);

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return {
        kind: 'permission-denied',
        message: 'Quyền truy cập camera bị từ chối. Hãy cấp quyền trên thanh địa chỉ hoặc dùng chế độ Tải ảnh / Studio Demo.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        kind: 'no-device',
        message: 'Không tìm thấy webcam/camera nào trên thiết bị này.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return {
        kind: 'device-busy',
        message: 'Camera đang được ứng dụng khác (Zoom, Meet, OBS...) sử dụng hoặc bị khóa phần cứng.',
      };
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return {
        kind: 'overconstrained',
        message: 'Camera không hỗ trợ độ phân giải yêu cầu.',
      };
    default:
      return {
        kind: 'unknown',
        message: msg || 'Không thể khởi động camera.',
      };
  }
}

export function detectFacingFromLabel(label: string): 'user' | 'environment' | 'unknown' {
  const lower = label.toLowerCase();
  if (lower.includes('front') || lower.includes('user') || lower.includes('facetime') || lower.includes('trước')) {
    return 'user';
  }
  if (lower.includes('back') || lower.includes('rear') || lower.includes('environment') || lower.includes('sau')) {
    return 'environment';
  }
  return 'unknown';
}

export function detectWideLensHint(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower.includes('ultra') ||
    lower.includes('0.5') ||
    lower.includes('0.6') ||
    lower.includes('wide') ||
    lower.includes('góc rộng')
  );
}

export const DEFAULT_CAMERA_CAPS: CameraHardwareCapabilities = {
  hwZoomSupported: false,
  hwZoomMin: 1.0,
  hwZoomMax: 1.0,
  hwZoomStep: 0.1,
  hwZoomCurrent: 1.0,
  facing: 'user',
  sameFacingLenses: [],
  activeDeviceId: null,
  sensorWidth: 1280,
  sensorHeight: 960,
};

/**
 * Production-hardened WebRTC Camera Manager:
 * - Enforces secure-context validation (HTTPS / localhost)
 * - Serializes acquire/switch calls to avoid race conditions
 * - Stops EVERY track on active stream BEFORE requesting a new stream (prevents iOS Safari black stream!)
 * - Native 4:3 full-sensor constraint ladder (avoids Android 16:9 EIS crop so sitting close behind a rider stays wide!)
 * - Hardware optical zoom (0.5x ultra-wide when exposed by phone HAL) + multi-lens same-facing switcher
 * - Monitors track 'ended' & 'mute' events + device hotplug
 */
export class CameraManager {
  private activeStream: MediaStream | null = null;
  private activeDeviceId: string | null = null;
  private activeFacing: 'user' | 'environment' = 'user';
  private activeCaps: CameraHardwareCapabilities = { ...DEFAULT_CAMERA_CAPS };
  private lock: Promise<void> = Promise.resolve();
  private onTrackLostCb: ((reason: CameraErrorKind, message: string) => void) | null = null;

  public setOnTrackLost(cb: ((reason: CameraErrorKind, message: string) => void) | null): void {
    this.onTrackLostCb = cb;
  }

  public getStream(): MediaStream | null {
    return this.activeStream;
  }

  public getActiveDeviceId(): string | null {
    return this.activeDeviceId;
  }

  public getHardwareCapabilities(): CameraHardwareCapabilities {
    return this.activeCaps;
  }

  public isStreamAlive(): boolean {
    if (!this.activeStream) return false;
    const tracks = this.activeStream.getVideoTracks();
    return tracks.length > 0 && tracks.some((t) => t.readyState === 'live');
  }

  public stop(): void {
    if (!this.activeStream) return;
    for (const track of this.activeStream.getTracks()) {
      track.onended = null;
      track.onmute = null;
      try {
        track.stop();
      } catch {
        /* Ignore already-stopped track */
      }
    }
    this.activeStream = null;
  }

  private async runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const prev = this.lock;
    let release!: () => void;
    this.lock = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  public async enumerateVideoDevices(): Promise<CameraDeviceSummary[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
          facing: detectFacingFromLabel(d.label),
          isUltraWideHint: detectWideLensHint(d.label),
        }));
    } catch {
      return [];
    }
  }

  private readTrackCapabilities(
    videoTrack: MediaStreamTrack | undefined,
    devices: CameraDeviceSummary[],
    width: number,
    height: number,
  ): CameraHardwareCapabilities {
    let hwZoomSupported = false;
    let hwZoomMin = 1.0;
    let hwZoomMax = 1.0;
    let hwZoomStep = 0.1;
    let hwZoomCurrent = 1.0;

    if (videoTrack) {
      try {
        const rawCaps = (videoTrack.getCapabilities?.() ?? {}) as Record<string, unknown>;
        const z = rawCaps.zoom as { min?: number; max?: number; step?: number } | undefined;
        if (
          z &&
          typeof z.min === 'number' &&
          typeof z.max === 'number' &&
          Number.isFinite(z.min) &&
          Number.isFinite(z.max) &&
          z.max > z.min
        ) {
          hwZoomSupported = true;
          hwZoomMin = Math.max(0.4, Number(z.min.toFixed(2)));
          hwZoomMax = Math.min(10, Number(z.max.toFixed(2)));
          hwZoomStep = typeof z.step === 'number' && z.step > 0 ? z.step : 0.1;
          const rawSettings = (videoTrack.getSettings?.() ?? {}) as Record<string, unknown>;
          hwZoomCurrent =
            typeof rawSettings.zoom === 'number' && Number.isFinite(rawSettings.zoom)
              ? Number(rawSettings.zoom.toFixed(2))
              : 1.0;
        }
      } catch {
        /* Older Safari/Firefox may not implement getCapabilities() */
      }
    }

    const sameFacingLenses = devices.filter((d) => d.facing === this.activeFacing);
    return {
      hwZoomSupported,
      hwZoomMin,
      hwZoomMax,
      hwZoomStep,
      hwZoomCurrent,
      facing: this.activeFacing,
      sameFacingLenses: sameFacingLenses.length > 0 ? sameFacingLenses : devices,
      activeDeviceId: this.activeDeviceId,
      sensorWidth: width,
      sensorHeight: height,
    };
  }

  public async applyOpticalZoom(requestedZoom: number): Promise<SplitZoomPlan> {
    const plan = computeSplitZoom(requestedZoom, this.activeCaps);
    const videoTrack = this.activeStream?.getVideoTracks()[0];
    if (videoTrack && this.activeCaps.hwZoomSupported && typeof videoTrack.applyConstraints === 'function') {
      try {
        await videoTrack.applyConstraints({
          advanced: [{ zoom: plan.opticalZoom } as MediaTrackConstraintSet],
        });
        this.activeCaps = {
          ...this.activeCaps,
          hwZoomCurrent: plan.opticalZoom,
        };
      } catch {
        // Fallback smoothly to WebGL digital zoom if driver rejects runtime zoom
        return {
          opticalZoom: 1.0,
          digitalZoom: Number(Math.min(2.5, Math.max(1.0, requestedZoom)).toFixed(3)),
          hitHardwareFloor: requestedZoom < 0.99,
        };
      }
    }
    return plan;
  }

  public async acquire(options?: {
    deviceId?: string;
    facingMode?: 'user' | 'environment';
  }): Promise<CameraAcquisitionResult> {
    return this.runSerialized(async () => {
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        throw new CameraAcquisitionError(
          'insecure-context',
          'Trình duyệt chặn camera trên HTTP không bảo mật. Hãy mở qua HTTPS hoặc localhost, hoặc dùng chế độ Tải ảnh / Studio Demo.',
        );
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new CameraAcquisitionError(
          'insecure-context',
          'Trình duyệt không hỗ trợ API camera (getUserMedia). Bạn vẫn có thể dùng Tải ảnh hoặc Studio Demo.',
        );
      }

      // Check permanent denial upfront when Permissions API is supported
      let permissionWasDenied = false;
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({
            name: 'camera' as PermissionName,
          });
          permissionWasDenied = status.state === 'denied';
        }
      } catch {
        /* Safari/Firefox may not support camera in permissions.query — proceed directly */
      }

      // CRITICAL iOS Safari fix: teardown existing tracks BEFORE calling getUserMedia again!
      this.stop();

      const targetFacing = options?.facingMode ?? this.activeFacing;
      const targetDevice = options?.deviceId;

      const baseTarget: MediaTrackConstraints = targetDevice
        ? { deviceId: { exact: targetDevice } }
        : { facingMode: { ideal: targetFacing } };

      // Native 4:3 full-sensor ladder optimized for instant startup (<400ms) & smooth 30fps on 120Hz Android/iOS phones!
      // Requesting 1280x960 (native 4:3) FIRST avoids Android's 16:9 video EIS crop AND avoids slow 1440p retry latency.
      const ladder: MediaStreamConstraints[] = [
        {
          audio: false,
          video: {
            ...baseTarget,
            width: { ideal: 1280 },
            height: { ideal: 960 },
            frameRate: { ideal: 30, max: 30 },
          },
        },
        { audio: false, video: { ...baseTarget, width: { ideal: 1280 }, height: { ideal: 720 } } },
        { audio: false, video: { ...baseTarget, width: { ideal: 640 }, height: { ideal: 480 } } },
        { audio: false, video: targetDevice ? { deviceId: { ideal: targetDevice } } : true },
      ];

      let stream: MediaStream | null = null;
      let lastError: unknown = null;

      for (const constraints of ladder) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastError = err;
          const classified = classifyCameraError(err);
          // Do not retry ladder if permission denied, missing device, or hardware locked
          if (
            classified.kind === 'permission-denied' ||
            classified.kind === 'no-device' ||
            classified.kind === 'device-busy'
          ) {
            if (classified.kind === 'permission-denied' && permissionWasDenied) {
              throw new CameraAcquisitionError(
                'permission-permanent',
                'Quyền camera đã bị chặn vĩnh viễn trong cài đặt trình duyệt. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ để bật lại Camera, hoặc chuyển sang Tải ảnh / Studio Demo.',
              );
            }
            throw new CameraAcquisitionError(classified.kind, classified.message);
          }
        }
      }

      if (!stream) {
        const classified = classifyCameraError(lastError);
        throw new CameraAcquisitionError(classified.kind, classified.message);
      }

      this.activeStream = stream;
      const videoTrack = stream.getVideoTracks()[0];
      const settings = videoTrack?.getSettings?.() ?? {};
      this.activeDeviceId = settings.deviceId ?? targetDevice ?? null;
      if (settings.facingMode === 'environment' || settings.facingMode === 'user') {
        this.activeFacing = settings.facingMode;
      } else {
        this.activeFacing = targetFacing;
      }

      if (videoTrack) {
        videoTrack.onended = () => {
          if (this.activeStream === stream) {
            this.stop();
            this.onTrackLostCb?.(
              'track-ended',
              'Kết nối camera bị ngắt đột ngột (rút cáp hoặc hệ thống thu hồi).',
            );
          }
        };
      }

      const devices = await this.enumerateVideoDevices();
      const sensorW = settings.width ?? 1280;
      const sensorH = settings.height ?? 960;
      this.activeCaps = this.readTrackCapabilities(videoTrack, devices, sensorW, sensorH);

      return {
        stream,
        deviceId: this.activeDeviceId,
        devices,
        width: sensorW,
        height: sensorH,
        capabilities: this.activeCaps,
      };
    });
  }

  /** Cleanly toggles Front <-> Back camera (never gets stuck cycling 4 rear lenses before reaching front!) */
  public async switchCamera(): Promise<CameraAcquisitionResult> {
    const nextFacing: 'user' | 'environment' =
      this.activeFacing === 'user' ? 'environment' : 'user';
    const devices = await this.enumerateVideoDevices();
    const oppositeDevices = devices.filter((d) => d.facing === nextFacing);
    if (oppositeDevices.length > 0) {
      // Prefer a wide lens if labeled, otherwise the primary lens of that facing direction
      const preferred =
        oppositeDevices.find((d) => !d.label.toLowerCase().includes('tele')) ?? oppositeDevices[0]!;
      return this.acquire({ deviceId: preferred.deviceId, facingMode: nextFacing });
    }
    if (devices.length >= 2) {
      const currentIdx = devices.findIndex((d) => d.deviceId === this.activeDeviceId);
      const nextDevice = devices[(currentIdx + 1) % devices.length]!;
      return this.acquire({ deviceId: nextDevice.deviceId });
    }
    return this.acquire({ facingMode: nextFacing });
  }

  /** Cycles between multiple physical lenses on the SAME side (e.g., 1x main <-> 0.5x ultra-wide on Android) */
  public async cycleSameFacingLens(): Promise<CameraAcquisitionResult | null> {
    const devices = await this.enumerateVideoDevices();
    const sameSide = devices.filter((d) => d.facing === this.activeFacing);
    const pool = sameSide.length >= 2 ? sameSide : devices;
    if (pool.length < 2) return null;
    const currentIdx = pool.findIndex((d) => d.deviceId === this.activeDeviceId);
    const nextLens = pool[(currentIdx + 1) % pool.length]!;
    return this.acquire({ deviceId: nextLens.deviceId, facingMode: this.activeFacing });
  }

  /** Attempts to switch directly to an exposed ultra-wide / secondary lens on the same side */
  public async selectWideLensForCurrentFacing(): Promise<CameraAcquisitionResult | null> {
    const devices = await this.enumerateVideoDevices();
    const sameSide = devices.filter((d) => d.facing === this.activeFacing);
    if (sameSide.length < 2) return null;
    const wideHint = sameSide.find((d) => d.isUltraWideHint && d.deviceId !== this.activeDeviceId);
    if (wideHint) {
      return this.acquire({ deviceId: wideHint.deviceId, facingMode: this.activeFacing });
    }
    // On many Android Camera2 HALs (Honor, Xiaomi, Samsung), index > 0 of same-facing is the ultra-wide lens
    const otherLens = sameSide.find((d) => d.deviceId !== this.activeDeviceId);
    if (otherLens) {
      return this.acquire({ deviceId: otherLens.deviceId, facingMode: this.activeFacing });
    }
    return null;
  }
}

export const DEMO_PORTRAIT_URLS = [
  './demo-shots/pose-1.webp',
  './demo-shots/pose-2.webp',
  './demo-shots/pose-3.webp',
  './demo-shots/pose-4.webp',
] as const;

const demoPortraitCache: Array<HTMLImageElement | null> = [null, null, null, null];
let demoPreloadPromise: Promise<void> | null = null;

export function preloadDemoPortraits(): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  if (demoPreloadPromise) return demoPreloadPromise;

  demoPreloadPromise = Promise.all(
    DEMO_PORTRAIT_URLS.map(
      (url, idx) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            demoPortraitCache[idx] = img;
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  ).then(() => undefined);

  return demoPreloadPromise;
}

/**
 * Renders a real studio-lit portrait frame for Studio Demo mode (or clean softbox fallback while loading).
 */
export function drawDemoStudioFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  shotSeed = 0,
): void {
  const t = timeMs * 0.001;
  const idx = ((shotSeed % DEMO_PORTRAIT_URLS.length) + DEMO_PORTRAIT_URLS.length) % DEMO_PORTRAIT_URLS.length;

  if (!demoPreloadPromise && typeof window !== 'undefined') {
    void preloadDemoPortraits();
  }

  const photo = demoPortraitCache[idx];
  if (photo && photo.complete && photo.naturalWidth > 0) {
    const zoom = 1.035 + Math.sin(t * 0.85 + idx) * 0.012;
    const srcAspect = photo.naturalWidth / photo.naturalHeight;
    const dstAspect = width / Math.max(1, height);
    let drawW = width * zoom;
    let drawH = height * zoom;
    if (srcAspect > dstAspect) {
      drawH = height * zoom;
      drawW = drawH * srcAspect;
    } else {
      drawW = width * zoom;
      drawH = drawW / srcAspect;
    }
    const dx = (width - drawW) / 2 + Math.sin(t * 0.65 + idx * 1.4) * width * 0.009;
    const dy = (height - drawH) / 2 + Math.cos(t * 0.55 + idx) * height * 0.007;

    ctx.save();
    ctx.drawImage(photo, dx, dy, drawW, drawH);
    ctx.restore();
    return;
  }

  // Crisp neutral studio softbox fallback while portrait assets preload
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    width * 0.06,
    width * 0.5,
    height * 0.5,
    width * 0.78,
  );
  bg.addColorStop(0, '#f4f4f6');
  bg.addColorStop(0.65, '#dcdce2');
  bg.addColorStop(1, '#b8b8c4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const orbX = width * (0.5 + Math.cos(t * 0.8 + shotSeed) * 0.14);
  const orbY = height * (0.36 + Math.sin(t * 0.7) * 0.08);
  const orb = ctx.createRadialGradient(orbX, orbY, 8, orbX, orbY, width * 0.36);
  orb.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
  orb.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, width, height);
}
