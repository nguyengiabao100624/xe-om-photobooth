import type {
  CropTransform,
  FrameBorderScale,
  LayoutGeometry,
  LayoutId,
  LayoutSlotRect,
  SlotCornerStyle,
  ViewfinderAspect,
} from '@/core/types';

export function getViewfinderAspectRatio(aspect: ViewfinderAspect = '4:3'): number {
  switch (aspect) {
    case '3:4':
      return 3 / 4;
    case '1:1':
      return 1;
    case '16:9':
      return 16 / 9;
    case '4:3':
    default:
      return 4 / 3;
  }
}

export interface LayoutMeta {
  id: LayoutId;
  slotCount: number;
  cols: number;
  rows: number;
  /** Physical print ratio width/height (e.g. 2x6 strip = 1:3, 4x6 grid = 2:3) */
  baseWidth: number;
  baseHeight: number;
  outerPaddingX: number;
  outerPaddingTop: number;
  footerHeight: number;
  gapX: number;
  gapY: number;
  slotRadius: number;
  labelVi: string;
  labelEn: string;
  subtitleVi: string;
  subtitleEn: string;
}

/**
 * Pure 300-DPI geometric definitions for all 7 photobooth layouts.
 * Dimensions are strictly bounded below iOS Safari's ~16.7MP canvas cap
 * (max canvas pixel area here is 1800 * 2400 = 4.32MP, leaving huge safety margin).
 */
export const LAYOUT_CATALOG: Record<LayoutId, LayoutMeta> = {
  'strip-1x4': {
    id: 'strip-1x4',
    slotCount: 4,
    cols: 1,
    rows: 4,
    baseWidth: 600,
    baseHeight: 1800,
    outerPaddingX: 38,
    outerPaddingTop: 42,
    footerHeight: 168,
    gapX: 0,
    gapY: 22,
    slotRadius: 8,
    labelVi: 'Dải 4 tấm cổ điển',
    labelEn: 'Classic 4-Cut Strip',
    subtitleVi: '1×4 · Chuẩn Life4Cut 2×6"',
    subtitleEn: '1×4 · Classic 2×6" strip',
  },
  'grid-2x2': {
    id: 'grid-2x2',
    slotCount: 4,
    cols: 2,
    rows: 2,
    baseWidth: 1200,
    baseHeight: 1800,
    outerPaddingX: 54,
    outerPaddingTop: 54,
    footerHeight: 196,
    gapX: 28,
    gapY: 28,
    slotRadius: 10,
    labelVi: 'Khung lưới 2×2',
    labelEn: 'Editorial 2×2 Grid',
    subtitleVi: '4 tấm · Khổ 4×6" Photoism',
    subtitleEn: '4 shots · 4×6" print card',
  },
  'strip-1x3': {
    id: 'strip-1x3',
    slotCount: 3,
    cols: 1,
    rows: 3,
    baseWidth: 640,
    baseHeight: 1760,
    outerPaddingX: 40,
    outerPaddingTop: 44,
    footerHeight: 176,
    gapX: 0,
    gapY: 26,
    slotRadius: 8,
    labelVi: 'Dải 3 tấm điện ảnh',
    labelEn: 'Cinema 3-Cut Strip',
    subtitleVi: '1×3 · Ô rộng khoe biểu cảm',
    subtitleEn: '1×3 · Wide cinema frames',
  },
  'grid-2x3': {
    id: 'grid-2x3',
    slotCount: 6,
    cols: 2,
    rows: 3,
    baseWidth: 1200,
    baseHeight: 1800,
    outerPaddingX: 50,
    outerPaddingTop: 48,
    footerHeight: 176,
    gapX: 24,
    gapY: 22,
    slotRadius: 8,
    labelVi: 'Cuộn phim 6 tấm',
    labelEn: '6-Cut Film Grid',
    subtitleVi: '2×3 · Khổ 4×6" Harufilm',
    subtitleEn: '2×3 · 4×6" 6-cut sheet',
  },
  'duo-1x2': {
    id: 'duo-1x2',
    slotCount: 2,
    cols: 1,
    rows: 2,
    baseWidth: 900,
    baseHeight: 1350,
    outerPaddingX: 52,
    outerPaddingTop: 52,
    footerHeight: 164,
    gapX: 0,
    gapY: 28,
    slotRadius: 10,
    labelVi: 'Khung đôi 2 tấm',
    labelEn: 'Duo 2-Cut Card',
    subtitleVi: '1×2 · Nhanh gọn, sắc nét',
    subtitleEn: '1×2 · Crisp double frame',
  },
  'polaroid-1x1': {
    id: 'polaroid-1x1',
    slotCount: 1,
    cols: 1,
    rows: 1,
    baseWidth: 1080,
    baseHeight: 1320,
    outerPaddingX: 64,
    outerPaddingTop: 64,
    footerHeight: 248,
    gapX: 0,
    gapY: 0,
    slotRadius: 6,
    labelVi: 'Polaroid đơn',
    labelEn: 'Single Polaroid',
    subtitleVi: '1×1 · Khung vuông hoài cổ',
    subtitleEn: '1×1 · Archival instant frame',
  },
  'sheet-3x3': {
    id: 'sheet-3x3',
    slotCount: 9,
    cols: 3,
    rows: 3,
    baseWidth: 1350,
    baseHeight: 1650,
    outerPaddingX: 48,
    outerPaddingTop: 48,
    footerHeight: 168,
    gapX: 18,
    gapY: 18,
    slotRadius: 6,
    labelVi: 'Contact Sheet 3×3',
    labelEn: '3×3 Contact Sheet',
    subtitleVi: '9 tấm · Phong cách tạp chí',
    subtitleEn: '9 shots · Editorial grid',
  },
};

export const ALL_LAYOUT_IDS: LayoutId[] = [
  'strip-1x4',
  'grid-2x2',
  'strip-1x3',
  'grid-2x3',
  'duo-1x2',
  'polaroid-1x1',
  'sheet-3x3',
];

/** Maximum safe pixel area to stay safely under Safari iOS 16.7MP limit */
export const MAX_SAFE_CANVAS_PIXELS = 12_000_000;

export function solveLayoutGeometry(
  layoutId: LayoutId,
  scale = 1,
  options?: {
    borderScale?: FrameBorderScale;
    slotCornerStyle?: SlotCornerStyle;
    slotAspect?: ViewfinderAspect;
  },
): LayoutGeometry {
  const meta = LAYOUT_CATALOG[layoutId];
  const rawScale = Number.isFinite(scale) && scale > 0 ? scale : 1;

  const borderFactor =
    options?.borderScale === 'thin'
      ? 0.62
      : options?.borderScale === 'thick'
        ? 1.44
        : options?.borderScale === 'extra-thick'
          ? 1.78
          : 1.0;

  // Compute unscaled target dimensions first (honoring exact slotAspect like 3:4 portrait when specified!)
  const baseOuterX = Math.max(4, Math.round(meta.outerPaddingX * borderFactor));
  const baseOuterTop = Math.max(4, Math.round(meta.outerPaddingTop * borderFactor));
  const baseGapX = Math.round(meta.gapX * borderFactor);
  const baseGapY = Math.round(meta.gapY * borderFactor);
  const baseUsableW = Math.max(1, meta.baseWidth - baseOuterX * 2 - baseGapX * (meta.cols - 1));
  const baseSlotW = Math.floor(baseUsableW / meta.cols);

  const effectiveBaseHeight = options?.slotAspect
    ? (() => {
        const targetRatio = getViewfinderAspectRatio(options.slotAspect);
        const exactSlotH = Math.max(24, Math.round(baseSlotW / targetRatio));
        return (
          baseOuterTop +
          exactSlotH * meta.rows +
          baseGapY * (meta.rows - 1) +
          meta.footerHeight
        );
      })()
    : meta.baseHeight;

  // Clamp scale so pixel area never exceeds MAX_SAFE_CANVAS_PIXELS
  const baseArea = meta.baseWidth * effectiveBaseHeight;
  const maxAllowedScale = Math.sqrt(MAX_SAFE_CANVAS_PIXELS / Math.max(1, baseArea));
  const safeScale = Math.min(rawScale, maxAllowedScale);

  const width = Math.max(16, Math.round(meta.baseWidth * safeScale));
  const outerPaddingX = Math.max(4, Math.round(meta.outerPaddingX * borderFactor * safeScale));
  const outerPaddingTop = Math.max(4, Math.round(meta.outerPaddingTop * borderFactor * safeScale));
  const footerHeight = Math.round(meta.footerHeight * safeScale);
  const gapX = Math.round(meta.gapX * borderFactor * safeScale);
  const gapY = Math.round(meta.gapY * borderFactor * safeScale);

  const usableWidth = Math.max(1, width - outerPaddingX * 2 - gapX * (meta.cols - 1));
  const slotW = Math.floor(usableWidth / meta.cols);

  let slotH: number;
  let height: number;
  if (options?.slotAspect) {
    const targetRatio = getViewfinderAspectRatio(options.slotAspect);
    slotH = Math.max(16, Math.round(slotW / targetRatio));
    height = outerPaddingTop + slotH * meta.rows + gapY * (meta.rows - 1) + footerHeight;
  } else {
    height = Math.max(16, Math.round(meta.baseHeight * safeScale));
    const usableHeight = Math.max(
      1,
      height - outerPaddingTop - footerHeight - gapY * (meta.rows - 1),
    );
    slotH = Math.floor(usableHeight / meta.rows);
  }

  const baseRadius =
    options?.slotCornerStyle === 'sharp'
      ? 0
      : options?.slotCornerStyle === 'rounded'
        ? 22
        : options?.slotCornerStyle === 'pill'
          ? 38
          : meta.slotRadius;
  const maxSafeRadius = Math.floor(Math.min(slotW, slotH) * 0.3);
  const slotRadius = Math.min(maxSafeRadius, Math.round(baseRadius * safeScale));

  const slots: LayoutSlotRect[] = [];
  for (let r = 0; r < meta.rows; r++) {
    for (let c = 0; c < meta.cols; c++) {
      const index = r * meta.cols + c;
      const x = outerPaddingX + c * (slotW + gapX);
      const y = outerPaddingTop + r * (slotH + gapY);
      slots.push({
        index,
        x,
        y,
        width: slotW,
        height: slotH,
        aspectRatio: slotW / Math.max(1, slotH),
      });
    }
  }

  return {
    id: layoutId,
    slotCount: meta.slotCount,
    cols: meta.cols,
    rows: meta.rows,
    width,
    height,
    aspectRatio: width / height,
    outerPaddingX,
    outerPaddingTop,
    footerHeight,
    gapX,
    gapY,
    slotRadius,
    slots,
    footerRect: {
      x: outerPaddingX,
      y: height - footerHeight,
      width: Math.max(1, width - outerPaddingX * 2),
      height: footerHeight,
    },
  };
}

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Pure aspect-preserving cover crop solver.
 * Guarantees:
 * - Zero aspect distortion (sw/sh == dstW/dstH within 1px rounding)
 * - Source crop rect is strictly inside [0, srcW] x [0, srcH] (no blank bars)
 * - Safe against NaN, Infinity, 0-sized images, extreme aspect ratios (160x120 to 21:9)
 */
export function computeCoverCrop(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
  crop: CropTransform = { offsetX: 0, offsetY: 0, zoom: 1 },
): CoverCropRect {
  const sw0 = Math.max(1, Number.isFinite(srcWidth) ? srcWidth : 1);
  const sh0 = Math.max(1, Number.isFinite(srcHeight) ? srcHeight : 1);
  const dw0 = Math.max(1, Number.isFinite(dstWidth) ? dstWidth : 1);
  const dh0 = Math.max(1, Number.isFinite(dstHeight) ? dstHeight : 1);

  const zoom = clamp(Number.isFinite(crop.zoom) ? crop.zoom : 1, 1, 3);
  const offsetX = clamp(Number.isFinite(crop.offsetX) ? crop.offsetX : 0, -0.5, 0.5);
  const offsetY = clamp(Number.isFinite(crop.offsetY) ? crop.offsetY : 0, -0.5, 0.5);

  const srcAspect = sw0 / sh0;
  const dstAspect = dw0 / dh0;

  let baseW: number;
  let baseH: number;
  if (srcAspect > dstAspect) {
    // Source is wider than destination -> trim left/right
    baseH = sh0;
    baseW = sh0 * dstAspect;
  } else {
    // Source is taller than destination -> trim top/bottom
    baseW = sw0;
    baseH = sw0 / dstAspect;
  }

  const cropW = Math.min(sw0, Math.max(1, baseW / zoom));
  const cropH = Math.min(sh0, Math.max(1, baseH / zoom));

  const maxShiftX = Math.max(0, sw0 - cropW);
  const maxShiftY = Math.max(0, sh0 - cropH);

  // offsetX = 0 => centered; -0.5 => left edge; +0.5 => right edge
  const sx = clamp((0.5 + offsetX) * maxShiftX, 0, maxShiftX);
  const sy = clamp((0.5 + offsetY) * maxShiftY, 0, maxShiftY);

  return { sx, sy, sw: cropW, sh: cropH };
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

export function normalizeDegrees(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Object.is(d, -0)) d = 0;
  return d;
}

export function getTargetShotCount(
  layoutId: LayoutId,
  captureMode: 'exact' | 'pick-best',
  pickBestExtraShots: 2 | 4 = 2,
): number {
  const slotCount = LAYOUT_CATALOG[layoutId].slotCount;
  if (captureMode === 'pick-best') {
    const extra = pickBestExtraShots === 4 ? 4 : slotCount <= 2 ? 2 : slotCount === 9 ? 3 : 2;
    // Shoot extra frames so user can pick the best ones (capped at 12 for UX & memory)
    return Math.min(12, slotCount + extra);
  }
  return slotCount;
}
