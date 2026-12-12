import QRCode from 'qrcode';
import type { Locale } from '@/core/types';

export type DecalTemplateId =
  | 'minimal-white'
  | 'hivis-street'
  | 'saigon-poster'
  | 'gold-racing'
  | 'night-cyan';

export type DecalSizePresetId =
  | 'a6-portrait'
  | 'a5-portrait'
  | 'a4-portrait'
  | 'square-15'
  | 'landscape-18x12'
  | 'custom';

export type DecalLayoutPresetId =
  | 'classic-center'
  | 'full-guide'
  | 'qr-top'
  | 'compact-qr-big'
  | 'split-horizontal';

export type DecalEdgePattern =
  | 'none'
  | 'taxi-checker'
  | 'dashed-ticket'
  | 'corner-brackets'
  | 'double-frame';

export type DecalElementId =
  | 'badge'
  | 'headline'
  | 'subline'
  | 'qr'
  | 'steps'
  | 'featureStrip'
  | 'domainPill'
  | 'footerNote';

export type DecalTextAlign = 'left' | 'center' | 'right';

export interface DecalStepItem {
  id: string;
  num: string;
  label: string;
}

export interface DecalSizePresetSpec {
  id: DecalSizePresetId;
  labelVi: string;
  labelEn: string;
  widthCm: number;
  heightCm: number;
  pxWidth: number;
  pxHeight: number;
  recommendedLayout: DecalLayoutPresetId;
}

export const DECAL_SIZE_PRESETS: readonly DecalSizePresetSpec[] = [
  {
    id: 'a6-portrait',
    labelVi: 'A6 Nhỏ (10.5×14.8cm)',
    labelEn: 'A6 Compact (10.5×14.8cm)',
    widthCm: 10.5,
    heightCm: 14.8,
    pxWidth: 1240,
    pxHeight: 1748,
    recommendedLayout: 'classic-center',
  },
  {
    id: 'a5-portrait',
    labelVi: 'A5 Chuẩn (14.8×21cm)',
    labelEn: 'A5 Standard (14.8×21cm)',
    widthCm: 14.8,
    heightCm: 21.0,
    pxWidth: 1480,
    pxHeight: 2100,
    recommendedLayout: 'classic-center',
  },
  {
    id: 'a4-portrait',
    labelVi: 'A4 Lớn (21×29.7cm)',
    labelEn: 'A4 Large (21×29.7cm)',
    widthCm: 21.0,
    heightCm: 29.7,
    pxWidth: 1754,
    pxHeight: 2480,
    recommendedLayout: 'full-guide',
  },
  {
    id: 'square-15',
    labelVi: 'Vuông (15×15cm)',
    labelEn: 'Square (15×15cm)',
    widthCm: 15.0,
    heightCm: 15.0,
    pxWidth: 1600,
    pxHeight: 1600,
    recommendedLayout: 'compact-qr-big',
  },
  {
    id: 'landscape-18x12',
    labelVi: 'Ngang (18×12cm)',
    labelEn: 'Landscape (18×12cm)',
    widthCm: 18.0,
    heightCm: 12.0,
    pxWidth: 2100,
    pxHeight: 1400,
    recommendedLayout: 'split-horizontal',
  },
  {
    id: 'custom',
    labelVi: 'Tự nhập (cm)',
    labelEn: 'Custom (cm)',
    widthCm: 14.8,
    heightCm: 21.0,
    pxWidth: 1480,
    pxHeight: 2100,
    recommendedLayout: 'classic-center',
  },
];

export interface DecalLayoutPresetMeta {
  id: DecalLayoutPresetId;
  labelVi: string;
  labelEn: string;
}

export const DECAL_LAYOUT_PRESETS: readonly DecalLayoutPresetMeta[] = [
  { id: 'classic-center', labelVi: 'Gọn uy tín (Chữ to · QR lớn)', labelEn: 'Clean Trust (Big QR)' },
  { id: 'full-guide', labelVi: 'Đầy đủ 3 bước 01·02·03 (Như bản cũ)', labelEn: 'Full 3-Step Guide' },
  { id: 'qr-top', labelVi: 'QR trên · Chữ & Link dưới', labelEn: 'Top QR · Bottom Text' },
  { id: 'compact-qr-big', labelVi: 'Siêu tối giản · QR cỡ đại', labelEn: 'Minimal Max QR' },
  { id: 'split-horizontal', labelVi: 'Chia 2 cột Ngang (QR trái · Chữ phải)', labelEn: 'Split Horizontal' },
];

export const DECAL_EDGE_PATTERNS: ReadonlyArray<{
  id: DecalEdgePattern;
  labelVi: string;
  labelEn: string;
}> = [
  { id: 'none', labelVi: 'Viền trơn gọn', labelEn: 'Clean Border' },
  { id: 'taxi-checker', labelVi: 'Caro Xe Ôm', labelEn: 'Taxi Checker' },
  { id: 'dashed-ticket', labelVi: 'Nét đứt Vé xe', labelEn: 'Dashed Ticket' },
  { id: 'corner-brackets', labelVi: '4 Góc Camera', labelEn: 'Camera Corners' },
  { id: 'double-frame', labelVi: 'Viền đôi Studio', labelEn: 'Double Frame' },
];

export interface DecalElementConfig {
  visible: boolean;
  /** Center X position in [0.05 .. 0.95] */
  xPct: number;
  /** Center Y position in [0.04 .. 0.96] */
  yPct: number;
  /** Size multiplier: for text/steps [0.45 .. 2.2], for QR [0.30 .. 0.84] fraction of min(width, height) */
  scale: number;
  align: DecalTextAlign;
}

export type DecalElementsMap = Record<DecalElementId, DecalElementConfig>;

export interface DecalExtraTextItem {
  id: string;
  text: string;
  xPct: number;
  yPct: number;
  scale: number;
  color: string;
  bgColor: string | null;
  align: DecalTextAlign;
}

export interface DecalColorConfig {
  bgPrimary: string;
  bgSecondary: string;
  accent: string;
  accentInk: string;
  trustBg: string;
  trustInk: string;
  ink: string;
  subInk: string;
  cardBg: string;
  qrDark: string;
  domainBg: string;
  domainInk: string;
  borderColor: string;
}

export interface DecalTemplateSpec extends DecalColorConfig {
  id: DecalTemplateId;
  labelVi: string;
  labelEn: string;
  isDark: boolean;
}

export const DECAL_QUICK_SWATCHES: readonly string[] = [
  '#ffffff',
  '#faf9f6',
  '#f0fdf4',
  '#fefce8',
  '#fff1f2',
  '#eff6ff',
  '#0f172a',
  '#18181b',
  '#059669',
  '#047857',
  '#e11d48',
  '#2563eb',
  '#f59e0b',
  '#7c3aed',
];

export const DECAL_TEMPLATES: readonly DecalTemplateSpec[] = [
  {
    id: 'minimal-white',
    labelVi: 'Trắng Uy Tín',
    labelEn: 'Clean Trust White',
    isDark: false,
    bgPrimary: '#ffffff',
    bgSecondary: '#f8fafc',
    accent: '#059669',
    accentInk: '#ffffff',
    trustBg: '#059669',
    trustInk: '#ffffff',
    ink: '#0f172a',
    subInk: '#334155',
    cardBg: '#ffffff',
    qrDark: '#0f172a',
    domainBg: '#0f172a',
    domainInk: '#ffffff',
    borderColor: '#cbd5e1',
  },
  {
    id: 'hivis-street',
    labelVi: 'Xanh Ngọc Sáng',
    labelEn: 'Fresh Emerald',
    isDark: false,
    bgPrimary: '#f0fdf4',
    bgSecondary: '#dcfce7',
    accent: '#047857',
    accentInk: '#ffffff',
    trustBg: '#047857',
    trustInk: '#ffffff',
    ink: '#052e16',
    subInk: '#166534',
    cardBg: '#ffffff',
    qrDark: '#052e16',
    domainBg: '#052e16',
    domainInk: '#ffffff',
    borderColor: '#86efac',
  },
  {
    id: 'saigon-poster',
    labelVi: 'Kem Studio Hàn',
    labelEn: 'Seoul Cream',
    isDark: false,
    bgPrimary: '#fffbf7',
    bgSecondary: '#fef2f2',
    accent: '#e11d48',
    accentInk: '#ffffff',
    trustBg: '#059669',
    trustInk: '#ffffff',
    ink: '#18181b',
    subInk: '#52525b',
    cardBg: '#ffffff',
    qrDark: '#18181b',
    domainBg: '#18181b',
    domainInk: '#ffffff',
    borderColor: '#fecdd3',
  },
  {
    id: 'gold-racing',
    labelVi: 'Vàng Nổi Bật',
    labelEn: 'Bright Amber',
    isDark: false,
    bgPrimary: '#fefce8',
    bgSecondary: '#fef08a',
    accent: '#0f172a',
    accentInk: '#ffffff',
    trustBg: '#059669',
    trustInk: '#ffffff',
    ink: '#0f172a',
    subInk: '#334155',
    cardBg: '#ffffff',
    qrDark: '#0f172a',
    domainBg: '#0f172a',
    domainInk: '#ffffff',
    borderColor: '#facc15',
  },
  {
    id: 'night-cyan',
    labelVi: 'Phản Quang Đêm',
    labelEn: 'Night Clean',
    isDark: true,
    bgPrimary: '#0f172a',
    bgSecondary: '#1e293b',
    accent: '#facc15',
    accentInk: '#0f172a',
    trustBg: '#facc15',
    trustInk: '#0f172a',
    ink: '#ffffff',
    subInk: '#cbd5e1',
    cardBg: '#ffffff',
    qrDark: '#0f172a',
    domainBg: '#1e293b',
    domainInk: '#ffffff',
    borderColor: '#facc15',
  },
];

export const DECAL_ELEMENT_LABELS: Record<DecalElementId, { vi: string; en: string }> = {
  badge: { vi: 'Nhãn trên cùng', en: 'Top Badge' },
  headline: { vi: 'Tiêu đề lớn', en: 'Headline' },
  subline: { vi: 'Dòng mô tả', en: 'Subtitle' },
  qr: { vi: 'Mã QR', en: 'QR Code' },
  steps: { vi: 'Các bước 01·02·03', en: 'Guide Steps' },
  featureStrip: { vi: 'Dải tính năng', en: 'Feature Strip' },
  domainPill: { vi: 'Khung tên miền', en: 'Domain Pill' },
  footerNote: { vi: 'Dòng cam kết cuối', en: 'Footer Note' },
};

export function getDefaultDecalSteps(locale: Locale): DecalStepItem[] {
  return locale === 'vi'
    ? [
        { id: 'step-1', num: '01', label: 'MỞ CAMERA / ZALO' },
        { id: 'step-2', num: '02', label: 'QUÉT MÃ QR NÀY' },
        { id: 'step-3', num: '03', label: 'CHỤP & CHẤM CÔNG' },
      ]
    : [
        { id: 'step-1', num: '01', label: 'OPEN CAMERA' },
        { id: 'step-2', num: '02', label: 'SCAN THIS QR' },
        { id: 'step-3', num: '03', label: 'SHOOT & SAVE' },
      ];
}

export function getTemplateColors(templateId: DecalTemplateId): DecalColorConfig {
  const tpl = DECAL_TEMPLATES.find((t) => t.id === templateId) ?? DECAL_TEMPLATES[0]!;
  return {
    bgPrimary: tpl.bgPrimary,
    bgSecondary: tpl.bgSecondary,
    accent: tpl.accent,
    accentInk: tpl.accentInk,
    trustBg: tpl.trustBg,
    trustInk: tpl.trustInk,
    ink: tpl.ink,
    subInk: tpl.subInk,
    cardBg: tpl.cardBg,
    qrDark: tpl.qrDark,
    domainBg: tpl.domainBg,
    domainInk: tpl.domainInk,
    borderColor: tpl.borderColor,
  };
}

export function buildDecalElementsForLayout(layout: DecalLayoutPresetId): DecalElementsMap {
  switch (layout) {
    case 'full-guide':
      return {
        badge: { visible: true, xPct: 0.5, yPct: 0.08, scale: 0.92, align: 'center' },
        headline: { visible: true, xPct: 0.5, yPct: 0.145, scale: 0.96, align: 'center' },
        subline: { visible: true, xPct: 0.5, yPct: 0.195, scale: 0.9, align: 'center' },
        qr: { visible: true, xPct: 0.5, yPct: 0.445, scale: 0.62, align: 'center' },
        steps: { visible: true, xPct: 0.5, yPct: 0.725, scale: 1.0, align: 'center' },
        featureStrip: { visible: true, xPct: 0.5, yPct: 0.805, scale: 1.0, align: 'center' },
        domainPill: { visible: true, xPct: 0.5, yPct: 0.87, scale: 0.9, align: 'center' },
        footerNote: { visible: true, xPct: 0.5, yPct: 0.935, scale: 0.82, align: 'center' },
      };
    case 'qr-top':
      return {
        badge: { visible: true, xPct: 0.5, yPct: 0.075, scale: 0.96, align: 'center' },
        qr: { visible: true, xPct: 0.5, yPct: 0.365, scale: 0.64, align: 'center' },
        headline: { visible: true, xPct: 0.5, yPct: 0.645, scale: 0.96, align: 'center' },
        subline: { visible: true, xPct: 0.5, yPct: 0.705, scale: 0.94, align: 'center' },
        steps: { visible: true, xPct: 0.5, yPct: 0.785, scale: 0.95, align: 'center' },
        featureStrip: { visible: false, xPct: 0.5, yPct: 0.84, scale: 0.92, align: 'center' },
        domainPill: { visible: true, xPct: 0.5, yPct: 0.885, scale: 0.95, align: 'center' },
        footerNote: { visible: false, xPct: 0.5, yPct: 0.945, scale: 0.82, align: 'center' },
      };
    case 'compact-qr-big':
      return {
        badge: { visible: true, xPct: 0.5, yPct: 0.075, scale: 0.95, align: 'center' },
        headline: { visible: true, xPct: 0.5, yPct: 0.16, scale: 0.92, align: 'center' },
        subline: { visible: false, xPct: 0.5, yPct: 0.215, scale: 0.9, align: 'center' },
        qr: { visible: true, xPct: 0.5, yPct: 0.51, scale: 0.78, align: 'center' },
        steps: { visible: false, xPct: 0.5, yPct: 0.74, scale: 0.9, align: 'center' },
        featureStrip: { visible: false, xPct: 0.5, yPct: 0.81, scale: 0.9, align: 'center' },
        domainPill: { visible: true, xPct: 0.5, yPct: 0.905, scale: 1.0, align: 'center' },
        footerNote: { visible: false, xPct: 0.5, yPct: 0.95, scale: 0.82, align: 'center' },
      };
    case 'split-horizontal':
      return {
        qr: { visible: true, xPct: 0.28, yPct: 0.5, scale: 0.74, align: 'center' },
        badge: { visible: true, xPct: 0.73, yPct: 0.16, scale: 0.82, align: 'center' },
        headline: { visible: true, xPct: 0.73, yPct: 0.31, scale: 0.9, align: 'center' },
        subline: { visible: true, xPct: 0.73, yPct: 0.42, scale: 0.88, align: 'center' },
        steps: { visible: true, xPct: 0.73, yPct: 0.59, scale: 0.76, align: 'center' },
        featureStrip: { visible: false, xPct: 0.73, yPct: 0.71, scale: 0.78, align: 'center' },
        domainPill: { visible: true, xPct: 0.73, yPct: 0.79, scale: 0.78, align: 'center' },
        footerNote: { visible: true, xPct: 0.73, yPct: 0.9, scale: 0.75, align: 'center' },
      };
    case 'classic-center':
    default:
      return {
        badge: { visible: true, xPct: 0.5, yPct: 0.08, scale: 1.0, align: 'center' },
        headline: { visible: true, xPct: 0.5, yPct: 0.155, scale: 1.0, align: 'center' },
        subline: { visible: true, xPct: 0.5, yPct: 0.21, scale: 1.0, align: 'center' },
        qr: { visible: true, xPct: 0.5, yPct: 0.495, scale: 0.69, align: 'center' },
        steps: { visible: false, xPct: 0.5, yPct: 0.725, scale: 0.96, align: 'center' },
        featureStrip: { visible: false, xPct: 0.5, yPct: 0.8, scale: 0.96, align: 'center' },
        footerNote: { visible: true, xPct: 0.5, yPct: 0.795, scale: 0.95, align: 'center' },
        domainPill: { visible: true, xPct: 0.5, yPct: 0.885, scale: 1.0, align: 'center' },
      };
  }
}

export function resolveDecalPixelSize(
  sizePreset: DecalSizePresetId = 'a5-portrait',
  customWidthCm = 14.8,
  customHeightCm = 21.0,
): { width: number; height: number; widthCm: number; heightCm: number } {
  if (sizePreset !== 'custom') {
    const found = DECAL_SIZE_PRESETS.find((s) => s.id === sizePreset) ?? DECAL_SIZE_PRESETS[1]!;
    return {
      width: found.pxWidth,
      height: found.pxHeight,
      widthCm: found.widthCm,
      heightCm: found.heightCm,
    };
  }

  const safeWcm = Math.min(40, Math.max(6, Number.isFinite(customWidthCm) ? customWidthCm : 14.8));
  const safeHcm = Math.min(40, Math.max(6, Number.isFinite(customHeightCm) ? customHeightCm : 21.0));
  const rawW = Math.round(safeWcm * 118.11);
  const rawH = Math.round(safeHcm * 118.11);
  const area = rawW * rawH;
  const maxArea = 4_500_000;
  const factor = area > maxArea ? Math.sqrt(maxArea / area) : 1;
  return {
    width: Math.max(600, Math.round(rawW * factor)),
    height: Math.max(600, Math.round(rawH * factor)),
    widthCm: Math.round(safeWcm * 10) / 10,
    heightCm: Math.round(safeHcm * 10) / 10,
  };
}

export interface DriverDecalOptions {
  targetUrl: string;
  headline: string;
  subline: string;
  driverTag: string;
  locale: Locale;
  templateId?: DecalTemplateId;
  footerNote?: string;
  featureStripText?: string;
  steps?: readonly DecalStepItem[];
  domainLabel?: string;
  qrEmblemText?: string;
  showQrEmblem?: boolean;
  sizePreset?: DecalSizePresetId;
  customWidthCm?: number;
  customHeightCm?: number;
  layoutPreset?: DecalLayoutPresetId;
  edgePattern?: DecalEdgePattern;
  elements?: Partial<DecalElementsMap>;
  colors?: Partial<DecalColorConfig>;
  borderWidth?: number;
  borderRadius?: number;
  qrBorderRadius?: number;
  extraTexts?: readonly DecalExtraTextItem[];
}

const qrBitmapCache = new Map<string, HTMLCanvasElement>();

async function getCachedQrCanvas(
  safeUrl: string,
  sizePx: number,
  qrDark: string,
  qrLight: string,
): Promise<HTMLCanvasElement> {
  const bucketSize = Math.max(180, Math.round(sizePx / 24) * 24);
  const key = `${safeUrl}|${bucketSize}|${qrDark}|${qrLight}`;
  const hit = qrBitmapCache.get(key);
  if (hit && hit.width > 0) return hit;

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, safeUrl, {
    width: bucketSize,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: qrDark, light: qrLight },
  });
  if (qrBitmapCache.size > 16) {
    const oldest = qrBitmapCache.keys().next().value;
    if (oldest) {
      const oldC = qrBitmapCache.get(oldest);
      if (oldC) {
        oldC.width = 0;
        oldC.height = 0;
      }
      qrBitmapCache.delete(oldest);
    }
  }
  qrBitmapCache.set(key, qrCanvas);
  return qrCanvas;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = toLin(parseInt(clean.slice(0, 2), 16) / 255);
  const g = toLin(parseInt(clean.slice(2, 4), 16) / 255);
  const b = toLin(parseInt(clean.slice(4, 6), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeHexContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Generates a print-shop-grade 300-DPI Driver Back-Decal QR Poster with FULL modular customization:
 * size presets + custom cm, 5 layouts, 5 edge patterns, 8 toggleable/movable/resizable blocks
 * (including classic 01·02·03 steps & feature strip), unlimited custom colors & unlimited free texts.
 */
export async function generateDriverDecalCanvas(
  opts: DriverDecalOptions,
): Promise<HTMLCanvasElement> {
  const { width, height } = resolveDecalPixelSize(
    opts.sizePreset ?? 'a5-portrait',
    opts.customWidthCm,
    opts.customHeightCm,
  );
  const tplId = opts.templateId ?? 'minimal-white';
  const tpl = DECAL_TEMPLATES.find((t) => t.id === tplId) ?? DECAL_TEMPLATES[0]!;
  const colors: DecalColorConfig = {
    ...getTemplateColors(tpl.id),
    ...(opts.colors ?? {}),
  };

  const baseElements = buildDecalElementsForLayout(opts.layoutPreset ?? 'classic-center');
  const elements: DecalElementsMap = {
    badge: { ...baseElements.badge, ...(opts.elements?.badge ?? {}) },
    headline: { ...baseElements.headline, ...(opts.elements?.headline ?? {}) },
    subline: { ...baseElements.subline, ...(opts.elements?.subline ?? {}) },
    qr: { ...baseElements.qr, ...(opts.elements?.qr ?? {}) },
    steps: { ...baseElements.steps, ...(opts.elements?.steps ?? {}) },
    featureStrip: { ...baseElements.featureStrip, ...(opts.elements?.featureStrip ?? {}) },
    domainPill: { ...baseElements.domainPill, ...(opts.elements?.domainPill ?? {}) },
    footerNote: { ...baseElements.footerNote, ...(opts.elements?.footerNote ?? {}) },
  };

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas2D unavailable');

  const u = Math.min(width, height) / 1480;
  const isSplit = opts.layoutPreset === 'split-horizontal' && width > height * 1.1;
  const textMaxW = isSplit ? width * 0.45 : width * 0.88;
  const isDarkBg = getRelativeLuminance(colors.bgPrimary) < 0.35;

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, colors.bgPrimary);
  grad.addColorStop(1, colors.bgSecondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Customizable Outer Border & Optional Edge Pattern
  const edgePattern = opts.edgePattern ?? 'none';
  const borderWidth = clamp(opts.borderWidth ?? 10, 0, 32) * u;
  const borderRadius = clamp(opts.borderRadius ?? 56, 0, 140) * u;

  if (edgePattern === 'taxi-checker') {
    const cell = Math.max(22, Math.round(32 * u));
    for (let row = 0; row < 2; row++) {
      for (let x = 0; x < width; x += cell) {
        const isEven = (Math.floor(x / cell) + row) % 2 === 0;
        ctx.fillStyle = isEven ? colors.accent : '#09090b';
        ctx.fillRect(x, row * cell, cell, cell);
        ctx.fillRect(x, height - (row + 1) * cell, cell, cell);
      }
    }
  }

  if (borderWidth > 0.5) {
    const inset = edgePattern === 'taxi-checker' ? Math.round(78 * u) : Math.round(38 * u);
    ctx.save();
    ctx.strokeStyle = colors.borderColor;
    ctx.lineWidth = borderWidth;
    if (edgePattern === 'dashed-ticket') {
      ctx.setLineDash([28 * u, 18 * u]);
    }
    ctx.beginPath();
    ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, borderRadius);
    ctx.stroke();

    if (edgePattern === 'double-frame') {
      ctx.lineWidth = Math.max(3, borderWidth * 0.5);
      const inner = inset + Math.round(22 * u);
      ctx.beginPath();
      ctx.roundRect(inner, inner, width - inner * 2, height - inner * 2, Math.max(0, borderRadius - 14 * u));
      ctx.stroke();
    }
    ctx.restore();
  }

  if (edgePattern === 'corner-brackets') {
    const ins = Math.round(52 * u);
    const arm = Math.round(92 * u);
    ctx.save();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = Math.max(8, Math.round(14 * u));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ins, ins + arm);
    ctx.lineTo(ins, ins);
    ctx.lineTo(ins + arm, ins);
    ctx.moveTo(width - ins - arm, ins);
    ctx.lineTo(width - ins, ins);
    ctx.lineTo(width - ins, ins + arm);
    ctx.moveTo(ins, height - ins - arm);
    ctx.lineTo(ins, height - ins);
    ctx.lineTo(ins + arm, height - ins);
    ctx.moveTo(width - ins - arm, height - ins);
    ctx.lineTo(width - ins, height - ins);
    ctx.lineTo(width - ins, height - ins - arm);
    ctx.stroke();
    ctx.restore();
  }

  ctx.textBaseline = 'middle';

  // 3. Top Trust / Studio Badge Pill
  if (elements.badge.visible) {
    const el = elements.badge;
    const sc = clamp(el.scale, 0.45, 2.2);
    const tagText = (
      opts.driverTag.trim() ||
      (opts.locale === 'vi' ? '✓ MIỄN PHÍ 100% · 0Đ' : '✓ 100% FREE · NO FEES')
    ).toUpperCase();
    const fontPx = Math.round(44 * u * sc);
    ctx.font = `800 ${fontPx}px "Be Vietnam Pro", system-ui, sans-serif`;
    const measuredW = ctx.measureText(tagText).width;
    const pillW = Math.min(textMaxW, Math.max(360 * u * sc, measuredW + 104 * u * sc));
    const pillH = Math.round(96 * u * sc);
    const cx = clamp(el.xPct, 0.05, 0.95) * width;
    const cy = clamp(el.yPct, 0.04, 0.96) * height;
    const px = el.align === 'left' ? cx : el.align === 'right' ? cx - pillW : cx - pillW / 2;

    ctx.fillStyle = colors.trustBg;
    ctx.beginPath();
    ctx.roundRect(px, cy - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.fillStyle = colors.trustInk;
    ctx.textAlign = 'center';
    ctx.fillText(tagText, px + pillW / 2, cy + 2 * u, pillW - 44 * u);
  }

  // 4. Giant Headline ("KẸT XE CHÁN QUÁ?")
  if (elements.headline.visible) {
    const el = elements.headline;
    const sc = clamp(el.scale, 0.45, 2.2);
    const headline = (
      opts.headline.trim() ||
      (opts.locale === 'vi' ? 'KẸT XE CHÁN QUÁ?' : 'STUCK IN TRAFFIC?')
    ).toUpperCase();
    const fontPx = Math.round(112 * u * sc);
    ctx.fillStyle = colors.ink;
    ctx.textAlign = el.align;
    ctx.font = `800 ${fontPx}px "Bricolage Grotesque", "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillText(
      headline,
      clamp(el.xPct, 0.05, 0.95) * width,
      clamp(el.yPct, 0.04, 0.96) * height,
      textMaxW,
    );
  }

  // 5. Subtitle
  if (elements.subline.visible) {
    const el = elements.subline;
    const sc = clamp(el.scale, 0.45, 2.2);
    const subline =
      opts.subline.trim() ||
      (opts.locale === 'vi'
        ? 'Quét chụp 4-cut miễn phí · Không tải app'
        : 'Scan & shoot free · No app needed');
    const fontPx = Math.round(46 * u * sc);
    ctx.fillStyle = colors.subInk;
    ctx.textAlign = el.align;
    ctx.font = `700 ${fontPx}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillText(
      subline,
      clamp(el.xPct, 0.05, 0.95) * width,
      clamp(el.yPct, 0.04, 0.96) * height,
      textMaxW,
    );
  }

  // 6. Resizable & Repositionable QR Pedestal (ECC-H)
  const safeUrl = opts.targetUrl.trim() || 'https://xeomptb.io.vn/';
  if (elements.qr.visible) {
    const el = elements.qr;
    const qrFraction = clamp(el.scale, 0.3, 0.84);
    const qrBoxSize = Math.round(Math.min(width, height) * qrFraction);
    const qrCx = clamp(el.xPct, 0.12, 0.88) * width;
    const qrCy = clamp(el.yPct, 0.12, 0.88) * height;
    const qrX = Math.round(qrCx - qrBoxSize / 2);
    const qrY = Math.round(qrCy - qrBoxSize / 2);
    const qrRadius = clamp(opts.qrBorderRadius ?? 52, 0, 120) * (qrBoxSize / 1040);

    ctx.save();
    ctx.shadowColor = isDarkBg ? 'rgba(0, 0, 0, 0.48)' : 'rgba(15, 23, 42, 0.14)';
    ctx.shadowBlur = Math.round(42 * u);
    ctx.shadowOffsetY = Math.round(16 * u);
    ctx.fillStyle = colors.cardBg;
    ctx.beginPath();
    ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, qrRadius);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = Math.max(4, Math.round(10 * u));
    ctx.beginPath();
    ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, qrRadius);
    ctx.stroke();

    const qrPad = Math.round(qrBoxSize * 0.055);
    const innerQrSize = Math.max(120, qrBoxSize - qrPad * 2);
    const qrCanvas = await getCachedQrCanvas(safeUrl, innerQrSize, colors.qrDark, colors.cardBg);
    ctx.drawImage(qrCanvas, qrX + qrPad, qrY + qrPad, innerQrSize, innerQrSize);

    const emblemText = (opts.qrEmblemText ?? 'FREE').trim().toUpperCase();
    if (opts.showQrEmblem !== false && emblemText.length > 0) {
      const embW = Math.round(qrBoxSize * 0.2);
      const embH = Math.round(qrBoxSize * 0.082);
      ctx.fillStyle = colors.trustBg;
      ctx.beginPath();
      ctx.roundRect(qrCx - embW / 2, qrCy - embH / 2, embW, embH, Math.round(embH * 0.3));
      ctx.fill();
      ctx.strokeStyle = colors.cardBg;
      ctx.lineWidth = Math.max(4, Math.round(qrBoxSize * 0.01));
      ctx.stroke();

      ctx.fillStyle = colors.trustInk;
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.max(14, Math.round(embH * 0.5))}px "JetBrains Mono", monospace`;
      ctx.fillText(emblemText, qrCx, qrCy + 1, embW - 14);
    }
  }

  // 7. Optional Modular Guide Step Cards (01 · 02 · 03 — add/remove 1..4 steps freely!)
  const activeSteps =
    opts.steps && opts.steps.length > 0 ? opts.steps : getDefaultDecalSteps(opts.locale);
  if (elements.steps.visible && activeSteps.length > 0) {
    const el = elements.steps;
    const sc = clamp(el.scale, 0.55, 1.7);
    const totalW = Math.min(textMaxW, width * 0.88) * Math.min(1.06, 0.82 + sc * 0.18);
    const count = Math.min(4, activeSteps.length);
    const gap = Math.round(22 * u);
    const cardW = (totalW - gap * (count - 1)) / count;
    const cardH = Math.round(142 * u * sc);
    const cx = clamp(el.xPct, 0.08, 0.92) * width;
    const cy = clamp(el.yPct, 0.08, 0.92) * height;
    const startX =
      el.align === 'left' ? cx : el.align === 'right' ? cx - totalW : cx - totalW / 2;

    for (let i = 0; i < count; i++) {
      const st = activeSteps[i]!;
      const bx = startX + i * (cardW + gap);
      const by = cy - cardH / 2;

      ctx.save();
      ctx.fillStyle = isDarkBg ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = Math.max(2.5, Math.round(4 * u));
      ctx.beginPath();
      ctx.roundRect(bx, by, cardW, cardH, Math.round(24 * u));
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = colors.accent;
      ctx.font = `800 ${Math.round(34 * u * sc)}px "JetBrains Mono", monospace`;
      ctx.fillText(st.num.trim() || `0${i + 1}`, bx + cardW / 2, by + cardH * 0.34, cardW - 20 * u);

      ctx.fillStyle = colors.ink;
      ctx.font = `800 ${Math.round(27 * u * sc)}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(
        st.label.trim().toUpperCase(),
        bx + cardW / 2,
        by + cardH * 0.72,
        cardW - 24 * u,
      );
      ctx.restore();
    }
  }

  // 8. Optional Feature Highlights Strip ("MIỄN PHÍ 100% · 109 AR · 25+ KHUNG · KHÔNG TẢI APP")
  if (elements.featureStrip.visible) {
    const el = elements.featureStrip;
    const sc = clamp(el.scale, 0.45, 2.0);
    const featText = (
      opts.featureStripText !== undefined
        ? opts.featureStripText.trim()
        : opts.locale === 'vi'
          ? 'MIỄN PHÍ 100%  ·  109 HIỆU ỨNG AR  ·  25+ KHUNG  ·  KHÔNG CẦN TẢI APP'
          : '100% FREE  ·  109 AR EFFECTS  ·  25+ FRAMES  ·  NO APP REQUIRED'
    ).toUpperCase();
    if (featText) {
      ctx.fillStyle = colors.ink;
      ctx.textAlign = el.align;
      ctx.font = `800 ${Math.round(34 * u * sc)}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(
        featText,
        clamp(el.xPct, 0.05, 0.95) * width,
        clamp(el.yPct, 0.04, 0.96) * height,
        textMaxW,
      );
    }
  }

  // 9. Giant Domain Pill
  if (elements.domainPill.visible) {
    const el = elements.domainPill;
    const sc = clamp(el.scale, 0.45, 2.2);
    const domainDisplay =
      (opts.domainLabel ?? '').trim() || safeUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const fontPx = Math.round(60 * u * sc);
    ctx.font = `800 ${fontPx}px "JetBrains Mono", monospace`;
    const measuredW = ctx.measureText(domainDisplay).width;
    const domW = Math.min(textMaxW, Math.max(420 * u * sc, measuredW + 130 * u * sc));
    const domH = Math.round(120 * u * sc);
    const cx = clamp(el.xPct, 0.05, 0.95) * width;
    const cy = clamp(el.yPct, 0.04, 0.96) * height;
    const dx = el.align === 'left' ? cx : el.align === 'right' ? cx - domW : cx - domW / 2;

    ctx.fillStyle = colors.domainBg;
    ctx.beginPath();
    ctx.roundRect(dx, cy - domH / 2, domW, domH, domH / 2);
    ctx.fill();

    ctx.fillStyle = colors.domainInk;
    ctx.textAlign = 'center';
    ctx.fillText(domainDisplay, dx + domW / 2, cy + 2 * u, domW - 48 * u);
  }

  // 10. Footer Reassurance / Privacy Line
  if (elements.footerNote.visible) {
    const el = elements.footerNote;
    const sc = clamp(el.scale, 0.45, 2.2);
    const footerText =
      opts.footerNote !== undefined
        ? opts.footerNote.trim()
        : opts.locale === 'vi'
          ? 'Mở Camera / Zalo quét · Ảnh lưu thẳng máy bạn · HARUKI STUDIO'
          : 'Scan with Camera · Saved directly to your phone · HARUKI STUDIO';
    if (footerText) {
      const fontPx = Math.round(40 * u * sc);
      ctx.fillStyle = colors.subInk;
      ctx.textAlign = el.align;
      ctx.font = `700 ${fontPx}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(
        footerText,
        clamp(el.xPct, 0.05, 0.95) * width,
        clamp(el.yPct, 0.04, 0.96) * height,
        textMaxW,
      );
    }
  }

  // 11. Unlimited User-Added Extra Free Text Blocks!
  if (opts.extraTexts && opts.extraTexts.length > 0) {
    for (const item of opts.extraTexts) {
      const txt = item.text.trim();
      if (!txt) continue;
      const sc = clamp(item.scale, 0.45, 2.4);
      const fontPx = Math.round(52 * u * sc);
      ctx.font = `800 ${fontPx}px "Be Vietnam Pro", system-ui, sans-serif`;
      const cx = clamp(item.xPct, 0.04, 0.96) * width;
      const cy = clamp(item.yPct, 0.04, 0.96) * height;
      const mw = Math.min(width * 0.88, ctx.measureText(txt).width);

      if (item.bgColor) {
        const padX = Math.round(32 * u * sc);
        const padY = Math.round(18 * u * sc);
        const boxW = mw + padX * 2;
        const boxH = fontPx + padY * 2;
        const bx =
          item.align === 'left'
            ? cx - padX
            : item.align === 'right'
              ? cx - mw - padX
              : cx - boxW / 2;
        ctx.fillStyle = item.bgColor;
        ctx.beginPath();
        ctx.roundRect(bx, cy - boxH / 2, boxW, boxH, boxH / 2);
        ctx.fill();
      }

      ctx.fillStyle = item.color;
      ctx.textAlign = item.align;
      ctx.fillText(txt, cx, cy + 1, width * 0.88);
    }
  }

  return canvas;
}
