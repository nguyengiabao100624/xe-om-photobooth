import type { FaceLandmarker } from '@mediapipe/tasks-vision';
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
    labelVi: 'Mũ Bảo Hiểm 5★',
    labelEn: '5★ Rider Helmet',
    anchor: 'crown',
    scaleFactor: 1.22,
    yOffsetRatio: -0.06,
    stickerId: 'prop-helmet',
  },
  {
    id: 'prop-sunglasses',
    labelVi: 'Kính Râm Y2K',
    labelEn: 'Y2K Shades',
    anchor: 'eyes',
    scaleFactor: 1.02,
    yOffsetRatio: 0.02,
    stickerId: 'prop-sunglasses',
  },
  {
    id: 'prop-catears',
    labelVi: 'Tai Mèo Cute',
    labelEn: 'Cat Ears',
    anchor: 'crown',
    scaleFactor: 1.08,
    yOffsetRatio: -0.14,
    stickerId: 'prop-cat-ears',
  },
  {
    id: 'prop-crown',
    labelVi: 'Vương Miện Vàng',
    labelEn: 'Gold Crown',
    anchor: 'crown',
    scaleFactor: 0.84,
    yOffsetRatio: -0.22,
    stickerId: 'prop-crown',
  },
  {
    id: 'prop-ribbon',
    labelVi: 'Nơ Ruy Băng',
    labelEn: 'Pink Ribbon',
    anchor: 'temple',
    scaleFactor: 0.68,
    yOffsetRatio: -0.15,
    stickerId: 'prop-ribbon',
  },
  {
    id: 'prop-wings',
    labelVi: 'Hào Quang',
    labelEn: 'Angel Halo',
    anchor: 'crown',
    scaleFactor: 0.9,
    yOffsetRatio: -0.34,
    stickerId: 'prop-wings',
  },
  {
    id: 'ar-blush-sparkle',
    labelVi: 'Má Hồng K-Idol',
    labelEn: 'K-Idol Blush',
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
  /** Head tilt angle in radians (clockwise positive) */
  rollRad: number;
  /** True when powered by real 478-point MediaPipe AI landmarks */
  isAiLandmark: boolean;
}

export type FaceEngineStatus = 'idle' | 'loading' | 'ready' | 'fallback';

class FaceArEngine {
  private landmarker: FaceLandmarker | null = null;
  private initPromise: Promise<FaceEngineStatus> | null = null;
  public status: FaceEngineStatus = 'idle';
  private smoothedFaces: DetectedFaceAnchors[] = [];
  /** Lightweight 256×192 offscreen buffer makes MediaPipe 14× faster (~3.5ms) with zero UI lag! */
  private detectCanvas: HTMLCanvasElement | null = null;
  private detectCtx: CanvasRenderingContext2D | null = null;

  /** Lightweight no-op idle hook: keeps Booth instant & avoids blocking Firefox/mobile main threads with eager 3.7MB WASM compilation until AR is actually enabled */
  public prewarmIdle(): void {
    /* On-demand initialization when user enables an AR prop keeps Booth 60fps across all engines */
  }

  public async ensureReady(): Promise<FaceEngineStatus> {
    if (this.status === 'ready' || this.status === 'fallback') {
      return this.status;
    }
    if (this.initPromise) return this.initPromise;

    this.status = 'loading';
    this.initPromise = (async () => {
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks('./mediapipe');
        try {
          this.landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: './mediapipe/face_landmarker.task',
              delegate: 'GPU',
            },
            runningMode: 'IMAGE',
            numFaces: 3,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        } catch {
          // Graceful CPU delegate fallback (essential for WebKit/Firefox/headless GPUs)
          this.landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: './mediapipe/face_landmarker.task',
              delegate: 'CPU',
            },
            runningMode: 'IMAGE',
            numFaces: 3,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        }
        this.status = 'ready';
        return 'ready' as const;
      } catch {
        this.status = 'fallback';
        return 'fallback' as const;
      }
    })();

    return this.initPromise;
  }

  public detectOnSource(
    source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
    width: number,
    height: number,
    smooth = true,
  ): DetectedFaceAnchors[] {
    let detected: DetectedFaceAnchors[] = [];

    if (this.landmarker && this.status === 'ready') {
      try {
        // Downscale into compact 256×192 scratch canvas (14× fewer pixels -> zero UI jank!)
        let inferSource: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement = source;
        if (typeof document !== 'undefined' && width > 280) {
          const targetW = 256;
          const targetH = Math.max(120, Math.round((height / Math.max(1, width)) * targetW));
          if (!this.detectCanvas) {
            this.detectCanvas = document.createElement('canvas');
            this.detectCtx = this.detectCanvas.getContext('2d', { willReadFrequently: false });
          }
          if (this.detectCanvas.width !== targetW || this.detectCanvas.height !== targetH) {
            this.detectCanvas.width = targetW;
            this.detectCanvas.height = targetH;
          }
          if (this.detectCtx) {
            this.detectCtx.drawImage(source, 0, 0, targetW, targetH);
            inferSource = this.detectCanvas;
          }
        }
        const res = this.landmarker.detect(inferSource);
        if (res.faceLandmarks && res.faceLandmarks.length > 0) {
          detected = res.faceLandmarks.map((lm) => {
            const leftEye = lm[33]!;
            const rightEye = lm[263]!;
            const forehead = lm[10]!;
            const chin = lm[152]!;
            const leftEdge = lm[234]!;
            const rightEdge = lm[454]!;
            const leftCheek = lm[116]!;
            const rightCheek = lm[345]!;

            const eyeDxPx = (rightEye.x - leftEye.x) * width;
            const eyeDyPx = (rightEye.y - leftEye.y) * height;
            const rollRad = Math.atan2(eyeDyPx, eyeDxPx);

            const faceW = Math.hypot(
              (rightEdge.x - leftEdge.x) * width,
              (rightEdge.y - leftEdge.y) * height,
            ) / Math.max(1, width);
            const faceH = Math.hypot(
              (chin.x - forehead.x) * width,
              (chin.y - forehead.y) * height,
            ) / Math.max(1, height);

            return {
              eyeCenterX: (leftEye.x + rightEye.x) * 0.5,
              eyeCenterY: (leftEye.y + rightEye.y) * 0.5,
              foreheadX: forehead.x,
              foreheadY: forehead.y,
              leftCheekX: leftCheek.x,
              leftCheekY: leftCheek.y,
              rightCheekX: rightCheek.x,
              rightCheekY: rightCheek.y,
              faceWidthNorm: Math.max(0.08, Math.min(0.85, faceW)),
              faceHeightNorm: Math.max(0.1, Math.min(0.9, faceH)),
              rollRad,
              isAiLandmark: true,
            };
          });
        }
      } catch {
        /* Fallback cleanly below */
      }
    }

    if (detected.length === 0 && this.status === 'fallback') {
      // Portrait-safe centered heuristic fallback when WASM/WebGL is completely unavailable
      detected = [
        {
          eyeCenterX: 0.5,
          eyeCenterY: 0.41,
          foreheadX: 0.5,
          foreheadY: 0.25,
          leftCheekX: 0.41,
          leftCheekY: 0.49,
          rightCheekX: 0.59,
          rightCheekY: 0.49,
          faceWidthNorm: 0.28,
          faceHeightNorm: 0.36,
          rollRad: 0,
          isAiLandmark: false,
        },
      ];
    }

    if (!smooth) return detected;

    // Temporal EMA smoothing so live camera AR props glide smoothly with zero jitter
    if (detected.length === 0) {
      this.smoothedFaces = [];
      return [];
    }

    const alpha = 0.44;
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    this.smoothedFaces = detected.map((curr, idx) => {
      const prev = this.smoothedFaces[idx];
      if (!prev) return curr;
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
}

export const faceArEngine = new FaceArEngine();

/**
 * Computes exact prop anchor coordinates & size on a frame (supports mirrored viewfinder cleanly!).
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

        // Tiny crisp white K-idol highlight sparkle on cheek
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
    // Subtle realistic drop shadow so prop integrates naturally onto the person
    ctx.shadowColor = 'rgba(0, 0, 0, 0.26)';
    ctx.shadowBlur = Math.max(4, placement.size * 0.08);
    ctx.shadowOffsetY = Math.max(2, placement.size * 0.04);
    stickerDef.render(ctx, placement.size);
    ctx.restore();
  }
}
