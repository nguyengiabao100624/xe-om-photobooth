import { memo, useEffect, useRef, useState } from 'react';
import { renderArEffectThumbnail, type ArEffectSpec } from '@/engine/ar/faceArEngine';

interface ArPropThumbProps {
  spec: ArEffectSpec;
  size?: number;
}

/** Cache rendered thumbnail dataUrls in memory so browsing all 109 AR items stays 60 FPS! */
const thumbCache = new Map<string, string>();

function getOrRenderThumb(spec: ArEffectSpec, size: number): string | null {
  const key = `${spec.id}@${size}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const dpr = 2;
  const c = document.createElement('canvas');
  c.width = size * dpr;
  c.height = size * dpr;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);
  renderArEffectThumbnail(ctx, spec, size);
  const url = c.toDataURL('image/png');
  c.width = 0;
  c.height = 0;
  thumbCache.set(key, url);
  return url;
}

export const ArPropThumb = memo(function ArPropThumb({ spec, size = 36 }: ArPropThumbProps) {
  const key = `${spec.id}@${size}`;
  const holderRef = useRef<HTMLSpanElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(() => thumbCache.get(key) ?? null);

  useEffect(() => {
    const cached = thumbCache.get(key);
    if (cached) {
      setDataUrl(cached);
      return;
    }

    // Fallback immediately if IntersectionObserver is unavailable (e.g. jsdom/SSR)
    if (typeof IntersectionObserver === 'undefined' || !holderRef.current) {
      setDataUrl(getOrRenderThumb(spec, size));
      return;
    }

    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          if (!cancelled) {
            setDataUrl(getOrRenderThumb(spec, size));
          }
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(holderRef.current);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [key, spec, size]);

  if (!dataUrl) {
    return (
      <span
        ref={holderRef}
        className="inline-flex shrink-0 items-center justify-center rounded-lg border border-black/10"
        style={{
          width: size,
          height: size,
          background: `radial-gradient(circle at 35% 30%, ${spec.accent}, ${spec.primary})`,
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt=""
      width={size}
      height={size}
      decoding="async"
      className="shrink-0 rounded-lg object-contain"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
});
