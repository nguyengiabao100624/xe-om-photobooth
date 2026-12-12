import {
  CHECKIN_STATUS_CATALOG,
  formatCheckInClock,
  generateBarcodeBars,
  resolveCheckInStampHeadline,
  toLocalDayKey,
} from '@/core/checkin/checkinDomain';
import { computeCoverCrop, solveLayoutGeometry } from '@/core/layouts/layoutSolver';
import type {
  BrushStroke,
  CapturedPhoto,
  CheckInMeta,
  FrameConfig,
  Locale,
  StudioDocument,
  TextOverlay,
} from '@/core/types';
import { FRAME_STYLES, STICKER_BY_ID } from '@/engine/compositor/frameStyles';
import { drawSlotBorderDecor } from '@/engine/compositor/slotBorders';
import { applyFilterToImageData } from '@/engine/webgl/filterPresets';

const imageCache = new Map<string, HTMLImageElement>();

function loadImageCached(dataUrl: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(dataUrl);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (imageCache.size > 48) {
        const firstKey = imageCache.keys().next().value;
        if (firstKey) imageCache.delete(firstKey);
      }
      imageCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load image for compositing'));
    img.src = dataUrl;
  });
}

export function clearCompositorImageCache(): void {
  imageCache.clear();
}

export function formatFooterDate(
  timestampMs: number,
  format: FrameConfig['dateStampFormat'],
): string {
  const d = new Date(Number.isFinite(timestampMs) && timestampMs > 0 ? timestampMs : Date.now());
  const y = d.getFullYear();
  const yy = String(y).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');

  switch (format) {
    case 'DD/MM/YYYY':
      return `${day}/${m}/${y}`;
    case 'YY.MM.DD HH:mm':
      return `${yy}.${m}.${day} ${hh}:${mm}`;
    case 'YYYY.MM.DD':
    default:
      return `${y}.${m}.${day}`;
  }
}

function getReadableTextForCustomHex(hex: string): { textColor: string; mutedColor: string } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { textColor: '#141417', mutedColor: '#52525b' };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.45
    ? { textColor: '#f8fafc', mutedColor: '#cbd5e1' }
    : { textColor: '#111827', mutedColor: '#4b5563' };
}

function drawFrameBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: FrameConfig,
  scale: number,
): { textColor: string; mutedColor: string } {
  const spec = FRAME_STYLES[frame.style];
  const primaryBg = frame.customColor || spec.bgColor;
  const accent = spec.accentColor || spec.borderColor;

  if (spec.pattern === 'gradient' && spec.bgSecondary && !frame.customColor) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, primaryBg);
    grad.addColorStop(1, spec.bgSecondary);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = primaryBg;
  }
  ctx.fillRect(0, 0, width, height);

  if (spec.pattern === 'film-holes') {
    const holeW = Math.max(6, Math.round(13 * scale));
    const holeH = Math.max(9, Math.round(18 * scale));
    const pitch = Math.max(18, Math.round(38 * scale));
    const margin = Math.max(6, Math.round(10 * scale));
    ctx.fillStyle = '#050507';
    for (let y = margin; y < height - margin; y += pitch) {
      ctx.beginPath();
      ctx.roundRect(margin, y, holeW, holeH, 3 * scale);
      ctx.roundRect(width - margin - holeW, y, holeW, holeH, 3 * scale);
      ctx.fill();
    }
    // Authentic 35mm Kodak amber edge markings
    ctx.fillStyle = 'rgba(245, 158, 11, 0.8)';
    ctx.font = `700 ${Math.max(7, Math.round(9 * scale))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let n = 1; n <= 4; n++) {
      ctx.fillText(`0${n}A`, margin + holeW + 4 * scale, Math.round((height * (n - 0.5)) / 4.4));
    }
  } else if (spec.pattern === 'timecard') {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, Math.max(8, Math.round(14 * scale)));
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.14)';
    ctx.lineWidth = Math.max(1, scale);
    const step = Math.max(16, Math.round(32 * scale));
    for (let y = Math.round(28 * scale); y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(Math.round(14 * scale), y);
      ctx.lineTo(width - Math.round(14 * scale), y);
      ctx.stroke();
    }
  } else if (spec.pattern === 'lanyard') {
    // Staff ID Card top lanyard slot cutout + navy header bar
    const headerH = Math.max(24, Math.round(36 * scale));
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, headerH);
    const slotW = Math.round(78 * scale);
    const slotH = Math.round(12 * scale);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect((width - slotW) / 2, Math.round(11 * scale), slotW, slotH, slotH / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 58, 138, 0.25)';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeRect(
      Math.round(10 * scale),
      headerH + Math.round(8 * scale),
      width - Math.round(20 * scale),
      height - headerH - Math.round(18 * scale),
    );
  } else if (spec.pattern === 'receipt') {
    const tooth = Math.max(8, Math.round(16 * scale));
    ctx.fillStyle = '#e4e4e7';
    for (let x = 0; x < width; x += tooth) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + tooth * 0.5, tooth * 0.45);
      ctx.lineTo(x + tooth, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.16)';
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.lineWidth = Math.max(1, scale);
    ctx.strokeRect(
      Math.round(12 * scale),
      Math.round(14 * scale),
      width - Math.round(24 * scale),
      height - Math.round(28 * scale),
    );
    ctx.setLineDash([]);
  } else if (spec.pattern === 'xeom-hivis') {
    const bandH = Math.max(8, Math.round(12 * scale));
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, bandH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(0, bandH, width, Math.max(2, Math.round(2.5 * scale)));
    const inset = Math.round(12 * scale);
    const arm = Math.round(24 * scale);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, 2.5 * scale);
    ctx.beginPath();
    ctx.moveTo(inset, inset + arm);
    ctx.lineTo(inset, inset);
    ctx.lineTo(inset + arm, inset);
    ctx.moveTo(width - inset - arm, inset);
    ctx.lineTo(width - inset, inset);
    ctx.lineTo(width - inset, inset + arm);
    ctx.moveTo(inset, height - inset - arm);
    ctx.lineTo(inset, height - inset);
    ctx.lineTo(inset + arm, height - inset);
    ctx.moveTo(width - inset - arm, height - inset);
    ctx.lineTo(width - inset, height - inset);
    ctx.lineTo(width - inset, height - inset - arm);
    ctx.stroke();
  } else if (spec.pattern === 'xeom-ticket') {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, Math.max(10, Math.round(16 * scale)));
    ctx.strokeStyle = 'rgba(22, 163, 74, 0.35)';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.setLineDash([6 * scale, 5 * scale]);
    ctx.strokeRect(
      Math.round(14 * scale),
      Math.round(22 * scale),
      width - Math.round(28 * scale),
      height - Math.round(36 * scale),
    );
    ctx.setLineDash([]);
  } else if (spec.pattern === 'checkered' || spec.pattern === 'cherry-gingham') {
    const cell = Math.max(10, Math.round(18 * scale));
    const fill =
      spec.pattern === 'cherry-gingham'
        ? 'rgba(225, 29, 72, 0.16)'
        : 'rgba(24, 24, 27, 0.9)';
    ctx.fillStyle = fill;
    for (let y = 0; y < height; y += cell) {
      for (let x = 0; x < width; x += cell) {
        const isEdge =
          x < cell * 2 || x >= width - cell * 2 || y < cell * 2 || y >= height - cell * 2;
        if (
          (spec.pattern === 'cherry-gingham' || isEdge) &&
          ((Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0)
        ) {
          ctx.fillRect(x, y, cell, cell);
        }
      }
    }
  } else if (spec.pattern === 'vintage-paper') {
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.22)';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    const inset = Math.round(10 * scale);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  } else if (spec.pattern === 'editorial') {
    ctx.strokeStyle = spec.borderColor;
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    const inset = Math.round(14 * scale);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  }

  if (frame.customColor) {
    return getReadableTextForCustomHex(frame.customColor);
  }
  return { textColor: spec.textColor, mutedColor: spec.mutedTextColor };
}

function drawCheckInStamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  footerRect: { x: number; y: number; width: number; height: number },
  checkIn: CheckInMeta,
  locale: Locale,
  timestampMs: number,
  scale: number,
): void {
  if (!checkIn.enabled) return;
  const spec = CHECKIN_STATUS_CATALOG[checkIn.status];
  const headline = resolveCheckInStampHeadline(checkIn, locale);
  const clockStr = formatCheckInClock(timestampMs, checkIn.showTimeSeconds);
  const dayStr = toLocalDayKey(timestampMs);

  ctx.save();

  if (checkIn.stampStyle === 'ink-stamp') {
    // Authentic angled rubber time-clock stamp in bottom-right corner above footer (NEVER mirrored!)
    const stampW = Math.min(width * 0.54, 290 * scale);
    const stampH = Math.max(66 * scale, stampW * 0.36);
    const cx = width - stampW * 0.56 - 14 * scale;
    const cy = footerRect.y - stampH * 0.25;

    ctx.translate(cx, cy);
    ctx.rotate((-8 * Math.PI) / 180);

    // Translucent paper-safe halo behind stamp so it's readable on both dark & light photos
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-stampW / 2, -stampH / 2, stampW, stampH, 8 * scale);
    ctx.fill();

    // Outer double rubber border
    ctx.strokeStyle = spec.accentHex;
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.beginPath();
    ctx.roundRect(-stampW / 2, -stampH / 2, stampW, stampH, 8 * scale);
    ctx.stroke();

    ctx.lineWidth = Math.max(1, 1.3 * scale);
    const inset = 5 * scale;
    ctx.beginPath();
    ctx.roundRect(-stampW / 2 + inset, -stampH / 2 + inset, stampW - inset * 2, stampH - inset * 2, 5 * scale);
    ctx.stroke();

    // Headline + exact clock
    ctx.fillStyle = spec.accentHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titlePx = Math.max(11, Math.round(stampH * 0.27));
    ctx.font = `700 ${titlePx}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillText(headline, 0, -stampH * 0.16, stampW - inset * 4);

    const monoPx = Math.max(10, Math.round(stampH * 0.24));
    ctx.font = `600 ${monoPx}px "JetBrains Mono", monospace`;
    ctx.fillText(`${clockStr} · ${dayStr}`, 0, stampH * 0.15, stampW - inset * 4);

    if (checkIn.personName || checkIn.locationTag) {
      const sub = [checkIn.personName, checkIn.locationTag].filter(Boolean).join(' @ ');
      ctx.font = `500 ${Math.max(8, Math.round(stampH * 0.16))}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(sub, 0, stampH * 0.36, stampW - inset * 4);
    }
  } else if (checkIn.stampStyle === 'id-badge') {
    // Crisp top header strip on the frame edge
    const padX = footerRect.x;
    const badgeH = Math.max(28 * scale, Math.round(32 * scale));
    const y = Math.max(8 * scale, 10 * scale);
    ctx.fillStyle = spec.badgeBgHex;
    ctx.beginPath();
    ctx.roundRect(padX, y, footerRect.width, badgeH, 6 * scale);
    ctx.fill();

    ctx.fillStyle = spec.badgeTextHex;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `700 ${Math.max(10, Math.round(13 * scale))}px "Be Vietnam Pro", system-ui, sans-serif`;
    const leftText = `${spec.code} · ${headline}${checkIn.personName ? ` — ${checkIn.personName}` : ''}`;
    ctx.fillText(leftText, padX + 10 * scale, y + badgeH / 2, footerRect.width * 0.65);

    ctx.textAlign = 'right';
    ctx.font = `600 ${Math.max(9, Math.round(12 * scale))}px "JetBrains Mono", monospace`;
    ctx.fillText(`${clockStr} · ${checkIn.energyPct}%`, padX + footerRect.width - 10 * scale, y + badgeH / 2, footerRect.width * 0.32);
  } else if (checkIn.stampStyle === 'thermal-receipt') {
    // High-contrast printed thermal receipt paper slip — crisp >15:1 readability on BOTH dark & light frames!
    const slipPadX = 10 * scale;
    const slipX = Math.max(6 * scale, footerRect.x - 2 * scale);
    const slipY = footerRect.y + 4 * scale;
    const slipW = Math.min(width - slipX * 2, footerRect.width + 4 * scale);
    const slipH = Math.max(82 * scale, footerRect.height - 10 * scale);

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(slipX, slipY, slipW, slipH, 7 * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.stroke();

    const x = slipX + slipPadX;
    const y = slipY + 6 * scale;
    const w = slipW - slipPadX * 2;
    const lineH = Math.max(12, Math.round(16 * scale));

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#09090b';
    ctx.textBaseline = 'top';
    ctx.font = `700 ${Math.max(10, Math.round(13 * scale))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(`[${spec.code}] ${headline}`, x, y + 5 * scale, w * 0.64);
    ctx.textAlign = 'right';
    ctx.fillText(clockStr, x + w, y + 5 * scale, w * 0.34);

    ctx.fillStyle = '#334155';
    ctx.font = `600 ${Math.max(9, Math.round(10.5 * scale))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    const metaLine = [
      checkIn.personName || (locale === 'vi' ? 'NHÂN SỰ TỰ DO' : 'STUDIO MEMBER'),
      checkIn.locationTag || dayStr,
    ].join(' · ');
    ctx.fillText(metaLine, x, y + 5 * scale + lineH, w * 0.72);
    ctx.textAlign = 'right';
    ctx.fillText(`PWR ${checkIn.energyPct}%`, x + w, y + 5 * scale + lineH, w * 0.26);

    if (checkIn.showBarcode) {
      const bars = generateBarcodeBars(`${checkIn.shiftCode}-${dayStr}-${clockStr}-${spec.code}`, 44);
      const totalUnits = bars.reduce((a, b) => a + b + 1, 0);
      const barcodeW = Math.min(w * 0.82, 340 * scale);
      const unitW = barcodeW / totalUnits;
      let bx = x + (w - barcodeW) / 2;
      const by = y + 7 * scale + lineH * 2.05;
      const bh = Math.max(16 * scale, Math.min(28 * scale, slipH - (by - slipY) - 18 * scale));
      ctx.fillStyle = '#09090b';
      for (const bar of bars) {
        const bw = bar * unitW;
        ctx.fillRect(bx, by, bw, bh);
        bx += bw + unitW;
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1e293b';
      ctx.font = `600 ${Math.max(8, Math.round(9.5 * scale))}px "JetBrains Mono", monospace`;
      ctx.fillText(`${checkIn.shiftCode} · ${dayStr} ${clockStr}`, x + w / 2, by + bh + 3 * scale, w);
    }
  } else {
    // minimal-pill: clean corner pill above footer
    const pillText = `${headline} · ${clockStr}`;
    ctx.font = `700 ${Math.max(10, Math.round(13 * scale))}px "Be Vietnam Pro", system-ui, sans-serif`;
    const metrics = ctx.measureText(pillText);
    const pw = Math.min(footerRect.width, metrics.width + 26 * scale);
    const ph = Math.max(24 * scale, 28 * scale);
    const px = footerRect.x + footerRect.width - pw;
    const py = footerRect.y - ph - 8 * scale;

    ctx.fillStyle = spec.badgeBgHex;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, ph / 2);
    ctx.fill();

    ctx.fillStyle = spec.badgeTextHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, px + pw / 2, py + ph / 2 + 0.5, pw - 14 * scale);
  }

  ctx.restore();
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  item: TextOverlay,
  canvasW: number,
  canvasH: number,
): void {
  if (!item.text.trim()) return;
  ctx.save();
  ctx.globalAlpha = item.opacity;
  ctx.translate(item.xPct * canvasW, item.yPct * canvasH);
  ctx.rotate((item.rotationDeg * Math.PI) / 180);
  ctx.scale(item.scale, item.scale);

  const fontPx = Math.max(12, Math.round(canvasW * item.fontSizePct));
  const family =
    item.fontFamily === 'display'
      ? '"Bricolage Grotesque", system-ui, sans-serif'
      : item.fontFamily === 'mono'
        ? '"JetBrains Mono", monospace'
        : '"Be Vietnam Pro", system-ui, sans-serif';
  ctx.font = `700 ${fontPx}px ${family}`;
  ctx.textAlign = item.align;
  ctx.textBaseline = 'middle';

  const maxWidth = canvasW * 0.78;
  const rawLines = item.text.split('\n');
  const wrappedLines: string[] = [];

  for (const raw of rawLines) {
    if (ctx.measureText(raw).width <= maxWidth) {
      wrappedLines.push(raw);
      continue;
    }
    // Safe word & character fallback wrapping (handles 500-char unbroken strings & CJK cleanly!)
    let current = '';
    for (const ch of Array.from(raw)) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
        wrappedLines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current) wrappedLines.push(current);
  }

  const lineHeight = fontPx * 1.24;
  const blockH = wrappedLines.length * lineHeight;
  const widest = Math.min(
    maxWidth,
    Math.max(...wrappedLines.map((l) => ctx.measureText(l).width), fontPx),
  );

  if (item.bgColor) {
    const padX = fontPx * 0.45;
    const padY = fontPx * 0.26;
    const bx =
      item.align === 'center'
        ? -widest / 2 - padX
        : item.align === 'right'
          ? -widest - padX
          : -padX;
    ctx.fillStyle = item.bgColor;
    ctx.beginPath();
    ctx.roundRect(bx, -blockH / 2 - padY, widest + padX * 2, blockH + padY * 2, fontPx * 0.28);
    ctx.fill();
  }

  ctx.fillStyle = item.color;
  wrappedLines.forEach((line, i) => {
    const y = -blockH / 2 + lineHeight * (i + 0.5);
    ctx.fillText(line, 0, y, maxWidth);
  });
  ctx.restore();
}

function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  canvasW: number,
  canvasH: number,
): void {
  if (stroke.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;

  const baseWidth = Math.max(2, stroke.widthPct * canvasW);
  if (stroke.style === 'highlighter') {
    ctx.globalAlpha = Math.min(0.45, stroke.opacity);
    ctx.lineWidth = baseWidth * 2.1;
  } else if (stroke.style === 'neon') {
    ctx.globalAlpha = stroke.opacity;
    ctx.lineWidth = baseWidth;
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = baseWidth * 2.4;
  } else {
    ctx.globalAlpha = stroke.opacity;
    ctx.lineWidth = baseWidth;
  }

  const pts = stroke.points.map((p) => ({ x: p.xPct * canvasW, y: p.yPct * canvasH }));

  if (pts.length === 1) {
    ctx.fillStyle = stroke.color;
    ctx.beginPath();
    ctx.arc(pts[0]!.x, pts[0]!.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i]!.x + pts[i + 1]!.x) / 2;
    const midY = (pts[i]!.y + pts[i + 1]!.y) / 2;
    ctx.quadraticCurveTo(pts[i]!.x, pts[i]!.y, midX, midY);
  }
  const last = pts[pts.length - 1]!;
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export interface SlotAnimationOverride {
  dataUrl?: string;
  zoomBoost?: number;
  panShiftX?: number;
  panShiftY?: number;
  revealAlpha?: number;
}

export interface ComposeStripOptions {
  studio: StudioDocument;
  capturedPool: readonly CapturedPhoto[];
  locale: Locale;
  /** 1.0 = full 300-DPI export, 0.5 = fast crisp interactive preview */
  scale?: number;
  /** Optional target canvas to reuse (zero extra allocations in interactive preview) */
  targetCanvas?: HTMLCanvasElement;
  /** Preview-only visual dashed selection guide around active sticker/text (NEVER passed on export!) */
  selectedOverlayId?: string | null;
  /** Optional per-slot frame/motion overrides for animated Life4Cut Live Video & Boomerang GIF */
  slotOverrides?: readonly (SlotAnimationOverride | undefined)[];
}

/**
 * Renders ONLY the top decorative layer (custom PNG overlay, Check-In stamp, stickers, text, brush)
 * onto a transparent canvas so Live Moment Video can animate slots underneath without covering decor!
 */
export async function composeTopDecorLayerCanvas(options: {
  studio: StudioDocument;
  locale: Locale;
  width: number;
  height: number;
  latestTs: number;
}): Promise<HTMLCanvasElement> {
  const { studio, locale, width, height, latestTs } = options;
  const baseGeom = solveLayoutGeometry(studio.layoutId, 1, {
    borderScale: studio.frame.borderScale,
    slotCornerStyle: studio.frame.slotCornerStyle,
    slotAspect: studio.frame.slotAspect,
  });
  const actualScale = width / Math.max(1, baseGeom.width);
  const geom = solveLayoutGeometry(studio.layoutId, actualScale, {
    borderScale: studio.frame.borderScale,
    slotCornerStyle: studio.frame.slotCornerStyle,
    slotAspect: studio.frame.slotAspect,
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (studio.frame.slotBorderStyle && studio.frame.slotBorderStyle !== 'none') {
    for (const slot of geom.slots) {
      drawSlotBorderDecor(
        ctx,
        slot,
        geom.slotRadius,
        studio.frame.slotBorderStyle,
        studio.frame.slotBorderColor,
      );
    }
  }

  if (studio.frame.customOverlayDataUrl) {
    try {
      const overlayImg = await loadImageCached(studio.frame.customOverlayDataUrl);
      ctx.drawImage(overlayImg, 0, 0, width, height);
    } catch {
      /* Ignore broken custom overlay */
    }
  }

  // Re-draw Check-In stamp above bottom slot border when ink-stamp overlaps bottom frame
  if (studio.checkIn.enabled && studio.checkIn.stampStyle === 'ink-stamp') {
    drawCheckInStamp(ctx, width, geom.footerRect, studio.checkIn, locale, latestTs, actualScale);
  }

  const sortedOverlays = [...studio.overlays].sort((a, b) => a.zIndex - b.zIndex);
  for (const item of sortedOverlays) {
    if (item.kind === 'brush') {
      drawBrushStroke(ctx, item, width, height);
    } else if (item.kind === 'sticker') {
      const def = STICKER_BY_ID[item.stickerId];
      if (!def) continue;
      const stickerSize = Math.max(40, Math.round(width * 0.17));
      ctx.save();
      ctx.globalAlpha = item.opacity;
      ctx.translate(item.xPct * width, item.yPct * height);
      ctx.rotate((item.rotationDeg * Math.PI) / 180);
      ctx.scale(item.scale, item.scale);
      def.render(ctx, stickerSize);
      ctx.restore();
    } else if (item.kind === 'text') {
      drawTextOverlay(ctx, item, width, height);
    }
  }
  return canvas;
}

export async function composeStripCanvas(
  options: ComposeStripOptions,
): Promise<HTMLCanvasElement> {
  const {
    studio,
    capturedPool,
    locale,
    scale = 1,
    targetCanvas,
    selectedOverlayId = null,
    slotOverrides,
  } = options;
  const geomOpts = {
    borderScale: studio.frame.borderScale,
    slotCornerStyle: studio.frame.slotCornerStyle,
    slotAspect: studio.frame.slotAspect,
  };
  const geom = solveLayoutGeometry(studio.layoutId, scale, geomOpts);
  const actualScale = geom.width / solveLayoutGeometry(studio.layoutId, 1, geomOpts).width;

  const canvas = targetCanvas ?? document.createElement('canvas');
  canvas.width = geom.width;
  canvas.height = geom.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('Canvas2D context unavailable');

  // 1. Frame background & structural motifs
  const { textColor, mutedColor } = drawFrameBackground(
    ctx,
    geom.width,
    geom.height,
    studio.frame,
    actualScale,
  );

  // Build fast lookup map of pool photos
  const photoMap = new Map(capturedPool.map((p) => [p.id, p]));
  const selectedPhotos = studio.selectedSlotIds
    .map((id) => photoMap.get(id))
    .filter((p): p is CapturedPhoto => Boolean(p));

  // Detect if slots hold distinct check-in timestamps (Day-in-a-Life strip!)
  const distinctSnapshotTimes = new Set(
    selectedPhotos
      .map((p) => (p.checkInSnapshot ? formatCheckInClock(p.checkInSnapshot.timestamp, false) : ''))
      .filter(Boolean),
  );
  const showPerSlotBadges =
    distinctSnapshotTimes.size > 1 ||
    new Set(selectedPhotos.map((p) => p.checkInSnapshot?.status).filter(Boolean)).size > 1;

  // 2. Render each photo slot with cover crop, exact mirror logic, and studio color science
  const slotScratch = document.createElement('canvas');
  const slotCtx = slotScratch.getContext('2d', { willReadFrequently: true });

  for (let i = 0; i < geom.slots.length; i++) {
    const slot = geom.slots[i]!;
    const photo = selectedPhotos[i];

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.width, slot.height, geom.slotRadius);
    ctx.clip();

    if (!photo) {
      ctx.fillStyle = 'rgba(128, 128, 140, 0.14)';
      ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
      ctx.fillStyle = mutedColor;
      ctx.font = `600 ${Math.max(12, Math.round(20 * actualScale))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, slot.x + slot.width / 2, slot.y + slot.height / 2);
      ctx.restore();
      continue;
    }

    try {
      const ov = slotOverrides?.[i];
      const img = await loadImageCached(ov?.dataUrl || photo.dataUrl);
      const srcW = img.naturalWidth || photo.width || 1;
      const srcH = img.naturalHeight || photo.height || 1;
      const effectiveCrop = ov
        ? {
            zoom: Math.min(3.0, Math.max(1.0, photo.crop.zoom * (ov.zoomBoost ?? 1))),
            offsetX: Math.min(0.5, Math.max(-0.5, photo.crop.offsetX + (ov.panShiftX ?? 0))),
            offsetY: Math.min(0.5, Math.max(-0.5, photo.crop.offsetY + (ov.panShiftY ?? 0))),
          }
        : photo.crop;
      const crop = computeCoverCrop(srcW, srcH, slot.width, slot.height, effectiveCrop);
      if (ov?.revealAlpha !== undefined && ov.revealAlpha < 1) {
        ctx.globalAlpha = Math.max(0.08, Math.min(1, ov.revealAlpha));
      }

      // Should this slot be horizontally mirrored?
      // photo.mirrored indicates whether the captured raw frame was already mirrored at capture time.
      const wantMirrored =
        photo.source !== 'upload' && studio.mirrorExportMode === 'mirror-as-preview';
      const needsFlip = photo.mirrored !== wantMirrored;

      if (slotCtx) {
        slotScratch.width = slot.width;
        slotScratch.height = slot.height;
        slotCtx.save();
        slotCtx.clearRect(0, 0, slot.width, slot.height);
        if (needsFlip) {
          slotCtx.translate(slot.width, 0);
          slotCtx.scale(-1, 1);
        }
        slotCtx.drawImage(
          img,
          crop.sx,
          crop.sy,
          crop.sw,
          crop.sh,
          0,
          0,
          slot.width,
          slot.height,
        );
        slotCtx.restore();

        // Apply calibrated LUT / glow / skin-smooth / film grain / vignette
        if (
          studio.filter.preset !== 'original' ||
          studio.filter.glow > 0 ||
          studio.filter.skinSmooth > 0 ||
          studio.filter.grain > 0 ||
          studio.filter.brightness !== 0 ||
          studio.filter.contrast !== 0 ||
          studio.filter.warmth !== 0 ||
          studio.filter.vignette > 0
        ) {
          const imgData = slotCtx.getImageData(0, 0, slot.width, slot.height);
          applyFilterToImageData(imgData, studio.filter, 17 + i * 97);
          slotCtx.putImageData(imgData, 0, 0);
        }

        ctx.drawImage(slotScratch, slot.x, slot.y);
      } else {
        ctx.drawImage(
          img,
          crop.sx,
          crop.sy,
          crop.sw,
          crop.sh,
          slot.x,
          slot.y,
          slot.width,
          slot.height,
        );
      }

      // Per-slot Day-in-a-Life Check-in tag (un-mirrored!)
      if (showPerSlotBadges && photo.checkInSnapshot) {
        const snap = photo.checkInSnapshot;
        const spec = CHECKIN_STATUS_CATALOG[snap.status];
        const tag = `${snap.label} · ${formatCheckInClock(snap.timestamp, false)}`;
        ctx.font = `700 ${Math.max(9, Math.round(12 * actualScale))}px "Be Vietnam Pro", system-ui, sans-serif`;
        const tw = Math.min(slot.width - 14 * actualScale, ctx.measureText(tag).width + 16 * actualScale);
        const th = Math.max(18 * actualScale, 22 * actualScale);
        const tx = slot.x + 8 * actualScale;
        const ty = slot.y + slot.height - th - 8 * actualScale;

        ctx.fillStyle = spec.badgeBgHex;
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, th, 6 * actualScale);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, tx + 8 * actualScale, ty + th / 2 + 0.5, tw - 12 * actualScale);
      }
    } catch {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
    }

    ctx.restore();
  }

  // Reclaim scratch canvas VRAM immediately
  slotScratch.width = 0;
  slotScratch.height = 0;

  // 2.5. Per-Slot Cute Game-Avatar / Sticker Decorative Borders (unclipped so corner charms & ears pop cleanly!)
  if (studio.frame.slotBorderStyle && studio.frame.slotBorderStyle !== 'none') {
    for (const slot of geom.slots) {
      drawSlotBorderDecor(
        ctx,
        slot,
        geom.slotRadius,
        studio.frame.slotBorderStyle,
        studio.frame.slotBorderColor,
      );
    }
  }

  // 3. Optional Custom Transparent PNG Frame / Idol Overlay
  if (studio.frame.customOverlayDataUrl) {
    try {
      const overlayImg = await loadImageCached(studio.frame.customOverlayDataUrl);
      ctx.drawImage(overlayImg, 0, 0, geom.width, geom.height);
    } catch {
      /* Ignore broken custom overlay gracefully */
    }
  }

  // 4. Footer Typography (unless Thermal Receipt check-in style owns the footer)
  const latestTs = selectedPhotos[selectedPhotos.length - 1]?.capturedAt ?? Date.now();
  const receiptOwnsFooter =
    studio.checkIn.enabled && studio.checkIn.stampStyle === 'thermal-receipt';

  if (!receiptOwnsFooter) {
    const f = geom.footerRect;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const caption = studio.frame.caption.trim();
    if (caption) {
      ctx.fillStyle = textColor;
      ctx.font = `700 ${Math.max(12, Math.round(22 * actualScale))}px "Bricolage Grotesque", system-ui, sans-serif`;
      ctx.fillText(caption, f.x + f.width / 2, f.y + f.height * 0.4, f.width - 16 * actualScale);
    }

    const metaParts: string[] = [];
    if (studio.frame.showDateStamp) {
      metaParts.push(formatFooterDate(latestTs, studio.frame.dateStampFormat));
    }
    if (studio.frame.showLogoMark) {
      metaParts.push('HARUKI STUDIO');
    }
    if (metaParts.length > 0) {
      ctx.fillStyle = mutedColor;
      ctx.font = `500 ${Math.max(9, Math.round(13 * actualScale))}px "JetBrains Mono", monospace`;
      ctx.fillText(
        metaParts.join(' · '),
        f.x + f.width / 2,
        f.y + f.height * (caption ? 0.68 : 0.52),
        f.width - 16 * actualScale,
      );
    }
    ctx.restore();
  }

  // 5. Check-in Time-Card Stamp (NEVER mirrored!)
  drawCheckInStamp(
    ctx,
    geom.width,
    geom.footerRect,
    studio.checkIn,
    locale,
    latestTs,
    actualScale,
  );

  // 6. Overlays (Brush strokes, Stickers, Custom Text) strictly sorted by zIndex
  const sortedOverlays = [...studio.overlays].sort((a, b) => a.zIndex - b.zIndex);
  for (const item of sortedOverlays) {
    if (item.kind === 'brush') {
      drawBrushStroke(ctx, item, geom.width, geom.height);
    } else if (item.kind === 'sticker') {
      const def = STICKER_BY_ID[item.stickerId];
      if (!def) continue;
      const stickerSize = Math.max(40, Math.round(geom.width * 0.17));
      ctx.save();
      ctx.globalAlpha = item.opacity;
      ctx.translate(item.xPct * geom.width, item.yPct * geom.height);
      ctx.rotate((item.rotationDeg * Math.PI) / 180);
      ctx.scale(item.scale, item.scale);
      def.render(ctx, stickerSize);
      if (selectedOverlayId === item.id) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = Math.max(2, 2.5 * actualScale) / item.scale;
        ctx.setLineDash([6 / item.scale, 4 / item.scale]);
        const pad = stickerSize * 0.65;
        ctx.strokeRect(-pad, -pad * 0.7, pad * 2, pad * 1.4);
        ctx.setLineDash([]);
      }
      ctx.restore();
    } else if (item.kind === 'text') {
      drawTextOverlay(ctx, item, geom.width, geom.height);
      if (selectedOverlayId === item.id) {
        ctx.save();
        ctx.translate(item.xPct * geom.width, item.yPct * geom.height);
        ctx.rotate((item.rotationDeg * Math.PI) / 180);
        ctx.scale(item.scale, item.scale);
        const fontPx = Math.max(12, Math.round(geom.width * item.fontSizePct));
        const family =
          item.fontFamily === 'display'
            ? '"Bricolage Grotesque", system-ui, sans-serif'
            : item.fontFamily === 'mono'
              ? '"JetBrains Mono", monospace'
              : '"Be Vietnam Pro", system-ui, sans-serif';
        ctx.font = `700 ${fontPx}px ${family}`;
        const measuredW = Math.min(geom.width * 0.78, Math.max(ctx.measureText(item.text).width, fontPx));
        const padX = fontPx * 0.56;
        const padY = fontPx * 0.36;
        const boxW = measuredW + padX * 2;
        const boxH = fontPx * 1.24 + padY * 2;
        const bx =
          item.align === 'center' ? -boxW / 2 : item.align === 'right' ? -boxW + padX * 0.5 : -padX * 0.5;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = Math.max(2, 2.5 * actualScale) / item.scale;
        ctx.setLineDash([6 / item.scale, 4 / item.scale]);
        ctx.strokeRect(bx, -boxH / 2, boxW, boxH);
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  return canvas;
}

/**
 * Generates a 4x6 inch (1200x1800 @ 300 DPI) home-print 2-up sheet.
 * For narrow vertical strips (aspect <= 0.45), places 2 strips side-by-side with a crisp center cut line!
 * For wide cards (2x2, 2x3, Polaroid, 3x3), centers with calibrated archival print margins.
 */
export function composePrintSheet4x6(stripCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const sheetW = 1200;
  const sheetH = 1800;
  const out = document.createElement('canvas');
  out.width = sheetW;
  out.height = sheetH;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas2D unavailable');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheetW, sheetH);

  const aspect = stripCanvas.width / Math.max(1, stripCanvas.height);
  if (aspect <= 0.45) {
    // Side-by-side 2-strip cut sheet (classic 2x6 x 2 = 4x6 photo paper!)
    const halfW = sheetW / 2;
    const scale = Math.min((halfW - 24) / stripCanvas.width, (sheetH - 24) / stripCanvas.height);
    const drawW = Math.round(stripCanvas.width * scale);
    const drawH = Math.round(stripCanvas.height * scale);
    const y = Math.round((sheetH - drawH) / 2);
    const x1 = Math.round((halfW - drawW) / 2);
    const x2 = Math.round(halfW + (halfW - drawW) / 2);

    ctx.drawImage(stripCanvas, x1, y, drawW, drawH);
    ctx.drawImage(stripCanvas, x2, y, drawW, drawH);

    // Subtle dashed center scissor cut guide
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(halfW, 16);
    ctx.lineTo(halfW, sheetH - 16);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const scale = Math.min((sheetW - 48) / stripCanvas.width, (sheetH - 48) / stripCanvas.height);
    const drawW = Math.round(stripCanvas.width * scale);
    const drawH = Math.round(stripCanvas.height * scale);
    const x = Math.round((sheetW - drawW) / 2);
    const y = Math.round((sheetH - drawH) / 2);
    ctx.drawImage(stripCanvas, x, y, drawW, drawH);
  }

  return out;
}

export interface StoryCardOptions {
  studio?: StudioDocument;
  capturedPool?: readonly CapturedPhoto[];
  locale?: Locale;
}

/**
 * Generates a TRUE full-bleed 9:16 (1080x1920) Editorial Magazine Story Poster —
 * NEVER shrinks a narrow strip into lazy empty margins!
 * - Narrow vertical strips (1x4 / 1x3): Dual-column editorial spread (Left: crisp full strip,
 *   Right: Hero Spotlight cover photo + Frosted Studio/Check-In card + Candid accent shot)
 *   over a soft-blurred ambient wash of the user's own photo.
 * - Wider grids (2x2 / 2x3 / 1x1 / 3x3): Full-width editorial centerpiece with masthead & metadata bar.
 */
export async function composeStoryCard9x16(
  stripCanvas: HTMLCanvasElement,
  theme: 'darkroom' | 'lightbox',
  opts: StoryCardOptions = {},
): Promise<HTMLCanvasElement> {
  const storyW = 1080;
  const storyH = 1920;
  const out = document.createElement('canvas');
  out.width = storyW;
  out.height = storyH;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas2D unavailable');

  const isLight = theme === 'lightbox';
  const locale = opts.locale ?? 'vi';
  const selectedIds = opts.studio?.selectedSlotIds ?? [];
  const pool = opts.capturedPool ?? [];
  const pickPhoto = (idx: number): CapturedPhoto | undefined => {
    const id = selectedIds[idx];
    return (id ? pool.find((p) => p.id === id) : undefined) ?? pool[idx] ?? pool[0];
  };

  const photo1 = pickPhoto(0);
  const photo2 = pickPhoto(1) ?? pickPhoto(2) ?? photo1;
  const img1 = photo1 ? await loadImageCached(photo1.dataUrl).catch(() => null) : null;
  const img2 = photo2 ? await loadImageCached(photo2.dataUrl).catch(() => null) : null;

  // 1. Full-bleed atmospheric backdrop derived from user's own photo (softly blurred & tinted — zero dead empty space!)
  const baseGrad = ctx.createLinearGradient(0, 0, storyW, storyH);
  if (isLight) {
    baseGrad.addColorStop(0, '#fff5f0');
    baseGrad.addColorStop(0.5, '#f6efff');
    baseGrad.addColorStop(1, '#fff3dc');
  } else {
    baseGrad.addColorStop(0, '#161121');
    baseGrad.addColorStop(0.5, '#1f162b');
    baseGrad.addColorStop(1, '#121524');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, storyW, storyH);

  if (img1) {
    ctx.save();
    ctx.globalAlpha = isLight ? 0.24 : 0.34;
    if ('filter' in ctx) ctx.filter = 'blur(42px) saturate(1.25)';
    const bgCrop = computeCoverCrop(img1.naturalWidth, img1.naturalHeight, storyW, storyH);
    ctx.drawImage(img1, bgCrop.sx, bgCrop.sy, bgCrop.sw, bgCrop.sh, -40, -40, storyW + 80, storyH + 80);
    ctx.restore();
  }

  // Soft pastel color wash overlay for crisp typography & luxury editorial tone
  const veil = ctx.createLinearGradient(0, 0, 0, storyH);
  if (isLight) {
    veil.addColorStop(0, 'rgba(255, 249, 246, 0.72)');
    veil.addColorStop(0.5, 'rgba(255, 246, 250, 0.56)');
    veil.addColorStop(1, 'rgba(255, 248, 232, 0.78)');
  } else {
    veil.addColorStop(0, 'rgba(20, 17, 27, 0.72)');
    veil.addColorStop(0.5, 'rgba(20, 17, 27, 0.55)');
    veil.addColorStop(1, 'rgba(15, 13, 22, 0.8)');
  }
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, storyW, storyH);

  const inkPrimary = isLight ? '#1e1926' : '#faf7ff';
  const inkMuted = isLight ? '#5c5369' : '#c4bad4';
  const accentCoral = isLight ? '#d81b52' : '#fb7185';
  const glassFill = isLight ? 'rgba(255, 255, 255, 0.86)' : 'rgba(29, 24, 40, 0.82)';
  const glassStroke = isLight ? 'rgba(237, 216, 208, 0.9)' : 'rgba(255, 255, 255, 0.14)';

  // 2. Top Editorial Story Masthead (placed inside IG/TikTok safe top zone)
  const dateText = formatFooterDate(Date.now(), opts.studio?.frame.dateStampFormat ?? 'YYYY.MM.DD');
  ctx.fillStyle = accentCoral;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('XE ÔM PTB · HARUKI STUDIO', 64, 108);

  ctx.fillStyle = inkMuted;
  ctx.textAlign = 'right';
  ctx.fillText(`${dateText} · 300 DPI`, storyW - 64, 108);

  // Hairline editorial divider
  ctx.fillStyle = glassStroke;
  ctx.fillRect(64, 136, storyW - 128, 2);

  const aspect = stripCanvas.width / Math.max(1, stripCanvas.height);
  const isNarrowVertical = aspect < 0.56;

  const drawCoverPhotoCard = (
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
    tiltRad: number,
    label?: string,
  ) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(tiltRad);
    ctx.shadowColor = isLight ? 'rgba(30, 25, 38, 0.16)' : 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 16;

    // White polaroid frame backing
    const pad = 16;
    const bottomExtra = label ? 44 : 16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 20);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(tiltRad);
    const innerW = w - pad * 2;
    const innerH = h - pad - bottomExtra;
    ctx.beginPath();
    ctx.roundRect(-innerW / 2, -h / 2 + pad, innerW, innerH, 12);
    ctx.clip();
    const crop = computeCoverCrop(img.naturalWidth, img.naturalHeight, innerW, innerH);
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -innerW / 2, -h / 2 + pad, innerW, innerH);
    ctx.restore();

    if (label) {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(tiltRad);
      ctx.fillStyle = '#4b5563';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, h / 2 - bottomExtra / 2 - 2);
      ctx.restore();
    }
  };

  if (isNarrowVertical && img1) {
    // === TRUE FULL-FRAME DUAL-COLUMN EDITORIAL MAGAZINE STORY SPREAD ===
    const topY = 176;
    const maxStripH = 1580;
    const maxStripW = 532;
    const sScale = Math.min(maxStripW / stripCanvas.width, maxStripH / stripCanvas.height);
    const drawW = Math.round(stripCanvas.width * sScale);
    const drawH = Math.round(stripCanvas.height * sScale);
    const stripX = 64;
    const stripY = Math.round(topY + (maxStripH - drawH) / 2);

    // Left Column: Crisp Full Strip at true aspect ratio + decorative top studio tape
    ctx.save();
    ctx.shadowColor = isLight ? 'rgba(30, 25, 38, 0.22)' : 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.drawImage(stripCanvas, stripX, stripY, drawW, drawH);
    ctx.restore();

    // Decorative translucent masking tape at top center of strip
    ctx.save();
    ctx.translate(stripX + drawW / 2, stripY + 4);
    ctx.rotate(-0.04);
    ctx.fillStyle = isLight ? 'rgba(216, 27, 82, 0.22)' : 'rgba(251, 113, 133, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-64, -18, 128, 34, 6);
    ctx.fill();
    ctx.restore();

    // Right Column: Balanced Editorial Companion Stack filling full height cleanly!
    const colX = stripX + drawW + 38;
    const colW = storyW - colX - 64;

    // 1) Spotlight Cover Photo Card (#1)
    drawCoverPhotoCard(img1, colX, topY + 24, colW, 560, 0.022, 'BEST CUT · #01');

    // 2) Frosted Studio & Check-In Metadata Card
    const cardY = topY + 622;
    const cardH = 380;
    ctx.save();
    ctx.fillStyle = glassFill;
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(colX, cardY, colW, cardH, 28);
    ctx.fill();
    ctx.stroke();

    const ci = opts.studio?.checkIn;
    const ciSpec = ci ? CHECKIN_STATUS_CATALOG[ci.status] : CHECKIN_STATUS_CATALOG['on-ride'];
    const badgeLabel = ci?.enabled
      ? locale === 'vi'
        ? ciSpec.labelVi
        : ciSpec.labelEn
      : locale === 'vi'
        ? '4-CUT STUDIO'
        : '4-CUT STUDIO';

    // Colored status pill
    ctx.fillStyle = ci?.enabled ? ciSpec.badgeBgHex : accentCoral;
    ctx.beginPath();
    ctx.roundRect(colX + 26, cardY + 28, Math.min(colW - 52, 280), 42, 21);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel.toUpperCase(), colX + 46, cardY + 49, colW - 90);

    // Big editorial headline
    ctx.fillStyle = inkPrimary;
    ctx.font = '700 36px "Bricolage Grotesque", sans-serif';
    const caption = opts.studio?.frame.caption?.trim() || 'HARUKI STUDIO';
    ctx.fillText(caption, colX + 26, cardY + 124, colW - 52);

    // Sub-details: Time, Location, Filter look
    ctx.fillStyle = inkMuted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    const liveTime = formatCheckInClock(Date.now(), false);
    ctx.fillText(`TIME   ${liveTime}`, colX + 26, cardY + 190, colW - 52);
    ctx.fillText(`DATE   ${dateText}`, colX + 26, cardY + 228, colW - 52);
    if (ci?.locationTag) {
      ctx.fillText(`LOC    ${ci.locationTag}`, colX + 26, cardY + 266, colW - 52);
    } else {
      ctx.fillText('LOC    SAIGON 5★', colX + 26, cardY + 266, colW - 52);
    }

    // Mini decorative barcode lines at bottom of editorial card
    ctx.fillStyle = inkPrimary;
    ctx.globalAlpha = 0.72;
    const bars = generateBarcodeBars(`${caption}-${dateText}`);
    const barW = (colW - 52) / Math.max(1, bars.length);
    for (let i = 0; i < bars.length; i++) {
      if (bars[i]) ctx.fillRect(colX + 26 + i * barW, cardY + 308, Math.max(2, barW * 0.7), 38);
    }
    ctx.restore();

    // 3) Candid Second Photo Card (#2)
    if (img2) {
      drawCoverPhotoCard(img2, colX, topY + 1044, colW, 500, -0.025, 'MOMENT · #02');
    }
  } else {
    // === WIDER LAYOUTS (2x2, 2x3, 1x1, 3x3): GENEROUS 90%-WIDTH EDITORIAL STORY ===
    const maxW = storyW - 112;
    const maxH = 1360;
    const scale = Math.min(maxW / stripCanvas.width, maxH / stripCanvas.height);
    const drawW = Math.round(stripCanvas.width * scale);
    const drawH = Math.round(stripCanvas.height * scale);
    const x = Math.round((storyW - drawW) / 2);
    const y = Math.round(190 + (maxH - drawH) / 2);

    ctx.save();
    ctx.shadowColor = isLight ? 'rgba(30, 25, 38, 0.2)' : 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.drawImage(stripCanvas, x, y, drawW, drawH);
    ctx.restore();

    // Bottom Frosted Editorial Card cleanly balancing the 9:16 frame
    const cardY = Math.min(storyH - 270, y + drawH + 44);
    ctx.save();
    ctx.fillStyle = glassFill;
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(64, cardY, storyW - 128, 132, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = inkPrimary;
    ctx.font = '700 32px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.studio?.frame.caption?.trim() || 'XE ÔM PTB · HARUKI STUDIO', 100, cardY + 48);

    ctx.fillStyle = inkMuted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`${dateText} · ${formatCheckInClock(Date.now(), false)} · 300 DPI 4-CUT`, 100, cardY + 92);
    ctx.restore();
  }

  // Clean bottom editorial signature
  ctx.fillStyle = inkMuted;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('XE ÔM PTB · HARUKI STUDIO · XEOMPTB.IO.VN', storyW / 2, storyH - 64);

  return out;
}
