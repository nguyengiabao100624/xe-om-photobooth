import { describe, expect, it } from 'vitest';
import {
  ALL_FRAME_IDS,
  CUSTOM_FRAME_SWATCHES,
  FRAME_STYLES,
  STICKER_CATALOG,
  type FrameCategory,
  type StickerCategory,
} from '@/engine/compositor/frameStyles';
import {
  ALL_FILTER_IDS,
  applyFilterToImageData,
  FILTER_PRESETS,
  type FilterCategory,
} from '@/engine/webgl/filterPresets';

const EXPECTED_FILTER_CATEGORIES: readonly FilterCategory[] = [
  'korean',
  'film',
  'mono',
  'street',
  'y2k',
];
const EXPECTED_FRAME_CATEGORIES: readonly FrameCategory[] = [
  'xeom',
  'checkin',
  'korean',
  'retro',
];
const EXPECTED_STICKER_CATEGORIES: readonly StickerCategory[] = [
  'props',
  'xeom',
  'checkin',
  'y2k',
  'studio',
];

describe('V2 Studio Diversity Catalog Integrity (20 LUTs, 25 Frames, 42 Vector Stickers & Props)', () => {
  it('When checking all 20 WebGL2 filter presets, then every filter has valid category, labels, swatch, and finite parameters', () => {
    expect(ALL_FILTER_IDS).toHaveLength(20);
    expect(new Set(ALL_FILTER_IDS).size).toBe(20);

    const validCategories = new Set<FilterCategory>(EXPECTED_FILTER_CATEGORIES);
    const categoryCounts = new Map<FilterCategory, number>();

    for (const fid of ALL_FILTER_IDS) {
      const spec = FILTER_PRESETS[fid];
      expect(spec).toBeDefined();
      expect(spec.id).toBe(fid);
      expect(spec.labelVi.trim().length).toBeGreaterThan(0);
      expect(spec.labelEn.trim().length).toBeGreaterThan(0);
      expect(spec.badge.trim().length).toBeGreaterThan(0);
      expect(validCategories.has(spec.category)).toBe(true);
      expect(spec.swatchGradient).toContain('linear-gradient');
      expect(Number.isFinite(spec.saturation)).toBe(true);
      expect(Number.isFinite(spec.contrast)).toBe(true);
      expect(Number.isFinite(spec.brightness)).toBe(true);
      expect(Number.isFinite(spec.warmth)).toBe(true);
      expect(Number.isFinite(spec.tintR)).toBe(true);
      expect(Number.isFinite(spec.tintG)).toBe(true);
      expect(Number.isFinite(spec.tintB)).toBe(true);
      expect(Number.isFinite(spec.shadowLift)).toBe(true);
      expect(spec.defaultGlow).toBeGreaterThanOrEqual(0);
      expect(spec.defaultGlow).toBeLessThanOrEqual(1);
      expect(spec.defaultSkinSmooth).toBeGreaterThanOrEqual(0);
      expect(spec.defaultSkinSmooth).toBeLessThanOrEqual(1);
      expect(spec.defaultGrain).toBeGreaterThanOrEqual(0);
      expect(spec.defaultGrain).toBeLessThanOrEqual(1);
      expect(spec.defaultVignette).toBeGreaterThanOrEqual(0);
      expect(spec.defaultVignette).toBeLessThanOrEqual(1);
      categoryCounts.set(spec.category, (categoryCounts.get(spec.category) ?? 0) + 1);
    }

    for (const cat of EXPECTED_FILTER_CATEGORIES) {
      expect(categoryCounts.get(cat) ?? 0).toBeGreaterThanOrEqual(2);
    }

    // Prove EVERY non-original filter genuinely transforms RGB pixel values (zero silent no-ops)
    const makeSample = () => {
      const data = new Uint8ClampedArray(16 * 16 * 4);
      for (let i = 0; i < 16 * 16; i++) {
        data[i * 4] = 195;
        data[i * 4 + 1] = 135;
        data[i * 4 + 2] = 105;
        data[i * 4 + 3] = 255;
      }
      return { width: 16, height: 16, data } as unknown as ImageData;
    };

    const baseline = makeSample();
    applyFilterToImageData(baseline, {
      preset: 'original',
      intensity: 1,
      glow: 0,
      skinSmooth: 0,
      grain: 0,
      brightness: 0,
      contrast: 0,
      warmth: 0,
      vignette: 0,
    });

    for (const fid of ALL_FILTER_IDS) {
      if (fid === 'original') continue;
      const spec = FILTER_PRESETS[fid];
      const sample = makeSample();
      applyFilterToImageData(sample, {
        preset: fid,
        intensity: 1,
        glow: spec.defaultGlow,
        skinSmooth: spec.defaultSkinSmooth,
        grain: spec.defaultGrain,
        brightness: 0,
        contrast: 0,
        warmth: 0,
        vignette: spec.defaultVignette,
      });
      let diffSum = 0;
      for (let i = 0; i < sample.data.length; i += 4) {
        diffSum +=
          Math.abs(sample.data[i]! - baseline.data[i]!) +
          Math.abs(sample.data[i + 1]! - baseline.data[i + 1]!) +
          Math.abs(sample.data[i + 2]! - baseline.data[i + 2]!);
      }
      expect(diffSum, `Filter "${fid}" must visibly transform pixel colors`).toBeGreaterThan(200);
    }
  });

  it('When checking all 25 frame styles and custom swatches, then every frame has valid hex colors, labels, category, and pattern', () => {
    expect(ALL_FRAME_IDS).toHaveLength(25);
    expect(new Set(ALL_FRAME_IDS).size).toBe(25);

    const validCategories = new Set<FrameCategory>(EXPECTED_FRAME_CATEGORIES);
    const hexRegex = /^#[0-9A-Fa-f]{6}$/;
    const categoryCounts = new Map<FrameCategory, number>();

    for (const frameId of ALL_FRAME_IDS) {
      const spec = FRAME_STYLES[frameId];
      expect(spec).toBeDefined();
      expect(spec.id).toBe(frameId);
      expect(spec.labelVi.trim().length).toBeGreaterThan(0);
      expect(spec.labelEn.trim().length).toBeGreaterThan(0);
      expect(validCategories.has(spec.category)).toBe(true);
      expect(spec.bgColor).toMatch(hexRegex);
      expect(spec.textColor).toMatch(hexRegex);
      expect(spec.mutedTextColor).toMatch(hexRegex);
      expect(spec.borderColor).toMatch(hexRegex);
      expect(spec.pattern.length).toBeGreaterThan(0);
      categoryCounts.set(spec.category, (categoryCounts.get(spec.category) ?? 0) + 1);
    }

    for (const cat of EXPECTED_FRAME_CATEGORIES) {
      expect(categoryCounts.get(cat) ?? 0).toBeGreaterThanOrEqual(4);
    }

    expect(CUSTOM_FRAME_SWATCHES.length).toBeGreaterThanOrEqual(10);
    for (const sw of CUSTOM_FRAME_SWATCHES) {
      expect(sw).toMatch(hexRegex);
    }
  });

  it('When checking all 42 stickers & photobooth props, then every item has a unique ID, valid category, and callable 300-DPI vector render function', () => {
    expect(STICKER_CATALOG).toHaveLength(42);
    const ids = STICKER_CATALOG.map((s) => s.id);
    expect(new Set(ids).size).toBe(42);

    const validCategories = new Set<StickerCategory>(EXPECTED_STICKER_CATEGORIES);
    const categoryCounts = new Map<StickerCategory, number>();

    for (const stk of STICKER_CATALOG) {
      expect(stk.labelVi.trim().length).toBeGreaterThan(0);
      expect(stk.labelEn.trim().length).toBeGreaterThan(0);
      expect(validCategories.has(stk.category)).toBe(true);
      expect(typeof stk.render).toBe('function');
      categoryCounts.set(stk.category, (categoryCounts.get(stk.category) ?? 0) + 1);
    }

    for (const cat of EXPECTED_STICKER_CATEGORIES) {
      expect(categoryCounts.get(cat) ?? 0).toBeGreaterThanOrEqual(6);
    }
  });
});
