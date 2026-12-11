import type { FilterAdjustments, FilterPresetId, RingLightPresetId } from '@/core/types';

export type FilterCategory = 'korean' | 'film' | 'mono' | 'street' | 'y2k';

export interface FilterPresetSpec {
  id: FilterPresetId;
  category: FilterCategory;
  labelVi: string;
  labelEn: string;
  badge: string;
  saturation: number;
  contrast: number;
  brightness: number;
  warmth: number;
  tintR: number;
  tintG: number;
  tintB: number;
  shadowLift: number;
  defaultGlow: number;
  defaultSkinSmooth: number;
  defaultGrain: number;
  defaultVignette: number;
  swatchGradient: string;
}

export const FILTER_PRESETS: Record<FilterPresetId, FilterPresetSpec> = {
  original: {
    id: 'original',
    category: 'korean',
    labelVi: 'Nguyên bản',
    labelEn: 'Original',
    badge: 'RAW',
    saturation: 1.0,
    contrast: 1.0,
    brightness: 0.0,
    warmth: 0.0,
    tintR: 1.0,
    tintG: 1.0,
    tintB: 1.0,
    shadowLift: 0.0,
    defaultGlow: 0.0,
    defaultSkinSmooth: 0.0,
    defaultGrain: 0.0,
    defaultVignette: 0.0,
    swatchGradient: 'linear-gradient(135deg, #27272a, #71717a)',
  },
  'life4cut-vivid': {
    id: 'life4cut-vivid',
    category: 'korean',
    labelVi: 'Life4Cut Sắc nét',
    labelEn: 'Life4Cut Vivid',
    badge: '4-CUT',
    saturation: 1.18,
    contrast: 1.12,
    brightness: 0.05,
    warmth: 0.06,
    tintR: 1.03,
    tintG: 1.01,
    tintB: 0.99,
    shadowLift: 0.02,
    defaultGlow: 0.16,
    defaultSkinSmooth: 0.24,
    defaultGrain: 0.06,
    defaultVignette: 0.1,
    swatchGradient: 'linear-gradient(135deg, #fb7185, #38bdf8)',
  },
  'harufilm-dreamy': {
    id: 'harufilm-dreamy',
    category: 'korean',
    labelVi: 'Harufilm Trong trẻo',
    labelEn: 'Harufilm Dreamy',
    badge: 'PASTEL',
    saturation: 0.94,
    contrast: 0.92,
    brightness: 0.09,
    warmth: -0.1,
    tintR: 0.99,
    tintG: 1.02,
    tintB: 1.07,
    shadowLift: 0.06,
    defaultGlow: 0.42,
    defaultSkinSmooth: 0.4,
    defaultGrain: 0.08,
    defaultVignette: 0.06,
    swatchGradient: 'linear-gradient(135deg, #bae6fd, #fbcfe8)',
  },
  'seoul-pastel': {
    id: 'seoul-pastel',
    category: 'korean',
    labelVi: 'Seoul Sữa đào',
    labelEn: 'Seoul Peach Milk',
    badge: 'PEACH',
    saturation: 1.04,
    contrast: 0.94,
    brightness: 0.08,
    warmth: 0.14,
    tintR: 1.06,
    tintG: 1.01,
    tintB: 1.02,
    shadowLift: 0.055,
    defaultGlow: 0.36,
    defaultSkinSmooth: 0.42,
    defaultGrain: 0.06,
    defaultVignette: 0.05,
    swatchGradient: 'linear-gradient(135deg, #fda4af, #fef3c7)',
  },
  'soft-porcelain': {
    id: 'soft-porcelain',
    category: 'korean',
    labelVi: 'Sứ Trắng Hàn Quốc',
    labelEn: 'Soft Porcelain',
    badge: 'GLOW',
    saturation: 0.92,
    contrast: 0.95,
    brightness: 0.11,
    warmth: -0.04,
    tintR: 1.02,
    tintG: 1.02,
    tintB: 1.05,
    shadowLift: 0.07,
    defaultGlow: 0.48,
    defaultSkinSmooth: 0.55,
    defaultGrain: 0.04,
    defaultVignette: 0.04,
    swatchGradient: 'linear-gradient(135deg, #f8fafc, #e2e8f0)',
  },
  'strawberry-milk': {
    id: 'strawberry-milk',
    category: 'korean',
    labelVi: 'Sữa Dâu Purikura',
    labelEn: 'Strawberry Milk',
    badge: 'PURI',
    saturation: 1.12,
    contrast: 0.93,
    brightness: 0.09,
    warmth: 0.08,
    tintR: 1.09,
    tintG: 0.99,
    tintB: 1.06,
    shadowLift: 0.06,
    defaultGlow: 0.45,
    defaultSkinSmooth: 0.48,
    defaultGrain: 0.05,
    defaultVignette: 0.06,
    swatchGradient: 'linear-gradient(135deg, #f472b6, #fde68a)',
  },
  'tokyo-mint': {
    id: 'tokyo-mint',
    category: 'korean',
    labelVi: 'Tokyo Bạc hà',
    labelEn: 'Tokyo Mint',
    badge: 'FRESH',
    saturation: 1.03,
    contrast: 0.97,
    brightness: 0.07,
    warmth: -0.14,
    tintR: 0.94,
    tintG: 1.06,
    tintB: 1.04,
    shadowLift: 0.05,
    defaultGlow: 0.3,
    defaultSkinSmooth: 0.32,
    defaultGrain: 0.07,
    defaultVignette: 0.08,
    swatchGradient: 'linear-gradient(135deg, #6ee7b7, #93c5fd)',
  },
  'photoism-bw': {
    id: 'photoism-bw',
    category: 'mono',
    labelVi: 'Photoism Đen trắng',
    labelEn: 'Photoism B&W',
    badge: 'MONO',
    saturation: 0.0,
    contrast: 1.28,
    brightness: 0.02,
    warmth: 0.0,
    tintR: 1.0,
    tintG: 1.0,
    tintB: 1.0,
    shadowLift: 0.015,
    defaultGlow: 0.08,
    defaultSkinSmooth: 0.15,
    defaultGrain: 0.22,
    defaultVignette: 0.26,
    swatchGradient: 'linear-gradient(135deg, #09090b, #d4d4d8)',
  },
  'ilford-hp5': {
    id: 'ilford-hp5',
    category: 'mono',
    labelVi: 'Phim B&W Ilford HP5',
    labelEn: 'Ilford HP5 B&W',
    badge: '400BW',
    saturation: 0.0,
    contrast: 1.15,
    brightness: 0.04,
    warmth: 0.04,
    tintR: 1.02,
    tintG: 1.01,
    tintB: 0.98,
    shadowLift: 0.055,
    defaultGlow: 0.1,
    defaultSkinSmooth: 0.08,
    defaultGrain: 0.36,
    defaultVignette: 0.22,
    swatchGradient: 'linear-gradient(135deg, #27272a, #e5e5e5)',
  },
  'photomatic-editorial': {
    id: 'photomatic-editorial',
    category: 'mono',
    labelVi: 'Photomatic Studio',
    labelEn: 'Photomatic Studio',
    badge: 'PRO',
    saturation: 1.02,
    contrast: 1.09,
    brightness: 0.03,
    warmth: 0.04,
    tintR: 1.01,
    tintG: 1.0,
    tintB: 0.98,
    shadowLift: 0.02,
    defaultGlow: 0.12,
    defaultSkinSmooth: 0.2,
    defaultGrain: 0.1,
    defaultVignette: 0.18,
    swatchGradient: 'linear-gradient(135deg, #404040, #d6d3d1)',
  },
  'kodak-warm': {
    id: 'kodak-warm',
    category: 'film',
    labelVi: 'Kodak Gold 200',
    labelEn: 'Kodak Gold 200',
    badge: '35MM',
    saturation: 1.12,
    contrast: 1.06,
    brightness: 0.02,
    warmth: 0.24,
    tintR: 1.08,
    tintG: 1.02,
    tintB: 0.9,
    shadowLift: 0.04,
    defaultGlow: 0.2,
    defaultSkinSmooth: 0.12,
    defaultGrain: 0.28,
    defaultVignette: 0.22,
    swatchGradient: 'linear-gradient(135deg, #f59e0b, #78350f)',
  },
  'portra-400': {
    id: 'portra-400',
    category: 'film',
    labelVi: 'Kodak Portra 400',
    labelEn: 'Kodak Portra 400',
    badge: 'SKIN',
    saturation: 1.06,
    contrast: 0.98,
    brightness: 0.05,
    warmth: 0.16,
    tintR: 1.05,
    tintG: 1.02,
    tintB: 0.95,
    shadowLift: 0.05,
    defaultGlow: 0.22,
    defaultSkinSmooth: 0.28,
    defaultGrain: 0.18,
    defaultVignette: 0.12,
    swatchGradient: 'linear-gradient(135deg, #fcd34d, #d97706)',
  },
  'fuji-pro400h': {
    id: 'fuji-pro400h',
    category: 'film',
    labelVi: 'Fujifilm Pro 400H',
    labelEn: 'Fuji Pro 400H',
    badge: 'FUJI',
    saturation: 0.98,
    contrast: 0.97,
    brightness: 0.06,
    warmth: -0.08,
    tintR: 0.96,
    tintG: 1.05,
    tintB: 1.03,
    shadowLift: 0.055,
    defaultGlow: 0.24,
    defaultSkinSmooth: 0.22,
    defaultGrain: 0.2,
    defaultVignette: 0.1,
    swatchGradient: 'linear-gradient(135deg, #34d399, #60a5fa)',
  },
  'cinestill-800t': {
    id: 'cinestill-800t',
    category: 'street',
    labelVi: 'CineStill 800T Đêm',
    labelEn: 'CineStill 800T',
    badge: '800T',
    saturation: 1.15,
    contrast: 1.16,
    brightness: 0.01,
    warmth: -0.18,
    tintR: 1.04,
    tintG: 0.98,
    tintB: 1.12,
    shadowLift: 0.025,
    defaultGlow: 0.34,
    defaultSkinSmooth: 0.14,
    defaultGrain: 0.26,
    defaultVignette: 0.3,
    swatchGradient: 'linear-gradient(135deg, #ef4444, #1d4ed8)',
  },
  'disposable-flash': {
    id: 'disposable-flash',
    category: 'film',
    labelVi: 'Máy Ảnh 1 Lần Flash',
    labelEn: 'Disposable Flash',
    badge: 'FLASH',
    saturation: 1.16,
    contrast: 1.19,
    brightness: 0.04,
    warmth: 0.1,
    tintR: 1.01,
    tintG: 1.05,
    tintB: 0.93,
    shadowLift: 0.045,
    defaultGlow: 0.18,
    defaultSkinSmooth: 0.06,
    defaultGrain: 0.34,
    defaultVignette: 0.32,
    swatchGradient: 'linear-gradient(135deg, #84cc16, #ca8a04)',
  },
  'sunset-saigon': {
    id: 'sunset-saigon',
    category: 'street',
    labelVi: 'Hoàng Hôn Sài Gòn',
    labelEn: 'Saigon Sunset',
    badge: 'GOLD',
    saturation: 1.22,
    contrast: 1.08,
    brightness: 0.03,
    warmth: 0.28,
    tintR: 1.11,
    tintG: 1.01,
    tintB: 0.86,
    shadowLift: 0.03,
    defaultGlow: 0.3,
    defaultSkinSmooth: 0.18,
    defaultGrain: 0.14,
    defaultVignette: 0.18,
    swatchGradient: 'linear-gradient(135deg, #fb923c, #be123c)',
  },
  'neon-midnight': {
    id: 'neon-midnight',
    category: 'street',
    labelVi: 'Phố Đêm Phản Quang',
    labelEn: 'Neon Ride Night',
    badge: 'RIDE',
    saturation: 1.24,
    contrast: 1.2,
    brightness: 0.04,
    warmth: -0.14,
    tintR: 0.94,
    tintG: 1.07,
    tintB: 1.04,
    shadowLift: 0.03,
    defaultGlow: 0.32,
    defaultSkinSmooth: 0.16,
    defaultGrain: 0.18,
    defaultVignette: 0.26,
    swatchGradient: 'linear-gradient(135deg, #22c55e, #0f172a)',
  },
  'y2k-chrome': {
    id: 'y2k-chrome',
    category: 'y2k',
    labelVi: 'Y2K Digicam 2004',
    labelEn: 'Y2K Digicam',
    badge: 'CCD',
    saturation: 1.24,
    contrast: 1.18,
    brightness: 0.01,
    warmth: -0.08,
    tintR: 0.98,
    tintG: 1.03,
    tintB: 1.08,
    shadowLift: 0.01,
    defaultGlow: 0.28,
    defaultSkinSmooth: 0.08,
    defaultGrain: 0.3,
    defaultVignette: 0.24,
    swatchGradient: 'linear-gradient(135deg, #0ea5e9, #a855f7)',
  },
  'cyber-cool': {
    id: 'cyber-cool',
    category: 'y2k',
    labelVi: 'Cobalt Tĩnh lặng',
    labelEn: 'Cobalt Night',
    badge: 'COOL',
    saturation: 1.08,
    contrast: 1.14,
    brightness: -0.01,
    warmth: -0.22,
    tintR: 0.92,
    tintG: 0.99,
    tintB: 1.12,
    shadowLift: 0.03,
    defaultGlow: 0.18,
    defaultSkinSmooth: 0.14,
    defaultGrain: 0.15,
    defaultVignette: 0.28,
    swatchGradient: 'linear-gradient(135deg, #1d4ed8, #22d3ee)',
  },
  'sepia-archival': {
    id: 'sepia-archival',
    category: 'film',
    labelVi: 'Hoài niệm 1998',
    labelEn: 'Archival 1998',
    badge: 'RETRO',
    saturation: 0.42,
    contrast: 1.08,
    brightness: 0.01,
    warmth: 0.3,
    tintR: 1.1,
    tintG: 1.02,
    tintB: 0.84,
    shadowLift: 0.05,
    defaultGlow: 0.14,
    defaultSkinSmooth: 0.12,
    defaultGrain: 0.32,
    defaultVignette: 0.34,
    swatchGradient: 'linear-gradient(135deg, #92400e, #d6c5a3)',
  },
};

export const ALL_FILTER_IDS: FilterPresetId[] = Object.keys(FILTER_PRESETS) as FilterPresetId[];

export interface RingLightSpec {
  id: RingLightPresetId;
  labelVi: string;
  labelEn: string;
  kelvin: string;
  colorHex: string;
  glowCss: string;
}

export const RING_LIGHT_PRESETS: Record<RingLightPresetId, RingLightSpec> = {
  off: {
    id: 'off',
    labelVi: 'Tắt đèn',
    labelEn: 'Off',
    kelvin: 'OFF',
    colorHex: '#18181b',
    glowCss: 'transparent',
  },
  'daylight-5600k': {
    id: 'daylight-5600k',
    labelVi: 'Ánh sáng ngày',
    labelEn: 'Daylight 5600K',
    kelvin: '5600K',
    colorHex: '#f8fafc',
    glowCss: 'rgba(248, 250, 252, 0.95)',
  },
  'korean-peach': {
    id: 'korean-peach',
    labelVi: 'Đào Hàn Quốc',
    labelEn: 'Korean Peach',
    kelvin: '4200K',
    colorHex: '#ffdec8',
    glowCss: 'rgba(255, 222, 200, 0.95)',
  },
  'haru-ice': {
    id: 'haru-ice',
    labelVi: 'Xanh Haru',
    labelEn: 'Haru Ice',
    kelvin: '6500K',
    colorHex: '#d8f0ff',
    glowCss: 'rgba(216, 240, 255, 0.95)',
  },
  'soft-rose': {
    id: 'soft-rose',
    labelVi: 'Hồng phấn',
    labelEn: 'Soft Rose',
    kelvin: '4800K',
    colorHex: '#ffd9e8',
    glowCss: 'rgba(255, 217, 232, 0.95)',
  },
  'studio-warm': {
    id: 'studio-warm',
    labelVi: 'Vàng ấm Studio',
    labelEn: 'Tungsten Warm',
    kelvin: '3400K',
    colorHex: '#ffe7b3',
    glowCss: 'rgba(255, 231, 179, 0.95)',
  },
};

export interface EffectiveFilterParams {
  saturation: number;
  contrast: number;
  brightness: number;
  warmth: number;
  tintR: number;
  tintG: number;
  tintB: number;
  shadowLift: number;
  glow: number;
  skinSmooth: number;
  grain: number;
  vignette: number;
}

export function resolveEffectiveFilter(adj: FilterAdjustments): EffectiveFilterParams {
  const preset = FILTER_PRESETS[adj.preset];
  const mix = adj.intensity;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  return {
    saturation: lerp(1.0, preset.saturation, mix),
    contrast: Math.max(0.5, lerp(1.0, preset.contrast, mix) + adj.contrast),
    brightness: lerp(0.0, preset.brightness, mix) + adj.brightness,
    warmth: lerp(0.0, preset.warmth, mix) + adj.warmth,
    tintR: lerp(1.0, preset.tintR, mix),
    tintG: lerp(1.0, preset.tintG, mix),
    tintB: lerp(1.0, preset.tintB, mix),
    shadowLift: lerp(0.0, preset.shadowLift, mix),
    glow: adj.glow,
    skinSmooth: adj.skinSmooth,
    grain: adj.grain,
    vignette: adj.vignette,
  };
}

export function applyFilterToImageData(
  imageData: ImageData,
  adj: FilterAdjustments,
  seed = 17,
): void {
  const p = resolveEffectiveFilter(adj);
  const data = imageData.data;
  const w = imageData.width;
  const h = imageData.height;

  let rng = seed >>> 0;
  const nextNoise = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return (rng / 0x100000000 - 0.5) * 2;
  };

  const rGain = p.tintR * (1 + p.warmth * 0.18);
  const gGain = p.tintG * (1 + p.warmth * 0.03);
  const bGain = p.tintB * (1 - p.warmth * 0.18);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const invRx = cx > 0 ? 1 / cx : 0;
  const invRy = cy > 0 ? 1 / cy : 0;

  for (let y = 0; y < h; y++) {
    const dy = (y - cy) * invRy;
    const dy2 = dy * dy;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let r = data[idx]! / 255;
      let g = data[idx + 1]! / 255;
      let b = data[idx + 2]! / 255;

      r = r * (1 - p.shadowLift) + p.shadowLift + p.brightness;
      g = g * (1 - p.shadowLift) + p.shadowLift + p.brightness;
      b = b * (1 - p.shadowLift) + p.shadowLift + p.brightness;

      r = (r - 0.5) * p.contrast + 0.5;
      g = (g - 0.5) * p.contrast + 0.5;
      b = (b - 0.5) * p.contrast + 0.5;

      r *= rGain;
      g *= gGain;
      b *= bGain;

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * p.saturation;
      g = lum + (g - lum) * p.saturation;
      b = lum + (b - lum) * p.saturation;

      if (p.glow > 0.005) {
        const highlight = Math.max(0, lum - 0.55) * p.glow * 0.42;
        r += highlight;
        g += highlight;
        b += highlight;
      }

      if (p.skinSmooth > 0.005 && r > g && g > b * 0.85 && lum > 0.25 && lum < 0.85) {
        const lift = p.skinSmooth * 0.035;
        r += lift;
        g += lift * 0.92;
        b += lift * 0.88;
      }

      if (p.vignette > 0.005) {
        const dx = (x - cx) * invRx;
        const dist2 = dx * dx + dy2;
        const vig = Math.max(0.25, 1 - dist2 * p.vignette * 0.34);
        r *= vig;
        g *= vig;
        b *= vig;
      }

      if (p.grain > 0.005) {
        const n = nextNoise() * p.grain * 0.065;
        r += n;
        g += n;
        b += n;
      }

      data[idx] = r <= 0 ? 0 : r >= 1 ? 255 : Math.round(r * 255);
      data[idx + 1] = g <= 0 ? 0 : g >= 1 ? 255 : Math.round(g * 255);
      data[idx + 2] = b <= 0 ? 0 : b >= 1 ? 255 : Math.round(b * 255);
    }
  }
}

export function buildPreviewCssFilter(adj: FilterAdjustments): string {
  const p = resolveEffectiveFilter(adj);
  const bright = Math.max(0.5, 1 + p.brightness + p.shadowLift * 0.45);
  const contrast = Math.max(0.5, p.contrast);
  const sat = Math.max(0, p.saturation);
  const sepia = p.warmth > 0 ? Math.min(0.45, p.warmth * 0.45) : 0;
  const hue = p.warmth < 0 ? `${Math.round(p.warmth * 28)}deg` : '0deg';
  return `brightness(${bright.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${sat.toFixed(2)}) sepia(${sepia.toFixed(2)}) hue-rotate(${hue})`;
}
