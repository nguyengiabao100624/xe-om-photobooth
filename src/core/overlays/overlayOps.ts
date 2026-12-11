import { clamp, normalizeDegrees } from '@/core/layouts/layoutSolver';
import type {
  BrushPoint,
  BrushStroke,
  OverlayItem,
  StickerOverlay,
  TextOverlay,
} from '@/core/types';

export const MAX_OVERLAYS = 200;
export const MAX_TEXT_LENGTH = 240;
export const MAX_BRUSH_POINTS = 600;

/**
 * Sanitizes text input for safe Canvas2D and React text rendering.
 * Preserves Vietnamese diacritics, CJK, Arabic/Hebrew RTL, and compound emoji,
 * while removing null bytes / control characters and enforcing length limits.
 */
export function sanitizeOverlayText(raw: string): string {
  if (typeof raw !== 'string') return '';
  // Strip ASCII control chars except newline (\n) and tab (\t -> space)
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  // Cap by Unicode code points so surrogate pairs / emojis are never split mid-character!
  const codePoints = Array.from(cleaned);
  return codePoints.slice(0, MAX_TEXT_LENGTH).join('');
}

export function clampStickerOverlay(item: StickerOverlay): StickerOverlay {
  return {
    ...item,
    xPct: clamp(item.xPct, 0.02, 0.98),
    yPct: clamp(item.yPct, 0.02, 0.98),
    scale: clamp(item.scale, 0.25, 3.0),
    rotationDeg: normalizeDegrees(item.rotationDeg),
    opacity: clamp(item.opacity, 0.1, 1.0),
    zIndex: Math.max(0, Math.floor(Number.isFinite(item.zIndex) ? item.zIndex : 0)),
  };
}

export function clampTextOverlay(item: TextOverlay): TextOverlay {
  return {
    ...item,
    text: sanitizeOverlayText(item.text),
    xPct: clamp(item.xPct, 0.04, 0.96),
    yPct: clamp(item.yPct, 0.04, 0.96),
    scale: clamp(item.scale, 0.4, 3.0),
    rotationDeg: normalizeDegrees(item.rotationDeg),
    fontSizePct: clamp(item.fontSizePct, 0.02, 0.14),
    opacity: clamp(item.opacity, 0.1, 1.0),
    zIndex: Math.max(0, Math.floor(Number.isFinite(item.zIndex) ? item.zIndex : 0)),
  };
}

export function clampBrushStroke(stroke: BrushStroke): BrushStroke {
  const safePoints: BrushPoint[] = stroke.points
    .slice(0, MAX_BRUSH_POINTS)
    .filter((p) => Number.isFinite(p.xPct) && Number.isFinite(p.yPct))
    .map((p) => ({
      xPct: clamp(p.xPct, 0, 1),
      yPct: clamp(p.yPct, 0, 1),
      pressure: clamp(Number.isFinite(p.pressure) ? p.pressure : 0.5, 0.1, 1.0),
    }));

  return {
    ...stroke,
    points: safePoints,
    widthPct: clamp(stroke.widthPct, 0.002, 0.06),
    opacity: clamp(stroke.opacity, 0.1, 1.0),
    zIndex: Math.max(0, Math.floor(Number.isFinite(stroke.zIndex) ? stroke.zIndex : 0)),
  };
}

export function sanitizeOverlayItem(item: OverlayItem): OverlayItem {
  switch (item.kind) {
    case 'sticker':
      return clampStickerOverlay(item);
    case 'text':
      return clampTextOverlay(item);
    case 'brush':
      return clampBrushStroke(item);
  }
}

export function nextZIndex(overlays: readonly OverlayItem[]): number {
  let max = 0;
  for (const item of overlays) {
    if (item.zIndex > max) max = item.zIndex;
  }
  return max + 1;
}

export function addOverlay(overlays: readonly OverlayItem[], item: OverlayItem): OverlayItem[] {
  const sanitized = sanitizeOverlayItem({ ...item, zIndex: nextZIndex(overlays) });
  if (sanitized.kind === 'brush' && sanitized.points.length === 0) {
    return [...overlays];
  }
  const combined = [...overlays, sanitized];
  if (combined.length > MAX_OVERLAYS) {
    return combined.slice(combined.length - MAX_OVERLAYS);
  }
  return combined;
}

export function updateOverlay(
  overlays: readonly OverlayItem[],
  id: string,
  updater: (item: OverlayItem) => OverlayItem,
): OverlayItem[] {
  let changed = false;
  const next = overlays.map((item) => {
    if (item.id !== id) return item;
    changed = true;
    return sanitizeOverlayItem(updater(item));
  });
  return changed ? next : [...overlays];
}

export function removeOverlay(overlays: readonly OverlayItem[], id: string): OverlayItem[] {
  return overlays.filter((item) => item.id !== id);
}

export function bringOverlayToFront(overlays: readonly OverlayItem[], id: string): OverlayItem[] {
  const maxZ = nextZIndex(overlays);
  return overlays.map((item) => (item.id === id ? { ...item, zIndex: maxZ } : item));
}

export function clearBrushStrokes(overlays: readonly OverlayItem[]): OverlayItem[] {
  return overlays.filter((item) => item.kind !== 'brush');
}

export function removeLastBrushStroke(overlays: readonly OverlayItem[]): OverlayItem[] {
  for (let i = overlays.length - 1; i >= 0; i--) {
    if (overlays[i]?.kind === 'brush') {
      return [...overlays.slice(0, i), ...overlays.slice(i + 1)];
    }
  }
  return [...overlays];
}

/**
 * Decimates dense pointer strokes using minimum distance threshold to keep
 * 60fps performance and compact history memory without losing curves.
 */
export function appendBrushPoint(
  points: readonly BrushPoint[],
  nextPoint: BrushPoint,
  minDist = 0.0025,
): BrushPoint[] {
  if (!Number.isFinite(nextPoint.xPct) || !Number.isFinite(nextPoint.yPct)) {
    return [...points];
  }
  const clamped: BrushPoint = {
    xPct: clamp(nextPoint.xPct, 0, 1),
    yPct: clamp(nextPoint.yPct, 0, 1),
    pressure: clamp(Number.isFinite(nextPoint.pressure) ? nextPoint.pressure : 0.5, 0.1, 1.0),
  };
  if (points.length === 0) return [clamped];
  if (points.length >= MAX_BRUSH_POINTS) return [...points];
  const prev = points[points.length - 1]!;
  const dx = clamped.xPct - prev.xPct;
  const dy = clamped.yPct - prev.yPct;
  if (dx * dx + dy * dy < minDist * minDist) {
    return [...points];
  }
  return [...points, clamped];
}
