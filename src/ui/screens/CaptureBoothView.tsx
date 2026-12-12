import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowsLeftRight,
  Camera,
  CameraRotate,
  Clock,
  FilmStrip,
  GridFour,
  Image as ImageIcon,
  Lightbulb,
  MagicWand,
  Sliders,
  Smiley,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  Timer,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  ALL_CHECKIN_STATUS_IDS,
  CHECKIN_STATUS_CATALOG,
} from '@/core/checkin/checkinDomain';
import {
  ALL_LAYOUT_IDS,
  computeCoverCrop,
  getTargetShotCount,
  getViewfinderAspectRatio,
  LAYOUT_CATALOG,
} from '@/core/layouts/layoutSolver';
import type { CountdownSeconds, RingLightPresetId, ViewfinderAspect } from '@/core/types';
import {
  AR_FACE_PROPS,
  drawArFacePropsOnCanvas,
  faceArEngine,
  type ArFacePropId,
  type DetectedFaceAnchors,
  type FaceEngineStatus,
} from '@/engine/ar/faceArEngine';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import { drawDemoStudioFrame, preloadDemoPortraits } from '@/engine/camera/cameraManager';
import { STICKER_BY_ID } from '@/engine/compositor/frameStyles';
import { decodeUploadedPhotosBatch } from '@/engine/upload/imageDecoder';
import {
  ALL_FILTER_IDS,
  FILTER_PRESETS,
  RING_LIGHT_PRESETS,
} from '@/engine/webgl/filterPresets';
import { LiveFilterRenderer, type RenderBackend } from '@/engine/webgl/webglFilterPipeline';
import { COPY } from '@/i18n/strings';
import {
  cameraManager,
  registerCaptureFrameHandler,
  useBoothStore,
} from '@/store/useBoothStore';
import { StickerThumb } from '@/ui/components/StickerThumb';

type BoothQuickPanel = 'none' | 'ar' | 'checkin' | 'filter' | 'layout' | 'light';

const COUNTDOWN_OPTIONS: CountdownSeconds[] = [0, 1, 3, 5, 10];
const VIEWFINDER_ASPECT_OPTIONS: Array<{ id: ViewfinderAspect; vi: string; en: string }> = [
  { id: '4:3', vi: '4:3 Chuẩn', en: '4:3 Classic' },
  { id: '3:4', vi: '3:4 Dọc', en: '3:4 Portrait' },
  { id: '1:1', vi: '1:1 Vuông', en: '1:1 Square' },
  { id: '16:9', vi: '16:9 Rộng', en: '16:9 Wide' },
];

function mapFacesToCroppedViewport(
  faces: readonly DetectedFaceAnchors[],
  srcW: number,
  srcH: number,
  targetAspect: number,
  zoom: number,
): DetectedFaceAnchors[] {
  const safeZoom = Math.min(2.5, Math.max(1.0, zoom));
  const srcAspect = srcW / Math.max(1, srcH);
  const scaleX = (srcAspect > targetAspect ? targetAspect / srcAspect : 1.0) / safeZoom;
  const scaleY = (srcAspect < targetAspect ? srcAspect / targetAspect : 1.0) / safeZoom;
  if (Math.abs(scaleX - 1) < 0.001 && Math.abs(scaleY - 1) < 0.001) {
    return faces as DetectedFaceAnchors[];
  }
  const mx = (v: number) => (v - 0.5) / scaleX + 0.5;
  const my = (v: number) => (v - 0.5) / scaleY + 0.5;
  return faces.map((f) => ({
    ...f,
    eyeCenterX: mx(f.eyeCenterX),
    eyeCenterY: my(f.eyeCenterY),
    foreheadX: mx(f.foreheadX),
    foreheadY: my(f.foreheadY),
    leftCheekX: mx(f.leftCheekX),
    leftCheekY: my(f.leftCheekY),
    rightCheekX: mx(f.rightCheekX),
    rightCheekY: my(f.rightCheekY),
    faceWidthNorm: f.faceWidthNorm / scaleX,
    faceHeightNorm: f.faceHeightNorm / scaleY,
  }));
}
const RING_OPTIONS: RingLightPresetId[] = [
  'off',
  'daylight-5600k',
  'korean-peach',
  'haru-ice',
  'soft-rose',
  'studio-warm',
];

const POSE_COACH_VI = [
  'Giơ chữ V cười tươi chuẩn Hàn ✌️',
  'Nghiêng đầu tạo dáng cool ngầu 😎',
  'Thả tim má hoặc cầm ly cà phê 🫶',
  'Nháy mắt chốt đơn 5★ cực xinh 😉',
  'Cười híp mắt tự nhiên hết cỡ ✨',
  'Pose bất ngờ tự do theo gu bạn 🔥',
];

const POSE_COACH_EN = [
  'Bright K-4Cut V-sign smile ✌️',
  'Slight head tilt — street cool 😎',
  'Cheek heart or hold your coffee 🫶',
  'Playful 5★ wink finale 😉',
  'Big genuine laugh candid ✨',
  'Freestyle surprise pose 🔥',
];

export function CaptureBoothView() {
  const booth = useBoothStore((s) => s.booth);
  const cameraStream = useBoothStore((s) => s.cameraStream);
  const dispatch = useBoothStore((s) => s.dispatch);
  const switchCamera = useBoothStore((s) => s.switchCamera);
  const showToast = useBoothStore((s) => s.showToast);

  const locale = booth.config.locale;
  const t = COPY[locale];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const arOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<LiveFilterRenderer | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const burstBufferRef = useRef<string[]>([]);
  const shotCounterRef = useRef(0);
  const latestFacesRef = useRef<DetectedFaceAnchors[]>([]);
  const activeArPropRef = useRef<ArFacePropId>('none');

  const [quickPanel, setQuickPanel] = useState<BoothQuickPanel>('ar');
  const [renderBackend, setRenderBackend] = useState<RenderBackend>('canvas2d');
  const [renderReady, setRenderReady] = useState(false);
  const [activeArProp, setActiveArProp] = useState<ArFacePropId>('none');
  const [faceEngineStatus, setFaceEngineStatus] = useState<FaceEngineStatus>(faceArEngine.status);
  const [faceLockCount, setFaceLockCount] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [showPoseCoach, setShowPoseCoach] = useState(true);
  const [manualPoseOffset, setManualPoseOffset] = useState(0);

  // Silently pre-warm AI 478-pt model on idle so enabling AR props is instant & zero-lag!
  useEffect(() => {
    faceArEngine.prewarmIdle();
  }, []);

  useEffect(() => {
    activeArPropRef.current = activeArProp;
    if (activeArProp !== 'none') {
      setFaceEngineStatus('loading');
      void faceArEngine.ensureReady().then((st) => setFaceEngineStatus(st));
    } else {
      latestFacesRef.current = [];
      setFaceLockCount(0);
      const ov = arOverlayCanvasRef.current;
      if (ov) {
        const ctx = ov.getContext('2d');
        ctx?.clearRect(0, 0, ov.width, ov.height);
      }
    }
  }, [activeArProp]);

  const phase = booth.fsm.phase;
  const sourceMode =
    booth.fsm.phase === 'preview' ||
    booth.fsm.phase === 'countdown' ||
    booth.fsm.phase === 'shutter_flash'
      ? booth.fsm.sourceMode
      : 'camera';

  useEffect(() => {
    void preloadDemoPortraits();
  }, []);

  // Bind MediaStream safely to <video autoplay muted playsinline> (iOS Safari requirement!)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (cameraStream && sourceMode === 'camera') {
      video.srcObject = cameraStream;
      void video.play().catch(() => {
        /* Safari may wait for gesture */
      });
    } else {
      video.srcObject = null;
    }
  }, [cameraStream, sourceMode]);

  // Monitor visibilitychange: pause countdown & recover reclaimed Safari camera streams
  useEffect(() => {
    const onVisChange = () => {
      const hidden = document.hidden;
      dispatch({ type: 'TAB_VISIBILITY_CHANGED', hidden });
      if (!hidden && sourceMode === 'camera' && !cameraManager.isStreamAlive()) {
        if (phase === 'preview' || phase === 'countdown') {
          dispatch({ type: 'REQUEST_CAMERA' });
        }
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, [dispatch, phase, sourceMode]);

  // Monotonic countdown driver
  useEffect(() => {
    if (booth.fsm.phase !== 'countdown' || booth.fsm.pausedByHiddenTab) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'COUNTDOWN_TICK' });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [booth.fsm, dispatch]);

  // Real-time WebGL2 (with Canvas2D auto-fallback) + 478-Point MediaPipe AR Face Prop Loop
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (
      !canvas ||
      sourceMode === 'upload' ||
      phase === 'camera_error' ||
      phase === 'camera_requesting'
    ) {
      return;
    }

    const renderer = new LiveFilterRenderer(canvas, (backend) => {
      setRenderBackend(backend);
      dispatch({ type: 'WEBGL_STATUS_CHANGED', active: backend === 'webgl2' });
    });
    rendererRef.current = renderer;

    if (!demoCanvasRef.current) {
      const dc = document.createElement('canvas');
      dc.width = 960;
      dc.height = 720;
      demoCanvasRef.current = dc;
    }

    let rafId = 0;
    let lastBurstAt = 0;
    let lastArDetectAt = 0;
    let lastReportedFaceCount = -1;
    let markedReady = false;

    const tick = (now: number) => {
      const latest = useBoothStore.getState().booth;
      const mirror = latest.config.mirrorPreview;
      let activeSource: HTMLVideoElement | HTMLCanvasElement | null = null;
      let srcW = 960;
      let srcH = 720;

      if (sourceMode === 'demo' && demoCanvasRef.current) {
        const dctx = demoCanvasRef.current.getContext('2d');
        if (dctx) {
          drawDemoStudioFrame(dctx, 960, 720, now, shotCounterRef.current);
          activeSource = demoCanvasRef.current;
          srcW = 960;
          srcH = 720;
        }
      } else if (sourceMode === 'camera' && videoRef.current) {
        const v = videoRef.current;
        if (v.readyState >= 2 && v.videoWidth >= 2 && v.videoHeight >= 2) {
          activeSource = v;
          srcW = v.videoWidth;
          srcH = v.videoHeight;
        }
      }

      if (activeSource) {
        const camZoom = latest.config.cameraZoom ?? 1.0;
        const targetAspect = getViewfinderAspectRatio(latest.config.viewfinderAspect);
        renderer.renderFrame(activeSource, latest.studio.filter, mirror, now, camZoom, targetAspect);
        if (!markedReady) {
          markedReady = true;
          setRenderReady(true);
        }

        // Real-time 478-point AI Face Landmark AR Prop overlay (exact zoom & aspect aligned!)
        const propId = activeArPropRef.current;
        const ovCanvas = arOverlayCanvasRef.current;
        const mappedFaces = mapFacesToCroppedViewport(
          latestFacesRef.current,
          srcW,
          srcH,
          targetAspect,
          camZoom,
        );
        if (propId !== 'none' && ovCanvas) {
          if (ovCanvas.width !== canvas.width || ovCanvas.height !== canvas.height) {
            ovCanvas.width = canvas.width || srcW;
            ovCanvas.height = canvas.height || srcH;
          }
          if (now - lastArDetectAt > 95) {
            lastArDetectAt = now;
            const faces = faceArEngine.detectOnSource(activeSource, srcW, srcH, true);
            latestFacesRef.current = faces;
            if (faces.length !== lastReportedFaceCount) {
              lastReportedFaceCount = faces.length;
              setFaceLockCount(faces.length);
            }
          }
          const ovCtx = ovCanvas.getContext('2d');
          if (ovCtx) {
            ovCtx.clearRect(0, 0, ovCanvas.width, ovCanvas.height);
            drawArFacePropsOnCanvas(
              ovCtx,
              mappedFaces,
              propId,
              ovCanvas.width,
              ovCanvas.height,
              mirror,
              now,
            );
          }
        }

        // Rolling 1.4s iPhone-style Live Photo ring buffer (runs during BOTH preview & countdown so even 0s shots have smooth Live Video!)
        const burstInterval = latest.fsm.phase === 'countdown' ? 140 : 210;
        if (
          (latest.fsm.phase === 'preview' || latest.fsm.phase === 'countdown') &&
          now - lastBurstAt > burstInterval
        ) {
          lastBurstAt = now;
          try {
            const bw = targetAspect >= 1 ? 420 : Math.round(420 * targetAspect);
            const bh = targetAspect >= 1 ? Math.round(420 / targetAspect) : 420;
            const mini = document.createElement('canvas');
            mini.width = Math.max(80, bw);
            mini.height = Math.max(80, bh);
            const mctx = mini.getContext('2d');
            if (mctx) {
              const crop = computeCoverCrop(srcW, srcH, mini.width, mini.height, {
                offsetX: 0,
                offsetY: 0,
                zoom: camZoom,
              });
              if (mirror) {
                mctx.translate(mini.width, 0);
                mctx.scale(-1, 1);
              }
              mctx.drawImage(
                activeSource,
                crop.sx,
                crop.sy,
                crop.sw,
                crop.sh,
                0,
                0,
                mini.width,
                mini.height,
              );
              if (propId !== 'none' && mappedFaces.length > 0) {
                mctx.setTransform(1, 0, 0, 1, 0, 0);
                drawArFacePropsOnCanvas(
                  mctx,
                  mappedFaces,
                  propId,
                  mini.width,
                  mini.height,
                  mirror,
                  now,
                );
              }
              const url = mini.toDataURL('image/jpeg', 0.72);
              burstBufferRef.current = [...burstBufferRef.current.slice(-8), url];
            }
            mini.width = 0;
            mini.height = 0;
          } catch {
            /* Ignore transient burst frame glitch */
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [dispatch, phase, sourceMode]);

  // Shutter frame capture callback invoked by FSM effect — bakes live AR Face Props cleanly!
  const captureCurrentFrame = useCallback(
    (shotIndex: number) => {
      const latest = useBoothStore.getState().booth;
      const mirror = latest.config.mirrorPreview;
      shotCounterRef.current = shotIndex + 1;

      const source: HTMLVideoElement | HTMLCanvasElement | null =
        sourceMode === 'demo'
          ? demoCanvasRef.current
          : videoRef.current && videoRef.current.videoWidth >= 2
            ? videoRef.current
            : demoCanvasRef.current;

      const rawW =
        source instanceof HTMLVideoElement
          ? source.videoWidth
          : source
            ? source.width
            : 960;
      const rawH =
        source instanceof HTMLVideoElement
          ? source.videoHeight
          : source
            ? source.height
            : 720;

      const camZoom = latest.config.cameraZoom ?? 1.0;
      const targetAspect = getViewfinderAspectRatio(latest.config.viewfinderAspect);
      const maxEdge = 1440;
      const outW =
        targetAspect >= 1
          ? Math.min(maxEdge, Math.max(480, Math.round(rawW)))
          : Math.max(360, Math.round(Math.min(maxEdge, Math.max(480, rawH)) * targetAspect));
      const outH =
        targetAspect >= 1
          ? Math.max(360, Math.round(outW / targetAspect))
          : Math.min(maxEdge, Math.max(480, Math.round(rawH)));

      const snap = document.createElement('canvas');
      snap.width = outW;
      snap.height = outH;
      const ctx = snap.getContext('2d');
      if (ctx) {
        if (source) {
          if (sourceMode === 'demo' && demoCanvasRef.current) {
            const dctx = demoCanvasRef.current.getContext('2d');
            if (dctx) drawDemoStudioFrame(dctx, 960, 720, performance.now(), shotIndex);
          }
          const crop = computeCoverCrop(rawW, rawH, outW, outH, {
            offsetX: 0,
            offsetY: 0,
            zoom: camZoom,
          });
          ctx.save();
          if (mirror) {
            ctx.translate(outW, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
          ctx.restore();

          // Bake live AI-tracked AR Face Prop directly into the zoomed & aspect-framed high-res capture!
          if (activeArPropRef.current !== 'none') {
            const freshFaces = faceArEngine.detectOnSource(source, rawW, rawH, false);
            const rawFaces = freshFaces.length > 0 ? freshFaces : latestFacesRef.current;
            const facesToDraw = mapFacesToCroppedViewport(
              rawFaces,
              rawW,
              rawH,
              targetAspect,
              camZoom,
            );
            drawArFacePropsOnCanvas(
              ctx,
              facesToDraw,
              activeArPropRef.current,
              outW,
              outH,
              mirror,
              performance.now(),
            );
          }
        } else {
          drawDemoStudioFrame(ctx, outW, outH, performance.now(), shotIndex);
        }
      }

      const dataUrl = snap.toDataURL('image/jpeg', 0.93);
      snap.width = 0;
      snap.height = 0;

      const liveFrames = [...burstBufferRef.current];
      burstBufferRef.current = [];

      window.setTimeout(() => {
        dispatch({
          type: 'SHUTTER_COMPLETE',
          photo: {
            id: `shot-${Date.now()}-${shotIndex}-${Math.random().toString(36).slice(2, 6)}`,
            dataUrl,
            width: outW,
            height: outH,
            capturedAt: Date.now(),
            mirrored: mirror,
            source: sourceMode === 'demo' ? 'demo' : 'camera',
            liveFrames,
            crop: { offsetX: 0, offsetY: 0, zoom: 1 },
          },
        });
      }, 180);
    },
    [dispatch, sourceMode],
  );

  useEffect(() => {
    registerCaptureFrameHandler(captureCurrentFrame);
    return () => registerCaptureFrameHandler(null);
  }, [captureCurrentFrame]);

  // Keyboard shortcuts: Space shoot, Escape cancel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'Escape' && (phase === 'countdown' || phase === 'shutter_flash')) {
        e.preventDefault();
        dispatch({ type: 'CANCEL_CAPTURE' });
      } else if (e.key === ' ' && phase === 'preview' && sourceMode !== 'upload') {
        e.preventDefault();
        shutterAudio.unlock();
        dispatch({ type: 'START_CAPTURE_SESSION' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, phase, sourceMode]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const { photos, errors } = await decodeUploadedPhotosBatch(files, 12);
    if (errors.length > 0) {
      showToast(locale === 'vi' ? errors[0]!.messageVi : errors[0]!.messageEn);
    }
    if (photos.length > 0) {
      dispatch({ type: 'ADD_UPLOADED_PHOTOS', photos });
    }
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  const ringSpec = RING_LIGHT_PRESETS[booth.config.ringLight];
  const ringBorderPx =
    booth.config.ringLight === 'off'
      ? 0
      : Math.round(10 + booth.config.ringLightIntensity * 18);

  const isShooting = phase === 'countdown' || phase === 'shutter_flash';
  const layoutMeta = LAYOUT_CATALOG[booth.config.layoutId];
  const activeCheckInSpec = CHECKIN_STATUS_CATALOG[booth.studio.checkIn.status];
  const cameraZoom = booth.config.cameraZoom ?? 1.0;
  const viewfinderAspect: ViewfinderAspect = booth.config.viewfinderAspect ?? '4:3';
  const pickBestExtra = booth.config.pickBestExtraShots ?? 2;
  const viewfinderAspectClass =
    viewfinderAspect === '3:4'
      ? 'aspect-[3/4]'
      : viewfinderAspect === '1:1'
        ? 'aspect-square'
        : viewfinderAspect === '16:9'
          ? 'aspect-video'
          : 'aspect-[4/3]';

  const currentShotNum =
    booth.fsm.phase === 'countdown' || booth.fsm.phase === 'shutter_flash'
      ? booth.fsm.shotIndex
      : 0;
  const poseText =
    (locale === 'vi' ? POSE_COACH_VI : POSE_COACH_EN)[
      (currentShotNum + manualPoseOffset) % POSE_COACH_VI.length
    ]!;

  const countdownRatio =
    booth.fsm.phase === 'countdown' && booth.fsm.totalSeconds > 0
      ? booth.fsm.secondsRemaining / booth.fsm.totalSeconds
      : 1;

  return (
    <section
      className="relative flex w-full max-w-full shrink-0 flex-col overflow-hidden"
      style={{
        height: 'calc(100dvh - 3.5rem)',
        maxHeight: 'calc(100dvh - 3.5rem)',
        minHeight: '260px',
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="pointer-events-none fixed h-px w-px opacity-0"
        aria-hidden="true"
      />

      <input
        ref={uploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => void handleUploadFiles(e.target.files)}
        data-testid="booth-file-input"
      />

      {phase === 'shutter_flash' && booth.config.shutterFlashEnabled && (
        <div
          className="animate-shutter-flash pointer-events-none fixed inset-0 bg-white"
          style={{ zIndex: 'var(--z-flash)' }}
          aria-hidden="true"
        />
      )}

      {/* Main auto-fit cockpit container */}
      <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 flex-col gap-2 px-3 py-2 sm:px-5 sm:py-3 md:grid md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] md:gap-4">
        {/* CENTER VIEWFINDER — Dynamic True Optical Framing Ratio (4:3 · 3:4 · 1:1 · 16:9) + Live Zoom! */}
        <div className="relative flex h-full min-h-0 flex-1 flex-col items-center justify-center md:col-span-7 lg:col-span-8">
          <div
            className={`relative flex ${viewfinderAspectClass} max-h-full max-w-full items-center justify-center overflow-hidden rounded-[22px] border transition-[border-width,border-color,box-shadow] duration-200`}
            style={{
              width: viewfinderAspect === '3:4' ? 'auto' : 'min(100%, 760px)',
              height: viewfinderAspect === '3:4' ? '100%' : 'auto',
              backgroundColor: '#07080b',
              borderColor:
                booth.config.ringLight === 'off' ? 'var(--border)' : ringSpec.colorHex,
              borderWidth: booth.config.ringLight === 'off' ? '1px' : `${ringBorderPx}px`,
              boxShadow:
                booth.config.ringLight === 'off'
                  ? '0 24px 60px -24px rgba(0, 0, 0, 0.7)'
                  : `inset 0 0 ${Math.round(booth.config.ringLightIntensity * 46)}px ${ringSpec.glowCss}`,
            }}
          >
            {phase === 'camera_requesting' && (
              <div className="flex flex-col items-center gap-3 p-6 text-center text-white">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-[var(--hivis)]" />
                <p className="text-sm font-semibold">{t.booth.cameraConnecting}</p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    data-testid="connecting-demo-btn"
                    onClick={() => dispatch({ type: 'ACTIVATE_DEMO_MODE' })}
                    className="btn-studio btn-hivis !min-h-[40px] !px-4 !text-xs"
                  >
                    {t.booth.demoMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'ACTIVATE_UPLOAD_MODE' })}
                    className="btn-studio btn-ghost !min-h-[40px] !px-4 !text-xs"
                  >
                    {t.booth.uploadMode}
                  </button>
                </div>
              </div>
            )}

            {phase === 'camera_error' && (
              <div
                className="flex max-w-md flex-col items-center gap-4 p-5 text-center"
                data-testid="camera-error-panel"
                role="alert"
              >
                <WarningCircle size={40} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {t.booth.cameraErrorTitle}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                    {booth.fsm.message}
                  </p>
                </div>
                <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
                  <button
                    type="button"
                    data-testid="error-demo-btn"
                    onClick={() => dispatch({ type: 'ACTIVATE_DEMO_MODE' })}
                    className="btn-studio btn-hivis !min-h-[44px] !text-sm"
                  >
                    <Sparkle size={17} weight="bold" aria-hidden="true" />
                    <span>{t.booth.demoMode}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="error-upload-btn"
                    onClick={() => uploadInputRef.current?.click()}
                    className="btn-studio btn-primary !min-h-[44px] !text-sm"
                  >
                    <ImageIcon size={17} weight="bold" aria-hidden="true" />
                    <span>{t.booth.uploadAction}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                  className="btn-studio btn-ghost !min-h-[40px] !text-xs"
                >
                  {t.booth.retryCamera}
                </button>
              </div>
            )}

            {phase === 'preview' && sourceMode === 'upload' && (
              <div className="flex max-w-md flex-col items-center gap-4 p-6 text-center text-white">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis)' }}
                >
                  <ImageIcon size={30} weight="duotone" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold">{t.booth.uploadMode}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                    {locale === 'vi'
                      ? `Chọn từ 1 đến ${layoutMeta.slotCount} ảnh JPEG/PNG/WebP có sẵn trên máy để ghép ngay vào dải 4-cut.`
                      : `Select 1–${layoutMeta.slotCount} local JPEG/PNG/WebP photos to compose directly into your strip.`}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    data-testid="upload-pick-files-btn"
                    onClick={() => uploadInputRef.current?.click()}
                    className="btn-studio btn-hivis"
                  >
                    <ImageIcon size={18} weight="bold" aria-hidden="true" />
                    <span>{t.booth.uploadAction}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'ACTIVATE_DEMO_MODE' })}
                    className="btn-studio btn-ghost !text-xs"
                  >
                    {t.booth.demoMode}
                  </button>
                </div>
              </div>
            )}

            {phase !== 'camera_requesting' &&
              phase !== 'camera_error' &&
              sourceMode !== 'upload' && (
                <>
                  {/* Base WebGL2 / Canvas2D Filtered Video Canvas */}
                  <canvas
                    ref={previewCanvasRef}
                    data-testid="viewfinder-canvas"
                    data-render-status={renderReady ? 'ready' : 'loading'}
                    data-render-backend={renderBackend}
                    className="h-full w-full object-cover"
                  />

                  {/* Real-Time MediaPipe 478-Point AR Face Prop Overlay Canvas */}
                  <canvas
                    ref={arOverlayCanvasRef}
                    data-testid="ar-overlay-canvas"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    aria-hidden="true"
                  />

                  {/* Optical Rule-of-Thirds Grid & Corner Viewfinder Reticles */}
                  {showGrid && (
                    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                      <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
                      <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
                      <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
                      <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
                    </div>
                  )}

                  {/* Subtle Leica/Camera L-Bracket Corners */}
                  <div className="pointer-events-none absolute inset-3" aria-hidden="true">
                    <span className="absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-white/40" />
                    <span className="absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-white/40" />
                    <span className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-white/40" />
                    <span className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-white/40" />
                  </div>

                  {/* Top Optical Telemetry + AR Face Lock + Check-In Pill */}
                  <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <div className="flex items-center gap-1.5 rounded-full bg-black/72 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                        <span
                          className="animate-live-dot h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              sourceMode === 'demo' ? 'var(--hivis)' : 'var(--accent)',
                          }}
                        />
                        <span className="font-mono-tabular">
                          {sourceMode === 'demo' ? 'DEMO' : 'LIVE'} · {layoutMeta.cols}×
                          {layoutMeta.rows}
                        </span>
                      </div>

                      {activeArProp !== 'none' && (
                        <div
                          data-testid="ar-status-pill"
                          className="flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md"
                        >
                          <MagicWand size={11} weight="fill" style={{ color: 'var(--hivis)' }} />
                          <span className="font-mono-tabular">
                            {faceEngineStatus === 'loading'
                              ? locale === 'vi'
                                ? 'Nạp AI...'
                                : 'Loading AI...'
                              : faceLockCount > 0
                                ? `AI FACE · ${faceLockCount}`
                                : locale === 'vi'
                                  ? 'AI AR'
                                  : 'AI AR'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pointer-events-auto flex items-center gap-1">
                      {booth.studio.checkIn.enabled && (
                        <div
                          className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
                          style={{ backgroundColor: activeCheckInSpec.badgeBgHex }}
                          data-testid="viewfinder-checkin-pill"
                        >
                          <Clock size={11} weight="bold" aria-hidden="true" />
                          <span>
                            {locale === 'vi'
                              ? activeCheckInSpec.labelVi
                              : activeCheckInSpec.labelEn}
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowGrid((g) => !g)}
                        aria-label={locale === 'vi' ? 'Bật/tắt lưới 1/3' : 'Toggle grid'}
                        title={locale === 'vi' ? 'Lưới căn góc 1/3' : 'Rule of thirds grid'}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85"
                        style={{
                          color: showGrid ? 'var(--hivis)' : '#ffffff',
                        }}
                      >
                        <GridFour size={13} weight={showGrid ? 'fill' : 'regular'} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPoseCoach((p) => !p)}
                        aria-label={locale === 'vi' ? 'Bật/tắt gợi ý tạo dáng' : 'Toggle pose coach'}
                        title={locale === 'vi' ? 'Gợi ý tạo dáng' : 'Pose coach'}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85"
                        style={{
                          color: showPoseCoach ? 'var(--hivis)' : '#ffffff',
                        }}
                      >
                        <Smiley size={13} weight={showPoseCoach ? 'fill' : 'regular'} />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Floating Quick Zoom Pill (1.0× / 1.5× / 2.0×) + Clickable Pose Coach */}
                  {!isShooting && (
                    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid="viewfinder-quick-zoom-btn"
                        onClick={() => {
                          const steps = [1.0, 1.35, 1.75, 2.2];
                          const next = steps.find((z) => z > cameraZoom + 0.05) ?? 1.0;
                          dispatch({ type: 'UPDATE_CONFIG', patch: { cameraZoom: next } });
                        }}
                        title={locale === 'vi' ? 'Bấm để phóng to/thu nhỏ ống kính (1×–2.2×)' : 'Tap to cycle camera zoom'}
                        className="font-mono-tabular pointer-events-auto rounded-full border border-white/25 bg-black/72 px-3 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
                      >
                        {cameraZoom.toFixed(1)}× · {viewfinderAspect}
                      </button>

                      {showPoseCoach && (
                        <motion.button
                          type="button"
                          key={poseText}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          onClick={() => setManualPoseOffset((n) => (n + 1) % POSE_COACH_VI.length)}
                          className="pointer-events-auto mx-auto rounded-full bg-black/72 px-3.5 py-1.5 text-center text-xs font-semibold text-white shadow-lg backdrop-blur-md transition-transform hover:scale-[1.03] active:scale-95"
                          title={locale === 'vi' ? 'Bấm để đổi gợi ý tạo dáng' : 'Tap for next pose idea'}
                        >
                          {poseText}
                        </motion.button>
                      )}
                    </div>
                  )}

                  {/* Live Film-Tray Strip During Multi-Shot Session */}
                  {isShooting && booth.capturedPool.length > 0 && (
                    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center gap-1.5">
                      {booth.capturedPool.slice(-4).map((shot, idx) => (
                        <motion.div
                          key={shot.id}
                          initial={{ opacity: 0, y: 18, scale: 0.7 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                          className="h-11 w-14 overflow-hidden rounded-lg border-2 border-white/85 shadow-lg"
                        >
                          <img
                            src={shot.dataUrl}
                            alt={`Shot ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </motion.div>
                      ))}
                    </div>
                  )}

                  {/* Spring-Animated Circular Optical SVG Countdown Overlay */}
                  <AnimatePresence>
                    {booth.fsm.phase === 'countdown' && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/30 backdrop-blur-[2px]"
                        aria-live="assertive"
                        data-testid="countdown-overlay"
                      >
                        {booth.fsm.pausedByHiddenTab ? (
                          <div className="rounded-2xl bg-black/85 px-5 py-3 text-center text-sm font-semibold text-white">
                            {t.booth.pausedTab}
                          </div>
                        ) : (
                          <>
                            <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
                              <svg
                                className="absolute inset-0 h-full w-full -rotate-90"
                                viewBox="0 0 120 120"
                                aria-hidden="true"
                              >
                                <circle
                                  cx="60"
                                  cy="60"
                                  r="52"
                                  fill="rgba(0,0,0,0.42)"
                                  stroke="rgba(255,255,255,0.22)"
                                  strokeWidth="6"
                                />
                                <circle
                                  cx="60"
                                  cy="60"
                                  r="52"
                                  fill="none"
                                  stroke="var(--hivis)"
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeDasharray={326.7}
                                  strokeDashoffset={326.7 * (1 - countdownRatio)}
                                  style={{ transition: 'stroke-dashoffset 0.85s ease-out' }}
                                />
                              </svg>
                              <motion.span
                                key={booth.fsm.secondsRemaining}
                                initial={{ scale: 1.55, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                                className="font-mono-tabular relative text-6xl font-extrabold leading-none text-white sm:text-7xl"
                              >
                                {booth.fsm.secondsRemaining}
                              </motion.span>
                            </div>
                            <span className="font-mono-tabular mt-3 rounded-full bg-black/80 px-3.5 py-1 text-xs font-bold text-white">
                              {booth.fsm.retakeSlotIndex !== null
                                ? `${t.booth.retakeSlot} #${booth.fsm.retakeSlotIndex + 1}`
                                : `${booth.fsm.shotIndex + 1} / ${booth.fsm.targetShots} · ${poseText}`}
                            </span>
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
          </div>
        </div>

        {/* CONTROL DOCK — ZERO HIDDEN CONTROLS! 3x2 visible grid on ALL viewports (mouse & touch friendly!) */}
        <aside
          className="flex shrink-0 flex-col gap-2 pb-safe md:col-span-5 md:h-full md:justify-between md:overflow-hidden md:rounded-2xl md:border md:p-3 lg:col-span-4 lg:p-3.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <div className="flex flex-col gap-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
            {/* ALL 5 Booth Setting Tabs 100% Visible At Once with FULL labels (ZERO cutoff / ZERO ellipsis!) */}
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Booth settings">
              {[
                {
                  id: 'ar' as const,
                  icon: MagicWand,
                  label: locale === 'vi' ? 'AR Mặt' : 'AR Face',
                  activeBadge: activeArProp !== 'none',
                },
                {
                  id: 'checkin' as const,
                  icon: Clock,
                  label: t.booth.checkIn,
                  activeBadge: booth.studio.checkIn.enabled,
                },
                {
                  id: 'filter' as const,
                  icon: Sparkle,
                  label: t.booth.filter,
                  activeBadge: booth.studio.filter.preset !== 'original',
                },
                {
                  id: 'layout' as const,
                  icon: FilmStrip,
                  label: t.booth.layout,
                  activeBadge: false,
                },
                {
                  id: 'light' as const,
                  icon: Lightbulb,
                  label: t.booth.ringLight,
                  activeBadge: booth.config.ringLight !== 'off',
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const open = quickPanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={open}
                    disabled={isShooting}
                    onClick={() => setQuickPanel(open ? 'none' : tab.id)}
                    className="flex min-h-[34px] items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-all duration-200 active:scale-[0.97] disabled:opacity-40 sm:text-xs"
                    style={{
                      backgroundColor: open ? 'var(--hivis)' : 'var(--bg)',
                      color: open ? 'var(--hivis-ink)' : 'var(--ink)',
                      borderColor: open ? 'var(--hivis)' : 'var(--border)',
                    }}
                  >
                    <Icon size={14} weight={open ? 'fill' : 'regular'} className="shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{tab.label}</span>
                    {tab.activeBadge && !open && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--hivis)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Always-Visible Quick Action Strip: Upload + Pick-Best (Shoot Extra -> Pick Favorite) + Quick Timer */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isShooting}
                  onClick={() => uploadInputRef.current?.click()}
                  className="flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold transition-colors hover:border-[var(--primary)] disabled:opacity-40"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <ImageIcon size={14} weight="bold" style={{ color: 'var(--primary)' }} aria-hidden="true" />
                  <span>{locale === 'vi' ? 'Tải ảnh' : 'Upload'}</span>
                </button>

                <button
                  type="button"
                  disabled={isShooting}
                  data-testid="quick-pick-best-toggle"
                  aria-pressed={booth.config.captureMode === 'pick-best'}
                  onClick={() => {
                    // Cycle cleanly: Exact -> Pick-6 (+2) -> Pick-8 (+4) -> Exact
                    if (booth.config.captureMode === 'exact') {
                      dispatch({
                        type: 'UPDATE_CONFIG',
                        patch: { captureMode: 'pick-best', pickBestExtraShots: 2 },
                      });
                    } else if (pickBestExtra === 2) {
                      dispatch({
                        type: 'UPDATE_CONFIG',
                        patch: { captureMode: 'pick-best', pickBestExtraShots: 4 },
                      });
                    } else {
                      dispatch({
                        type: 'UPDATE_CONFIG',
                        patch: { captureMode: 'exact', pickBestExtraShots: 2 },
                      });
                    }
                  }}
                  title={
                    locale === 'vi'
                      ? 'Đổi nhanh chế độ: Đúng số ô → Chụp dư +2 chọn đẹp → Chụp dư +4 chọn đẹp'
                      : 'Cycle capture count: Exact → Shoot +2 Pick Best → Shoot +4 Pick Best'
                  }
                  className="flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold transition-all active:scale-[0.97] disabled:opacity-40"
                  style={{
                    backgroundColor:
                      booth.config.captureMode === 'pick-best' ? 'var(--hivis-soft)' : 'var(--bg)',
                    color:
                      booth.config.captureMode === 'pick-best' ? 'var(--hivis-text)' : 'var(--ink)',
                    borderColor:
                      booth.config.captureMode === 'pick-best' ? 'var(--hivis)' : 'var(--border)',
                  }}
                >
                  <Sliders size={13} weight="bold" aria-hidden="true" />
                  <span>
                    {booth.config.captureMode === 'pick-best'
                      ? locale === 'vi'
                        ? `Chụp ${getTargetShotCount(booth.config.layoutId, 'pick-best', pickBestExtra)} chọn ${layoutMeta.slotCount}`
                        : `Shoot ${getTargetShotCount(booth.config.layoutId, 'pick-best', pickBestExtra)} pick ${layoutMeta.slotCount}`
                      : locale === 'vi'
                        ? `Chụp ${layoutMeta.slotCount} tấm`
                        : `${layoutMeta.slotCount} shots`}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <Timer size={14} style={{ color: 'var(--muted)' }} aria-hidden="true" />
                {([0, 3, 5] as const).map((sec) => {
                  const active = booth.config.countdownSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      disabled={isShooting}
                      onClick={() =>
                        dispatch({ type: 'UPDATE_CONFIG', patch: { countdownSeconds: sec } })
                      }
                      className="font-mono-tabular min-h-[28px] min-w-[30px] rounded-full border px-2 text-[11px] font-bold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                        color: active ? 'var(--primary-ink)' : 'var(--ink)',
                        borderColor: active ? 'var(--primary)' : 'var(--border)',
                      }}
                    >
                      {sec === 0 ? '0s' : `${sec}s`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Readiness Summary on Landscape/Desktop when quick tray is collapsed */}
            {quickPanel === 'none' && (
              <div
                className="hidden flex-col gap-2.5 rounded-2xl border p-3 md:flex"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
                }}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono-tabular font-bold uppercase tracking-wider" style={{ color: 'var(--hivis)' }}>
                    {locale === 'vi' ? 'THIẾT LẬP PHIÊN CHỤP' : 'SESSION STATUS'}
                  </span>
                  <span className="font-mono-tabular" style={{ color: 'var(--muted)' }}>
                    {layoutMeta.cols}×{layoutMeta.rows} · {booth.config.countdownSeconds}s
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="rounded-xl border px-2.5 py-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <p style={{ color: 'var(--muted)' }}>{locale === 'vi' ? 'AR Nhận diện mặt' : 'AI Face AR'}</p>
                    <p className="mt-0.5 truncate font-bold">
                      {activeArProp === 'none'
                        ? locale === 'vi'
                          ? 'Đang tắt'
                          : 'Off'
                        : locale === 'vi'
                          ? AR_FACE_PROPS.find((p) => p.id === activeArProp)?.labelVi
                          : AR_FACE_PROPS.find((p) => p.id === activeArProp)?.labelEn}
                    </p>
                  </div>
                  <div className="rounded-xl border px-2.5 py-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <p style={{ color: 'var(--muted)' }}>{locale === 'vi' ? 'Chất màu WebGL2' : 'WebGL2 Look'}</p>
                    <p className="mt-0.5 truncate font-bold">
                      {locale === 'vi'
                        ? FILTER_PRESETS[booth.studio.filter.preset].labelVi
                        : FILTER_PRESETS[booth.studio.filter.preset].labelEn}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuickPanel('ar')}
                    className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors hover:border-[var(--hivis)]"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    {locale === 'vi' ? 'Mở AR Mặt' : 'Open AI AR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPanel('filter')}
                    className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors hover:border-[var(--hivis)]"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    {locale === 'vi' ? 'Chọn chất màu' : 'Pick Filter'}
                  </button>
                </div>
              </div>
            )}

            {/* Active Quick-Tray — Full visible wrapping grids (ZERO unscrollable horizontal cutoff!) */}
            {quickPanel !== 'none' && (
              <div
                className="rounded-2xl border p-2.5"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
                }}
              >
                {quickPanel === 'ar' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 px-0.5 text-[11px]">
                      <span className="font-bold">
                        {locale === 'vi'
                          ? 'AR Nhận diện khuôn mặt (478 điểm)'
                          : 'AI Face AR Props (478-pt)'}
                      </span>
                      <span className="font-mono-tabular font-bold" style={{ color: 'var(--hivis)' }}>
                        {activeArProp === 'none' ? 'OFF' : 'ON'}
                      </span>
                    </div>
                    <div className="grid max-h-[124px] grid-cols-4 gap-1.5 overflow-y-auto pr-0.5 md:max-h-[260px] md:grid-cols-2 lg:grid-cols-4">
                      {AR_FACE_PROPS.map((prop) => {
                        const active = activeArProp === prop.id;
                        const stickerDef = prop.stickerId
                          ? STICKER_BY_ID[prop.stickerId]
                          : undefined;
                        return (
                          <button
                            key={prop.id}
                            type="button"
                            disabled={isShooting}
                            data-testid={`booth-ar-${prop.id}`}
                            onClick={() => setActiveArProp(prop.id)}
                            className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-1.5 text-center transition-all active:scale-[0.96]"
                            style={{
                              backgroundColor: active ? 'var(--hivis-soft)' : 'var(--surface)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            {stickerDef ? (
                              <StickerThumb sticker={stickerDef} size={24} />
                            ) : prop.id === 'ar-blush-sparkle' ? (
                              <Sparkle size={20} weight="fill" style={{ color: '#e11d48' }} />
                            ) : (
                              <X size={16} style={{ color: 'var(--muted)' }} />
                            )}
                            <span className="w-full truncate text-[10px] font-bold">
                              {locale === 'vi' ? prop.labelVi : prop.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {quickPanel === 'checkin' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                        <input
                          type="checkbox"
                          checked={booth.studio.checkIn.enabled}
                          onChange={(e) =>
                            dispatch({
                              type: 'UPDATE_CHECKIN',
                              patch: { enabled: e.target.checked },
                            })
                          }
                          data-testid="booth-checkin-toggle"
                          className="h-4 w-4 accent-[var(--hivis)]"
                        />
                        <span>{t.studio.checkInToggle}</span>
                      </label>
                      <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--muted)' }}>
                        {booth.studio.checkIn.enabled ? 'ON' : 'OFF'}
                      </span>
                    </div>

                    <div className="flex max-h-[118px] flex-wrap gap-1.5 overflow-y-auto pr-0.5 md:max-h-[260px]">
                      {ALL_CHECKIN_STATUS_IDS.map((statusId) => {
                        const spec = CHECKIN_STATUS_CATALOG[statusId];
                        const active =
                          booth.studio.checkIn.enabled && booth.studio.checkIn.status === statusId;
                        return (
                          <button
                            key={statusId}
                            type="button"
                            disabled={isShooting}
                            data-testid={`booth-checkin-${statusId}`}
                            onClick={() =>
                              dispatch({
                                type: 'UPDATE_CHECKIN',
                                patch: { enabled: true, status: statusId },
                              })
                            }
                            className="flex min-h-[34px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors"
                            style={{
                              backgroundColor: active ? spec.badgeBgHex : 'var(--surface)',
                              color: active ? spec.badgeTextHex : 'var(--ink)',
                              borderColor: active ? spec.accentHex : 'var(--border)',
                            }}
                          >
                            <span className="font-mono-tabular text-[10px] font-bold">{spec.code}</span>
                            <span>{locale === 'vi' ? spec.labelVi : spec.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {quickPanel === 'filter' && (
                  <div className="space-y-2.5">
                    <div className="grid max-h-[126px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5 md:max-h-[210px]">
                      {ALL_FILTER_IDS.map((fid) => {
                        const spec = FILTER_PRESETS[fid];
                        const active = booth.studio.filter.preset === fid;
                        return (
                          <button
                            key={fid}
                            type="button"
                            disabled={isShooting}
                            data-testid={`booth-filter-${fid}`}
                            onClick={() =>
                              dispatch({
                                type: 'UPDATE_STUDIO',
                                studio: {
                                  ...booth.studio,
                                  filter: {
                                    ...booth.studio.filter,
                                    preset: fid,
                                    glow: spec.defaultGlow,
                                    skinSmooth: spec.defaultSkinSmooth,
                                    grain: spec.defaultGrain,
                                    vignette: spec.defaultVignette,
                                  },
                                },
                              })
                            }
                            className="flex min-h-[36px] items-center gap-2 rounded-xl border px-2 text-left text-[11px] font-semibold"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--primary)' : 'var(--border)',
                            }}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                              style={{ background: spec.swatchGradient }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{locale === 'vi' ? spec.labelVi : spec.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Live Beauty & Exposure Quick Controls right inside Booth! */}
                    <div
                      className="space-y-1.5 rounded-xl border p-2"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      {[
                        { key: 'skinSmooth' as const, vi: 'Mịn da', en: 'Smooth', min: 0, max: 1, step: 0.05 },
                        { key: 'glow' as const, vi: 'Phát sáng', en: 'Glow', min: 0, max: 1, step: 0.05 },
                        { key: 'brightness' as const, vi: 'Độ sáng', en: 'Bright', min: -0.25, max: 0.25, step: 0.02 },
                      ].map((sl) => (
                        <label key={sl.key} className="flex items-center gap-2 text-[11px]">
                          <span className="w-16 shrink-0 font-semibold" style={{ color: 'var(--muted)' }}>
                            {locale === 'vi' ? sl.vi : sl.en}
                          </span>
                          <input
                            type="range"
                            min={sl.min}
                            max={sl.max}
                            step={sl.step}
                            value={booth.studio.filter[sl.key]}
                            onChange={(e) =>
                              dispatch({
                                type: 'UPDATE_STUDIO',
                                studio: {
                                  ...booth.studio,
                                  filter: {
                                    ...booth.studio.filter,
                                    [sl.key]: Number(e.target.value),
                                  },
                                },
                              })
                            }
                            className="flex-1 accent-[var(--hivis)]"
                          />
                          <span className="font-mono-tabular w-7 text-right text-[10px]">
                            {Math.round(booth.studio.filter[sl.key] * 100)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {quickPanel === 'layout' && (
                  <div className="flex flex-col gap-2.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      {ALL_LAYOUT_IDS.map((lid) => {
                        const meta = LAYOUT_CATALOG[lid];
                        const active = booth.config.layoutId === lid;
                        return (
                          <button
                            key={lid}
                            type="button"
                            disabled={isShooting}
                            data-testid={`booth-layout-${lid}`}
                            onClick={() =>
                              dispatch({ type: 'UPDATE_CONFIG', patch: { layoutId: lid } })
                            }
                            className="flex min-h-[34px] items-center rounded-xl border px-2.5 py-1 text-left"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--primary)' : 'var(--border)',
                            }}
                          >
                            <span className="truncate text-[11px] font-bold">
                              {locale === 'vi' ? meta.labelVi : meta.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Live Camera Framing Ratio (4:3 · 3:4 · 1:1 · 16:9) & Live Optical/Digital Zoom (1.0x – 2.5x) */}
                    <div
                      className="space-y-2 rounded-xl border p-2.5"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-[11px] font-bold">
                          {locale === 'vi' ? 'Cỡ khung ngắm' : 'Framing Ratio'}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {VIEWFINDER_ASPECT_OPTIONS.map((opt) => {
                            const active = viewfinderAspect === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={isShooting}
                                data-testid={`booth-aspect-${opt.id}`}
                                onClick={() =>
                                  dispatch({
                                    type: 'UPDATE_CONFIG',
                                    patch: { viewfinderAspect: opt.id },
                                  })
                                }
                                className="font-mono-tabular min-h-[26px] rounded-lg border px-2 text-[10px] font-bold"
                                style={{
                                  backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                                  color: active ? 'var(--primary-ink)' : 'var(--ink)',
                                  borderColor: active ? 'var(--primary)' : 'var(--border)',
                                }}
                              >
                                {opt.id}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="shrink-0 font-bold" style={{ color: 'var(--muted)' }}>
                          {locale === 'vi' ? 'Zoom cam' : 'Cam Zoom'}
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.05}
                          value={cameraZoom}
                          disabled={isShooting}
                          data-testid="booth-zoom-slider"
                          aria-label={locale === 'vi' ? 'Zoom ống kính trực tiếp' : 'Live camera zoom'}
                          onChange={(e) =>
                            dispatch({
                              type: 'UPDATE_CONFIG',
                              patch: { cameraZoom: Number(e.target.value) },
                            })
                          }
                          className="flex-1 accent-[var(--hivis)]"
                        />
                        <span className="font-mono-tabular w-9 text-right font-bold">
                          {cameraZoom.toFixed(1)}×
                        </span>
                        {cameraZoom > 1.01 && (
                          <button
                            type="button"
                            onClick={() =>
                              dispatch({ type: 'UPDATE_CONFIG', patch: { cameraZoom: 1.0 } })
                            }
                            className="rounded-md border px-1.5 py-0.5 text-[10px] font-bold"
                            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                          >
                            1×
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 3-Way Pick-Best Selector: Exact / Shoot +2 Pick / Shoot +4 Pick */}
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        disabled={isShooting}
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CONFIG',
                            patch: { captureMode: 'exact', pickBestExtraShots: 2 },
                          })
                        }
                        className="min-h-[30px] rounded-lg border px-1.5 text-[10px] font-bold"
                        style={{
                          backgroundColor:
                            booth.config.captureMode === 'exact' ? 'var(--primary)' : 'var(--surface)',
                          color:
                            booth.config.captureMode === 'exact' ? 'var(--primary-ink)' : 'var(--ink)',
                          borderColor:
                            booth.config.captureMode === 'exact' ? 'var(--primary)' : 'var(--border)',
                        }}
                      >
                        {locale === 'vi' ? `Đúng ${layoutMeta.slotCount} tấm` : `Exact ${layoutMeta.slotCount}`}
                      </button>

                      <button
                        type="button"
                        disabled={isShooting}
                        data-testid="toggle-pick-best"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CONFIG',
                            patch: {
                              captureMode:
                                booth.config.captureMode === 'pick-best' && pickBestExtra === 2
                                  ? 'exact'
                                  : 'pick-best',
                              pickBestExtraShots: 2,
                            },
                          })
                        }
                        className="min-h-[30px] rounded-lg border px-1.5 text-[10px] font-bold"
                        style={{
                          backgroundColor:
                            booth.config.captureMode === 'pick-best' && pickBestExtra === 2
                              ? 'var(--hivis)'
                              : 'var(--surface)',
                          color:
                            booth.config.captureMode === 'pick-best' && pickBestExtra === 2
                              ? 'var(--hivis-ink)'
                              : 'var(--ink)',
                          borderColor:
                            booth.config.captureMode === 'pick-best' && pickBestExtra === 2
                              ? 'var(--hivis)'
                              : 'var(--border)',
                        }}
                      >
                        {locale === 'vi'
                          ? `${getTargetShotCount(booth.config.layoutId, 'pick-best', 2)} chọn ${layoutMeta.slotCount}`
                          : `${getTargetShotCount(booth.config.layoutId, 'pick-best', 2)}→${layoutMeta.slotCount}`}
                      </button>

                      <button
                        type="button"
                        disabled={isShooting}
                        data-testid="pick-best-8-btn"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CONFIG',
                            patch: { captureMode: 'pick-best', pickBestExtraShots: 4 },
                          })
                        }
                        className="min-h-[30px] rounded-lg border px-1.5 text-[10px] font-bold"
                        style={{
                          backgroundColor:
                            booth.config.captureMode === 'pick-best' && pickBestExtra === 4
                              ? 'var(--hivis)'
                              : 'var(--surface)',
                          color:
                            booth.config.captureMode === 'pick-best' && pickBestExtra === 4
                              ? 'var(--hivis-ink)'
                              : 'var(--ink)',
                          borderColor:
                            booth.config.captureMode === 'pick-best' && pickBestExtra === 4
                              ? 'var(--hivis)'
                              : 'var(--border)',
                        }}
                      >
                        {locale === 'vi'
                          ? `${getTargetShotCount(booth.config.layoutId, 'pick-best', 4)} chọn ${layoutMeta.slotCount}`
                          : `${getTargetShotCount(booth.config.layoutId, 'pick-best', 4)}→${layoutMeta.slotCount}`}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1">
                        <Timer size={14} style={{ color: 'var(--muted)' }} aria-hidden="true" />
                        {COUNTDOWN_OPTIONS.map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            disabled={isShooting}
                            data-testid={`countdown-opt-${sec}`}
                            onClick={() =>
                              dispatch({ type: 'UPDATE_CONFIG', patch: { countdownSeconds: sec } })
                            }
                            className="font-mono-tabular min-h-[28px] min-w-[30px] rounded-lg border px-1.5 text-[11px] font-bold"
                            style={{
                              backgroundColor:
                                booth.config.countdownSeconds === sec ? 'var(--hivis)' : 'var(--surface)',
                              color:
                                booth.config.countdownSeconds === sec ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor:
                                booth.config.countdownSeconds === sec ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            {sec === 0 ? '0s' : `${sec}s`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {quickPanel === 'light' && (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-2">
                      {RING_OPTIONS.map((rid) => {
                        const spec = RING_LIGHT_PRESETS[rid];
                        const active = booth.config.ringLight === rid;
                        return (
                          <button
                            key={rid}
                            type="button"
                            onClick={() =>
                              dispatch({ type: 'UPDATE_CONFIG', patch: { ringLight: rid } })
                            }
                            className="flex min-h-[34px] items-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--primary)' : 'var(--border)',
                            }}
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20"
                              style={{ backgroundColor: spec.colorHex }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{locale === 'vi' ? spec.labelVi : spec.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                    {booth.config.ringLight !== 'off' && (
                      <label className="flex items-center gap-3 text-xs">
                        <span style={{ color: 'var(--muted)' }}>
                          {locale === 'vi' ? 'Độ sáng đèn' : 'Brightness'}
                        </span>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={booth.config.ringLightIntensity}
                          onChange={(e) =>
                            dispatch({
                              type: 'UPDATE_CONFIG',
                              patch: { ringLightIntensity: Number(e.target.value) },
                            })
                          }
                          className="flex-1 accent-[var(--hivis)]"
                        />
                        <span className="font-mono-tabular w-9 text-right font-semibold">
                          {Math.round(booth.config.ringLightIntensity * 100)}%
                        </span>
                      </label>
                    )}
                    <label className="flex cursor-pointer items-center justify-between gap-2 pt-1 text-xs">
                      <span className="font-semibold">
                        {locale === 'vi' ? 'Chớp đèn Flash khi bấm chụp' : 'Screen shutter flash'}
                      </span>
                      <input
                        type="checkbox"
                        data-testid="toggle-shutter-flash"
                        checked={booth.config.shutterFlashEnabled}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_CONFIG',
                            patch: { shutterFlashEnabled: e.target.checked },
                          })
                        }
                        className="h-4 w-4 accent-[var(--hivis)]"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Primary Machined Ergonomic Thumb Shutter Bar */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isShooting}
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_CONFIG',
                    patch: { mirrorPreview: !booth.config.mirrorPreview },
                  })
                }
                aria-label={booth.config.mirrorPreview ? t.booth.mirrorOn : t.booth.mirrorOff}
                title={booth.config.mirrorPreview ? t.booth.mirrorOn : t.booth.mirrorOff}
                className="flex h-11 w-11 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: booth.config.mirrorPreview ? 'var(--surface-2)' : 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <ArrowsLeftRight size={19} weight="regular" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={isShooting}
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_CONFIG',
                    patch: { soundEnabled: !booth.config.soundEnabled },
                  })
                }
                aria-label={booth.config.soundEnabled ? t.booth.soundOn : t.booth.soundOff}
                title={booth.config.soundEnabled ? t.booth.soundOn : t.booth.soundOff}
                className="flex h-11 w-11 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {booth.config.soundEnabled ? (
                  <SpeakerHigh size={19} weight="regular" aria-hidden="true" />
                ) : (
                  <SpeakerSlash size={19} weight="regular" aria-hidden="true" />
                )}
              </button>
            </div>

            {isShooting ? (
              <button
                type="button"
                data-testid="cancel-capture-btn"
                onClick={() => dispatch({ type: 'CANCEL_CAPTURE' })}
                className="flex h-14 min-w-[132px] items-center justify-center gap-2 whitespace-nowrap rounded-full border px-5 text-sm font-bold transition-transform active:scale-95 sm:h-16 sm:min-w-[148px] sm:text-base"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                <X size={20} weight="bold" className="shrink-0" aria-hidden="true" />
                <span>{t.booth.cancel}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="shutter-btn"
                disabled={phase !== 'preview' || sourceMode === 'upload' || booth.cameraSwitching}
                onClick={() => {
                  shutterAudio.unlock();
                  dispatch({ type: 'START_CAPTURE_SESSION' });
                }}
                aria-label={t.booth.startShoot}
                className="flex h-14 min-w-[136px] items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-white/25 px-5 text-sm font-bold shadow-[0_12px_28px_-8px_rgba(220,76,54,0.65)] transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-40 sm:h-16 sm:min-w-[154px] sm:px-6 sm:text-base"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Camera size={20} weight="fill" className="shrink-0" aria-hidden="true" />
                <span>{t.booth.startShoot}</span>
              </button>
            )}

            <div className="flex items-center gap-1.5">
              {sourceMode === 'camera' ? (
                <button
                  type="button"
                  disabled={isShooting || booth.cameraSwitching}
                  onClick={() => void switchCamera()}
                  aria-label={t.booth.switchCamera}
                  title={t.booth.switchCamera}
                  className="flex h-11 w-11 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <CameraRotate size={20} weight="regular" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isShooting}
                  onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                  aria-label={t.booth.retryCamera}
                  title={t.booth.retryCamera}
                  className="flex h-11 w-11 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <Camera size={19} weight="regular" aria-hidden="true" />
                </button>
              )}

              {sourceMode === 'camera' && phase !== 'camera_error' && (
                <button
                  type="button"
                  disabled={isShooting}
                  data-testid="switch-demo-btn"
                  onClick={() => dispatch({ type: 'ACTIVATE_DEMO_MODE' })}
                  aria-label={t.booth.demoMode}
                  title={t.booth.demoMode}
                  className="font-mono-tabular flex h-11 items-center justify-center rounded-full border px-2.5 text-[11px] font-bold transition-transform active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  DEMO
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
