import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { computeCoverCrop } from '@/core/layouts/layoutSolver';
import {
  AR_CATEGORIES,
  AR_EFFECT_BY_ID,
  AR_EFFECT_CATALOG,
  LIVE_FX_OPTIONS,
} from '@/engine/ar/arCatalog';
import { drawStudioArEffect, renderArEffectThumbnail } from '@/engine/ar/arFaceRenderers';
import { drawLiveAtmosphereFx } from '@/engine/ar/arLiveFxRenderer';
import type {
  ArCategoryId,
  ArEffectSpec,
  ArFacePropId,
  DetectedFaceAnchors,
  FaceEngineStatus,
  LiveAtmosphereFxId,
} from '@/engine/ar/arTypes';

export {
  AR_CATEGORIES,
  AR_EFFECT_BY_ID,
  AR_EFFECT_CATALOG,
  LIVE_FX_OPTIONS,
  drawLiveAtmosphereFx,
  renderArEffectThumbnail,
};
export type {
  ArCategoryId,
  ArEffectSpec,
  ArFacePropId,
  DetectedFaceAnchors,
  FaceEngineStatus,
  LiveAtmosphereFxId,
};

/** Backwards-compatible alias exposing the core AR props plus 'none' for Studio autofit */
export const AR_FACE_PROPS: readonly ArEffectSpec[] = [
  {
    id: 'none',
    category: 'xeom',
    labelVi: 'Tắt AR',
    labelEn: 'AR Off',
    style: 'helmet',
    variant: 'none',
    primary: '#94a3b8',
    secondary: '#cbd5e1',
    accent: '#ffffff',
  },
  ...AR_EFFECT_CATALOG,
];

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

/**
 * Extracts 12 precision anatomical anchors from MediaPipe's 478-point face mesh:
 * eyes, pupils distance, nose bridge, nose tip, lips & mouth openness, forehead, chin, cheeks, temples, roll & yaw!
 */
function extractAnchorsFromLandmarks(
  faceLandmarks: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>,
  pixelW: number,
  pixelH: number,
): DetectedFaceAnchors[] {
  const safeW = Math.max(1, pixelW);
  const safeH = Math.max(1, pixelH);

  return faceLandmarks.map((lm) => {
    // True eye centers using inner & outer corners of each eye
    const eye1Outer = lm[33]!;
    const eye1Inner = lm[133]!;
    const eye2Inner = lm[362]!;
    const eye2Outer = lm[263]!;
    const eye1 = {
      x: (eye1Outer.x + eye1Inner.x) * 0.5,
      y: (eye1Outer.y + eye1Inner.y) * 0.5,
    };
    const eye2 = {
      x: (eye2Inner.x + eye2Outer.x) * 0.5,
      y: (eye2Inner.y + eye2Outer.y) * 0.5,
    };

    const screenLeftEye = eye1.x <= eye2.x ? eye1 : eye2;
    const screenRightEye = eye1.x <= eye2.x ? eye2 : eye1;

    const forehead = lm[10]!;
    const chin = lm[152]!;
    const noseBridge = lm[168] ?? { x: (eye1.x + eye2.x) * 0.5, y: (eye1.y + eye2.y) * 0.5 };
    const noseTip = lm[1] ?? noseBridge;
    const upperLip = lm[13] ?? noseTip;
    const lowerLip = lm[14] ?? upperLip;
    const mouthCornerA = lm[61] ?? upperLip;
    const mouthCornerB = lm[291] ?? upperLip;

    const edgeA = lm[234]!;
    const edgeB = lm[454]!;
    const leftTemple = edgeA.x <= edgeB.x ? edgeA : edgeB;
    const rightTemple = edgeA.x <= edgeB.x ? edgeB : edgeA;

    const cheekA = lm[116]!;
    const cheekB = lm[345]!;
    const leftCheek = cheekA.x <= cheekB.x ? cheekA : cheekB;
    const rightCheek = cheekA.x <= cheekB.x ? cheekB : cheekA;

    const eyeDxPx = (screenRightEye.x - screenLeftEye.x) * safeW;
    const eyeDyPx = (screenRightEye.y - screenLeftEye.y) * safeH;
    const rollRad = Math.atan2(eyeDyPx, eyeDxPx);
    const eyeDistPx = Math.hypot(eyeDxPx, eyeDyPx);

    const faceWpx = Math.hypot(
      (rightTemple.x - leftTemple.x) * safeW,
      (rightTemple.y - leftTemple.y) * safeH,
    );
    const faceHpx = Math.hypot(
      (chin.x - forehead.x) * safeW,
      (chin.y - forehead.y) * safeH,
    );
    const mouthWpx = Math.hypot(
      (mouthCornerB.x - mouthCornerA.x) * safeW,
      (mouthCornerB.y - mouthCornerA.y) * safeH,
    );
    const mouthOpenPx = Math.hypot(
      (lowerLip.x - upperLip.x) * safeW,
      (lowerLip.y - upperLip.y) * safeH,
    );

    const eyeMidX = (screenLeftEye.x + screenRightEye.x) * 0.5;
    const yawApprox = Math.max(
      -1,
      Math.min(1, ((noseTip.x - eyeMidX) * safeW) / Math.max(12, faceWpx * 0.35)),
    );

    return {
      eyeCenterX: eyeMidX,
      eyeCenterY: (screenLeftEye.y + screenRightEye.y) * 0.5,
      leftEyeX: screenLeftEye.x,
      leftEyeY: screenLeftEye.y,
      rightEyeX: screenRightEye.x,
      rightEyeY: screenRightEye.y,
      eyeDistNorm: Math.max(0.04, Math.min(0.65, eyeDistPx / safeW)),
      noseBridgeX: noseBridge.x,
      noseBridgeY: noseBridge.y,
      noseTipX: noseTip.x,
      noseTipY: noseTip.y,
      mouthCenterX: (upperLip.x + lowerLip.x) * 0.5,
      mouthCenterY: (upperLip.y + lowerLip.y) * 0.5,
      mouthWidthNorm: Math.max(0.03, Math.min(0.5, mouthWpx / safeW)),
      mouthOpenNorm: Math.max(0, Math.min(0.4, mouthOpenPx / Math.max(1, faceHpx))),
      foreheadX: forehead.x,
      foreheadY: forehead.y,
      chinX: chin.x,
      chinY: chin.y,
      leftCheekX: leftCheek.x,
      leftCheekY: leftCheek.y,
      rightCheekX: rightCheek.x,
      rightCheekY: rightCheek.y,
      leftTempleX: leftTemple.x,
      leftTempleY: leftTemple.y,
      rightTempleX: rightTemple.x,
      rightTempleY: rightTemple.y,
      faceWidthNorm: Math.max(0.08, Math.min(0.95, faceWpx / safeW)),
      faceHeightNorm: Math.max(0.1, Math.min(0.98, faceHpx / safeH)),
      rollRad,
      yawApprox,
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
  private detectCanvas: HTMLCanvasElement | null = null;
  private detectCtx: CanvasRenderingContext2D | null = null;

  public prewarmIdle(): void {
    /* On-demand initialization keeps Booth instant & 60fps across all engines */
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
        /* Dynamic import or WASM unavailable */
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
      if (this.smoothedFaces.length > 0 && now - this.lastNonEmptyAt < 180) {
        return this.smoothedFaces;
      }
      this.smoothedFaces = [];
      return [];
    }

    this.lastNonEmptyAt = now;
    const alpha = 0.54;
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    this.smoothedFaces = detected.map((curr, idx) => {
      const prev = this.smoothedFaces[idx];
      if (!prev) return curr;
      if (Math.hypot(curr.eyeCenterX - prev.eyeCenterX, curr.eyeCenterY - prev.eyeCenterY) > 0.22) {
        return curr;
      }
      return {
        eyeCenterX: lerp(prev.eyeCenterX, curr.eyeCenterX),
        eyeCenterY: lerp(prev.eyeCenterY, curr.eyeCenterY),
        leftEyeX: lerp(prev.leftEyeX, curr.leftEyeX),
        leftEyeY: lerp(prev.leftEyeY, curr.leftEyeY),
        rightEyeX: lerp(prev.rightEyeX, curr.rightEyeX),
        rightEyeY: lerp(prev.rightEyeY, curr.rightEyeY),
        eyeDistNorm: lerp(prev.eyeDistNorm, curr.eyeDistNorm),
        noseBridgeX: lerp(prev.noseBridgeX, curr.noseBridgeX),
        noseBridgeY: lerp(prev.noseBridgeY, curr.noseBridgeY),
        noseTipX: lerp(prev.noseTipX, curr.noseTipX),
        noseTipY: lerp(prev.noseTipY, curr.noseTipY),
        mouthCenterX: lerp(prev.mouthCenterX, curr.mouthCenterX),
        mouthCenterY: lerp(prev.mouthCenterY, curr.mouthCenterY),
        mouthWidthNorm: lerp(prev.mouthWidthNorm, curr.mouthWidthNorm),
        mouthOpenNorm: lerp(prev.mouthOpenNorm, curr.mouthOpenNorm),
        foreheadX: lerp(prev.foreheadX, curr.foreheadX),
        foreheadY: lerp(prev.foreheadY, curr.foreheadY),
        chinX: lerp(prev.chinX, curr.chinX),
        chinY: lerp(prev.chinY, curr.chinY),
        leftCheekX: lerp(prev.leftCheekX, curr.leftCheekX),
        leftCheekY: lerp(prev.leftCheekY, curr.leftCheekY),
        rightCheekX: lerp(prev.rightCheekX, curr.rightCheekX),
        rightCheekY: lerp(prev.rightCheekY, curr.rightCheekY),
        leftTempleX: lerp(prev.leftTempleX, curr.leftTempleX),
        leftTempleY: lerp(prev.leftTempleY, curr.leftTempleY),
        rightTempleX: lerp(prev.rightTempleX, curr.rightTempleX),
        rightTempleY: lerp(prev.rightTempleY, curr.rightTempleY),
        faceWidthNorm: lerp(prev.faceWidthNorm, curr.faceWidthNorm),
        faceHeightNorm: lerp(prev.faceHeightNorm, curr.faceHeightNorm),
        rollRad: lerp(prev.rollRad, curr.rollRad),
        yawApprox: lerp(prev.yawApprox, curr.yawApprox),
        isAiLandmark: curr.isAiLandmark,
      };
    });

    return this.smoothedFaces;
  }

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
 * Computes prop placement for static Studio autofit sticker insertion.
 */
export function resolvePropPlacementForFace(
  face: DetectedFaceAnchors,
  propId: ArFacePropId,
  width: number,
  height: number,
  mirrored: boolean,
  timeMs = 0,
): { x: number; y: number; size: number; rotationRad: number } | null {
  const spec = AR_EFFECT_BY_ID[propId];
  if (!spec || propId === 'none') return null;

  const mapX = (nx: number) => (mirrored ? 1 - nx : nx) * width;
  const mapY = (ny: number) => ny * height;
  const roll = mirrored ? -face.rollRad : face.rollRad;
  const faceWpx = face.faceWidthNorm * width;
  const faceHpx = face.faceHeightNorm * height;
  const upX = Math.sin(roll);
  const upY = -Math.cos(roll);

  let x = mapX(face.eyeCenterX);
  let y = mapY(face.eyeCenterY);
  let scaleFactor = 1.05;

  if (spec.style === 'glasses' || spec.style === 'anime-eyes') {
    x = mapX(face.eyeCenterX);
    y = mapY(face.eyeCenterY);
    scaleFactor = 1.02;
  } else if (spec.style === 'headband' && spec.variant === 'ribbon-red') {
    const offsetUp = 0.22 * faceHpx;
    const offsetSide = 0.36 * faceWpx * (mirrored ? -1 : 1);
    x = mapX(face.foreheadX) + upX * offsetUp + Math.cos(roll) * offsetSide;
    y = mapY(face.foreheadY) + upY * offsetUp + Math.sin(roll) * offsetSide;
    scaleFactor = 0.68;
  } else {
    const lift = spec.style === 'halo' ? 0.32 + Math.sin(timeMs * 0.004) * 0.03 : 0.12;
    x = mapX(face.foreheadX) + upX * (lift * faceHpx);
    y = mapY(face.foreheadY) + upY * (lift * faceHpx);
    scaleFactor = spec.style === 'helmet' ? 1.22 : 1.04;
  }

  return {
    x,
    y,
    size: Math.max(36, faceWpx * scaleFactor),
    rotationRad: roll,
  };
}

/**
 * Draws ANY of the 109 Studio AR Effects + optional combined Live Atmosphere FX onto ANY 2D canvas!
 */
export function drawArFacePropsOnCanvas(
  ctx: CanvasRenderingContext2D,
  faces: readonly DetectedFaceAnchors[],
  propId: ArFacePropId,
  width: number,
  height: number,
  _mirrored: boolean,
  timeMs = 0,
  extraLiveFx: LiveAtmosphereFxId = 'none',
): void {
  const spec = propId !== 'none' ? AR_EFFECT_BY_ID[propId] : undefined;
  if (!spec) {
    if (extraLiveFx !== 'none') {
      drawLiveAtmosphereFx(ctx, extraLiveFx, width, height, timeMs, faces);
    }
    return;
  }
  drawStudioArEffect(ctx, faces, spec, width, height, timeMs, extraLiveFx);
}
