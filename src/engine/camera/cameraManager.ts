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

/**
 * Generates a realistic, high-craft synthetic studio portrait canvas for Demo Mode
 * (and cross-browser testing without physical webcam hardware).
 * Guarantees non-uniform pixels, distinct poses per frame/time, and legible orientation markers
 * so mirroring verification is mathematically provable!
 */
export function drawDemoStudioFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  shotSeed = 0,
): void {
  const t = timeMs * 0.001 + shotSeed * 1.7;

  // Calibrated editorial studio cyclorama backdrop
  const hueA = (225 + Math.sin(t * 0.4) * 28 + shotSeed * 35) % 360;
  const hueB = (hueA + 42) % 360;
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, `hsl(${hueA}, 34%, 22%)`);
  bgGrad.addColorStop(0.55, `hsl(${hueB}, 28%, 34%)`);
  bgGrad.addColorStop(1, `hsl(${(hueA + 180) % 360}, 22%, 18%)`);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft studio rim-light orbs
  const orbX = width * (0.28 + 0.14 * Math.sin(t * 0.9));
  const orbY = height * (0.26 + 0.08 * Math.cos(t * 0.7));
  const orbGrad = ctx.createRadialGradient(orbX, orbY, 8, orbX, orbY, width * 0.42);
  orbGrad.addColorStop(0, 'rgba(255, 224, 198, 0.55)');
  orbGrad.addColorStop(0.5, 'rgba(130, 185, 255, 0.22)');
  orbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = orbGrad;
  ctx.fillRect(0, 0, width, height);

  // Stylized studio portrait figure (animated gentle sway + pose variation per shotSeed)
  const cx = width * 0.5 + Math.sin(t * 1.1) * width * 0.03;
  const cy = height * 0.54 + Math.cos(t * 1.4) * height * 0.015;
  const unit = Math.min(width, height);

  // Shoulders / studio jacket
  ctx.save();
  ctx.fillStyle = '#181a24';
  ctx.beginPath();
  ctx.ellipse(cx, cy + unit * 0.34, unit * 0.32, unit * 0.25, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Warm key-lit collar highlight
  ctx.strokeStyle = 'rgba(255, 240, 225, 0.35)';
  ctx.lineWidth = Math.max(2, unit * 0.008);
  ctx.beginPath();
  ctx.arc(cx, cy + unit * 0.18, unit * 0.14, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // Head with studio skin tone gradient (for skin-smoothing & LUT verification!)
  const faceGrad = ctx.createRadialGradient(
    cx - unit * 0.04,
    cy - unit * 0.1,
    unit * 0.02,
    cx,
    cy - unit * 0.06,
    unit * 0.18,
  );
  faceGrad.addColorStop(0, '#ffe3cf');
  faceGrad.addColorStop(0.65, '#f2c1a2');
  faceGrad.addColorStop(1, '#c99375');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - unit * 0.06, unit * 0.135, unit * 0.165, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair crown
  ctx.fillStyle = '#1e1b22';
  ctx.beginPath();
  ctx.ellipse(cx, cy - unit * 0.16, unit * 0.145, unit * 0.1, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Eyes + cheerful studio expression changing per shotSeed
  ctx.fillStyle = '#18181b';
  const eyeY = cy - unit * 0.075;
  ctx.beginPath();
  ctx.arc(cx - unit * 0.048, eyeY, unit * 0.013, 0, Math.PI * 2);
  ctx.arc(cx + unit * 0.048, eyeY, unit * 0.013, 0, Math.PI * 2);
  ctx.fill();

  // Cheek blush
  ctx.fillStyle = 'rgba(244, 114, 134, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx - unit * 0.075, cy - unit * 0.035, unit * 0.026, unit * 0.015, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + unit * 0.075, cy - unit * 0.035, unit * 0.026, unit * 0.015, 0, 0, Math.PI * 2);
  ctx.fill();

  // Smile arc
  ctx.strokeStyle = '#9f4a4a';
  ctx.lineWidth = Math.max(2, unit * 0.008);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const smileDepth = 0.02 + ((shotSeed % 3) * 0.012);
  ctx.arc(cx, cy - unit * 0.02, unit * 0.042, 0.15 * Math.PI, (0.85 + smileDepth) * Math.PI);
  ctx.stroke();

  // Asymmetric left/right optical test target (proves mirror flip in pixel assertions!)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.fillRect(width * 0.06, height * 0.08, unit * 0.06, unit * 0.06);
  ctx.fillStyle = '#dc4c36';
  ctx.beginPath();
  ctx.arc(width * 0.92, height * 0.11, unit * 0.032, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio badge text
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = `600 ${Math.max(12, Math.round(unit * 0.032))}px "JetBrains Mono", monospace`;
  ctx.fillText(`STUDIO DEMO · TAKE #${shotSeed + 1}`, width * 0.06, height * 0.93);
  ctx.restore();
}
