import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { computeCoverCrop } from '@/core/layouts/layoutSolver';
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

async function renderSequenceFrames(
  studio: StudioDocument,
  capturedPool: readonly CapturedPhoto[],
  frameW: number,
  frameH: number,
  signal?: AbortSignal,
): Promise<HTMLCanvasElement[]> {
  const photoMap = new Map(capturedPool.map((p) => [p.id, p]));
  const selected = studio.selectedSlotIds
    .map((id) => photoMap.get(id))
    .filter((p): p is CapturedPhoto => Boolean(p));

  // Build boomerang / live moment sequence from burst frames + main stills
  const sourceUrls: Array<{ url: string; photo: CapturedPhoto }> = [];
  for (const photo of selected) {
    if (photo.liveFrames && photo.liveFrames.length > 0) {
      for (const fUrl of photo.liveFrames) {
        sourceUrls.push({ url: fUrl, photo });
      }
    }
    sourceUrls.push({ url: photo.dataUrl, photo });
  }
  if (sourceUrls.length === 0) {
    throw new Error('No frames available for animated export');
  }
  // If only 1 still, duplicate slightly for clean looping GIF/Video
  if (sourceUrls.length === 1) {
    sourceUrls.push(sourceUrls[0]!);
  }
  // Boomerang ping-pong when <= 8 frames
  const pingPong =
    sourceUrls.length >= 3 && sourceUrls.length <= 8
      ? [...sourceUrls, ...sourceUrls.slice(1, -1).reverse()]
      : sourceUrls;

  const canvases: HTMLCanvasElement[] = [];
  for (let i = 0; i < pingPong.length; i++) {
    throwIfAborted(signal);
    const entry = pingPong[i]!;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode frame'));
      el.src = entry.url;
    });

    const c = document.createElement('canvas');
    c.width = frameW;
    c.height = frameH;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const crop = computeCoverCrop(
      img.naturalWidth || frameW,
      img.naturalHeight || frameH,
      frameW,
      frameH,
      entry.photo.crop,
    );
    const wantMirrored =
      entry.photo.source !== 'upload' && studio.mirrorExportMode === 'mirror-as-preview';
    const needsFlip = entry.photo.mirrored !== wantMirrored;

    ctx.save();
    if (needsFlip) {
      ctx.translate(frameW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, frameW, frameH);
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, frameW, frameH);
    applyFilterToImageData(imgData, studio.filter, 31 + i * 19);
    ctx.putImageData(imgData, 0, 0);

    // Subtle KROMA frame index badge
    ctx.fillStyle = 'rgba(10, 10, 14, 0.65)';
    ctx.beginPath();
    ctx.roundRect(14, frameH - 36, 136, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`KROMA · 0${(i % selected.length) + 1}/0${selected.length}`, 24, frameH - 24);

    canvases.push(c);
  }
  return canvases;
}

async function tryEncodeMp4WebCodecs(
  frames: HTMLCanvasElement[],
  fps: number,
  signal?: AbortSignal,
): Promise<Blob | null> {
  if (
    typeof window === 'undefined' ||
    typeof VideoEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined'
  ) {
    return null;
  }

  const width = frames[0]!.width;
  const height = frames[0]!.height;
  // H.264 requires even dimensions
  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const config: VideoEncoderConfig = {
    codec: 'avc1.42001f',
    width: encW,
    height: encH,
    bitrate: 2_200_000,
    framerate: fps,
  };

  try {
    const support = await VideoEncoder.isConfigSupported(config);
    if (!support.supported) return null;

    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width: encW, height: encH },
      fastStart: 'in-memory',
    });

    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: () => {
        /* Handled via flush rejection */
      },
    });
    encoder.configure(config);

    // Repeat loop twice for pleasant 3–6 second replay clip
    const sequence = [...frames, ...frames];
    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < sequence.length; i++) {
      throwIfAborted(signal);
      const vf = new VideoFrame(sequence[i]!, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(vf, { keyFrame: i % fps === 0 });
      vf.close();
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();

    const buffer = target.buffer;
    if (buffer.byteLength < 64) return null;
    return new Blob([buffer], { type: 'video/mp4' });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return null;
  }
}

async function tryEncodeMediaRecorderWebm(
  frames: HTMLCanvasElement[],
  frameMs: number,
  signal?: AbortSignal,
): Promise<Blob | null> {
  if (typeof MediaRecorder === 'undefined') return null;
  const stage = document.createElement('canvas');
  stage.width = frames[0]!.width;
  stage.height = frames[0]!.height;
  if (typeof stage.captureStream !== 'function') return null;

  const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mimeType) return null;

  const ctx = stage.getContext('2d')!;
  const stream = stage.captureStream(15);
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  return await new Promise<Blob | null>((resolve, reject) => {
    let stopped = false;
    const finish = () => {
      if (stopped) return;
      stopped = true;
      stream.getTracks().forEach((t) => t.stop());
      stage.width = 0;
      stage.height = 0;
    };

    const onAbort = () => {
      try {
        recorder.stop();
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
      const blob = new Blob(chunks, { type: mimeType });
      resolve(blob.size > 64 ? blob : null);
    };
    recorder.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      finish();
      resolve(null);
    };

    recorder.start();
    let idx = 0;
    const seq = [...frames, ...frames];
    const step = () => {
      if (stopped) return;
      if (idx >= seq.length) {
        recorder.stop();
        return;
      }
      ctx.drawImage(seq[idx]!, 0, 0);
      idx += 1;
      setTimeout(step, Math.min(220, frameMs));
    };
    step();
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

  if (format === 'gif-boomerang' || format === 'video-live') {
    const frameW = 540;
    const frameH = 406; // even dimensions for H.264 WebCodecs
    onProgress?.(25);
    const frameCanvases = await renderSequenceFrames(studio, capturedPool, frameW, frameH, signal);
    onProgress?.(55);

    try {
      if (format === 'video-live') {
        const mp4Blob = await tryEncodeMp4WebCodecs(frameCanvases, 4, signal);
        if (mp4Blob) {
          onProgress?.(100);
          return {
            blob: mp4Blob,
            previewUrl: URL.createObjectURL(mp4Blob),
            fileName: `kroma-live-${stamp}.mp4`,
            mimeType: 'video/mp4',
            byteSize: mp4Blob.size,
            width: frameW,
            height: frameH,
            isInAppBrowserFallback,
          };
        }

        const webmBlob = await tryEncodeMediaRecorderWebm(frameCanvases, 300, signal);
        if (webmBlob) {
          onProgress?.(100);
          const ext = webmBlob.type.includes('mp4') ? 'mp4' : 'webm';
          return {
            blob: webmBlob,
            previewUrl: URL.createObjectURL(webmBlob),
            fileName: `kroma-live-${stamp}.${ext}`,
            mimeType: webmBlob.type,
            byteSize: webmBlob.size,
            width: frameW,
            height: frameH,
            isInAppBrowserFallback,
            fallbackNote:
              locale === 'vi'
                ? 'Đã tự chuyển sang WebM tương thích trình duyệt.'
                : 'Exported as browser-compatible WebM.',
          };
        }
      }

      // GIF export (or final safe fallback when browser lacks WebCodecs & MediaRecorder)
      const rgbaFrames = frameCanvases.map(
        (c) => c.getContext('2d')!.getImageData(0, 0, frameW, frameH).data,
      );
      onProgress?.(78);
      const gifBytes = await encodeGifInWorkerOrSync(frameW, frameH, 360, rgbaFrames, signal);
      const gifBlob = new Blob([new Uint8Array(gifBytes)], { type: 'image/gif' });
      onProgress?.(100);
      return {
        blob: gifBlob,
        previewUrl: URL.createObjectURL(gifBlob),
        fileName: `kroma-boomerang-${stamp}.gif`,
        mimeType: 'image/gif',
        byteSize: gifBlob.size,
        width: frameW,
        height: frameH,
        isInAppBrowserFallback,
        ...(format === 'video-live'
          ? {
              fallbackNote:
                locale === 'vi'
                  ? 'Trình duyệt chưa hỗ trợ ghi MP4/WebM nên đã tự xuất Animated GIF sắc nét.'
                  : 'Browser lacks MP4/WebM encoder; exported as crisp Animated GIF.',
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
            fileName: `kroma-print-4x6-${stamp}.pdf`,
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
          fileName: `kroma-print-4x6-${stamp}.png`,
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
          fileName: `kroma-story-9x16-${stamp}.png`,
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
      fileName: `kroma-strip-${stamp}.${ext}`,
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
