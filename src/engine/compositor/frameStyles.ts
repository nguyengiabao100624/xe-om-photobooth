import type { FrameStyleId } from '@/core/types';

export type FrameCategory = 'xeom' | 'checkin' | 'korean' | 'retro';

export interface FrameStyleSpec {
  id: FrameStyleId;
  category: FrameCategory;
  labelVi: string;
  labelEn: string;
  bgColor: string;
  bgSecondary?: string;
  accentColor?: string;
  textColor: string;
  mutedTextColor: string;
  borderColor: string;
  pattern:
    | 'solid'
    | 'gradient'
    | 'film-holes'
    | 'timecard'
    | 'receipt'
    | 'lanyard'
    | 'editorial'
    | 'xeom-hivis'
    | 'xeom-ticket'
    | 'checkered'
    | 'cherry-gingham'
    | 'vintage-paper';
}

export const FRAME_STYLES: Record<FrameStyleId, FrameStyleSpec> = {
  // === XE ÔM & ĐƯỜNG PHỐ VIỆT NAM ===
  'xeom-hivis': {
    id: 'xeom-hivis',
    category: 'xeom',
    labelVi: 'Xe Ôm Phản Quang',
    labelEn: 'Xe Ôm Hi-Vis',
    bgColor: '#0c110f',
    bgSecondary: '#111a16',
    accentColor: '#22c55e',
    textColor: '#ecfdf5',
    mutedTextColor: '#86efac',
    borderColor: '#22c55e',
    pattern: 'xeom-hivis',
  },
  'xeom-be-yellow': {
    id: 'xeom-be-yellow',
    category: 'xeom',
    labelVi: 'Tài Xế Vàng Đen',
    labelEn: 'Street Gold-Navy',
    bgColor: '#0e172a',
    bgSecondary: '#172554',
    accentColor: '#facc15',
    textColor: '#fefce8',
    mutedTextColor: '#fde047',
    borderColor: '#facc15',
    pattern: 'xeom-hivis',
  },
  'xeom-xanh-cyan': {
    id: 'xeom-xanh-cyan',
    category: 'xeom',
    labelVi: 'Xanh Điện Phản Quang',
    labelEn: 'Electric Cyan Ride',
    bgColor: '#071b24',
    bgSecondary: '#0c2d3b',
    accentColor: '#22d3ee',
    textColor: '#ecfeff',
    mutedTextColor: '#67e8f9',
    borderColor: '#06b6d4',
    pattern: 'xeom-hivis',
  },
  'xeom-trip-ticket': {
    id: 'xeom-trip-ticket',
    category: 'xeom',
    labelVi: 'Biên Lai Cuốc Xe 5★',
    labelEn: '5★ Ride Ticket',
    bgColor: '#f8faf9',
    accentColor: '#15803d',
    textColor: '#052e16',
    mutedTextColor: '#15803d',
    borderColor: '#16a34a',
    pattern: 'xeom-ticket',
  },
  'saigon-night': {
    id: 'saigon-night',
    category: 'xeom',
    labelVi: 'Sài Gòn Đêm Neon',
    labelEn: 'Saigon Neon Night',
    bgColor: '#0b1020',
    bgSecondary: '#171c36',
    accentColor: '#38bdf8',
    textColor: '#f8fafc',
    mutedTextColor: '#93c5fd',
    borderColor: '#38bdf8',
    pattern: 'gradient',
  },
  'coffee-sua-da': {
    id: 'coffee-sua-da',
    category: 'xeom',
    labelVi: 'Cà Phê Sữa Đá',
    labelEn: 'Saigon Iced Coffee',
    bgColor: '#2b1b14',
    bgSecondary: '#3f261b',
    accentColor: '#d6a97a',
    textColor: '#fef3e2',
    mutedTextColor: '#e2c29d',
    borderColor: '#8b5e3c',
    pattern: 'gradient',
  },

  // === CHẤM CÔNG & VĂN PHÒNG ===
  'timecard-paper': {
    id: 'timecard-paper',
    category: 'checkin',
    labelVi: 'Thẻ Chấm Công',
    labelEn: 'Punch Time-Card',
    bgColor: '#f4f6fa',
    accentColor: '#1d4ed8',
    textColor: '#0f2547',
    mutedTextColor: '#475569',
    borderColor: '#cbd5e1',
    pattern: 'timecard',
  },
  'thermal-receipt': {
    id: 'thermal-receipt',
    category: 'checkin',
    labelVi: 'Hóa Đơn Chấm Công',
    labelEn: 'Thermal Receipt',
    bgColor: '#fafafa',
    textColor: '#18181b',
    mutedTextColor: '#52525b',
    borderColor: '#d4d4d8',
    pattern: 'receipt',
  },
  'id-lanyard': {
    id: 'id-lanyard',
    category: 'checkin',
    labelVi: 'Thẻ Nhân Viên ID',
    labelEn: 'Staff ID Lanyard',
    bgColor: '#ffffff',
    accentColor: '#1e3a8a',
    textColor: '#0f172a',
    mutedTextColor: '#475569',
    borderColor: '#1e3a8a',
    pattern: 'lanyard',
  },
  'ot-midnight': {
    id: 'ot-midnight',
    category: 'checkin',
    labelVi: 'Chiến Thần OT Đêm',
    labelEn: 'Midnight OT Card',
    bgColor: '#160d0b',
    bgSecondary: '#241410',
    accentColor: '#f97316',
    textColor: '#fff7ed',
    mutedTextColor: '#fdba74',
    borderColor: '#ea580c',
    pattern: 'xeom-hivis',
  },

  // === HÀN QUỐC & STUDIO 4-CUT ===
  'classic-white': {
    id: 'classic-white',
    category: 'korean',
    labelVi: 'Trắng Cổ Điển',
    labelEn: 'Classic Paper',
    bgColor: '#fcfcfc',
    textColor: '#141417',
    mutedTextColor: '#6b6b76',
    borderColor: '#e4e4e7',
    pattern: 'solid',
  },
  'obsidian-noir': {
    id: 'obsidian-noir',
    category: 'korean',
    labelVi: 'Đen Photoism',
    labelEn: 'Obsidian Noir',
    bgColor: '#101012',
    textColor: '#f4f4f6',
    mutedTextColor: '#a1a1aa',
    borderColor: '#27272a',
    pattern: 'solid',
  },
  'haru-sky': {
    id: 'haru-sky',
    category: 'korean',
    labelVi: 'Trời Xanh Haru',
    labelEn: 'Haru Sky',
    bgColor: '#dbeeff',
    bgSecondary: '#eff6ff',
    textColor: '#1e3a5f',
    mutedTextColor: '#4b6c94',
    borderColor: '#bfdbfe',
    pattern: 'gradient',
  },
  'blush-milk': {
    id: 'blush-milk',
    category: 'korean',
    labelVi: 'Hồng Sữa Seoul',
    labelEn: 'Seoul Blush',
    bgColor: '#ffe7ee',
    bgSecondary: '#fff4f7',
    textColor: '#5c2437',
    mutedTextColor: '#9d536b',
    borderColor: '#fbcfe8',
    pattern: 'gradient',
  },
  'matcha-latte': {
    id: 'matcha-latte',
    category: 'korean',
    labelVi: 'Matcha Uji Nhật',
    labelEn: 'Uji Matcha',
    bgColor: '#e5f0e3',
    bgSecondary: '#f3f8f2',
    textColor: '#1f3b22',
    mutedTextColor: '#4d6b50',
    borderColor: '#bbf7d0',
    pattern: 'gradient',
  },
  'butter-lemon': {
    id: 'butter-lemon',
    category: 'korean',
    labelVi: 'Vàng Bơ Mùa Hè',
    labelEn: 'Summer Butter',
    bgColor: '#fef7d6',
    bgSecondary: '#fffbeb',
    textColor: '#5c4209',
    mutedTextColor: '#926c15',
    borderColor: '#fde68a',
    pattern: 'gradient',
  },
  'lavender-mist': {
    id: 'lavender-mist',
    category: 'korean',
    labelVi: 'Oải Hương Mộng Mơ',
    labelEn: 'Lavender Mist',
    bgColor: '#efe7ff',
    bgSecondary: '#f8f5ff',
    textColor: '#3b1f6b',
    mutedTextColor: '#6d4fa3',
    borderColor: '#ddd6fe',
    pattern: 'gradient',
  },
  'cherry-soda': {
    id: 'cherry-soda',
    category: 'korean',
    labelVi: 'Caro Cherry Soda',
    labelEn: 'Cherry Gingham',
    bgColor: '#fff1f2',
    accentColor: '#e11d48',
    textColor: '#881337',
    mutedTextColor: '#be123c',
    borderColor: '#fda4af',
    pattern: 'cherry-gingham',
  },
  'cobalt-studio': {
    id: 'cobalt-studio',
    category: 'korean',
    labelVi: 'Xanh Cobalt Studio',
    labelEn: 'Cobalt Studio',
    bgColor: '#163b7a',
    bgSecondary: '#0f2552',
    textColor: '#f8fafc',
    mutedTextColor: '#bfdbfe',
    borderColor: '#3b82f6',
    pattern: 'gradient',
  },

  // === RETRO, PHIM 35MM & Y2K ===
  'film-perforation': {
    id: 'film-perforation',
    category: 'retro',
    labelVi: 'Cuộn Phim Kodak 35mm',
    labelEn: '35mm Kodak Film',
    bgColor: '#121214',
    accentColor: '#f59e0b',
    textColor: '#f59e0b',
    mutedTextColor: '#a1a1aa',
    borderColor: '#27272a',
    pattern: 'film-holes',
  },
  'checkered-retro': {
    id: 'checkered-retro',
    category: 'retro',
    labelVi: 'Caro Đua Xe Retro',
    labelEn: 'Racing Checkered',
    bgColor: '#ffffff',
    accentColor: '#18181b',
    textColor: '#18181b',
    mutedTextColor: '#52525b',
    borderColor: '#18181b',
    pattern: 'checkered',
  },
  'y2k-silver': {
    id: 'y2k-silver',
    category: 'retro',
    labelVi: 'Bạc Y2K Chrome',
    labelEn: 'Y2K Chrome',
    bgColor: '#d4d8e2',
    bgSecondary: '#f1f5f9',
    textColor: '#0f172a',
    mutedTextColor: '#475569',
    borderColor: '#94a3b8',
    pattern: 'gradient',
  },
  'polaroid-cream': {
    id: 'polaroid-cream',
    category: 'retro',
    labelVi: 'Giấy Phim 1998',
    labelEn: '1998 Archival',
    bgColor: '#f5f1e8',
    textColor: '#292524',
    mutedTextColor: '#78716c',
    borderColor: '#d6d3d1',
    pattern: 'vintage-paper',
  },
  'editorial-margin': {
    id: 'editorial-margin',
    category: 'retro',
    labelVi: 'Tạp Chí Editorial',
    labelEn: 'Editorial Print',
    bgColor: '#f7f7f7',
    textColor: '#111111',
    mutedTextColor: '#52525b',
    borderColor: '#18181b',
    pattern: 'editorial',
  },
  'custom-png': {
    id: 'custom-png',
    category: 'retro',
    labelVi: 'Khung PNG Tự Tải',
    labelEn: 'Custom PNG Frame',
    bgColor: '#ffffff',
    textColor: '#141417',
    mutedTextColor: '#6b6b76',
    borderColor: '#e4e4e7',
    pattern: 'solid',
  },
};

export const ALL_FRAME_IDS: FrameStyleId[] = Object.keys(FRAME_STYLES) as FrameStyleId[];

export const CUSTOM_FRAME_SWATCHES = [
  '#ffffff',
  '#101012',
  '#0c110f',
  '#163b7a',
  '#dc2626',
  '#15803d',
  '#facc15',
  '#f472b6',
  '#a855f7',
  '#38bdf8',
  '#fb923c',
  '#d6c5a3',
];

export type StickerCategory = 'props' | 'xeom' | 'checkin' | 'y2k' | 'studio';

export interface StickerDefinition {
  id: string;
  labelVi: string;
  labelEn: string;
  category: StickerCategory;
  render: (ctx: CanvasRenderingContext2D, size: number) => void;
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  spikes: number,
  outerR: number,
  innerR: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(0, -outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(Math.cos(rot) * outerR, Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(Math.cos(rot) * innerR, Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

function drawBadgePill(
  ctx: CanvasRenderingContext2D,
  size: number,
  bg: string,
  fg: string,
  text: string,
  border?: string,
): void {
  const w = size * 2.05;
  const h = size * 0.64;
  const r = h * 0.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, r);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeStyle = border;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.round(size * 0.25)}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1, w - size * 0.24);
}

/**
 * 42 High-Craft 300-DPI Vector Stickers & Photobooth Props across 5 rich categories:
 * Props (Helmet, Iced Coffee, Sunglasses, Crown, Cat Ears, Ribbon, Wings, Smiley, Cloud, Music),
 * Xe Ôm Street, Check-In Stamps, Y2K/K-Cute, and Film Studio.
 */
export const STICKER_CATALOG: readonly StickerDefinition[] = [
  // === 1. PHOTOBOOTH PROPS (VẼ VECTOR SẮC NÉT 300 DPI) ===
  {
    id: 'prop-helmet',
    labelVi: 'Mũ Bảo Hiểm 5★',
    labelEn: '5★ Rider Helmet',
    category: 'props',
    render(ctx, size) {
      const r = size * 0.48;
      // Helmet dome (Xe Om Hi-Vis green)
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r, Math.PI, Math.PI * 2);
      ctx.lineTo(r, r * 0.42);
      ctx.quadraticCurveTo(0, r * 0.52, -r, r * 0.42);
      ctx.closePath();
      ctx.fillStyle = '#16a34a';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.04);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      // Reflective center stripe
      ctx.fillStyle = '#dcfce7';
      ctx.fillRect(-r * 0.14, -r * 0.88, r * 0.28, r * 0.92);
      // Dark tinted visor
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, r * 0.02, r * 1.56, r * 0.34, r * 0.14);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = Math.max(1.5, size * 0.025);
      ctx.stroke();
      // 5* badge
      ctx.fillStyle = '#fde047';
      ctx.font = `700 ${Math.round(size * 0.18)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('5★', 0, r * 0.2);
    },
  },
  {
    id: 'prop-coffee',
    labelVi: 'Ly Cà Phê Sữa Đá',
    labelEn: 'Saigon Iced Coffee',
    category: 'props',
    render(ctx, size) {
      const w = size * 0.56;
      const h = size * 0.76;
      // Straw
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = Math.max(3, size * 0.06);
      ctx.beginPath();
      ctx.moveTo(w * 0.1, -h * 0.72);
      ctx.lineTo(0, -h * 0.2);
      ctx.stroke();
      // Cup trapezoid
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.35);
      ctx.lineTo(w * 0.5, -h * 0.35);
      ctx.lineTo(w * 0.36, h * 0.45);
      ctx.lineTo(-w * 0.36, h * 0.45);
      ctx.closePath();
      ctx.fillStyle = '#9a5b32';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.035);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      // Condensed milk layer at bottom
      ctx.beginPath();
      ctx.moveTo(-w * 0.41, h * 0.12);
      ctx.lineTo(w * 0.41, h * 0.12);
      ctx.lineTo(w * 0.36, h * 0.45);
      ctx.lineTo(-w * 0.36, h * 0.45);
      ctx.closePath();
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      // Ice cubes
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-w * 0.28, -h * 0.24, w * 0.2, w * 0.2);
      ctx.fillRect(w * 0.06, -h * 0.2, w * 0.18, w * 0.18);
      // Cup lid
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(-w * 0.56, -h * 0.44, w * 1.12, h * 0.12, 4);
      ctx.fill();
    },
  },
  {
    id: 'prop-sunglasses',
    labelVi: 'Kính Râm Y2K',
    labelEn: 'Y2K Sunglasses',
    category: 'props',
    render(ctx, size) {
      const w = size * 0.92;
      const h = size * 0.34;
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(2, size * 0.04);
      // Left & right lenses
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w * 0.44, h, h * 0.35);
      ctx.roundRect(w * 0.06, -h * 0.5, w * 0.44, h, h * 0.35);
      ctx.fill();
      ctx.stroke();
      // Bridge
      ctx.beginPath();
      ctx.moveTo(-w * 0.06, -h * 0.1);
      ctx.lineTo(w * 0.06, -h * 0.1);
      ctx.stroke();
      // Glossy diagonal reflection
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(2, size * 0.03);
      ctx.beginPath();
      ctx.moveTo(-w * 0.38, h * 0.25);
      ctx.lineTo(-w * 0.22, -h * 0.25);
      ctx.moveTo(w * 0.18, h * 0.25);
      ctx.lineTo(w * 0.34, -h * 0.25);
      ctx.stroke();
    },
  },
  {
    id: 'prop-crown',
    labelVi: 'Vương Miện Vàng',
    labelEn: 'Golden Crown',
    category: 'props',
    render(ctx, size) {
      const w = size * 0.78;
      const h = size * 0.52;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, h * 0.4);
      ctx.lineTo(-w * 0.56, -h * 0.26);
      ctx.lineTo(-w * 0.22, h * 0.05);
      ctx.lineTo(0, -h * 0.48);
      ctx.lineTo(w * 0.22, h * 0.05);
      ctx.lineTo(w * 0.56, -h * 0.26);
      ctx.lineTo(w * 0.5, h * 0.4);
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.038);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      // Crown jewels
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, h * 0.16, size * 0.06, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: 'prop-cat-ears',
    labelVi: 'Tai Mèo Cute',
    labelEn: 'Cute Cat Ears',
    category: 'props',
    render(ctx, size) {
      const s = size * 0.42;
      const drawEar = (sign: number) => {
        ctx.beginPath();
        ctx.moveTo(sign * s * 0.35, s * 0.35);
        ctx.lineTo(sign * s * 0.85, -s * 0.65);
        ctx.lineTo(sign * s * 1.15, s * 0.35);
        ctx.closePath();
        ctx.fillStyle = '#18181b';
        ctx.fill();
        ctx.lineWidth = Math.max(2, size * 0.035);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sign * s * 0.52, s * 0.24);
        ctx.lineTo(sign * s * 0.82, -s * 0.36);
        ctx.lineTo(sign * s * 0.98, s * 0.24);
        ctx.closePath();
        ctx.fillStyle = '#fda4af';
        ctx.fill();
      };
      drawEar(-1);
      drawEar(1);
    },
  },
  {
    id: 'prop-ribbon',
    labelVi: 'Nơ Ruy Băng Hồng',
    labelEn: 'Coquette Ribbon',
    category: 'props',
    render(ctx, size) {
      const s = size * 0.45;
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, size * 0.035);
      // Left bow loop
      ctx.beginPath();
      ctx.ellipse(-s * 0.55, -s * 0.08, s * 0.52, s * 0.32, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Right bow loop
      ctx.beginPath();
      ctx.ellipse(s * 0.55, -s * 0.08, s * 0.52, s * 0.32, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Center knot
      ctx.beginPath();
      ctx.arc(0, -s * 0.06, s * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#ec4899';
      ctx.fill();
      ctx.stroke();
    },
  },
  {
    id: 'prop-wings',
    labelVi: 'Cánh Thiên Thần',
    labelEn: 'Angel Halo',
    category: 'props',
    render(ctx, size) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(3, size * 0.075);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.46, size * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, size * 0.025);
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.02, size * 0.42, size * 0.12, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    },
  },
  {
    id: 'prop-smiley',
    labelVi: 'Mặt Cười Vui Vẻ',
    labelEn: 'Happy Smiley',
    category: 'props',
    render(ctx, size) {
      const r = size * 0.44;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.04);
      ctx.strokeStyle = '#18181b';
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.16, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.32, -r * 0.16, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, r * 0.06, r * 0.48, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.lineCap = 'round';
      ctx.stroke();
    },
  },
  {
    id: 'prop-cloud',
    labelVi: 'Đám Mây Haru',
    labelEn: 'Haru Cloud',
    category: 'props',
    render(ctx, size) {
      const r = size * 0.24;
      ctx.fillStyle = '#f0f9ff';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(2, size * 0.035);
      ctx.beginPath();
      ctx.arc(-r * 0.9, r * 0.2, r * 0.82, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.22, r * 1.05, 0, Math.PI * 2);
      ctx.arc(r * 0.95, r * 0.18, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    },
  },
  {
    id: 'prop-music',
    labelVi: 'Nốt Nhạc Chill',
    labelEn: 'Chill Music Note',
    category: 'props',
    render(ctx, size) {
      const s = size * 0.42;
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = '#38bdf8';
      ctx.lineWidth = Math.max(3, size * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, s * 0.45);
      ctx.lineTo(-s * 0.35, -s * 0.55);
      ctx.lineTo(s * 0.48, -s * 0.72);
      ctx.lineTo(s * 0.48, s * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-s * 0.52, s * 0.48, s * 0.24, s * 0.17, -0.3, 0, Math.PI * 2);
      ctx.ellipse(s * 0.3, s * 0.28, s * 0.24, s * 0.17, -0.3, 0, Math.PI * 2);
      ctx.fill();
    },
  },

  // === 2. Y2K & K-CUTE ===
  {
    id: 'spark-4',
    labelVi: 'Tia Sáng 4 Cánh',
    labelEn: '4-Point Spark',
    category: 'y2k',
    render(ctx, size) {
      drawStarPath(ctx, 4, size * 0.52, size * 0.14);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.035);
      ctx.strokeStyle = '#1e3a8a';
      ctx.stroke();
    },
  },
  {
    id: 'spark-cluster',
    labelVi: 'Cụm Lấp Lánh',
    labelEn: 'Sparkle Trio',
    category: 'y2k',
    render(ctx, size) {
      const drawAt = (x: number, y: number, r: number, col: string) => {
        ctx.save();
        ctx.translate(x, y);
        drawStarPath(ctx, 4, r, r * 0.26);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.restore();
      };
      drawAt(-size * 0.18, -size * 0.1, size * 0.34, '#fde047');
      drawAt(size * 0.26, -size * 0.24, size * 0.2, '#f8fafc');
      drawAt(size * 0.22, size * 0.22, size * 0.24, '#38bdf8');
    },
  },
  {
    id: 'cobalt-star',
    labelVi: 'Ngôi Sao Cobalt',
    labelEn: 'Cobalt Star',
    category: 'y2k',
    render(ctx, size) {
      drawStarPath(ctx, 5, size * 0.5, size * 0.22);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.04);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    },
  },
  {
    id: 'vermilion-heart',
    labelVi: 'Trái Tim Đỏ Son',
    labelEn: 'Vermilion Heart',
    category: 'y2k',
    render(ctx, size) {
      const s = size * 0.44;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.72);
      ctx.bezierCurveTo(-s * 1.25, -s * 0.05, -s * 0.75, -s * 1.05, 0, -s * 0.32);
      ctx.bezierCurveTo(s * 0.75, -s * 1.05, s * 1.25, -s * 0.05, 0, s * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#dc4c36';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.035);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    },
  },
  {
    id: 'double-heart',
    labelVi: 'Tim Hồng Đôi',
    labelEn: 'Pink Double Heart',
    category: 'y2k',
    render(ctx, size) {
      const drawHeart = (ox: number, oy: number, sc: number, col: string) => {
        ctx.save();
        ctx.translate(ox, oy);
        const s = size * sc;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.72);
        ctx.bezierCurveTo(-s * 1.25, -s * 0.05, -s * 0.75, -s * 1.05, 0, -s * 0.32);
        ctx.bezierCurveTo(s * 0.75, -s * 1.05, s * 1.25, -s * 0.05, 0, s * 0.72);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, size * 0.03);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      };
      drawHeart(-size * 0.16, size * 0.06, 0.32, '#f472b6');
      drawHeart(size * 0.22, -size * 0.14, 0.22, '#fb7185');
    },
  },
  {
    id: 'y2k-butterfly',
    labelVi: 'Bướm Xanh Y2K',
    labelEn: 'Y2K Butterfly',
    category: 'y2k',
    render(ctx, size) {
      const s = size * 0.42;
      ctx.fillStyle = '#60a5fa';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, size * 0.03);
      ctx.beginPath();
      ctx.ellipse(-s * 0.55, -s * 0.22, s * 0.52, s * 0.36, -0.4, 0, Math.PI * 2);
      ctx.ellipse(s * 0.55, -s * 0.22, s * 0.52, s * 0.36, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.ellipse(-s * 0.42, s * 0.3, s * 0.36, s * 0.26, 0.4, 0, Math.PI * 2);
      ctx.ellipse(s * 0.42, s * 0.3, s * 0.36, s * 0.26, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.roundRect(-s * 0.08, -s * 0.45, s * 0.16, s * 0.9, 6);
      ctx.fill();
    },
  },
  {
    id: 'y2k-cd',
    labelVi: 'Đĩa CD Chrome',
    labelEn: 'Y2K Chrome Disc',
    category: 'y2k',
    render(ctx, size) {
      const r = size * 0.45;
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, '#e2e8f0');
      grad.addColorStop(0.35, '#93c5fd');
      grad.addColorStop(0.65, '#f9a8d4');
      grad.addColorStop(1, '#cbd5e1');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.035);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.stroke();
    },
  },
  {
    id: 'washi-tape',
    labelVi: 'Băng Dính Washi',
    labelEn: 'Washi Tape Strip',
    category: 'y2k',
    render(ctx, size) {
      const w = size * 1.4;
      const h = size * 0.34;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    },
  },

  // === 3. XE ÔM & ĐƯỜNG PHỐ VIỆT NAM ===
  {
    id: 'xeom-5star',
    labelVi: 'Tem 5★ TÀI XẾ',
    labelEn: '5★ DRIVER',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#166534', '#ffffff', '5★ TÀI XẾ', '#86efac');
    },
  },
  {
    id: 'xeom-ket-xe',
    labelVi: 'Tem KẸT XE RỒI!',
    labelEn: 'TRAFFIC JAM!',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#dc2626', '#ffffff', 'KẸT XE RỒI!', '#fde047');
    },
  },
  {
    id: 'xeom-sap-toi',
    labelVi: 'Tem SẮP TỚI NƠI',
    labelEn: 'ALMOST THERE',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#0f172a', '#4ade80', 'SẮP TỚI NƠI', '#4ade80');
    },
  },
  {
    id: 'xeom-tren-cuoc',
    labelVi: 'Tem ĐANG TRÊN CUỐC',
    labelEn: 'ON THE RIDE',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#0e7490', '#ffffff', 'ĐANG TRÊN XE', '#67e8f9');
    },
  },
  {
    id: 'xeom-saigon',
    labelVi: 'Tem SÀI GÒN ƠI',
    labelEn: 'SAIGON VIBES',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#1e3a8a', '#fef08a', 'SÀI GÒN ƠI ★', '#facc15');
    },
  },
  {
    id: 'xeom-hanoi',
    labelVi: 'Tem HÀ NỘI PHỐ',
    labelEn: 'HANOI STREET',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#7f1d1d', '#fef3c7', 'HÀ NỘI PHỐ', '#fbbf24');
    },
  },
  {
    id: 'xeom-trada',
    labelVi: 'Tem TRÀ ĐÁ VỈA HÈ',
    labelEn: 'STREET ICED TEA',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#78350f', '#fef3c7', 'TRÀ ĐÁ VỈA HÈ', '#fcd34d');
    },
  },
  {
    id: 'xeom-chotdon',
    labelVi: 'Tem CHỐT ĐƠN!',
    labelEn: 'BOOKED IT!',
    category: 'xeom',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#ea580c', '#ffffff', 'CHỐT ĐƠN!', '#ffffff');
    },
  },

  // === 4. CHẤM CÔNG & ĐỜI SỐNG ===
  {
    id: 'stamp-vo-lam',
    labelVi: 'Mộc VÔ LÀM',
    labelEn: 'CLOCK IN',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#1d4ed8', '#ffffff', 'VÔ LÀM', '#ffffff');
    },
  },
  {
    id: 'stamp-dang-cay',
    labelVi: 'Mộc ĐANG CÀY',
    labelEn: 'ON DUTY',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#0369a1', '#ffffff', 'ĐANG CÀY', '#bae6fd');
    },
  },
  {
    id: 'stamp-nghi-trua',
    labelVi: 'Mộc NGHỈ TRƯA',
    labelEn: 'LUNCH BREAK',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#92400e', '#ffffff', 'NGHỈ TRƯA', '#fde68a');
    },
  },
  {
    id: 'stamp-tan-ca',
    labelVi: 'Mộc TAN CA!',
    labelEn: 'OFF DUTY!',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#dc2626', '#ffffff', 'TAN CA!', '#ffffff');
    },
  },
  {
    id: 'stamp-di-choi',
    labelVi: 'Mộc ĐI CHƠI',
    labelEn: 'GOING OUT',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#6d28d9', '#ffffff', 'ĐI CHƠI', '#e9d5ff');
    },
  },
  {
    id: 'stamp-ve-nha',
    labelVi: 'Mộc VỀ AN TOÀN',
    labelEn: 'HOME SAFE',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#047857', '#ffffff', 'VỀ AN TOÀN', '#a7f3d0');
    },
  },
  {
    id: 'stamp-ot',
    labelVi: 'Mộc TĂNG CA OT',
    labelEn: 'OVERTIME OT',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#c2410c', '#ffffff', 'OT MODE', '#fed7aa');
    },
  },
  {
    id: 'stamp-ontime',
    labelVi: 'Mộc ĐÚNG GIỜ ✓',
    labelEn: 'ON TIME ✓',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#0f172a', '#38bdf8', 'ON TIME ✓', '#38bdf8');
    },
  },
  {
    id: 'stamp-deadline',
    labelVi: 'Mộc XONG DEADLINE',
    labelEn: 'DEADLINE DONE',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#15803d', '#ffffff', 'XONG DEADLINE', '#ffffff');
    },
  },
  {
    id: 'stamp-low-battery',
    labelVi: 'Mộc PIN XÃ HỘI 10%',
    labelEn: 'BATTERY 10%',
    category: 'checkin',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#18181b', '#f87171', 'PIN 10% 🪫', '#ef4444');
    },
  },

  // === 5. PHIM & STUDIO ===
  {
    id: 'rec-dot',
    labelVi: 'Nhãn ● REC',
    labelEn: '● REC Indicator',
    category: 'studio',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#111113', '#ffffff', '● REC', '#dc4c36');
    },
  },
  {
    id: 'best-cut',
    labelVi: 'Tem BEST CUT',
    labelEn: 'BEST CUT Seal',
    category: 'studio',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#1d4ed8', '#ffffff', 'BEST CUT', '#ffffff');
    },
  },
  {
    id: 'film-35mm',
    labelVi: 'Tem ISO 400',
    labelEn: '35MM ISO 400',
    category: 'studio',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#18181b', '#fbbf24', 'ISO 400', '#fbbf24');
    },
  },
  {
    id: 'studio-4cut',
    labelVi: 'Tem LIFE 4-CUT',
    labelEn: 'LIFE 4-CUT',
    category: 'studio',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#111113', '#f4f4f5', 'LIFE 4-CUT', '#a1a1aa');
    },
  },
  {
    id: 'studio-memories',
    labelVi: 'Tem MEMORIES',
    labelEn: 'MEMORIES',
    category: 'studio',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#be185d', '#ffffff', 'MEMORIES', '#fbcfe8');
    },
  },
  {
    id: 'studio-date-2026',
    labelVi: 'Tem ARCHIVE 2026',
    labelEn: 'ARCHIVE 2026',
    category: 'studio',
    render(ctx, size) {
      drawBadgePill(ctx, size, '#0f172a', '#e2e8f0', 'ARCHIVE 2026', '#64748b');
    },
  },
];

export const STICKER_BY_ID: Record<string, StickerDefinition> = Object.fromEntries(
  STICKER_CATALOG.map((s) => [s.id, s]),
);
