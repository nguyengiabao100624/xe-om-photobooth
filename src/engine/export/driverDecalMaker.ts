import QRCode from 'qrcode';
import type { Locale } from '@/core/types';

export type DecalTemplateId =
  | 'hivis-street'
  | 'gold-racing'
  | 'saigon-poster'
  | 'night-cyan'
  | 'minimal-white';

export interface DecalTemplateSpec {
  id: DecalTemplateId;
  labelVi: string;
  labelEn: string;
  bgPrimary: string;
  bgSecondary: string;
  accent: string;
  accentInk: string;
  ink: string;
  mutedInk: string;
  cardBg: string;
  qrDark: string;
}

export const DECAL_TEMPLATES: readonly DecalTemplateSpec[] = [
  {
    id: 'hivis-street',
    labelVi: 'Hi-Vis 5★',
    labelEn: 'Hi-Vis Street',
    bgPrimary: '#070c09',
    bgSecondary: '#0f1f16',
    accent: '#22c55e',
    accentInk: '#052e16',
    ink: '#f8fafc',
    mutedInk: '#a7f3d0',
    cardBg: '#ffffff',
    qrDark: '#052e16',
  },
  {
    id: 'gold-racing',
    labelVi: 'Racing Vàng',
    labelEn: 'Racing Gold',
    bgPrimary: '#0b132b',
    bgSecondary: '#162447',
    accent: '#facc15',
    accentInk: '#0b132b',
    ink: '#fefce8',
    mutedInk: '#fde68a',
    cardBg: '#ffffff',
    qrDark: '#0b132b',
  },
  {
    id: 'saigon-poster',
    labelVi: 'Poster Sài Gòn',
    labelEn: 'Saigon Zine',
    bgPrimary: '#faf7f2',
    bgSecondary: '#f1ebe0',
    accent: '#dc2626',
    accentInk: '#ffffff',
    ink: '#111827',
    mutedInk: '#4b5563',
    cardBg: '#ffffff',
    qrDark: '#111827',
  },
  {
    id: 'night-cyan',
    labelVi: 'Phản Quang Đêm',
    labelEn: 'Night Reflective',
    bgPrimary: '#06131c',
    bgSecondary: '#0b2436',
    accent: '#38bdf8',
    accentInk: '#06131c',
    ink: '#f0f9ff',
    mutedInk: '#bae6fd',
    cardBg: '#ffffff',
    qrDark: '#082f49',
  },
  {
    id: 'minimal-white',
    labelVi: 'Tối Giản Studio',
    labelEn: 'Minimal Studio',
    bgPrimary: '#ffffff',
    bgSecondary: '#f4f6f9',
    accent: '#2563eb',
    accentInk: '#ffffff',
    ink: '#0f172a',
    mutedInk: '#475569',
    cardBg: '#ffffff',
    qrDark: '#0f172a',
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

function drawHazardStripes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = colorA;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colorB;
  const stripeW = 46;
  for (let sx = x - h; sx < x + w + h; sx += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + stripeW, y + h);
    ctx.lineTo(sx + stripeW + h, y);
    ctx.lineTo(sx + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCheckeredBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
): void {
  const cell = Math.round(h / 2);
  const cols = Math.ceil(w / cell);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? colorA : colorB;
      ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
    }
  }
}

/**
 * Generates a print-shop-grade 300-DPI A5 (1480 x 2100 px) Xe Ôm Rider Back-Decal QR Poster
 * across 5 iconic streetwear / studio templates engineered for instant scanning from behind a motorbike.
 */
export async function generateDriverDecalCanvas(
  opts: DriverDecalOptions,
): Promise<HTMLCanvasElement> {
  const width = 1480;
  const height = 2100;
  const tpl =
    DECAL_TEMPLATES.find((t) => t.id === (opts.templateId ?? 'hivis-street')) ??
    DECAL_TEMPLATES[0]!;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas2D unavailable');

  // 1. Rich background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, tpl.bgPrimary);
  grad.addColorStop(1, tpl.bgSecondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural halftone dot grid for authentic print texture
  ctx.save();
  ctx.fillStyle = tpl.id === 'saigon-poster' || tpl.id === 'minimal-white'
    ? 'rgba(15, 23, 42, 0.045)'
    : 'rgba(255, 255, 255, 0.04)';
  for (let gx = 48; gx < width; gx += 44) {
    for (let gy = 48; gy < height; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 2. Top & Bottom Signature Streetwear Graphic Bands
  if (tpl.id === 'hivis-street' || tpl.id === 'night-cyan') {
    drawHazardStripes(ctx, 0, 0, width, 54, tpl.accent, tpl.bgPrimary);
    drawHazardStripes(ctx, 0, height - 54, width, 54, tpl.accent, tpl.bgPrimary);
  } else if (tpl.id === 'gold-racing') {
    drawCheckeredBar(ctx, 0, 0, width, 56, tpl.accent, tpl.bgPrimary);
    drawCheckeredBar(ctx, 0, height - 56, width, 56, tpl.accent, tpl.bgPrimary);
  } else {
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(0, 0, width, 34);
    ctx.fillRect(0, height - 34, width, 34);
  }

  // Crisp outer poster hairline frame + corner optical brackets
  ctx.strokeStyle = tpl.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(44, 86, width - 88, height - 172, 42);
  ctx.stroke();

  // 3. Top Rider 5-Star Pill Emblem
  const tagText = (opts.driverTag.trim() || 'XE ÔM PTB · 5★ FREE STUDIO').toUpperCase();
  ctx.fillStyle = tpl.accent;
  ctx.beginPath();
  ctx.roundRect(width / 2 - 360, 134, 720, 74, 37);
  ctx.fill();

  ctx.fillStyle = tpl.accentInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.fillText(tagText, width / 2, 173, 660);

  // 4. Monumental Headline + Subheadline
  const headline = (opts.headline.trim() || 'KẸT XE CHÁN QUÁ?').toUpperCase();
  ctx.fillStyle = tpl.ink;
  ctx.font = '800 108px "Bricolage Grotesque", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(headline, width / 2, 318, width - 170);

  const subline = (
    opts.subline.trim() || 'QUÉT CHỤP PHOTOBOOTH 4-CUT · CHẤM CÔNG NGAY!'
  ).toUpperCase();
  ctx.fillStyle = tpl.accent;
  ctx.font = '700 40px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(subline, width / 2, 408, width - 160);

  // 5. Center Oversized High-Contrast QR Pedestal with Camera Viewfinder Scan Brackets!
  const qrBoxSize = 900;
  const qrX = (width - qrBoxSize) / 2;
  const qrY = 488;

  // Ambient card shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = tpl.cardBg;
  ctx.beginPath();
  ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 46);
  ctx.fill();
  ctx.restore();

  // Border ring on light templates
  ctx.strokeStyle = tpl.accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 46);
  ctx.stroke();

  // Corner optical viewfinder scanner brackets outside QR pedestal
  const brLen = 72;
  const brOff = 24;
  ctx.strokeStyle = tpl.accent;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  const corners = [
    [qrX - brOff, qrY - brOff, 1, 1],
    [qrX + qrBoxSize + brOff, qrY - brOff, -1, 1],
    [qrX - brOff, qrY + qrBoxSize + brOff, 1, -1],
    [qrX + qrBoxSize + brOff, qrY + qrBoxSize + brOff, -1, -1],
  ] as const;
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * brLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * brLen, cy);
    ctx.stroke();
  }

  // Render ISO-18004 Error-Correction Level H QR code (survives rain, scratches & low light!)
  const qrCanvas = document.createElement('canvas');
  const safeUrl =
    opts.targetUrl.trim() || 'https://nguyengiabao100624.github.io/xe-om-photobooth/';
  await QRCode.toCanvas(qrCanvas, safeUrl, {
    width: qrBoxSize - 92,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: tpl.qrDark, light: '#ffffff' },
  });
  ctx.drawImage(qrCanvas, qrX + 46, qrY + 46);
  qrCanvas.width = 0;
  qrCanvas.height = 0;

  // Center branded badge stamped safely inside QR (Level H allows up to 30% center logo!)
  ctx.fillStyle = tpl.accent;
  ctx.beginPath();
  ctx.roundRect(width / 2 - 96, qrY + qrBoxSize / 2 - 36, 192, 72, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = tpl.accentInk;
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.fillText('4-CUT', width / 2, qrY + qrBoxSize / 2 + 2);

  // 6. 3-Step Visual Action Strip right below QR
  const stepsY = 1480;
  const steps =
    opts.locale === 'vi'
      ? [
          { num: '01', label: 'MỞ CAMERA / ZALO' },
          { num: '02', label: 'QUÉT MÃ QR NÀY' },
          { num: '03', label: 'CHỤP & CHẤM CÔNG' },
        ]
      : [
          { num: '01', label: 'OPEN CAMERA' },
          { num: '02', label: 'SCAN THIS QR' },
          { num: '03', label: 'SHOOT 4-CUT!' },
        ];

  const cardW = 408;
  const cardGap = 28;
  const startX = (width - (cardW * 3 + cardGap * 2)) / 2;
  steps.forEach((st, idx) => {
    const sx = startX + idx * (cardW + cardGap);
    ctx.fillStyle =
      tpl.id === 'saigon-poster' || tpl.id === 'minimal-white'
        ? 'rgba(15, 23, 42, 0.06)'
        : 'rgba(255, 255, 255, 0.07)';
    ctx.beginPath();
    ctx.roundRect(sx, stepsY, cardW, 140, 24);
    ctx.fill();
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = tpl.accent;
    ctx.font = '800 34px "JetBrains Mono", monospace';
    ctx.fillText(st.num, sx + cardW / 2, stepsY + 48);

    ctx.fillStyle = tpl.ink;
    ctx.font = '700 28px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(st.label, sx + cardW / 2, stepsY + 98, cardW - 32);
  });

  // 7. Highlight Feature Badges & Clean Domain Pill
  ctx.fillStyle = tpl.ink;
  ctx.font = '700 36px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    opts.locale === 'vi'
      ? 'MIỄN PHÍ 100%  ·  25+ KHUNG  ·  20 FILTER AR  ·  KHÔNG CẦN TẢI APP'
      : '100% FREE  ·  25+ FRAMES  ·  20 AR FILTERS  ·  ZERO APP INSTALL',
    width / 2,
    1705,
    width - 140,
  );

  // URL display pill
  ctx.fillStyle =
    tpl.id === 'saigon-poster' || tpl.id === 'minimal-white'
      ? '#0f172a'
      : 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.roundRect(140, 1766, width - 280, 92, 46);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 30px "JetBrains Mono", monospace';
  ctx.fillText(safeUrl.replace(/^https?:\/\//, ''), width / 2, 1814, width - 340);

  // Privacy Trust Footnote
  ctx.fillStyle = tpl.mutedInk;
  ctx.font = '600 28px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    opts.locale === 'vi'
      ? 'Chụp 1 tay cực nhanh · 100% ảnh ở lại trên điện thoại bạn · XE ÔM PTB STUDIO'
      : 'One-handed mobile studio · 100% private on-device · XE OM PTB STUDIO',
    width / 2,
    1940,
    width - 140,
  );

  return canvas;
}
