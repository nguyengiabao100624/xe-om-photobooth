import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { computeCoverCrop, solveLayoutGeometry } from '@/core/layouts/layoutSolver';
import { drawLiveAtmosphereFx, type LiveAtmosphereFxId } from '@/engine/ar/faceArEngine';
import type {
  CapturedPhoto,
  ExportFormat,
  Locale,
  StudioDocument,
  ThemeMode,
} from '@/core/types';
import {
  composePrintSheet4x6,
  composeStoryCard9x16,
  composeStripCanvas,
  composeTopDecorLayerCanvas,
  type SlotAnimationOverride,
} from '@/engine/compositor/stripCompositor';
import { applyFilterToImageData } from '@/engine/webgl/filterPresets';

export interface ExportResult {
  blob: Blob;
  previewUrl: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  isInAppBrowserFallback: boolean;
  /** True if video fell back gracefully to WebM or GIF due to missing WebCodecs */
  fallbackNote?: string;
}

export interface RunExportParams {
  format: ExportFormat;
  studio: StudioDocument;
  capturedPool: readonly CapturedPhoto[];
  locale: Locale;
  theme: ThemeMode;
  highResDpi: 150 | 300;
  signal?: AbortSignal;
  onProgress?: (pct: number) => void;
}

export function detectInAppBrowser(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /Zalo|FBAN|FBAV|Instagram|Line\/|BytedanceWebview|musical_ly|MicroMessenger/i.test(ua);
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }
}

function loadImgSafe(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode frame'));
    img.src = url;
  });
}

function canvasToBlobSafe(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<{ blob: Blob; actualMime: string }> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size > 0) {
          resolve({ blob, actualMime: blob.type || mimeType });
          return;
        }
        // Safari older WebP fallback -> retry as PNG
        if (mimeType === 'image/webp') {
          canvas.toBlob((pngBlob) => {
            if (pngBlob && pngBlob.size > 0) {
              resolve({ blob: pngBlob, actualMime: 'image/png' });
            } else {
              reject(new Error('Canvas export produced empty blob'));
            }
          }, 'image/png');
          return;
        }
        reject(new Error('Canvas export produced empty blob'));
      },
      mimeType,
      quality,
    );
  });
}

async function encodeGifInWorkerOrSync(
  width: number,
  height: number,
  delayMs: number,
  frames: Uint8ClampedArray[],
  signal?: AbortSignal,
): Promise<Uint8Array> {
  throwIfAborted(signal);

  if (typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('./gifWorker.ts', import.meta.url), { type: 'module' });
      return await new Promise<Uint8Array>((resolve, reject) => {
        const cleanup = () => worker.terminate();
        const onAbort = () => {
          cleanup();
          reject(new DOMException('Export cancelled', 'AbortError'));
        };
        signal?.addEventListener('abort', onAbort, { once: true });

        worker.onmessage = (ev: MessageEvent<{ ok: boolean; bytes?: ArrayBuffer; error?: string }>) => {
          signal?.removeEventListener('abort', onAbort);
          cleanup();
          if (ev.data.ok && ev.data.bytes) {
            resolve(new Uint8Array(ev.data.bytes));
          } else {
            reject(new Error(ev.data.error || 'GIF worker failed'));
          }
        };
        worker.onerror = (err) => {
          signal?.removeEventListener('abort', onAbort);
          cleanup();
          reject(new Error(err.message || 'GIF worker crashed'));
        };

        const buffers = frames.map((f) =>
          f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer,
        );
        worker.postMessage({ width, height, delayMs, frames: buffers }, buffers);
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      /* Fall back cleanly to inline encoding if Worker blocked by CSP/test env */
    }
  }

  // Inline fallback
  const gif = GIFEncoder();
  for (const rgba of frames) {
    throwIfAborted(signal);
    const palette = quantize(rgba, 256);
    const index = applyPalette(rgba, palette);
    gif.writeFrame(index, width, height, { palette, delay: delayMs, repeat: 0 });
  }
  gif.finish();
  return gif.bytes();
}

/**
 * Builds decorated Life4Cut boomerang frames preserving 100% of the user's chosen Frame,
 * Color Filter, Check-In Stamp, Stickers, Text, and Brush Strokes!
 */
async function renderDecoratedBoomerangFrames(
  studio: StudioDocument,
  capturedPool: readonly CapturedPhoto[],
  locale: Locale,
  signal?: AbortSignal,
): Promise<HTMLCanvasElement[]> {
  const photoMap = new Map(capturedPool.map((p) => [p.id, p]));
  const selected = studio.selectedSlotIds
    .map((id) => photoMap.get(id))
    .filter((p): p is CapturedPhoto => Boolean(p));

  if (selected.length === 0) {
    throw new Error('No photos selected for animated export');
  }

  const baseGeom = solveLayoutGeometry(studio.layoutId, 1, {
    borderScale: studio.frame.borderScale,
    slotCornerStyle: studio.frame.slotCornerStyle,
    slotAspect: studio.frame.slotAspect,
  });
  const targetScale = Math.min(0.62, 680 / Math.max(baseGeom.width, baseGeom.height));

  // Build 8 boomerang steps cycling real liveFrames if present, or gentle breathing Ken Burns zoom
  const totalSteps = 8;
  const canvases: HTMLCanvasElement[] = [];

  for (let step = 0; step < totalSteps; step++) {
    throwIfAborted(signal);
    // Smooth ping-pong phase [0..1..0]
    const phase = step <= totalSteps / 2 ? step / (totalSteps / 2) : (totalSteps - step) / (totalSteps / 2);

    const slotOverrides: SlotAnimationOverride[] = selected.map((photo, slotIdx) => {
      const burst = photo.liveFrames && photo.liveFrames.length > 0 ? [...photo.liveFrames, photo.dataUrl] : null;
      if (burst && burst.length > 1) {
        // Ping-pong through captured rolling-buffer live frames
        const bIdx = Math.min(burst.length - 1, Math.round(phase * (burst.length - 1)));
        return {
          dataUrl: burst[bIdx],
          zoomBoost: 1.0 + phase * 0.025,
        };
      }
      // Static uploaded photos: smooth Life4Cut Ken Burns breathing zoom + subtle counter-parallax
      const dir = slotIdx % 2 === 0 ? 1 : -1;
      return {
        zoomBoost: 1.02 + Math.sin(phase * Math.PI) * 0.065,
        panShiftX: dir * (phase - 0.5) * 0.055,
      };
    });

    const frameCanvas = await composeStripCanvas({
      studio,
      capturedPool,
      locale,
      scale: targetScale,
      slotOverrides,
    });
    const activeLiveFx = (studio.liveFxId ?? 'none') as LiveAtmosphereFxId;
    if (activeLiveFx !== 'none') {
      const fctx = frameCanvas.getContext('2d');
      if (fctx) {
        drawLiveAtmosphereFx(fctx, activeLiveFx, frameCanvas.width, frameCanvas.height, step * 180);
      }
    }
    canvases.push(frameCanvas);
  }

  return canvases;
}

/**
 * Pre-renders a Life4Cut-grade 9:16 Vertical HD Live Moment Video Frame Generator (720×1280 @ 24 FPS).
 * - Renders YOUR ACTUAL DECORATED STRIP (frame, border, filter, check-in stamp, stickers, text, brush)
 * - Animates EVERY slot smoothly inside the frame (using real rolling-buffer Live Photo frames or cinematic Ken Burns)
 * - Smooth staggered slot pop-in + subtle live REC pulse + blurred editorial ambient backdrop
 * - Super fast (< 1.5s for 96 frames @ 24 FPS) because heavy frame/backdrop layers are pre-composited once!
 */
interface LiveReelRenderer {
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  drawFrame: (ctx: CanvasRenderingContext2D, frameIndex: number) => void;
  dispose: () => void;
}

async function prepareLiveReelRenderer(
  studio: StudioDocument,
  capturedPool: readonly CapturedPhoto[],
  locale: Locale,
  theme: ThemeMode,
  signal?: AbortSignal,
): Promise<LiveReelRenderer> {
  const width = 720; // strictly even for H.264 / VP9
  const height = 1280; // true 9:16 vertical HD reel (TikTok / IG Reels / Stories)
  const fps = 24;
  const totalFrames = 96; // smooth 4.0-second seamless loop

  throwIfAborted(signal);

  const photoMap = new Map(capturedPool.map((p) => [p.id, p]));
  const selected = studio.selectedSlotIds
    .map((id) => photoMap.get(id))
    .filter((p): p is CapturedPhoto => Boolean(p));
  if (selected.length === 0) {
    throw new Error('No photos available for Live Video');
  }

  // 1. Compose the real decorated master strip once to preserve 100% of frame, overlays, stickers & check-in!
  const masterStrip = await composeStripCanvas({
    studio,
    capturedPool,
    locale,
    scale: 0.72,
  });
  throwIfAborted(signal);

  // Fit masterStrip generously inside 720×1280 with editorial header & footer breathing room
  const maxStripW = width - 104;
  const maxStripH = height - 220;
  const fitScale = Math.min(maxStripW / masterStrip.width, maxStripH / masterStrip.height);
  const drawStripW = Math.round(masterStrip.width * fitScale);
  const drawStripH = Math.round(masterStrip.height * fitScale);
  const stripX = Math.round((width - drawStripW) / 2);
  const stripY = Math.round(112 + (maxStripH - drawStripH) / 2);

  // Compute exact slot rectangles on the 720×1280 stage matching stripCompositor geometry
  const geomOpts = {
    borderScale: studio.frame.borderScale,
    slotCornerStyle: studio.frame.slotCornerStyle,
    slotAspect: studio.frame.slotAspect,
  };
  const masterGeom = solveLayoutGeometry(studio.layoutId, 0.72, geomOpts);
  const stageScale = drawStripW / masterGeom.width;

  // 2. Pre-render blurred editorial backdrop once (fast 1-time draw!)
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = width;
  bgCanvas.height = height;
  const bgCtx = bgCanvas.getContext('2d')!;
  const isLight = theme === 'lightbox';

  const bgGrad = bgCtx.createLinearGradient(0, 0, width, height);
  if (isLight) {
    bgGrad.addColorStop(0, '#fff1f5');
    bgGrad.addColorStop(0.5, '#f4f8ff');
    bgGrad.addColorStop(1, '#f0fdfa');
  } else {
    bgGrad.addColorStop(0, '#131722');
    bgGrad.addColorStop(0.55, '#191326');
    bgGrad.addColorStop(1, '#0e1720');
  }
  bgCtx.fillStyle = bgGrad;
  bgCtx.fillRect(0, 0, width, height);

  try {
    const heroImg = await loadImgSafe(selected[0]!.dataUrl);
    bgCtx.save();
    bgCtx.globalAlpha = isLight ? 0.24 : 0.3;
    try {
      bgCtx.filter = 'blur(36px) saturate(1.25)';
    } catch {
      /* Older Safari fallback */
    }
    const bgCrop = computeCoverCrop(
      heroImg.naturalWidth || width,
      heroImg.naturalHeight || height,
      width,
      height,
    );
    bgCtx.drawImage(heroImg, bgCrop.sx, bgCrop.sy, bgCrop.sw, bgCrop.sh, -24, -24, width + 48, height + 48);
    bgCtx.restore();
  } catch {
    /* Graceful gradient-only backdrop */
  }

  // Editorial top/bottom chrome baked into backdrop
  bgCtx.save();
  bgCtx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
  bgCtx.font = '700 20px "JetBrains Mono", monospace';
  bgCtx.textAlign = 'left';
  bgCtx.textBaseline = 'middle';
  bgCtx.fillText('XE ÔM PTB · LIVE MOMENT', 44, 58);

  bgCtx.fillStyle = isLight ? '#475569' : '#94a3b8';
  bgCtx.font = '600 18px "JetBrains Mono", monospace';
  bgCtx.textAlign = 'center';
  const caption = studio.frame.caption?.trim() || 'HARUKI STUDIO';
  bgCtx.fillText(`${caption.toUpperCase()}  ·  24 FPS LIVE REEL`, width / 2, height - 48, width - 80);
  bgCtx.restore();

  // 3. Pre-decode & color-grade per-slot live motion frames (or high-res still for Ken Burns!)
  interface PreppedSlot {
    x: number;
    y: number;
    w: number;
    h: number;
    radius: number;
    hasBurst: boolean;
    frames: HTMLCanvasElement[];
    /** High-res graded source image canvas for silky smooth Ken Burns motion when static */
    stillCanvas: HTMLCanvasElement | null;
  }

  const preppedSlots: PreppedSlot[] = [];
  const tempCanvases: HTMLCanvasElement[] = [masterStrip, bgCanvas];

  for (let i = 0; i < masterGeom.slots.length; i++) {
    throwIfAborted(signal);
    const slot = masterGeom.slots[i]!;
    const photo = selected[i];
    const sx = Math.round(stripX + slot.x * stageScale);
    const sy = Math.round(stripY + slot.y * stageScale);
    const sw = Math.max(4, Math.round(slot.width * stageScale));
    const sh = Math.max(4, Math.round(slot.height * stageScale));
    const radius = Math.round(masterGeom.slotRadius * stageScale);

    if (!photo) {
      preppedSlots.push({ x: sx, y: sy, w: sw, h: sh, radius, hasBurst: false, frames: [], stillCanvas: null });
      continue;
    }

    const wantMirrored =
      photo.source !== 'upload' && studio.mirrorExportMode === 'mirror-as-preview';
    const needsFlip = photo.mirrored !== wantMirrored;

    const gradeToCanvas = (img: HTMLImageElement, cw: number, ch: number, zoomMult = 1): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const cctx = c.getContext('2d', { willReadFrequently: true })!;
      const crop = computeCoverCrop(
        img.naturalWidth || cw,
        img.naturalHeight || ch,
        cw,
        ch,
        {
          offsetX: photo.crop.offsetX,
          offsetY: photo.crop.offsetY,
          zoom: Math.min(3.0, photo.crop.zoom * zoomMult),
        },
      );
      cctx.save();
      if (needsFlip) {
        cctx.translate(cw, 0);
        cctx.scale(-1, 1);
      }
      cctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cw, ch);
      cctx.restore();
      const idata = cctx.getImageData(0, 0, cw, ch);
      applyFilterToImageData(idata, studio.filter, 17 + i * 97);
      cctx.putImageData(idata, 0, 0);
      tempCanvases.push(c);
      return c;
    };

    const rawBurst = photo.liveFrames && photo.liveFrames.length >= 2 ? [...photo.liveFrames, photo.dataUrl] : null;
    if (rawBurst) {
      const gradedFrames: HTMLCanvasElement[] = [];
      for (const bUrl of rawBurst) {
        try {
          const bImg = await loadImgSafe(bUrl);
          gradedFrames.push(gradeToCanvas(bImg, sw, sh, 1.0));
        } catch {
          /* Skip unreadable burst frame */
        }
      }
      if (gradedFrames.length >= 2) {
        preppedSlots.push({
          x: sx,
          y: sy,
          w: sw,
          h: sh,
          radius,
          hasBurst: true,
          frames: gradedFrames,
          stillCanvas: null,
        });
        continue;
      }
    }

    // Static / uploaded photo: build slightly oversized graded still (1.14×) for silky 24fps Ken Burns motion!
    try {
      const img = await loadImgSafe(photo.dataUrl);
      const padW = Math.round(sw * 1.14);
      const padH = Math.round(sh * 1.14);
      const stillCanvas = gradeToCanvas(img, padW, padH, 1.0);
      preppedSlots.push({
        x: sx,
        y: sy,
        w: sw,
        h: sh,
        radius,
        hasBurst: false,
        frames: [],
        stillCanvas,
      });
    } catch {
      preppedSlots.push({ x: sx, y: sy, w: sw, h: sh, radius, hasBurst: false, frames: [], stillCanvas: null });
    }
  }

  // 4. Pre-render transparent top decor layer (stickers, text, brush, custom PNG, overlapping stamps)
  // so 100% of user decorations sit crisply ABOVE the live animating video slots!
  const latestTs = selected[selected.length - 1]?.capturedAt ?? Date.now();
  const topDecorLayer = await composeTopDecorLayerCanvas({
    studio,
    locale,
    width: drawStripW,
    height: drawStripH,
    latestTs,
  });
  tempCanvases.push(topDecorLayer);

  const drawFrame = (ctx: CanvasRenderingContext2D, frameIndex: number) => {
    const t = frameIndex / totalFrames; // [0..1)
    const sec = (frameIndex / fps).toFixed(1);

    // 1. Editorial Blurred Backdrop
    ctx.drawImage(bgCanvas, 0, 0);

    // Live pulsing REC indicator in top-right
    const recAlpha = 0.45 + 0.55 * Math.sin(t * Math.PI * 6);
    ctx.save();
    ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(width - 154, 40, 114, 36, 18);
    ctx.fill();
    ctx.fillStyle = `rgba(214, 40, 86, ${recAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(width - 132, 58, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`00:0${sec}`, width - 118, 58);
    ctx.restore();

    // Gentle floating entrance slide in first 12 frames (0.5s)
    const enterEase = Math.min(1, frameIndex / 14);
    const smoothEnter = 1 - Math.pow(1 - enterEase, 3);
    const slideOffsetY = Math.round((1 - smoothEnter) * 26);

    // 2. Decorated Photobooth Strip Base (frame, border, check-in stamp, footer)
    ctx.save();
    ctx.translate(0, slideOffsetY);
    ctx.shadowColor = isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    ctx.drawImage(masterStrip, stripX, stripY, drawStripW, drawStripH);
    ctx.restore();

    // 3. Animate EVERY photo slot live inside its clipped rounded rectangle!
    // Ping-pong wave across the 4-second reel (2 smooth boomerang cycles)
    const cycle = (t * 2) % 1;
    const pingPong = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2; // smooth 0 -> 1 -> 0

    for (let i = 0; i < preppedSlots.length; i++) {
      const sl = preppedSlots[i]!;
      // Staggered slot shutter pop-in during the first 0.7s
      const slotReveal = Math.min(1, Math.max(0, (frameIndex - i * 3) / 6));

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sl.x, sl.y + slideOffsetY, sl.w, sl.h, sl.radius);
      ctx.clip();

      if (sl.hasBurst && sl.frames.length >= 2) {
        // Real captured Live Photo boomerang playback with smooth crossfade between adjacent burst frames!
        const pos = pingPong * (sl.frames.length - 1);
        const idxA = Math.floor(pos);
        const idxB = Math.min(sl.frames.length - 1, idxA + 1);
        const frac = pos - idxA;
        ctx.drawImage(sl.frames[idxA]!, sl.x, sl.y + slideOffsetY, sl.w, sl.h);
        if (idxB !== idxA && frac > 0.02) {
          ctx.globalAlpha = frac;
          ctx.drawImage(sl.frames[idxB]!, sl.x, sl.y + slideOffsetY, sl.w, sl.h);
          ctx.globalAlpha = 1;
        }
      } else if (sl.stillCanvas) {
        // Silky 24 FPS Ken Burns breathing zoom + subtle horizontal drift for static photos
        const zoom = 1.0 + 0.075 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 + i * 0.8));
        const driftX = Math.sin(t * Math.PI * 2 + i * 1.1) * (sl.w * 0.025);
        const driftY = Math.cos(t * Math.PI * 2 + i * 0.7) * (sl.h * 0.018);
        const drawW = sl.w * zoom;
        const drawH = sl.h * zoom;
        const ox = sl.x - (drawW - sl.w) / 2 + driftX;
        const oy = sl.y + slideOffsetY - (drawH - sl.h) / 2 + driftY;
        ctx.drawImage(sl.stillCanvas, ox, oy, drawW, drawH);
      }

      // Brief crisp white camera-flash glint as each slot pops in
      if (slotReveal < 1) {
        ctx.fillStyle = `rgba(255, 255, 255, ${((1 - slotReveal) * 0.65).toFixed(2)})`;
        ctx.fillRect(sl.x, sl.y + slideOffsetY, sl.w, sl.h);
      }
      ctx.restore();
    }

    // 4. Composite transparent top decor layer (stickers, AI glasses/helmets, text, brush, ink stamp) cleanly OVER live slots!
    ctx.drawImage(topDecorLayer, stripX, stripY + slideOffsetY);

    // 5. Render Live Atmosphere FX (Sakura petals, floating hearts, butterflies, stardust, snowfall, neon rain...) at smooth 24 FPS!
    const liveFxId = (studio.liveFxId ?? 'none') as LiveAtmosphereFxId;
    if (liveFxId !== 'none') {
      drawLiveAtmosphereFx(ctx, liveFxId, width, height, (frameIndex / fps) * 1000);
    }
  };

  return {
    width,
    height,
    fps,
    totalFrames,
    drawFrame,
    dispose: () => {
      for (const c of tempCanvases) {
        c.width = 0;
        c.height = 0;
      }
    },
  };
}

async function tryEncodeMp4WebCodecs(
  reel: LiveReelRenderer,
  signal?: AbortSignal,
  onProgress?: (pct: number) => void,
): Promise<Blob | null> {
  if (
    typeof window === 'undefined' ||
    typeof VideoEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined'
  ) {
    return null;
  }

  const encW = reel.width % 2 === 0 ? reel.width : reel.width - 1;
  const encH = reel.height % 2 === 0 ? reel.height : reel.height - 1;

  // Try H.264 Main Profile then Baseline Profile for maximum hardware/software support
  const codecs = ['avc1.4d001f', 'avc1.42001f'];
  let chosenConfig: VideoEncoderConfig | null = null;

  for (const codec of codecs) {
    const candidate: VideoEncoderConfig = {
      codec,
      width: encW,
      height: encH,
      bitrate: 3_200_000,
      framerate: reel.fps,
    };
    try {
      const support = await VideoEncoder.isConfigSupported(candidate);
      if (support.supported) {
        chosenConfig = candidate;
        break;
      }
    } catch {
      /* Try next codec */
    }
  }
  if (!chosenConfig) return null;

  const stage = document.createElement('canvas');
  stage.width = encW;
  stage.height = encH;
  const ctx = stage.getContext('2d')!;

  try {
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width: encW, height: encH },
      fastStart: 'in-memory',
    });

    let encodeFailed = false;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: () => {
        encodeFailed = true;
      },
    });
    encoder.configure(chosenConfig);

    const frameDurationUs = Math.round(1_000_000 / reel.fps);
    for (let i = 0; i < reel.totalFrames; i++) {
      throwIfAborted(signal);
      if (encodeFailed) break;
      reel.drawFrame(ctx, i);
      const vf = new VideoFrame(stage, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(vf, { keyFrame: i % reel.fps === 0 });
      vf.close();
      if (i % 12 === 0) {
        onProgress?.(45 + Math.round((i / reel.totalFrames) * 45));
      }
    }

    await encoder.flush();
    encoder.close();
    if (encodeFailed) return null;

    muxer.finalize();
    const buffer = target.buffer;
    if (buffer.byteLength < 1024) return null;
    return new Blob([buffer], { type: 'video/mp4' });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return null;
  } finally {
    stage.width = 0;
    stage.height = 0;
  }
}

async function tryEncodeMediaRecorderReel(
  reel: LiveReelRenderer,
  signal?: AbortSignal,
  onProgress?: (pct: number) => void,
): Promise<Blob | null> {
  if (typeof MediaRecorder === 'undefined') return null;
  const stage = document.createElement('canvas');
  stage.width = reel.width;
  stage.height = reel.height;
  if (typeof stage.captureStream !== 'function') return null;

  const mimeCandidates = [
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mimeType) return null;

  const ctx = stage.getContext('2d')!;
  const stream = stage.captureStream(reel.fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 3_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return await new Promise<Blob | null>((resolve, reject) => {
    let stopped = false;
    let rafId = 0;

    const finish = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      stage.width = 0;
      stage.height = 0;
    };

    const onAbort = () => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        /* ignore */
      }
      finish();
      reject(new DOMException('Export cancelled', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    recorder.onstop = () => {
      signal?.removeEventListener('abort', onAbort);
      finish();
      const baseType = mimeType.split(';')[0] || 'video/webm';
      const blob = new Blob(chunks, { type: baseType });
      resolve(blob.size > 1024 ? blob : null);
    };
    recorder.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      finish();
      resolve(null);
    };

    // Draw frame 0 before starting recorder so stream starts clean & non-black
    reel.drawFrame(ctx, 0);
    recorder.start(120);

    const frameIntervalMs = 1000 / reel.fps;
    const startTime = performance.now();
    let lastDrawn = 0;

    const pump = (now: number) => {
      if (stopped) return;
      const expected = Math.floor((now - startTime) / frameIntervalMs);
      if (expected >= reel.totalFrames) {
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          finish();
          resolve(null);
        }
        return;
      }
      if (expected > lastDrawn) {
        lastDrawn = expected;
        reel.drawFrame(ctx, expected);
        if (expected % 12 === 0) {
          onProgress?.(45 + Math.round((expected / reel.totalFrames) * 45));
        }
      }
      rafId = requestAnimationFrame(pump);
    };
    rafId = requestAnimationFrame(pump);
  });
}

function buildTimestampStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}${m}${day}-${hh}${mm}`;
}

export async function runStripExport(params: RunExportParams): Promise<ExportResult> {
  const { format, studio, capturedPool, locale, theme, highResDpi, signal, onProgress } = params;
  const isInAppBrowserFallback = detectInAppBrowser();
  const stamp = buildTimestampStamp();
  const dpiScale = highResDpi === 300 ? 1.0 : 0.65;

  onProgress?.(10);
  throwIfAborted(signal);

  if (format === 'video-live') {
    onProgress?.(20);
    const reel = await prepareLiveReelRenderer(studio, capturedPool, locale, theme, signal);
    onProgress?.(42);
    try {
      const mp4Blob = await tryEncodeMp4WebCodecs(reel, signal, onProgress);
      if (mp4Blob) {
        onProgress?.(100);
        return {
          blob: mp4Blob,
          previewUrl: URL.createObjectURL(mp4Blob),
          fileName: `haruki-live-reel-${stamp}.mp4`,
          mimeType: 'video/mp4',
          byteSize: mp4Blob.size,
          width: reel.width,
          height: reel.height,
          isInAppBrowserFallback,
        };
      }

      const recBlob = await tryEncodeMediaRecorderReel(reel, signal, onProgress);
      if (recBlob) {
        onProgress?.(100);
        const isMp4 = recBlob.type.includes('mp4');
        return {
          blob: recBlob,
          previewUrl: URL.createObjectURL(recBlob),
          fileName: `haruki-live-reel-${stamp}.${isMp4 ? 'mp4' : 'webm'}`,
          mimeType: recBlob.type,
          byteSize: recBlob.size,
          width: reel.width,
          height: reel.height,
          isInAppBrowserFallback,
          ...(!isMp4
            ? {
                fallbackNote:
                  locale === 'vi'
                    ? 'Đã xuất Video Live 24 FPS chuẩn WebM tương thích trình duyệt.'
                    : 'Exported as 24 FPS browser-compatible WebM.',
              }
            : {}),
        };
      }
    } finally {
      reel.dispose();
    }
    // Fall through gracefully to Decorated Boomerang GIF if neither MP4 nor WebM is supported
  }

  if (format === 'gif-boomerang' || format === 'video-live') {
    onProgress?.(25);
    const frameCanvases = await renderDecoratedBoomerangFrames(studio, capturedPool, locale, signal);
    onProgress?.(60);
    try {
      const frameW = frameCanvases[0]!.width;
      const frameH = frameCanvases[0]!.height;
      const rgbaFrames = frameCanvases.map(
        (c) => c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, frameW, frameH).data,
      );
      onProgress?.(78);
      const gifBytes = await encodeGifInWorkerOrSync(frameW, frameH, 180, rgbaFrames, signal);
      const gifBlob = new Blob([new Uint8Array(gifBytes)], { type: 'image/gif' });
      onProgress?.(100);
      return {
        blob: gifBlob,
        previewUrl: URL.createObjectURL(gifBlob),
        fileName: `haruki-boomerang-${stamp}.gif`,
        mimeType: 'image/gif',
        byteSize: gifBlob.size,
        width: frameW,
        height: frameH,
        isInAppBrowserFallback,
        ...(format === 'video-live'
          ? {
              fallbackNote:
                locale === 'vi'
                  ? 'Trình duyệt chưa hỗ trợ ghi MP4/WebM nên đã tự xuất Boomerang GIF giữ nguyên khung đẹp.'
                  : 'Browser lacks MP4/WebM encoder; exported as crisp framed Boomerang GIF.',
            }
          : {}),
      };
    } finally {
      frameCanvases.forEach((c) => {
        c.width = 0;
        c.height = 0;
      });
    }
  }

  // Static & Print formats: compose main 300-DPI strip first
  const stripCanvas = await composeStripCanvas({
    studio,
    capturedPool,
    locale,
    scale: dpiScale,
  });
  onProgress?.(55);
  throwIfAborted(signal);

  try {
    if (format === 'print-4x6-png' || format === 'print-4x6-pdf') {
      const sheetCanvas = composePrintSheet4x6(stripCanvas);
      onProgress?.(75);
      throwIfAborted(signal);
      try {
        if (format === 'print-4x6-pdf') {
          const { jsPDF } = await import('jspdf');
          const imgData = sheetCanvas.toDataURL('image/jpeg', 0.96);
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'in',
            format: [4, 6],
            compress: true,
          });
          pdf.addImage(imgData, 'JPEG', 0, 0, 4, 6);
          const pdfBlob = pdf.output('blob');
          onProgress?.(100);
          return {
            blob: pdfBlob,
            previewUrl: sheetCanvas.toDataURL('image/png'),
            fileName: `haruki-print-4x6-${stamp}.pdf`,
            mimeType: 'application/pdf',
            byteSize: pdfBlob.size,
            width: sheetCanvas.width,
            height: sheetCanvas.height,
            isInAppBrowserFallback,
          };
        }

        const { blob, actualMime } = await canvasToBlobSafe(sheetCanvas, 'image/png');
        onProgress?.(100);
        return {
          blob,
          previewUrl: URL.createObjectURL(blob),
          fileName: `haruki-print-4x6-${stamp}.png`,
          mimeType: actualMime,
          byteSize: blob.size,
          width: sheetCanvas.width,
          height: sheetCanvas.height,
          isInAppBrowserFallback,
        };
      } finally {
        sheetCanvas.width = 0;
        sheetCanvas.height = 0;
      }
    }

    if (format === 'story-9x16-png') {
      const storyCanvas = await composeStoryCard9x16(stripCanvas, theme, {
        studio,
        capturedPool,
        locale,
      });
      onProgress?.(82);
      throwIfAborted(signal);
      try {
        const { blob, actualMime } = await canvasToBlobSafe(storyCanvas, 'image/png');
        onProgress?.(100);
        return {
          blob,
          previewUrl: URL.createObjectURL(blob),
          fileName: `haruki-story-9x16-${stamp}.png`,
          mimeType: actualMime,
          byteSize: blob.size,
          width: storyCanvas.width,
          height: storyCanvas.height,
          isInAppBrowserFallback,
        };
      } finally {
        storyCanvas.width = 0;
        storyCanvas.height = 0;
      }
    }

    // Direct Strip: PNG / JPG / WebP
    const mime =
      format === 'jpg-high'
        ? 'image/jpeg'
        : format === 'webp-high'
          ? 'image/webp'
          : 'image/png';
    const quality = format === 'png-300dpi' ? undefined : 0.94;
    const { blob, actualMime } = await canvasToBlobSafe(stripCanvas, mime, quality);
    const ext =
      actualMime === 'image/jpeg' ? 'jpg' : actualMime === 'image/webp' ? 'webp' : 'png';
    onProgress?.(100);
    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
      fileName: `haruki-strip-${stamp}.${ext}`,
      mimeType: actualMime,
      byteSize: blob.size,
      width: stripCanvas.width,
      height: stripCanvas.height,
      isInAppBrowserFallback,
    };
  } finally {
    stripCanvas.width = 0;
    stripCanvas.height = 0;
  }
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function tryNativeShareFile(
  blob: Blob,
  fileName: string,
  title: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  const file = new File([blob], fileName, { type: blob.type });
  if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
    return 'unsupported';
  }
  try {
    await navigator.share({ files: [file], title });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
