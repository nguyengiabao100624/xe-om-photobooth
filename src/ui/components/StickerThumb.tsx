import { useEffect, useRef } from 'react';
import type { StickerDefinition } from '@/engine/compositor/frameStyles';

interface StickerThumbProps {
  sticker: StickerDefinition;
  size?: number;
}

/**
 * Renders the exact 300-DPI vector sticker artwork at crisp 2x DPR inside the picker grid
 * so users see the real Rider Helmet, Iced Coffee, Sunglasses, Cat Ears, etc. before tapping.
 */
export function StickerThumb({ sticker, size = 44 }: StickerThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(size * 1.45 * dpr);
    const h = Math.round(size * dpr);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    sticker.render(ctx, size * 0.62 * dpr);
    ctx.restore();
  }, [sticker, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: `${Math.round(size * 1.45)}px`, height: `${size}px` }}
      className="pointer-events-none shrink-0"
      aria-hidden="true"
    />
  );
}
