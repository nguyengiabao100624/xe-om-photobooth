import QRCode from 'qrcode';
import type { Locale } from '@/core/types';

export type DecalTemplateId =
  | 'minimal-white'
  | 'hivis-street'
  | 'saigon-poster'
  | 'gold-racing'
  | 'night-cyan';

export interface DecalTemplateSpec {
  id: DecalTemplateId;
  labelVi: string;
  labelEn: string;
  isDark: boolean;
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
}

/**
 * 5 clean, trustworthy, high-contrast small-print decal templates:
 * - Zero cluttered warning stripes / casino checkers / tiny text walls
 * - Huge bold emerald "MIỄN PHÍ 100% · 0Đ" trust badge so passengers instantly feel safe scanning
 * - Giant 1020px QR + giant 64px "xeomptb.io.vn" domain readable even on small A6 stickers!
 */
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
  },
  {
    id: 'night-cyan',
    labelVi: 'Phản Quang Đêm',
    labelEn: 'Night Clean',
    isDark: true,
    bgPrimary: '#0f172a',
    bgSecondary: '#1e293b',
    accent: '#10b981',
    accentInk: '#ffffff',
    trustBg: '#10b981',
    trustInk: '#052e16',
    ink: '#ffffff',
    subInk: '#cbd5e1',
    cardBg: '#ffffff',
    qrDark: '#0f172a',
    domainBg: '#ffffff',
    domainInk: '#0f172a',
  },
];

export interface DriverDecalOptions {
  targetUrl: string;
  headline: string;
  subline: string;
  driverTag: string;
  locale: Locale;
  templateId?: DecalTemplateId;
}

/**
 * Generates a print-shop-grade 300-DPI A5 (1480 x 2100 px) trustworthy, minimal-text,
 * large-font Driver Back-Decal QR Poster engineered to stay razor-clear even when printed small (A6 / 10×14cm).
 */
export async function generateDriverDecalCanvas(
  opts: DriverDecalOptions,
): Promise<HTMLCanvasElement> {
  const width = 1480;
  const height = 2100;
  const tpl =
    DECAL_TEMPLATES.find((t) => t.id === (opts.templateId ?? 'minimal-white')) ??
    DECAL_TEMPLATES[0]!;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas2D unavailable');

  // 1. Clean studio background gradient (no busy stripes or noisy patterns!)
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, tpl.bgPrimary);
  grad.addColorStop(1, tpl.bgSecondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Clean trustworthy rounded outer border frame
  ctx.strokeStyle = tpl.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(42, 42, width - 84, height - 84, 56);
  ctx.stroke();

  // 2. HUGE Emerald Trust Shield Badge at top — immediately removes any fear of hidden fees!
  const tagText = (
    opts.driverTag.trim() ||
    (opts.locale === 'vi' ? '✓ MIỄN PHÍ 100% · 0Đ' : '✓ 100% FREE · NO FEES')
  ).toUpperCase();
  const pillW = 860;
  const pillH = 104;
  ctx.fillStyle = tpl.trustBg;
  ctx.beginPath();
  ctx.roundRect((width - pillW) / 2, 108, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.fillStyle = tpl.trustInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 46px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(tagText, width / 2, 162, pillW - 64);

  // 3. GIANT, Ultra-Legible Short Headline + 1 Reassurance Line
  const headline = (
    opts.headline.trim() ||
    (opts.locale === 'vi' ? 'CHỤP 4-CUT FREE' : 'FREE 4-CUT BOOTH')
  ).toUpperCase();
  ctx.fillStyle = tpl.ink;
  ctx.font = '800 118px "Bricolage Grotesque", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(headline, width / 2, 324, width - 160);

  const subline =
    opts.subline.trim() ||
    (opts.locale === 'vi'
      ? 'Quét chụp ngay · Không tải app'
      : 'Scan & shoot · No app needed');
  ctx.fillStyle = tpl.subInk;
  ctx.font = '700 50px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(subline, width / 2, 434, width - 160);

  // 4. OVERSIZED Crystal-Clear QR Code Pedestal (takes 50%+ of poster so small A6 prints scan effortlessly!)
  const qrBoxSize = 1040;
  const qrX = (width - qrBoxSize) / 2;
  const qrY = 528;

  ctx.save();
  ctx.shadowColor = tpl.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = tpl.cardBg;
  ctx.beginPath();
  ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 56);
  ctx.fill();
  ctx.restore();

  // Crisp frame around QR
  ctx.strokeStyle = tpl.accent;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 56);
  ctx.stroke();

  // Render ISO-18004 Error-Correction Level H QR code (survives rain, scratches & fast scans!)
  const qrCanvas = document.createElement('canvas');
  const safeUrl = opts.targetUrl.trim() || 'https://xeomptb.io.vn/';
  await QRCode.toCanvas(qrCanvas, safeUrl, {
    width: qrBoxSize - 96,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: tpl.qrDark, light: '#ffffff' },
  });
  ctx.drawImage(qrCanvas, qrX + 48, qrY + 48);
  qrCanvas.width = 0;
  qrCanvas.height = 0;

  // Clean small emerald "FREE" center emblem (well within 30% ECC-H budget!)
  ctx.fillStyle = tpl.trustBg;
  ctx.beginPath();
  ctx.roundRect(width / 2 - 96, qrY + qrBoxSize / 2 - 40, 192, 80, 24);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = tpl.trustInk;
  ctx.font = '800 38px "JetBrains Mono", monospace';
  ctx.fillText('FREE', width / 2, qrY + qrBoxSize / 2 + 2);

  // 5. Simple Large Reassurance Line + GIANT Domain Pill ("xeomptb.io.vn")
  ctx.fillStyle = tpl.subInk;
  ctx.font = '700 44px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    opts.locale === 'vi'
      ? 'Mở Camera / Zalo quét · Ảnh lưu thẳng máy bạn'
      : 'Scan with Camera · Saved directly to your phone',
    width / 2,
    1678,
    width - 160,
  );

  const domainDisplay = safeUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const domW = width - 220;
  const domH = 132;
  ctx.fillStyle = tpl.domainBg;
  ctx.beginPath();
  ctx.roundRect((width - domW) / 2, 1776, domW, domH, 66);
  ctx.fill();

  ctx.fillStyle = tpl.domainInk;
  ctx.font = '800 66px "JetBrains Mono", monospace';
  ctx.fillText(domainDisplay, width / 2, 1844, domW - 80);

  return canvas;
}
