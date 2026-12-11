import { applyPalette, GIFEncoder, quantize } from 'gifenc';

export interface GifWorkerRequest {
  width: number;
  height: number;
  delayMs: number;
  frames: ArrayBuffer[];
}

export interface GifWorkerResponse {
  ok: true;
  bytes: ArrayBuffer;
}

export interface GifWorkerError {
  ok: false;
  error: string;
}

self.onmessage = (event: MessageEvent<GifWorkerRequest>) => {
  try {
    const { width, height, delayMs, frames } = event.data;
    const gif = GIFEncoder();

    for (let i = 0; i < frames.length; i++) {
      const rgba = new Uint8ClampedArray(frames[i]!);
      const palette = quantize(rgba, 256);
      const index = applyPalette(rgba, palette);
      gif.writeFrame(index, width, height, {
        palette,
        delay: delayMs,
        repeat: 0,
      });
    }

    gif.finish();
    const outBytes = gif.bytes();
    const copy = new Uint8Array(outBytes).buffer;
    (self as unknown as Worker).postMessage(
      { ok: true, bytes: copy } satisfies GifWorkerResponse,
      [copy],
    );
  } catch (err) {
    (self as unknown as Worker).postMessage({
      ok: false,
      error: err instanceof Error ? err.message : 'GIF encoding failed',
    } satisfies GifWorkerError);
  }
};
