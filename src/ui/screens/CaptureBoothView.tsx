import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowsLeftRight,
  Camera,
  CameraRotate,
  Clock,
  DiceFive,
  FilmStrip,
  GridFour,
  Image as ImageIcon,
  Lightbulb,
  MagicWand,
  Plus,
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
  AR_CATEGORIES,
  AR_EFFECT_BY_ID,
  AR_EFFECT_CATALOG,
  drawArFacePropsOnCanvas,
  faceArEngine,
  LIVE_FX_OPTIONS,
  type ArCategoryId,
  type ArEffectSpec,
  type ArFacePropId,
  type DetectedFaceAnchors,
  type FaceEngineStatus,
  type LiveAtmosphereFxId,
} from '@/engine/ar/faceArEngine';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import { drawDemoStudioFrame, preloadDemoPortraits } from '@/engine/camera/cameraManager';
import { CUSTOM_FRAME_SWATCHES } from '@/engine/compositor/frameStyles';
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
import { ArPropThumb } from '@/ui/components/ArPropThumb';

type BoothQuickPanel = 'none' | 'ar' | 'checkin' | 'filter' | 'layout' | 'light';

const BURST_RING_SIZE = 6;
const QUICK_COUNTDOWN_OPTIONS: CountdownSeconds[] = [0, 1, 3, 5];
const QUICK_ZOOM_STEPS = [0.5, 1.0, 1.5, 2.0] as const;
const VIEWFINDER_ASPECT_OPTIONS: Array<{ id: ViewfinderAspect; vi: string; en: string }> = [
  { id: '3:4', vi: '3:4 Dọc', en: '3:4 Portrait' },
  { id: '4:3', vi: '4:3 Chuẩn', en: '4:3 Classic' },
  { id: '1:1', vi: '1:1 Vuông', en: '1:1 Square' },
  { id: '16:9', vi: '16:9 Rộng', en: '16:9 Wide' },
];

let didAutoSelectPortraitAspect = false;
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
  const cameraCaps = useBoothStore((s) => s.cameraCaps);
  const dispatch = useBoothStore((s) => s.dispatch);
  const switchCamera = useBoothStore((s) => s.switchCamera);
  const cycleCameraLens = useBoothStore((s) => s.cycleCameraLens);
  const setCameraZoomTarget = useBoothStore((s) => s.setCameraZoomTarget);
  const showToast = useBoothStore((s) => s.showToast);

  const locale = booth.config.locale;
  const t = COPY[locale];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const arOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<LiveFilterRenderer | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const burstRingRef = useRef<{
    canvases: HTMLCanvasElement[];
    cursor: number;
    count: number;
  }>({ canvases: [], cursor: 0, count: 0 });
  const shotCounterRef = useRef(0);
  const latestFacesRef = useRef<DetectedFaceAnchors[]>([]);
  const activeArPropRef = useRef<ArFacePropId>('none');
  const activeLiveFxRef = useRef<LiveAtmosphereFxId>('none');

  const [quickPanel, setQuickPanel] = useState<BoothQuickPanel>('ar');
  const [renderBackend, setRenderBackend] = useState<RenderBackend>('canvas2d');
  const [renderReady, setRenderReady] = useState(false);
  const [arCategory, setArCategory] = useState<ArCategoryId>('all');
  const [activeArProp, setActiveArProp] = useState<ArFacePropId>('none');
  const [activeLiveFx, setActiveLiveFx] = useState<LiveAtmosphereFxId>(() => {
    const existing = booth.studio.liveFxId;
    return existing && LIVE_FX_OPTIONS.some((fx) => fx.id === existing)
      ? (existing as LiveAtmosphereFxId)
      : 'none';
  });
  const [faceEngineStatus, setFaceEngineStatus] = useState<FaceEngineStatus>(faceArEngine.status);
  const [faceLockCount, setFaceLockCount] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [showPoseCoach, setShowPoseCoach] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 640,
  );
  const [manualPoseOffset, setManualPoseOffset] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const visibleArEffects = useMemo(() => {
    if (arCategory === 'all') return AR_EFFECT_CATALOG;
    return AR_EFFECT_CATALOG.filter((item) => item.category === arCategory);
  }, [arCategory]);

  const selectLiveFx = useCallback(
    (fxId: LiveAtmosphereFxId) => {
      setActiveLiveFx(fxId);
      const latestStudio = useBoothStore.getState().booth.studio;
      dispatch({
        type: 'UPDATE_STUDIO',
        studio: {
          ...latestStudio,
          liveFxId: fxId === 'none' ? undefined : fxId,
        },
      });
    },
    [dispatch],
  );

  const handleSelectArEffect = useCallback(
    (spec: ArEffectSpec) => {
      if (spec.isLiveFxOnly && spec.pairedLiveFx) {
        const nextFx = activeLiveFx === spec.pairedLiveFx ? 'none' : spec.pairedLiveFx;
        selectLiveFx(nextFx);
        return;
      }
      const nextProp = activeArProp === spec.id ? 'none' : spec.id;
      setActiveArProp(nextProp);
      if (nextProp !== 'none' && spec.pairedLiveFx) {
        selectLiveFx(spec.pairedLiveFx);
      }
    },
    [activeArProp, activeLiveFx, selectLiveFx],
  );

  const handleRandomAr = useCallback(() => {
    const pool = AR_EFFECT_CATALOG.filter((e) => e.category !== 'livefx');
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    setActiveArProp(pick.id);
    if (pick.pairedLiveFx) {
      selectLiveFx(pick.pairedLiveFx);
    }
    showToast(
      locale === 'vi' ? `AR Ngẫu nhiên: ${pick.labelVi}` : `Random AR: ${pick.labelEn}`,
    );
  }, [locale, selectLiveFx, showToast]);

  // On portrait mobile phones (like Honor Magic 5 Pro held vertically behind a driver),
  // default to 3:4 full-sensor portrait framing so the camera NEVER crops away 58% of vertical FOV!
  useEffect(() => {
    if (
      !didAutoSelectPortraitAspect &&
      typeof window !== 'undefined' &&
      window.innerWidth < 768 &&
      window.innerHeight > window.innerWidth &&
      booth.config.viewfinderAspect === '4:3'
    ) {
      didAutoSelectPortraitAspect = true;
      dispatch({ type: 'UPDATE_CONFIG', patch: { viewfinderAspect: '3:4' } });
    }
  }, [booth.config.viewfinderAspect, dispatch]);

  // Silently pre-warm AI 478-pt model on idle (no-op until AR prop enabled)
  useEffect(() => {
    faceArEngine.prewarmIdle();
  }, []);

  useEffect(() => {
    activeLiveFxRef.current = activeLiveFx;
    if (activeLiveFx === 'none' && activeArPropRef.current === 'none') {
      const ov = arOverlayCanvasRef.current;
      if (ov) {
        ov.getContext('2d')?.clearRect(0, 0, ov.width, ov.height);
      }
    }
  }, [activeLiveFx]);

  useEffect(() => {
    activeArPropRef.current = activeArProp;
    if (activeArProp !== 'none') {
      faceArEngine.resetTracking();
      setFaceEngineStatus(faceArEngine.status === 'ready' ? 'ready' : 'loading');
      void faceArEngine
        .ensureReady(faceArEngine.status === 'error')
        .then((st) => setFaceEngineStatus(st));
    } else {
      faceArEngine.resetTracking();
      latestFacesRef.current = [];
      setFaceLockCount(0);
      if (activeLiveFxRef.current === 'none') {
        const ov = arOverlayCanvasRef.current;
        if (ov) {
          ov.getContext('2d')?.clearRect(0, 0, ov.width, ov.height);
        }
      }
    }
  }, [activeArProp]);

  // Cleanup GPU burst ring canvases on unmount
  useEffect(() => {
    const ring = burstRingRef.current;
    return () => {
      for (const c of ring.canvases) {
        c.width = 0;
        c.height = 0;
      }
      ring.canvases = [];
      ring.count = 0;
      ring.cursor = 0;
    };
  }, []);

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
        const storeSnapshot = useBoothStore.getState();
        const digitalZoom =
          sourceMode === 'camera'
            ? Math.max(1.0, storeSnapshot.digitalZoomFactor)
            : Math.max(1.0, latest.config.cameraZoom ?? 1.0);
        const targetAspect = getViewfinderAspectRatio(latest.config.viewfinderAspect);
        renderer.renderFrame(activeSource, latest.studio.filter, mirror, now, digitalZoom, targetAspect);
        if (!markedReady) {
          markedReady = true;
          setRenderReady(true);
        }

        // Real-time 478-point AI Face Landmark AR Prop + 60fps Live Atmosphere FX overlay!
        const propId = activeArPropRef.current;
        const liveFxId = activeLiveFxRef.current;
        const ovCanvas = arOverlayCanvasRef.current;
        if ((propId !== 'none' || liveFxId !== 'none') && ovCanvas) {
          if (ovCanvas.width !== canvas.width || ovCanvas.height !== canvas.height) {
            ovCanvas.width = canvas.width || srcW;
            ovCanvas.height = canvas.height || srcH;
          }
          if (propId !== 'none' && now - lastArDetectAt > 95) {
            lastArDetectAt = now;
            const faces = faceArEngine.detectOnViewport(
              activeSource,
              srcW,
              srcH,
              targetAspect,
              digitalZoom,
              mirror,
              true,
            );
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
              latestFacesRef.current,
              propId,
              ovCanvas.width,
              ovCanvas.height,
              false,
              now,
              liveFxId,
            );
          }
        }

        // ZERO-LAG GPU Ring Buffer (pure drawImage onto 6 reusable tiny canvases; ZERO toDataURL in live preview!)
        const burstInterval = latest.fsm.phase === 'countdown' ? 175 : 280;
        if (
          (latest.fsm.phase === 'preview' || latest.fsm.phase === 'countdown') &&
          now - lastBurstAt > burstInterval
        ) {
          lastBurstAt = now;
          try {
            const ring = burstRingRef.current;
            while (ring.canvases.length < BURST_RING_SIZE) {
              ring.canvases.push(document.createElement('canvas'));
            }
            const slotCanvas = ring.canvases[ring.cursor]!;
            const bw = Math.max(80, targetAspect >= 1 ? 280 : Math.round(280 * targetAspect));
            const bh = Math.max(80, targetAspect >= 1 ? Math.round(280 / targetAspect) : 280);
            if (slotCanvas.width !== bw || slotCanvas.height !== bh) {
              slotCanvas.width = bw;
              slotCanvas.height = bh;
            }
            const mctx = slotCanvas.getContext('2d');
            if (mctx) {
              const crop = computeCoverCrop(srcW, srcH, bw, bh, {
                offsetX: 0,
                offsetY: 0,
                zoom: digitalZoom,
              });
              mctx.save();
              if (mirror) {
                mctx.translate(bw, 0);
                mctx.scale(-1, 1);
              }
              mctx.drawImage(activeSource, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, bw, bh);
              mctx.restore();

              if (propId !== 'none' || liveFxId !== 'none') {
                drawArFacePropsOnCanvas(
                  mctx,
                  latestFacesRef.current,
                  propId,
                  bw,
                  bh,
                  false,
                  now,
                  liveFxId,
                );
              }
              ring.cursor = (ring.cursor + 1) % BURST_RING_SIZE;
              ring.count = Math.min(BURST_RING_SIZE, ring.count + 1);
            }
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

  // Shutter frame capture callback invoked by FSM effect — bakes live AR Face Props & Live FX cleanly!
  const captureCurrentFrame = useCallback(
    (shotIndex: number) => {
      const storeSnap = useBoothStore.getState();
      const latest = storeSnap.booth;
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

      const digitalZoom =
        sourceMode === 'camera'
          ? Math.max(1.0, storeSnap.digitalZoomFactor)
          : Math.max(1.0, latest.config.cameraZoom ?? 1.0);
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
            zoom: digitalZoom,
          });
          ctx.save();
          if (mirror) {
            ctx.translate(outW, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
          ctx.restore();

          // Bake live AI-tracked AR Face Prop + Live Atmosphere FX directly in exact screen-space coordinates!
          const snapPropId = activeArPropRef.current;
          const snapLiveFx = activeLiveFxRef.current;
          if (snapPropId !== 'none' || snapLiveFx !== 'none') {
            const freshFaces =
              snapPropId !== 'none'
                ? faceArEngine.detectOnViewport(
                    source,
                    rawW,
                    rawH,
                    targetAspect,
                    digitalZoom,
                    mirror,
                    false,
                  )
                : [];
            const facesToDraw = freshFaces.length > 0 ? freshFaces : latestFacesRef.current;
            drawArFacePropsOnCanvas(
              ctx,
              facesToDraw,
              snapPropId,
              outW,
              outH,
              false,
              performance.now(),
              snapLiveFx,
            );
          }
        } else {
          drawDemoStudioFrame(ctx, outW, outH, performance.now(), shotIndex);
        }
      }

      const dataUrl = snap.toDataURL('image/jpeg', 0.92);
      snap.width = 0;
      snap.height = 0;

      // Lazily encode GPU ring buffer ONCE at shutter time (zero main-thread stall during preview!)
      const ring = burstRingRef.current;
      const liveFrames: string[] = [];
      if (ring.count > 0 && ring.canvases.length > 0) {
        const startIdx = (ring.cursor - ring.count + BURST_RING_SIZE) % BURST_RING_SIZE;
        for (let k = 0; k < ring.count; k++) {
          const c = ring.canvases[(startIdx + k) % BURST_RING_SIZE];
          if (c && c.width > 0 && c.height > 0) {
            try {
              liveFrames.push(c.toDataURL('image/jpeg', 0.72));
            } catch {
              /* skip frame */
            }
          }
        }
        ring.count = 0;
        ring.cursor = 0;
      }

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

  const handleUploadFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      const { photos, errors } = await decodeUploadedPhotosBatch(files, 12);
      if (errors.length > 0) {
        showToast(locale === 'vi' ? errors[0]!.messageVi : errors[0]!.messageEn);
      }
      if (photos.length > 0) {
        dispatch({ type: 'ADD_UPLOADED_PHOTOS', photos });
        showToast(
          locale === 'vi'
            ? `Đã nạp ${photos.length} ảnh nét từ máy!`
            : `Loaded ${photos.length} photo(s)!`,
        );
      }
    } finally {
      setIsUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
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
  const viewfinderAspectRatioCss =
    viewfinderAspect === '3:4'
      ? '3 / 4'
      : viewfinderAspect === '1:1'
        ? '1 / 1'
        : viewfinderAspect === '16:9'
          ? '16 / 9'
          : '4 / 3';
  const viewfinderWidthCss =
    viewfinderAspect === '3:4'
      ? 'min(100cqw, 540px, calc(100cqh * 3 / 4))'
      : viewfinderAspect === '1:1'
        ? 'min(100cqw, 620px, 100cqh)'
        : viewfinderAspect === '16:9'
          ? 'min(100cqw, 820px, calc(100cqh * 16 / 9))'
          : 'min(100cqw, 760px, calc(100cqh * 4 / 3))';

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
        id="booth-file-input"
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        aria-label={locale === 'vi' ? 'Chọn ảnh từ thiết bị để ghép' : 'Choose photos from device'}
        className="sr-only"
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
      <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 flex-col gap-1.5 px-2.5 py-1.5 sm:gap-2 sm:px-5 sm:py-3 md:grid md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] md:gap-4">
        {/* CENTER VIEWFINDER — Container-query exact aspect ratio (16:9 NEVER collapses to 3:4!) + Uncrushable tall mobile stage */}
        <div
          className="relative flex min-h-[235px] w-full flex-1 flex-col items-center justify-center md:col-span-7 md:h-full md:min-h-0 lg:col-span-8"
          style={{ containerType: 'size' }}
        >
          <div
            data-testid="viewfinder-stage"
            onDragOver={(e) => {
              if (sourceMode === 'upload') {
                e.preventDefault();
                setIsDragOver(true);
              }
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              if (sourceMode === 'upload') {
                e.preventDefault();
                setIsDragOver(false);
                void handleUploadFiles(e.dataTransfer.files);
              }
            }}
            className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-[22px] border transition-[border-width,border-color,box-shadow] duration-200"
            style={{
              width: sourceMode === 'upload' ? 'min(100cqw, 680px)' : viewfinderWidthCss,
              height: sourceMode === 'upload' ? '100cqh' : 'auto',
              aspectRatio: sourceMode === 'upload' ? undefined : viewfinderAspectRatioCss,
              backgroundColor: sourceMode === 'upload' ? 'var(--surface)' : '#07080b',
              borderColor:
                sourceMode === 'upload'
                  ? isDragOver
                    ? 'var(--hivis)'
                    : 'var(--border)'
                  : booth.config.ringLight === 'off'
                    ? 'var(--border)'
                    : ringSpec.colorHex,
              borderWidth:
                sourceMode === 'upload'
                  ? isDragOver
                    ? '2px'
                    : '1px'
                  : booth.config.ringLight === 'off'
                    ? '1px'
                    : `${ringBorderPx}px`,
              boxShadow:
                sourceMode === 'upload'
                  ? '0 16px 40px -22px rgba(15, 23, 42, 0.22)'
                  : booth.config.ringLight === 'off'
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
                    className="btn-studio btn-hivis !min-h-[44px] !px-4 !text-xs"
                  >
                    {t.booth.demoMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'ACTIVATE_UPLOAD_MODE' })}
                    className="btn-studio btn-ghost !min-h-[44px] !px-4 !text-xs"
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
                    className="btn-studio btn-hivis !min-h-[46px] !text-sm"
                  >
                    <Sparkle size={17} weight="bold" aria-hidden="true" />
                    <span>{t.booth.demoMode}</span>
                  </button>
                  <label
                    htmlFor="booth-file-input"
                    data-testid="error-upload-btn"
                    className="btn-studio btn-primary !min-h-[46px] cursor-pointer !text-sm"
                  >
                    <ImageIcon size={17} weight="bold" aria-hidden="true" />
                    <span>{t.booth.uploadAction}</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                  className="btn-studio btn-ghost !min-h-[42px] !text-xs"
                >
                  {t.booth.retryCamera}
                </button>
              </div>
            )}

            {phase === 'preview' && sourceMode === 'upload' && (
              <div
                data-testid="upload-studio-panel"
                className="flex h-full w-full flex-col justify-between gap-3 overflow-y-auto p-4 text-center sm:p-6"
              >
                <div className="flex flex-col items-center gap-2">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis-text)' }}
                  >
                    <ImageIcon size={26} weight="duotone" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-lg font-extrabold sm:text-xl">
                    {t.booth.uploadMode}
                  </h2>
                  <p className="max-w-md text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--muted)' }}>
                    {locale === 'vi'
                      ? `Chọn từ 1 đến ${layoutMeta.slotCount} ảnh từ điện thoại (hỗ trợ ảnh nét 50–200MP, JPEG/PNG/WebP/AVIF tới 80MB).`
                      : `Pick 1–${layoutMeta.slotCount} photos from your device (up to 80MB JPEG/PNG/WebP/AVIF).`}
                  </p>
                </div>

                {isUploading ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-6">
                    <div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--hivis)]" />
                    <p className="text-xs font-bold" style={{ color: 'var(--hivis-text)' }}>
                      {locale === 'vi' ? 'Đang nạp & tối ưu ảnh nét...' : 'Loading & optimizing photos...'}
                    </p>
                  </div>
                ) : booth.capturedPool.length > 0 ? (
                  <div className="flex flex-1 flex-col gap-3">
                    <div className="flex items-center justify-between px-1 text-xs font-bold">
                      <span>
                        {locale === 'vi'
                          ? `Đã chọn ${booth.capturedPool.length} / ${layoutMeta.slotCount} ảnh`
                          : `Selected ${booth.capturedPool.length} / ${layoutMeta.slotCount} photos`}
                      </span>
                      <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--muted)' }}>
                        {layoutMeta.labelVi}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {booth.capturedPool.map((p, idx) => (
                        <div
                          key={p.id}
                          className="relative aspect-[3/4] overflow-hidden rounded-xl border"
                          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                        >
                          <img
                            src={p.dataUrl}
                            alt={`Upload ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="font-mono-tabular absolute left-1.5 top-1.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            #{idx + 1}
                          </span>
                          <button
                            type="button"
                            aria-label={locale === 'vi' ? `Xóa ảnh #${idx + 1}` : `Remove photo #${idx + 1}`}
                            onClick={() => dispatch({ type: 'REMOVE_UPLOADED_PHOTO', photoId: p.id })}
                            className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white transition-transform active:scale-90"
                          >
                            <X size={12} weight="bold" />
                          </button>
                        </div>
                      ))}

                      <label
                        htmlFor="booth-file-input"
                        className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-xs font-bold transition-colors hover:border-[var(--hivis)]"
                        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                      >
                        <Plus size={22} weight="bold" />
                        <span>{locale === 'vi' ? 'Thêm' : 'Add'}</span>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div
                    className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-5"
                    style={{
                      borderColor: isDragOver ? 'var(--hivis)' : 'var(--border)',
                      backgroundColor: 'var(--bg)',
                    }}
                  >
                    <label
                      htmlFor="booth-file-input"
                      data-testid="upload-pick-files-btn"
                      className="btn-studio btn-hivis !min-h-[48px] cursor-pointer !px-6 !text-sm"
                    >
                      <ImageIcon size={20} weight="bold" aria-hidden="true" />
                      <span>{t.booth.uploadAction}</span>
                    </label>
                    <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi'
                        ? 'Có thể chọn 1 ảnh lẻ hoặc chọn cùng lúc nhiều ảnh trong album'
                        : 'Select a single photo or multi-select from your gallery'}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {booth.capturedPool.length > 0 && (
                    <>
                      <button
                        type="button"
                        data-testid="upload-enter-studio-btn"
                        onClick={() => dispatch({ type: 'ENTER_STUDIO_FROM_UPLOAD' })}
                        className="btn-studio btn-hivis !min-h-[46px] !px-5 !text-sm"
                      >
                        <span>
                          {locale === 'vi'
                            ? `Ghép ngay vào Studio (${booth.capturedPool.length} ảnh)`
                            : `Open Studio (${booth.capturedPool.length})`}
                        </span>
                        <ArrowRight size={17} weight="bold" aria-hidden="true" />
                      </button>
                      <label
                        htmlFor="booth-file-input"
                        data-testid="upload-pick-files-btn"
                        className="btn-studio btn-ghost !min-h-[44px] cursor-pointer !px-4 !text-xs"
                      >
                        <Plus size={15} weight="bold" aria-hidden="true" />
                        <span>{locale === 'vi' ? 'Thêm ảnh' : 'Add more'}</span>
                      </label>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                    className="btn-studio btn-ghost !min-h-[42px] !px-3.5 !text-xs"
                  >
                    <Camera size={15} aria-hidden="true" />
                    <span>{locale === 'vi' ? 'Mở Camera' : 'Open Camera'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'ACTIVATE_DEMO_MODE' })}
                    className="btn-studio btn-ghost !min-h-[42px] !px-3.5 !text-xs"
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
                  {/* Base WebGL2 / Canvas2D Filtered Video Canvas — position absolute so intrinsic buffer NEVER stretches aspectRatio! */}
                  <canvas
                    ref={previewCanvasRef}
                    data-testid="viewfinder-canvas"
                    data-render-status={renderReady ? 'ready' : 'loading'}
                    data-render-backend={renderBackend}
                    className="absolute inset-0 h-full w-full object-cover"
                  />

                  {/* Real-Time MediaPipe 478-Point AR Face Prop + 60FPS Live Atmosphere FX Overlay Canvas */}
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

                  {/* Top Optical Telemetry + Honest AR Face Lock + Check-In Pill */}
                  <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-1.5">
                    <div className="flex min-w-0 flex-col items-start gap-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <div className="flex shrink-0 items-center gap-1 rounded-full bg-black/68 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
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

                        {activeArProp !== 'none' &&
                          (faceEngineStatus === 'error' ? (
                            <button
                              type="button"
                              data-testid="ar-status-pill"
                              onClick={() => {
                                setFaceEngineStatus('loading');
                                void faceArEngine
                                  .ensureReady(true)
                                  .then((st) => setFaceEngineStatus(st));
                              }}
                              className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-full bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md"
                            >
                              <MagicWand size={10} weight="fill" />
                              <span>{locale === 'vi' ? 'Thử lại AI' : 'Retry AI'}</span>
                            </button>
                          ) : (
                            <div
                              data-testid="ar-status-pill"
                              className="flex shrink-0 items-center gap-1 rounded-full bg-black/72 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md"
                            >
                              <MagicWand
                                size={10}
                                weight="fill"
                                className="shrink-0"
                                style={{
                                  color: faceLockCount > 0 ? '#34d399' : 'var(--hivis)',
                                }}
                              />
                              <span className="font-mono-tabular whitespace-nowrap">
                                {faceEngineStatus === 'loading'
                                  ? locale === 'vi'
                                    ? 'Nạp AI...'
                                    : 'Loading AI...'
                                  : faceLockCount > 0
                                    ? `AI FACE · ${faceLockCount}`
                                    : locale === 'vi'
                                      ? 'Tìm mặt...'
                                      : 'Find face...'}
                              </span>
                            </div>
                          ))}

                        {activeLiveFx !== 'none' && (
                          <div className="flex shrink-0 items-center gap-1 rounded-full bg-black/72 px-2 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-md">
                            <Sparkle size={10} weight="fill" />
                            <span>LIVE FX</span>
                          </div>
                        )}
                      </div>

                      {booth.studio.checkIn.enabled && (
                        <div
                          className="flex max-w-[156px] items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm sm:max-w-none"
                          style={{ backgroundColor: activeCheckInSpec.badgeBgHex }}
                          data-testid="viewfinder-checkin-pill"
                        >
                          <Clock size={10} weight="bold" className="shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {locale === 'vi'
                              ? activeCheckInSpec.labelVi
                              : activeCheckInSpec.labelEn}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowGrid((g) => !g)}
                        aria-label={locale === 'vi' ? 'Bật/tắt lưới 1/3' : 'Toggle grid'}
                        title={locale === 'vi' ? 'Lưới căn góc 1/3' : 'Rule of thirds grid'}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-black/62 text-white backdrop-blur-md transition-colors hover:bg-black/85 active:scale-95"
                        style={{
                          color: showGrid ? 'var(--hivis)' : '#ffffff',
                        }}
                      >
                        <GridFour size={15} weight={showGrid ? 'fill' : 'regular'} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPoseCoach((p) => !p)}
                        aria-label={locale === 'vi' ? 'Bật/tắt gợi ý tạo dáng' : 'Toggle pose coach'}
                        title={locale === 'vi' ? 'Gợi ý tạo dáng' : 'Pose coach'}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-black/62 text-white backdrop-blur-md transition-colors hover:bg-black/85 active:scale-95"
                        style={{
                          color: showPoseCoach ? 'var(--hivis)' : '#ffffff',
                        }}
                      >
                        <Smiley size={15} weight={showPoseCoach ? 'fill' : 'regular'} />
                      </button>
                    </div>
                  </div>

                  {/* Camera-Grade Bottom Bar: Big Thumb-Friendly 0.5× / 1× / 1.5× / 2× + Multi-Lens + Framing Ratio */}
                  {!isShooting && (
                    <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col items-center gap-1.5">
                      {showPoseCoach && (
                        <motion.button
                          type="button"
                          key={poseText}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          onClick={() => setManualPoseOffset((n) => (n + 1) % POSE_COACH_VI.length)}
                          className="pointer-events-auto rounded-full bg-black/68 px-3.5 py-1.5 text-center text-xs font-semibold text-white shadow-md backdrop-blur-md transition-transform hover:scale-[1.03] active:scale-95"
                          title={locale === 'vi' ? 'Bấm để đổi gợi ý tạo dáng' : 'Tap for next pose idea'}
                        >
                          {poseText}
                        </motion.button>
                      )}

                      <div className="flex w-full items-center justify-between gap-1.5">
                        {/* Segmented 0.5× / 1× / 1.5× / 2× Optical & Wide Zoom Control */}
                        <div
                          className="pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-full border border-white/25 bg-black/72 p-1 shadow-lg backdrop-blur-md"
                          role="group"
                          aria-label={locale === 'vi' ? 'Mức zoom ống kính' : 'Camera zoom presets'}
                        >
                          {QUICK_ZOOM_STEPS.map((z) => {
                            const active = Math.abs(cameraZoom - z) < 0.16;
                            return (
                              <button
                                key={z}
                                type="button"
                                data-testid={`viewfinder-zoom-${z}`}
                                onClick={() =>
                                  void setCameraZoomTarget(z, { notifyWideFallback: z < 0.99 })
                                }
                                className="font-mono-tabular min-h-[30px] rounded-full px-2.5 text-[11px] font-bold transition-all active:scale-95"
                                style={{
                                  backgroundColor: active ? 'var(--hivis)' : 'transparent',
                                  color: active ? 'var(--hivis-ink)' : '#ffffff',
                                }}
                              >
                                {z === 0.5 ? '0.5×' : z === 1.0 ? '1×' : `${z}×`}
                              </button>
                            );
                          })}
                        </div>

                        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                          {sourceMode === 'camera' && cameraCaps.sameFacingLenses.length >= 2 && (
                            <button
                              type="button"
                              data-testid="viewfinder-lens-switch-btn"
                              disabled={booth.cameraSwitching}
                              onClick={() => void cycleCameraLens()}
                              className="font-mono-tabular min-h-[32px] rounded-full border border-white/25 bg-black/72 px-3 text-[11px] font-bold text-white shadow-md backdrop-blur-md transition-transform active:scale-95 disabled:opacity-40"
                              title={
                                locale === 'vi'
                                  ? 'Chuyển giữa các ống kính (góc rộng 0.5× / cam chính)'
                                  : 'Cycle physical lenses on this side'
                              }
                            >
                              {locale === 'vi' ? 'Ống kính' : 'Lens'}
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid="viewfinder-quick-zoom-btn"
                            onClick={() => {
                              const order: ViewfinderAspect[] = ['3:4', '4:3', '1:1', '16:9'];
                              const nextAspect =
                                order[(order.indexOf(viewfinderAspect) + 1) % order.length]!;
                              dispatch({
                                type: 'UPDATE_CONFIG',
                                patch: { viewfinderAspect: nextAspect },
                              });
                            }}
                            title={
                              locale === 'vi'
                                ? 'Bấm để đổi tỷ lệ khung ngắm (3:4 · 4:3 · 1:1 · 16:9)'
                                : 'Tap to cycle framing ratio'
                            }
                            className="font-mono-tabular min-h-[32px] rounded-full border border-white/25 bg-black/72 px-3 text-[11px] font-bold text-white shadow-md backdrop-blur-md transition-transform active:scale-95"
                          >
                            {viewfinderAspect}
                          </button>
                        </div>
                      </div>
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

        {/* CONTROL DOCK — Big Thumb-Friendly Motorbike Controls in 2 Clean Swipeable Rows! */}
        <aside
          className="flex shrink-0 flex-col gap-2 pb-safe md:col-span-5 md:h-full md:justify-between md:gap-2.5 md:overflow-hidden md:rounded-2xl md:border md:p-3 lg:col-span-4 lg:p-3.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <div className="flex flex-col gap-1.5 md:min-h-0 md:flex-1 md:gap-2 md:overflow-y-auto">
            {/* ROW 1: Single Clean Horizontal Swipeable Tab Bar — Big 40px Thumb Targets! */}
            <div
              className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible"
              role="tablist"
              aria-label="Booth settings"
            >
              {[
                {
                  id: 'ar' as const,
                  icon: MagicWand,
                  label: locale === 'vi' ? 'AR · 109' : 'AR · 109',
                  activeBadge: activeArProp !== 'none' || activeLiveFx !== 'none',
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
                  id: 'checkin' as const,
                  icon: Clock,
                  label: t.booth.checkIn,
                  activeBadge: booth.studio.checkIn.enabled,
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
                    className="flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-all duration-200 active:scale-[0.96] disabled:opacity-40"
                    style={{
                      backgroundColor: open ? 'var(--hivis)' : 'var(--bg)',
                      color: open ? 'var(--hivis-ink)' : 'var(--ink)',
                      borderColor: open ? 'var(--hivis)' : 'var(--border)',
                    }}
                  >
                    <Icon size={15} weight={open ? 'fill' : 'regular'} className="shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{tab.label}</span>
                    {tab.activeBadge && !open && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--hivis)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* ROW 2: Single Horizontal Swipeable Quick-Action Bar (Upload + Pick-Best + Timer) — Big 38px Targets! */}
            <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:justify-between md:overflow-visible">
              <div className="flex shrink-0 items-center gap-1.5">
                <label
                  htmlFor="booth-file-input"
                  className={`flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors hover:border-[var(--primary)] active:scale-95 ${
                    isShooting ? 'pointer-events-none opacity-40' : ''
                  }`}
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <ImageIcon size={15} weight="bold" style={{ color: 'var(--primary)' }} aria-hidden="true" />
                  <span className="whitespace-nowrap">{locale === 'vi' ? 'Tải ảnh' : 'Upload'}</span>
                </label>

                <button
                  type="button"
                  disabled={isShooting}
                  data-testid="quick-pick-best-toggle"
                  aria-pressed={booth.config.captureMode === 'pick-best'}
                  onClick={() => {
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
                  className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-all active:scale-[0.96] disabled:opacity-40"
                  style={{
                    backgroundColor:
                      booth.config.captureMode === 'pick-best' ? 'var(--hivis-soft)' : 'var(--bg)',
                    color:
                      booth.config.captureMode === 'pick-best' ? 'var(--hivis-text)' : 'var(--ink)',
                    borderColor:
                      booth.config.captureMode === 'pick-best' ? 'var(--hivis)' : 'var(--border)',
                  }}
                >
                  <Sliders size={14} weight="bold" aria-hidden="true" />
                  <span className="whitespace-nowrap">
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

              <div className="flex shrink-0 items-center gap-1">
                <Timer size={14} className="shrink-0" style={{ color: 'var(--muted)' }} aria-hidden="true" />
                {QUICK_COUNTDOWN_OPTIONS.map((sec) => {
                  const active = booth.config.countdownSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      disabled={isShooting}
                      data-testid={`countdown-opt-${sec}`}
                      onClick={() =>
                        dispatch({ type: 'UPDATE_CONFIG', patch: { countdownSeconds: sec } })
                      }
                      className="font-mono-tabular min-h-[36px] min-w-[38px] shrink-0 rounded-full border px-2.5 text-xs font-bold transition-colors active:scale-95"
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
                    <p style={{ color: 'var(--muted)' }}>{locale === 'vi' ? 'AR & Live FX' : 'AI AR & Live FX'}</p>
                    <p className="mt-0.5 truncate font-bold">
                      {activeArProp === 'none' && activeLiveFx === 'none'
                        ? locale === 'vi'
                          ? 'Đang tắt'
                          : 'Off'
                        : activeArProp !== 'none'
                          ? locale === 'vi'
                            ? AR_EFFECT_BY_ID[activeArProp]?.labelVi
                            : AR_EFFECT_BY_ID[activeArProp]?.labelEn
                          : locale === 'vi'
                            ? LIVE_FX_OPTIONS.find((f) => f.id === activeLiveFx)?.labelVi
                            : LIVE_FX_OPTIONS.find((f) => f.id === activeLiveFx)?.labelEn}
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
                    className="rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--hivis)]"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    {locale === 'vi' ? 'Mở 109 hiệu ứng AR' : 'Open 109 AR Effects'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPanel('filter')}
                    className="rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--hivis)]"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    {locale === 'vi' ? 'Chọn chất màu' : 'Pick Filter'}
                  </button>
                </div>
              </div>
            )}

            {/* Active Quick-Tray — Streamlined swipeable rows on mobile so viewfinder stays HUGE! */}
            {quickPanel !== 'none' && (
              <div
                data-testid="booth-quick-tray"
                className="max-h-[168px] overflow-y-auto overscroll-contain rounded-2xl border p-2.5 sm:max-h-[190px] md:max-h-none md:overflow-visible"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
                }}
              >
                {quickPanel === 'ar' && (
                  <div className="space-y-2">
                    {/* AR Header + Random Dice + Clear All */}
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="text-xs font-bold">
                        {locale === 'vi' ? 'AR Studio · 109 hiệu ứng' : 'AR Studio · 109 Effects'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isShooting}
                          data-testid="booth-ar-random-btn"
                          onClick={handleRandomAr}
                          className="flex min-h-[28px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-transform active:scale-95"
                          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                          <DiceFive size={13} weight="fill" style={{ color: 'var(--hivis)' }} />
                          <span>{locale === 'vi' ? 'Ngẫu nhiên' : 'Random'}</span>
                        </button>
                        {(activeArProp !== 'none' || activeLiveFx !== 'none') && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveArProp('none');
                              selectLiveFx('none');
                            }}
                            className="min-h-[28px] rounded-full border px-2.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: 'var(--hivis-soft)',
                              color: 'var(--hivis-text)',
                              borderColor: 'var(--hivis)',
                            }}
                          >
                            {locale === 'vi' ? 'Tắt hết' : 'Clear'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Row 1: Horizontal Swipeable Category Pills */}
                    <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
                      {AR_CATEGORIES.map((cat) => {
                        const active = arCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            disabled={isShooting}
                            data-testid={`booth-ar-cat-${cat.id}`}
                            onClick={() => setArCategory(cat.id)}
                            className="min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-bold transition-all active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--hivis)' : 'var(--surface)',
                              color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            {locale === 'vi' ? cat.labelVi : cat.labelEn}
                          </button>
                        );
                      })}
                    </div>

                    {/* Row 2: Horizontal Swipe Carousel on Mobile / 3-4 Col Grid on Desktop */}
                    <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 md:grid md:max-h-[270px] md:grid-cols-3 md:gap-1.5 md:overflow-x-hidden md:overflow-y-auto md:pr-0.5 lg:grid-cols-4">
                      <button
                        type="button"
                        disabled={isShooting}
                        data-testid="booth-ar-none"
                        onClick={() => {
                          setActiveArProp('none');
                          selectLiveFx('none');
                        }}
                        className="flex min-h-[74px] min-w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-1.5 text-center transition-all active:scale-95 md:min-w-0"
                        style={{
                          backgroundColor:
                            activeArProp === 'none' && activeLiveFx === 'none'
                              ? 'var(--hivis-soft)'
                              : 'var(--surface)',
                          borderColor:
                            activeArProp === 'none' && activeLiveFx === 'none'
                              ? 'var(--hivis)'
                              : 'var(--border)',
                        }}
                      >
                        <X size={22} style={{ color: 'var(--muted)' }} />
                        <span className="w-full truncate text-[10px] font-bold">
                          {locale === 'vi' ? 'Tắt AR' : 'Off'}
                        </span>
                      </button>

                      {visibleArEffects.map((prop) => {
                        const isLiveFxCard = Boolean(prop.isLiveFxOnly && prop.pairedLiveFx);
                        const active = isLiveFxCard
                          ? activeLiveFx === prop.pairedLiveFx
                          : activeArProp === prop.id;
                        return (
                          <button
                            key={prop.id}
                            type="button"
                            disabled={isShooting}
                            data-testid={`booth-ar-${prop.id}`}
                            onClick={() => handleSelectArEffect(prop)}
                            className="relative flex min-h-[74px] min-w-[74px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-1.5 text-center transition-all active:scale-95 md:min-w-0"
                            style={{
                              backgroundColor: active ? 'var(--hivis-soft)' : 'var(--surface)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            {isLiveFxCard && (
                              <span className="absolute right-1 top-1 rounded-full bg-amber-400/90 px-1 text-[8px] font-black text-zinc-950">
                                FX
                              </span>
                            )}
                            <ArPropThumb spec={prop} size={36} />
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
                      <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--muted)' }}>
                        {booth.studio.checkIn.enabled ? 'ON' : 'OFF'}
                      </span>
                    </div>

                    <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 md:max-h-[260px] md:flex-wrap md:overflow-x-hidden md:overflow-y-auto md:pr-0.5">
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
                            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors active:scale-95"
                            style={{
                              backgroundColor: active ? spec.badgeBgHex : 'var(--surface)',
                              color: active ? spec.badgeTextHex : 'var(--ink)',
                              borderColor: active ? spec.accentHex : 'var(--border)',
                            }}
                          >
                            <span className="font-mono-tabular text-[10px] font-bold">{spec.code}</span>
                            <span className="whitespace-nowrap">
                              {locale === 'vi' ? spec.labelVi : spec.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {quickPanel === 'filter' && (
                  <div className="space-y-2.5">
                    <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 md:grid md:max-h-[220px] md:grid-cols-2 md:gap-1.5 md:overflow-x-hidden md:overflow-y-auto md:pr-0.5">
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
                            className="flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-3 text-left text-xs font-bold active:scale-95"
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
                            <span className="whitespace-nowrap md:truncate">
                              {locale === 'vi' ? spec.labelVi : spec.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Live Beauty & Exposure Quick Controls */}
                    <div
                      className="space-y-1.5 rounded-xl border p-2.5"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      {[
                        { key: 'skinSmooth' as const, vi: 'Mịn da', en: 'Smooth', min: 0, max: 1, step: 0.05 },
                        { key: 'glow' as const, vi: 'Phát sáng', en: 'Glow', min: 0, max: 1, step: 0.05 },
                        { key: 'brightness' as const, vi: 'Độ sáng', en: 'Bright', min: -0.25, max: 0.25, step: 0.02 },
                      ].map((sl) => (
                        <label key={sl.key} className="flex items-center gap-2 text-xs">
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
                          <span className="font-mono-tabular w-8 text-right text-[11px]">
                            {Math.round(booth.studio.filter[sl.key] * 100)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {quickPanel === 'layout' && (
                  <div className="flex flex-col gap-2">
                    {/* Framing Ratio + Zoom */}
                    <div
                      className="space-y-2 rounded-xl border p-2.5"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-bold">
                          {locale === 'vi' ? 'Cỡ khung ảnh' : 'Photo Ratio'}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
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
                                className="font-mono-tabular min-h-[34px] rounded-xl border px-2.5 text-xs font-bold active:scale-95"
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

                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          disabled={isShooting}
                          onClick={() =>
                            void setCameraZoomTarget(0.5, { notifyWideFallback: true })
                          }
                          className="font-mono-tabular min-h-[30px] shrink-0 rounded-lg border px-2 text-xs font-bold"
                          style={{
                            backgroundColor: cameraZoom < 0.95 ? 'var(--hivis)' : 'var(--bg)',
                            color: cameraZoom < 0.95 ? 'var(--hivis-ink)' : 'var(--ink)',
                            borderColor: cameraZoom < 0.95 ? 'var(--hivis)' : 'var(--border)',
                          }}
                        >
                          0.5×
                        </button>
                        <input
                          type="range"
                          min={0.5}
                          max={2.5}
                          step={0.05}
                          value={cameraZoom}
                          disabled={isShooting}
                          data-testid="booth-zoom-slider"
                          aria-label={locale === 'vi' ? 'Zoom ống kính trực tiếp (0.5x – 2.5x)' : 'Live camera zoom'}
                          onChange={(e) =>
                            void setCameraZoomTarget(Number(e.target.value))
                          }
                          className="flex-1 accent-[var(--hivis)]"
                        />
                        <span className="font-mono-tabular w-10 text-right font-bold">
                          {cameraZoom.toFixed(1)}×
                        </span>
                        {Math.abs(cameraZoom - 1.0) > 0.05 && (
                          <button
                            type="button"
                            onClick={() => void setCameraZoomTarget(1.0)}
                            className="min-h-[30px] rounded-lg border px-2 text-xs font-bold"
                            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                          >
                            1×
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Swipeable Layouts on mobile / 2-col Grid on desktop */}
                    <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 md:grid md:grid-cols-2 md:overflow-visible">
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
                            className="flex min-h-[38px] shrink-0 items-center rounded-xl border px-3 py-1.5 text-left active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--primary)' : 'var(--border)',
                            }}
                          >
                            <span className="whitespace-nowrap text-xs font-bold md:truncate">
                              {locale === 'vi' ? meta.labelVi : meta.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Pre-Shoot Quick Outer Strip Background Color Swatches */}
                    <div className="flex items-center gap-2 px-0.5">
                      <span className="shrink-0 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        {locale === 'vi' ? 'Màu nền khung' : 'Strip color'}
                      </span>
                      <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                        {CUSTOM_FRAME_SWATCHES.slice(0, 10).map((hex) => (
                          <button
                            key={`booth-bg-${hex}`}
                            type="button"
                            aria-label={`Strip color ${hex}`}
                            onClick={() =>
                              dispatch({
                                type: 'UPDATE_STUDIO',
                                studio: {
                                  ...booth.studio,
                                  frame: { ...booth.studio.frame, customColor: hex },
                                },
                              })
                            }
                            className="h-7 w-7 shrink-0 rounded-full border-2 transition-transform active:scale-90"
                            style={{
                              backgroundColor: hex,
                              borderColor:
                                booth.studio.frame.customColor === hex
                                  ? 'var(--hivis)'
                                  : 'var(--border)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* 3-Way Pick-Best Selector */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={isShooting}
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CONFIG',
                            patch: { captureMode: 'exact', pickBestExtraShots: 2 },
                          })
                        }
                        className="min-h-[36px] rounded-xl border px-1.5 text-xs font-bold"
                        style={{
                          backgroundColor:
                            booth.config.captureMode === 'exact' ? 'var(--primary)' : 'var(--surface)',
                          color:
                            booth.config.captureMode === 'exact' ? 'var(--primary-ink)' : 'var(--ink)',
                          borderColor:
                            booth.config.captureMode === 'exact' ? 'var(--primary)' : 'var(--border)',
                        }}
                      >
                        {locale === 'vi' ? `Đúng ${layoutMeta.slotCount}` : `Exact ${layoutMeta.slotCount}`}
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
                        className="min-h-[36px] rounded-xl border px-1.5 text-xs font-bold"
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
                        className="min-h-[36px] rounded-xl border px-1.5 text-xs font-bold"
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
                  </div>
                )}

                {quickPanel === 'light' && (
                  <div className="flex flex-col gap-2">
                    <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 md:grid md:grid-cols-2 md:overflow-visible">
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
                            className="flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border px-3 text-xs font-bold active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--primary)' : 'var(--border)',
                            }}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border border-black/20"
                              style={{ backgroundColor: spec.colorHex }}
                              aria-hidden="true"
                            />
                            <span className="whitespace-nowrap md:truncate">
                              {locale === 'vi' ? spec.labelVi : spec.labelEn}
                            </span>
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

          {/* Primary Machined Ergonomic Thumb Shutter Bar — Big 48px + 56px Targets! */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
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
                className="flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: booth.config.mirrorPreview ? 'var(--surface-2)' : 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <ArrowsLeftRight size={20} weight="regular" aria-hidden="true" />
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
                className="flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {booth.config.soundEnabled ? (
                  <SpeakerHigh size={20} weight="regular" aria-hidden="true" />
                ) : (
                  <SpeakerSlash size={20} weight="regular" aria-hidden="true" />
                )}
              </button>
            </div>

            {isShooting ? (
              <button
                type="button"
                data-testid="cancel-capture-btn"
                onClick={() => dispatch({ type: 'CANCEL_CAPTURE' })}
                className="flex h-14 min-w-[140px] items-center justify-center gap-2 whitespace-nowrap rounded-full border px-5 text-sm font-bold transition-transform active:scale-95 sm:h-16 sm:min-w-[154px] sm:text-base"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink)',
                }}
              >
                <X size={20} weight="bold" className="shrink-0" aria-hidden="true" />
                <span>{t.booth.cancel}</span>
              </button>
            ) : sourceMode === 'upload' && booth.capturedPool.length > 0 ? (
              <button
                type="button"
                data-testid="shutter-btn"
                onClick={() => dispatch({ type: 'ENTER_STUDIO_FROM_UPLOAD' })}
                className="flex h-14 min-w-[152px] items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-white/25 px-5 text-sm font-bold shadow-lg transition-transform hover:scale-[1.02] active:scale-95 sm:h-16 sm:text-base"
                style={{
                  backgroundColor: 'var(--hivis)',
                  color: 'var(--hivis-ink)',
                }}
              >
                <span>
                  {locale === 'vi' ? `Ghép ${booth.capturedPool.length} ảnh` : `Compose ${booth.capturedPool.length}`}
                </span>
                <ArrowRight size={19} weight="bold" className="shrink-0" aria-hidden="true" />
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
                className="flex h-14 min-w-[144px] items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-white/25 px-5 text-sm font-bold shadow-[0_12px_28px_-8px_rgba(220,76,54,0.65)] transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-40 sm:h-16 sm:min-w-[160px] sm:px-6 sm:text-base"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Camera size={21} weight="fill" className="shrink-0" aria-hidden="true" />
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
                  className="flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <CameraRotate size={21} weight="regular" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isShooting}
                  onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                  aria-label={t.booth.retryCamera}
                  title={t.booth.retryCamera}
                  className="flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <Camera size={20} weight="regular" aria-hidden="true" />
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
                  className="font-mono-tabular flex h-12 items-center justify-center rounded-full border px-3 text-xs font-bold transition-transform active:scale-95 disabled:opacity-40"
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
