import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowsLeftRight,
  Camera,
  CameraRotate,
  Clock,
  FilmStrip,
  Image as ImageIcon,
  Lightbulb,
  Sliders,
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
import { ALL_LAYOUT_IDS, LAYOUT_CATALOG } from '@/core/layouts/layoutSolver';
import type { CountdownSeconds, RingLightPresetId } from '@/core/types';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import { drawDemoStudioFrame } from '@/engine/camera/cameraManager';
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

type BoothQuickPanel = 'none' | 'checkin' | 'filter' | 'layout' | 'light';

const COUNTDOWN_OPTIONS: CountdownSeconds[] = [0, 1, 3, 5, 10];
const RING_OPTIONS: RingLightPresetId[] = [
  'off',
  'daylight-5600k',
  'korean-peach',
  'haru-ice',
  'soft-rose',
  'studio-warm',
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
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<LiveFilterRenderer | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const burstBufferRef = useRef<string[]>([]);
  const shotCounterRef = useRef(0);

  const [quickPanel, setQuickPanel] = useState<BoothQuickPanel>('checkin');
  const [renderBackend, setRenderBackend] = useState<RenderBackend>('canvas2d');
  const [renderReady, setRenderReady] = useState(false);

  const phase = booth.fsm.phase;
  const sourceMode =
    booth.fsm.phase === 'preview' ||
    booth.fsm.phase === 'countdown' ||
    booth.fsm.phase === 'shutter_flash'
      ? booth.fsm.sourceMode
      : 'camera';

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

  // Real-time WebGL2 (with Canvas2D auto-fallback) viewfinder render loop
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || sourceMode === 'upload' || phase === 'camera_error' || phase === 'camera_requesting') {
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
    let markedReady = false;

    const tick = (now: number) => {
      const latest = useBoothStore.getState().booth;
      const mirror = latest.config.mirrorPreview;
      let activeSource: HTMLVideoElement | HTMLCanvasElement | null = null;

      if (sourceMode === 'demo' && demoCanvasRef.current) {
        const dctx = demoCanvasRef.current.getContext('2d');
        if (dctx) {
          drawDemoStudioFrame(dctx, 960, 720, now, shotCounterRef.current);
          activeSource = demoCanvasRef.current;
        }
      } else if (sourceMode === 'camera' && videoRef.current) {
        const v = videoRef.current;
        if (v.readyState >= 2 && v.videoWidth >= 2 && v.videoHeight >= 2) {
          activeSource = v;
        }
      }

      if (activeSource) {
        renderer.renderFrame(activeSource, latest.studio.filter, mirror, now);
        if (!markedReady) {
          markedReady = true;
          setRenderReady(true);
        }

        // Capture lightweight burst frames during countdown for Live Moment Video / GIF
        if (latest.fsm.phase === 'countdown' && now - lastBurstAt > 360) {
          lastBurstAt = now;
          try {
            const mini = document.createElement('canvas');
            mini.width = 400;
            mini.height = 300;
            const mctx = mini.getContext('2d');
            if (mctx) {
              if (mirror) {
                mctx.translate(400, 0);
                mctx.scale(-1, 1);
              }
              mctx.drawImage(activeSource, 0, 0, 400, 300);
              const url = mini.toDataURL('image/jpeg', 0.72);
              burstBufferRef.current = [...burstBufferRef.current.slice(-3), url];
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

  // Shutter frame capture callback invoked by FSM effect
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

      // Bound captured frame below 1600px max edge for crisp 300-DPI slots without iOS RAM spikes
      const capScale = Math.min(1, 1600 / Math.max(1, rawW, rawH));
      const outW = Math.max(2, Math.round(rawW * capScale));
      const outH = Math.max(2, Math.round(rawH * capScale));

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
          ctx.save();
          if (mirror) {
            ctx.translate(outW, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(source, 0, 0, outW, outH);
          ctx.restore();
        } else {
          drawDemoStudioFrame(ctx, outW, outH, performance.now(), shotIndex);
        }
      }

      const dataUrl = snap.toDataURL('image/jpeg', 0.93);
      snap.width = 0;
      snap.height = 0;

      const liveFrames = [...burstBufferRef.current];
      burstBufferRef.current = [];

      // Brief 180ms optical shutter flash beat before completing shot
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

  // Keyboard shortcuts: Space/Enter shoot, Escape cancel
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

  return (
    <section
      className="relative flex w-full max-w-full shrink-0 flex-col overflow-hidden"
      style={{
        height: 'calc(100dvh - 3.5rem)',
        maxHeight: 'calc(100dvh - 3.5rem)',
        minHeight: '260px',
      }}
    >
      {/* Hidden hardware video element with iOS Safari mandatory attributes */}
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

      {/* Full-viewport shutter xenon flash overlay */}
      {phase === 'shutter_flash' && booth.config.shutterFlashEnabled && (
        <div
          className="animate-shutter-flash pointer-events-none fixed inset-0 bg-white"
          style={{ zIndex: 'var(--z-flash)' }}
          aria-hidden="true"
        />
      )}

      {/* Main auto-fit cockpit container (stacks vertically on portrait phones, side-by-side on landscape phones/tablets/desktop) */}
      <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 flex-col gap-2 px-3 py-2 sm:px-5 sm:py-3 md:grid md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] md:gap-4">
        {/* CENTER VIEWFINDER — shrinks & grows mathematically to fit ANY screen without overflow or cropping */}
        <div className="relative flex h-full min-h-0 flex-1 flex-col items-center justify-center md:col-span-7 lg:col-span-8">
          <div
            className="relative flex h-full max-h-full w-full max-w-2xl items-center justify-center overflow-hidden rounded-2xl border transition-[border-width,border-color,box-shadow] duration-200"
            style={{
              backgroundColor: '#050507',
              borderColor:
                booth.config.ringLight === 'off' ? 'var(--border)' : ringSpec.colorHex,
              borderWidth: booth.config.ringLight === 'off' ? '1px' : `${ringBorderPx}px`,
              boxShadow:
                booth.config.ringLight === 'off'
                  ? 'none'
                  : `inset 0 0 ${Math.round(booth.config.ringLightIntensity * 44)}px ${ringSpec.glowCss}`,
            }}
          >
            {/* Camera connecting state */}
            {phase === 'camera_requesting' && (
              <div className="flex flex-col items-center gap-3 p-6 text-center text-white">
                <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/25 border-t-[var(--hivis)]" />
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

            {/* Camera error recovery card — names concrete recovery actions */}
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
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                    className="btn-studio btn-ghost !min-h-[44px] !text-sm"
                  >
                    {t.booth.retryCamera}
                  </button>
                </div>
              </div>
            )}

            {/* Upload-only staging surface */}
            {phase === 'preview' && sourceMode === 'upload' && (
              <div className="flex max-w-md flex-col items-center gap-4 p-6 text-center text-white">
                <ImageIcon size={44} weight="light" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold">
                    {locale === 'vi'
                      ? `Chọn ${layoutMeta.slotCount} ảnh để ghép dải`
                      : `Choose ${layoutMeta.slotCount} photos for your strip`}
                  </h2>
                  <p className="mt-1 text-xs text-zinc-300">
                    {locale === 'vi'
                      ? `Đã nạp ${booth.capturedPool.length}/${layoutMeta.slotCount} ảnh · Hỗ trợ PNG, JPG, WebP (tự xử lý xoay EXIF)`
                      : `Loaded ${booth.capturedPool.length}/${layoutMeta.slotCount} photos · PNG, JPG, WebP supported`}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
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
                    className="btn-studio btn-ghost"
                  >
                    {t.booth.demoMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'REQUEST_CAMERA' })}
                    className="btn-studio btn-ghost"
                  >
                    {t.booth.retryCamera}
                  </button>
                </div>
              </div>
            )}

            {/* Live WebGL2 / Canvas2D Viewfinder */}
            {sourceMode !== 'upload' && phase !== 'camera_error' && phase !== 'camera_requesting' && (
              <>
                <canvas
                  ref={previewCanvasRef}
                  data-testid="viewfinder-canvas"
                  data-render-status={renderReady ? 'ready' : 'loading'}
                  data-render-backend={renderBackend}
                  className="h-full w-full object-cover"
                />

                {/* Top optical telemetry overlay */}
                <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: sourceMode === 'demo' ? 'var(--hivis)' : 'var(--accent)' }}
                    />
                    <span className="font-mono-tabular">
                      {sourceMode === 'demo' ? 'STUDIO DEMO' : 'LIVE'} · {layoutMeta.cols}×{layoutMeta.rows}
                    </span>
                  </div>

                  {booth.studio.checkIn.enabled && (
                    <div
                      className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
                      style={{ backgroundColor: activeCheckInSpec.badgeBgHex }}
                      data-testid="viewfinder-checkin-pill"
                    >
                      <Clock size={13} weight="bold" aria-hidden="true" />
                      <span>
                        {locale === 'vi' ? activeCheckInSpec.labelVi : activeCheckInSpec.labelEn}
                      </span>
                    </div>
                  )}
                </div>

                {/* Live Countdown Overlay + Accessible assertive announcement */}
                {booth.fsm.phase === 'countdown' && (
                  <div
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25"
                    aria-live="assertive"
                    data-testid="countdown-overlay"
                  >
                    {booth.fsm.pausedByHiddenTab ? (
                      <div className="rounded-xl bg-black/85 px-4 py-3 text-center text-sm font-semibold text-white">
                        {t.booth.pausedTab}
                      </div>
                    ) : (
                      <>
                        <span className="font-mono-tabular text-[clamp(4.5rem,18vw,8.5rem)] font-bold leading-none text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
                          {booth.fsm.secondsRemaining}
                        </span>
                        <span className="font-mono-tabular mt-2 rounded-full bg-black/75 px-3 py-1 text-xs font-semibold text-white">
                          {booth.fsm.retakeSlotIndex !== null
                            ? `${t.booth.retakeSlot} #${booth.fsm.retakeSlotIndex + 1}`
                            : `${booth.fsm.shotIndex + 1} / ${booth.fsm.targetShots}`}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* CONTROL DOCK — Compact thumb-friendly rail on portrait phones, side-by-side dock on landscape/desktop */}
        <aside className="flex shrink-0 flex-col gap-2 pb-safe md:col-span-5 md:h-full md:justify-between md:overflow-hidden md:rounded-2xl md:border md:p-3 lg:col-span-4 lg:p-3.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="flex flex-col gap-2 md:min-h-0 md:flex-1 md:overflow-y-auto">
          {/* Quick Category Switcher Pills — strict ARIA 1.2 tablist separation */}
          <div className="rail-scroll items-center">
            <div className="flex shrink-0 items-center gap-2" role="tablist" aria-label="Booth settings">
              {[
                { id: 'checkin' as const, icon: Clock, label: t.booth.checkIn, activeBadge: booth.studio.checkIn.enabled },
                { id: 'filter' as const, icon: Sparkle, label: t.booth.filter, activeBadge: false },
                { id: 'layout' as const, icon: FilmStrip, label: t.booth.layout, activeBadge: false },
                { id: 'light' as const, icon: Lightbulb, label: t.booth.ringLight, activeBadge: booth.config.ringLight !== 'off' },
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
                    className="flex min-h-[38px] shrink-0 snap-start items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-40"
                    style={{
                      backgroundColor: open ? 'var(--primary)' : 'var(--surface)',
                      color: open ? 'var(--primary-ink)' : 'var(--ink)',
                      borderColor: open ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    <Icon size={15} weight={open ? 'fill' : 'regular'} aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.activeBadge && !open && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: 'var(--hivis)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={isShooting}
              onClick={() => uploadInputRef.current?.click()}
              className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold disabled:opacity-40"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <ImageIcon size={15} weight="regular" aria-hidden="true" />
              <span>{t.booth.uploadMode}</span>
            </button>
          </div>

          {/* Active Quick-Tray (compact horizontal scroll on mobile so Viewfinder stays huge!) */}
          {quickPanel !== 'none' && (
            <div
              className="rounded-xl border p-2.5"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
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

                  <div className="rail-scroll">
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
                          className="flex min-h-[36px] shrink-0 snap-start items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors"
                          style={{
                            backgroundColor: active ? spec.badgeBgHex : 'var(--bg)',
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
                <div className="rail-scroll">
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
                        className="flex min-h-[38px] shrink-0 snap-start items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold"
                        style={{
                          backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                          color: active ? 'var(--primary-ink)' : 'var(--ink)',
                          borderColor: active ? 'var(--primary)' : 'var(--border)',
                        }}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-white/30"
                          style={{ background: spec.swatchGradient }}
                          aria-hidden="true"
                        />
                        <span>{locale === 'vi' ? spec.labelVi : spec.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {quickPanel === 'layout' && (
                <div className="flex flex-col gap-2">
                  <div className="rail-scroll">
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
                          className="flex min-h-[38px] shrink-0 snap-start flex-col items-start justify-center rounded-lg border px-3 py-1 text-left"
                          style={{
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                            color: active ? 'var(--primary-ink)' : 'var(--ink)',
                            borderColor: active ? 'var(--primary)' : 'var(--border)',
                          }}
                        >
                          <span className="text-xs font-bold">
                            {locale === 'vi' ? meta.labelVi : meta.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Capture mode & Countdown */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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
                          className="font-mono-tabular min-h-[30px] min-w-[32px] rounded-md border px-1.5 text-[11px] font-bold"
                          style={{
                            backgroundColor:
                              booth.config.countdownSeconds === sec ? 'var(--hivis)' : 'var(--bg)',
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

                    <button
                      type="button"
                      disabled={isShooting}
                      data-testid="toggle-pick-best"
                      onClick={() =>
                        dispatch({
                          type: 'UPDATE_CONFIG',
                          patch: {
                            captureMode:
                              booth.config.captureMode === 'exact' ? 'pick-best' : 'exact',
                          },
                        })
                      }
                      className="flex min-h-[30px] items-center gap-1 rounded-md border px-2 text-[11px] font-semibold"
                      style={{
                        backgroundColor:
                          booth.config.captureMode === 'pick-best' ? 'var(--primary)' : 'var(--bg)',
                        color:
                          booth.config.captureMode === 'pick-best' ? 'var(--primary-ink)' : 'var(--ink)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      <Sliders size={13} aria-hidden="true" />
                      <span>
                        {booth.config.captureMode === 'pick-best'
                          ? t.booth.pickBestOn
                          : t.booth.pickBestOff}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {quickPanel === 'light' && (
                <div className="flex flex-col gap-2">
                  <div className="rail-scroll">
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
                          className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                            color: active ? 'var(--primary-ink)' : 'var(--ink)',
                            borderColor: active ? 'var(--primary)' : 'var(--border)',
                          }}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/25"
                            style={{ backgroundColor: spec.colorHex }}
                            aria-hidden="true"
                          />
                          <span>{locale === 'vi' ? spec.labelVi : spec.labelEn}</span>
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

          {/* Primary Ergonomic Thumb Shutter Bar */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {/* Left camera utility buttons */}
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
                className="flex h-11 w-11 items-center justify-center rounded-full border disabled:opacity-40"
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
                className="flex h-11 w-11 items-center justify-center rounded-full border disabled:opacity-40"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {booth.config.soundEnabled ? (
                  <SpeakerHigh size={19} weight="regular" aria-hidden="true" />
                ) : (
                  <SpeakerSlash size={19} weight="regular" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Center Shutter Trigger (64px tactile camera release) */}
            {isShooting ? (
              <button
                type="button"
                data-testid="cancel-capture-btn"
                onClick={() => dispatch({ type: 'CANCEL_CAPTURE' })}
                className="btn-studio btn-ghost !min-h-[56px] !px-6"
              >
                <X size={20} weight="bold" aria-hidden="true" />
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
                className="flex h-14 min-w-[132px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-bold transition-transform active:scale-95 disabled:opacity-40 sm:h-16 sm:min-w-[148px] sm:px-6 sm:text-base"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Camera size={20} weight="fill" className="shrink-0" aria-hidden="true" />
                <span>{t.booth.startShoot}</span>
              </button>
            )}

            {/* Right flip camera / demo switcher */}
            <div className="flex items-center gap-1.5">
              {sourceMode === 'camera' ? (
                <button
                  type="button"
                  disabled={isShooting || booth.cameraSwitching}
                  onClick={() => void switchCamera()}
                  aria-label={t.booth.switchCamera}
                  title={t.booth.switchCamera}
                  className="flex h-11 w-11 items-center justify-center rounded-full border disabled:opacity-40"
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
                  className="flex h-11 w-11 items-center justify-center rounded-full border disabled:opacity-40"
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
                  className="font-mono-tabular flex h-11 items-center justify-center rounded-full border px-2.5 text-[11px] font-bold disabled:opacity-40"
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
