import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { computeCoverCrop } from '@/core/layouts/layoutSolver';
import { STICKER_BY_ID } from '@/engine/compositor/frameStyles';

export type ArFacePropId =
  | 'none'
  | 'prop-helmet'
  | 'prop-sunglasses'
  | 'prop-catears'
  | 'prop-crown'
  | 'prop-ribbon'
  | 'prop-wings'
  | 'ar-blush-sparkle';

export interface ArFacePropSpec {
  id: ArFacePropId;
  labelVi: string;
  labelEn: string;
  anchor: 'crown' | 'eyes' | 'temple' | 'cheeks';
  scaleFactor: number;
  yOffsetRatio: number;
  stickerId?: string;
}

export const AR_FACE_PROPS: readonly ArFacePropSpec[] = [
  {
    id: 'none',
    labelVi: 'Tắt AR',
    labelEn: 'AR Off',
    anchor: 'eyes',
    scaleFactor: 1,
    yOffsetRatio: 0,
  },
  {
    id: 'prop-helmet',
    labelVi: 'Mũ Xe Ôm',
    labelEn: '5★ Helmet',
    anchor: 'crown',
    scaleFactor: 1.24,
    yOffsetRatio: -0.05,
    stickerId: 'prop-helmet',
  },
  {
    id: 'prop-sunglasses',
    labelVi: 'Kính Râm',
    labelEn: 'Y2K Shades',
    anchor: 'eyes',
    scaleFactor: 1.04,
    yOffsetRatio: 0.01,
    stickerId: 'prop-sunglasses',
  },
  {
    id: 'prop-catears',
    labelVi: 'Tai Mèo',
    labelEn: 'Cat Ears',
    anchor: 'crown',
    scaleFactor: 1.08,
    yOffsetRatio: -0.14,
    stickerId: 'prop-cat-ears',
  },
  {
    id: 'prop-crown',
    labelVi: 'Vương Miện',
    labelEn: 'Crown',
    anchor: 'crown',
    scaleFactor: 0.86,
    yOffsetRatio: -0.2,
    stickerId: 'prop-crown',
  },
  {
    id: 'prop-ribbon',
    labelVi: 'Nơ Hồng',
    labelEn: 'Ribbon',
    anchor: 'temple',
    scaleFactor: 0.68,
    yOffsetRatio: -0.15,
    stickerId: 'prop-ribbon',
  },
  {
    id: 'prop-wings',
    labelVi: 'Hào Quang',
    labelEn: 'Halo',
    anchor: 'crown',
    scaleFactor: 0.92,
    yOffsetRatio: -0.32,
    stickerId: 'prop-wings',
  },
  {
    id: 'ar-blush-sparkle',
    labelVi: 'Má Hồng',
    labelEn: 'Blush',
    anchor: 'cheeks',
    scaleFactor: 1,
    yOffsetRatio: 0,
  },
];

export interface DetectedFaceAnchors {
  /** Normalized [0..1] eye midpoint */
  eyeCenterX: number;
  eyeCenterY: number;
  /** Normalized [0..1] forehead top */
  foreheadX: number;
  foreheadY: number;
  /** Normalized [0..1] cheeks */
  leftCheekX: number;
  leftCheekY: number;
  rightCheekX: number;
  rightCheekY: number;
  /** Normalized face width relative to frame width */
  faceWidthNorm: number;
  /** Normalized face height relative to frame height */
  faceHeightNorm: number;
  /** Head tilt angle in radians (clockwise positive in pixel space) */
  rollRad: number;
  /** True when powered by real 478-point MediaPipe AI landmarks */
  isAiLandmark: boolean;
}

export type FaceEngineStatus = 'idle' | 'loading' | 'ready' | 'error';

const CDN_WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

function resolveLocalMediapipeBase(): string {
  if (typeof window !== 'undefined' && typeof window.location?.href === 'string') {
    try {
      return new URL('mediapipe/', window.location.href).href.replace(/\/$/, '');
    } catch {
      /* fallback below */
    }
  }
  return './mediapipe';
}

function extractAnchorsFromLandmarks(
  faceLandmarks: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>,
  pixelW: number,
  pixelH: number,
): DetectedFaceAnchors[] {
  const safeW = Math.max(1, pixelW);
  const safeH = Math.max(1, pixelH);

  return faceLandmarks.map((lm) => {
    const eyeA = lm[33]!;
    const eyeB = lm[263]!;
    // Ensure leftEye is strictly the screen-left eye so rollRad stays in (-PI/2, +PI/2)
    // even when detection runs on an already-mirrored display canvas!
    const screenLeftEye = eyeA.x <= eyeB.x ? eyeA : eyeB;
    const screenRightEye = eyeA.x <= eyeB.x ? eyeB : eyeA;

    const forehead = lm[10]!;
    const chin = lm[152]!;
    const edgeA = lm[234]!;
    const edgeB = lm[454]!;
    const cheekA = lm[116]!;
    const cheekB = lm[345]!;
    const leftCheek = cheekA.x <= cheekB.x ? cheekA : cheekB;
    const rightCheek = cheekA.x <= cheekB.x ? cheekB : cheekA;

    const eyeDxPx = (screenRightEye.x - screenLeftEye.x) * safeW;
    const eyeDyPx = (screenRightEye.y - screenLeftEye.y) * safeH;
    const rollRad = Math.atan2(eyeDyPx, eyeDxPx);

    const faceWpx = Math.hypot(
      (edgeB.x - edgeA.x) * safeW,
      (edgeB.y - edgeA.y) * safeH,
    );
    const faceHpx = Math.hypot(
      (chin.x - forehead.x) * safeW,
      (chin.y - forehead.y) * safeH,
    );

    return {
      eyeCenterX: (screenLeftEye.x + screenRightEye.x) * 0.5,
      eyeCenterY: (screenLeftEye.y + screenRightEye.y) * 0.5,
      foreheadX: forehead.x,
      foreheadY: forehead.y,
      leftCheekX: leftCheek.x,
      leftCheekY: leftCheek.y,
      rightCheekX: rightCheek.x,
      rightCheekY: rightCheek.y,
      faceWidthNorm: Math.max(0.08, Math.min(0.95, faceWpx / safeW)),
      faceHeightNorm: Math.max(0.1, Math.min(0.98, faceHpx / safeH)),
      rollRad,
      isAiLandmark: true,
    };
  });
}

class FaceArEngine {
  private landmarker: FaceLandmarker | null = null;
  private initPromise: Promise<FaceEngineStatus> | null = null;
  public status: FaceEngineStatus = 'idle';
  private smoothedFaces: DetectedFaceAnchors[] = [];
  private lastNonEmptyAt = 0;
  private consecutiveErrors = 0;
  /** Compact 256px offscreen scratch canvas synced 1:1 with the visible viewfinder crop & mirror */
  private detectCanvas: HTMLCanvasElement | null = null;
  private detectCtx: CanvasRenderingContext2D | null = null;

  /** Lightweight no-op idle hook: keeps Booth mount instant until user enables an AR prop */
  public prewarmIdle(): void {
    /* On-demand initialization keeps Booth 60fps across mobile & desktop browsers */
  }

  public resetTracking(): void {
    this.smoothedFaces = [];
    this.lastNonEmptyAt = 0;
  }

  public async ensureReady(forceRetry = false): Promise<FaceEngineStatus> {
    if (this.status === 'ready' && this.landmarker) {
      return 'ready';
    }
    if (!forceRetry && this.initPromise) {
      return this.initPromise;
    }
    if (forceRetry) {
      this.initPromise = null;
    }

    this.status = 'loading';
    this.initPromise = (async () => {
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const localBase = resolveLocalMediapipeBase();

        // Try local bundled WASM/model first, then official CDN fallback (handles cross-origin domain redirects cleanly).
        // Prefer CPU (XNNPACK SIMD) FIRST so mobile Adreno/Mali GPUs (Honor Magic 5 Pro, Samsung, iPhone)
        // never conflict with our live WebGL2 filter shader or suffer ReadPixels GPU stalls!
        const attempts: Array<{
          wasmRoot: string;
          modelPath: string;
          delegate: 'CPU' | 'GPU';
        }> = [
          { wasmRoot: localBase, modelPath: `${localBase}/face_landmarker.task`, delegate: 'CPU' },
          { wasmRoot: localBase, modelPath: `${localBase}/face_landmarker.task`, delegate: 'GPU' },
          { wasmRoot: CDN_WASM_ROOT, modelPath: CDN_MODEL_URL, delegate: 'CPU' },
        ];

        let created: FaceLandmarker | null = null;
        for (const attempt of attempts) {
          try {
            const fileset = await vision.FilesetResolver.forVisionTasks(attempt.wasmRoot);
            created = await vision.FaceLandmarker.createFromOptions(fileset, {
              baseOptions: {
                modelAssetPath: attempt.modelPath,
                delegate: attempt.delegate,
              },
              runningMode: 'IMAGE',
              numFaces: 3,
              minFaceDetectionConfidence: 0.35,
              minFacePresenceConfidence: 0.35,
              minTrackingConfidence: 0.35,
            });
            break;
          } catch {
            /* Try next delegate / source cleanly */
          }
        }

        if (created) {
          this.landmarker = created;
          this.consecutiveErrors = 0;
          this.status = 'ready';
          return 'ready' as const;
        }
      } catch {
        /* Dynamic import or WASM unsupported */
      }

      this.status = 'error';
      this.initPromise = null;
      return 'error' as const;
    })();

    return this.initPromise;
  }

  private ensureScratchCanvas(targetW: number, targetH: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    if (!this.detectCanvas) {
      this.detectCanvas = document.createElement('canvas');
      this.detectCtx = this.detectCanvas.getContext('2d', { willReadFrequently: false });
    }
    if (this.detectCanvas.width !== targetW || this.detectCanvas.height !== targetH) {
      this.detectCanvas.width = targetW;
      this.detectCanvas.height = targetH;
    }
    return this.detectCtx;
  }

  private applyTemporalSmoothing(
    detected: DetectedFaceAnchors[],
    smooth: boolean,
  ): DetectedFaceAnchors[] {
    if (!smooth) return detected;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (detected.length === 0) {
      // Short 180ms grace hold prevents 1-frame prop flicker on bumpy scooter rides, then clears cleanly
      if (this.smoothedFaces.length > 0 && now - this.lastNonEmptyAt < 180) {
        return this.smoothedFaces;
      }
      this.smoothedFaces = [];
      return [];
    }

    this.lastNonEmptyAt = now;
    const alpha = 0.52;
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    this.smoothedFaces = detected.map((curr, idx) => {
      const prev = this.smoothedFaces[idx];
      if (!prev) return curr;
      // Snap immediately if face moved rapidly (e.g. camera flip or sudden turn)
      if (Math.hypot(curr.eyeCenterX - prev.eyeCenterX, curr.eyeCenterY - prev.eyeCenterY) > 0.22) {
        return curr;
      }
      return {
        eyeCenterX: lerp(prev.eyeCenterX, curr.eyeCenterX),
        eyeCenterY: lerp(prev.eyeCenterY, curr.eyeCenterY),
        foreheadX: lerp(prev.foreheadX, curr.foreheadX),
        foreheadY: lerp(prev.foreheadY, curr.foreheadY),
        leftCheekX: lerp(prev.leftCheekX, curr.leftCheekX),
        leftCheekY: lerp(prev.leftCheekY, curr.leftCheekY),
        rightCheekX: lerp(prev.rightCheekX, curr.rightCheekX),
        rightCheekY: lerp(prev.rightCheekY, curr.rightCheekY),
        faceWidthNorm: lerp(prev.faceWidthNorm, curr.faceWidthNorm),
        faceHeightNorm: lerp(prev.faceHeightNorm, curr.faceHeightNorm),
        rollRad: lerp(prev.rollRad, curr.rollRad),
        isAiLandmark: curr.isAiLandmark,
      };
    });

    return this.smoothedFaces;
  }

  /**
   * EXACT screen-space viewport detection:
   * Crops & mirrors the input identically to the live WebGL2 viewfinder (targetAspect + digitalZoom + mirror),
   * then runs 478-pt MediaPipe FaceLandmarker directly on that exact frame!
   * Guarantees ZERO aspect-ratio drift, ZERO mirror inversion, and PIXEL-EXACT alignment on portrait Android/iOS phones.
   */
  public detectOnViewport(
    source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
    srcW: number,
    srcH: number,
    targetAspect: number,
    digitalZoom: number,
    mirrored: boolean,
    smooth = true,
  ): DetectedFaceAnchors[] {
    if (!this.landmarker || this.status !== 'ready' || srcW < 2 || srcH < 2) {
      return [];
    }

    const safeAspect = Number.isFinite(targetAspect) && targetAspect > 0.2 ? targetAspect : srcW / srcH;
    const maxEdge = 256;
    const targetW =
      safeAspect >= 1 ? maxEdge : Math.max(96, Math.round(maxEdge * safeAspect));
    const targetH =
      safeAspect >= 1 ? Math.max(96, Math.round(maxEdge / safeAspect)) : maxEdge;

    const ctx = this.ensureScratchCanvas(targetW, targetH);
    if (!ctx || !this.detectCanvas) return [];

    try {
      const crop = computeCoverCrop(srcW, srcH, targetW, targetH, {
        offsetX: 0,
        offsetY: 0,
        zoom: Math.max(1.0, Math.min(2.5, digitalZoom)),
      });
      ctx.save();
      ctx.clearRect(0, 0, targetW, targetH);
      if (mirrored) {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, targetW, targetH);
      ctx.restore();

      const res = this.landmarker.detect(this.detectCanvas);
      this.consecutiveErrors = 0;
      const detected =
        res.faceLandmarks && res.faceLandmarks.length > 0
          ? extractAnchorsFromLandmarks(res.faceLandmarks, targetW, targetH)
          : [];
      return this.applyTemporalSmoothing(detected, smooth);
    } catch {
      this.consecutiveErrors += 1;
      if (this.consecutiveErrors >= 5) {
        this.status = 'error';
        this.initPromise = null;
      }
      return [];
    }
  }

  /**
   * Backwards-compatible full-frame detection (used by StudioEditorView for static captured photos).
   */
  public detectOnSource(
    source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
    width: number,
    height: number,
    smooth = true,
  ): DetectedFaceAnchors[] {
    if (!this.landmarker || this.status !== 'ready' || width < 2 || height < 2) {
      return [];
    }

    let inferSource: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement = source;
    let inferW = width;
    let inferH = height;

    if (typeof document !== 'undefined' && Math.max(width, height) > 280) {
      const scale = 256 / Math.max(width, height);
      inferW = Math.max(96, Math.round(width * scale));
      inferH = Math.max(96, Math.round(height * scale));
      const ctx = this.ensureScratchCanvas(inferW, inferH);
      if (ctx && this.detectCanvas) {
        ctx.clearRect(0, 0, inferW, inferH);
        ctx.drawImage(source, 0, 0, inferW, inferH);
        inferSource = this.detectCanvas;
      }
    }

    try {
      const res = this.landmarker.detect(inferSource);
      this.consecutiveErrors = 0;
      const detected =
        res.faceLandmarks && res.faceLandmarks.length > 0
          ? extractAnchorsFromLandmarks(res.faceLandmarks, inferW, inferH)
          : [];
      return this.applyTemporalSmoothing(detected, smooth);
    } catch {
      return [];
    }
  }
}

export const faceArEngine = new FaceArEngine();

/**
 * Computes exact prop anchor coordinates & size on a frame.
 * Pass `mirrored = false` when landmarks were already detected in screen-space via `detectOnViewport`.
 */
export function resolvePropPlacementForFace(
  face: DetectedFaceAnchors,
  propId: ArFacePropId,
  width: number,
  height: number,
  mirrored: boolean,
  timeMs = 0,
): { x: number; y: number; size: number; rotationRad: number } | null {
  const spec = AR_FACE_PROPS.find((p) => p.id === propId);
  if (!spec || propId === 'none') return null;

  const mapX = (nx: number) => (mirrored ? 1 - nx : nx) * width;
  const mapY = (ny: number) => ny * height;
  const roll = mirrored ? -face.rollRad : face.rollRad;
  const faceWpx = face.faceWidthNorm * width;
  const faceHpx = face.faceHeightNorm * height;

  // Normal vector pointing "up" from forehead along tilted head axis
  const upX = Math.sin(roll);
  const upY = -Math.cos(roll);

  let x = mapX(face.eyeCenterX);
  let y = mapY(face.eyeCenterY);

  if (spec.anchor === 'crown') {
    const floatLift = propId === 'prop-wings' ? Math.sin(timeMs * 0.004) * faceHpx * 0.035 : 0;
    const offset = Math.abs(spec.yOffsetRatio) * faceHpx + floatLift;
    x = mapX(face.foreheadX) + upX * offset;
    y = mapY(face.foreheadY) + upY * offset;
  } else if (spec.anchor === 'temple') {
    const offsetUp = 0.22 * faceHpx;
    const offsetSide = 0.36 * faceWpx * (mirrored ? -1 : 1);
    x = mapX(face.foreheadX) + upX * offsetUp + Math.cos(roll) * offsetSide;
    y = mapY(face.foreheadY) + upY * offsetUp + Math.sin(roll) * offsetSide;
  } else if (spec.anchor === 'eyes') {
    x = mapX(face.eyeCenterX);
    y = mapY(face.eyeCenterY) + spec.yOffsetRatio * faceHpx;
  }

  return {
    x,
    y,
    size: Math.max(36, faceWpx * spec.scaleFactor),
    rotationRad: roll,
  };
}

/**
 * Draws the active AR Face Prop onto ANY 2D canvas (live viewfinder OR captured high-res shot!).
 */
export function drawArFacePropsOnCanvas(
  ctx: CanvasRenderingContext2D,
  faces: readonly DetectedFaceAnchors[],
  propId: ArFacePropId,
  width: number,
  height: number,
  mirrored: boolean,
  timeMs = 0,
): void {
  if (propId === 'none' || faces.length === 0) return;
  const spec = AR_FACE_PROPS.find((p) => p.id === propId);
  if (!spec) return;

  for (const face of faces) {
    if (propId === 'ar-blush-sparkle') {
      const mapX = (nx: number) => (mirrored ? 1 - nx : nx) * width;
      const mapY = (ny: number) => ny * height;
      const blushR = Math.max(12, face.faceWidthNorm * width * 0.19);
      const cheeks = [
        { x: mapX(face.leftCheekX), y: mapY(face.leftCheekY) },
        { x: mapX(face.rightCheekX), y: mapY(face.rightCheekY) },
      ];
      ctx.save();
      for (const ch of cheeks) {
        const g = ctx.createRadialGradient(ch.x, ch.y, 1, ch.x, ch.y, blushR);
        g.addColorStop(0, 'rgba(255, 105, 145, 0.44)');
        g.addColorStop(0.55, 'rgba(255, 132, 168, 0.20)');
        g.addColorStop(1, 'rgba(255, 132, 168, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, blushR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp white K-idol highlight sparkle on cheek
        const sp = blushR * 0.24 * (0.85 + 0.15 * Math.sin(timeMs * 0.006));
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.moveTo(ch.x, ch.y - sp);
        ctx.quadraticCurveTo(ch.x, ch.y, ch.x + sp, ch.y);
        ctx.quadraticCurveTo(ch.x, ch.y, ch.x, ch.y + sp);
        ctx.quadraticCurveTo(ch.x, ch.y, ch.x - sp, ch.y);
        ctx.quadraticCurveTo(ch.x, ch.y, ch.x, ch.y - sp);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    const placement = resolvePropPlacementForFace(face, propId, width, height, mirrored, timeMs);
    const stickerDef = spec.stickerId ? STICKER_BY_ID[spec.stickerId] : undefined;
    if (!placement || !stickerDef) continue;

    ctx.save();
    ctx.translate(placement.x, placement.y);
    ctx.rotate(placement.rotationRad);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.26)';
    ctx.shadowBlur = Math.max(4, placement.size * 0.08);
    ctx.shadowOffsetY = Math.max(2, placement.size * 0.04);
    stickerDef.render(ctx, placement.size);
    ctx.restore();
  }
}
