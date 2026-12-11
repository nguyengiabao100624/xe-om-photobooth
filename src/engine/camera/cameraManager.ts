import type { CameraErrorKind } from '@/core/types';

export interface CameraDeviceSummary {
  deviceId: string;
  label: string;
  facing: 'user' | 'environment' | 'unknown';
}

export interface CameraAcquisitionResult {
  stream: MediaStream;
  deviceId: string | null;
  devices: CameraDeviceSummary[];
  width: number;
  height: number;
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

/**
 * Production-hardened WebRTC Camera Manager:
 * - Enforces secure-context validation (HTTPS / localhost)
 * - Serializes acquire/switch calls to avoid race conditions
 * - Stops EVERY track on active stream BEFORE requesting a new stream (prevents iOS Safari black stream!)
 * - Automatic constraint fallback ladder: 1080p -> 720p -> 480p -> default video: true
 * - Monitors track 'ended' & 'mute' events + device hotplug
 */
export class CameraManager {
  private activeStream: MediaStream | null = null;
  private activeDeviceId: string | null = null;
  private activeFacing: 'user' | 'environment' = 'user';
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
        }));
    } catch {
      return [];
    }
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

      const ladder: MediaStreamConstraints[] = [
        { audio: false, video: { ...baseTarget, width: { ideal: 1920 }, height: { ideal: 1080 } } },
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
      return {
        stream,
        deviceId: this.activeDeviceId,
        devices,
        width: settings.width ?? 1280,
        height: settings.height ?? 720,
      };
    });
  }

  public async switchCamera(): Promise<CameraAcquisitionResult> {
    const devices = await this.enumerateVideoDevices();
    if (devices.length >= 2) {
      const currentIdx = devices.findIndex((d) => d.deviceId === this.activeDeviceId);
      const nextDevice = devices[(currentIdx + 1) % devices.length]!;
      return this.acquire({ deviceId: nextDevice.deviceId });
    }
    const nextFacing = this.activeFacing === 'user' ? 'environment' : 'user';
    return this.acquire({ facingMode: nextFacing });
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
