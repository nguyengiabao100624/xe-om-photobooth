import { useState } from 'react';
import { ArrowsLeftRight, ArrowUpRight, Sparkle } from '@phosphor-icons/react';
import { DEFAULT_FILTER } from '@/core/fsm/boothMachine';
import type { FilterPresetId, Locale } from '@/core/types';
import { buildPreviewCssFilter, FILTER_PRESETS } from '@/engine/webgl/filterPresets';

const COMPARE_LOOKS: readonly FilterPresetId[] = [
  'harufilm-dreamy',
  'sunset-saigon',
  'cinestill-800t',
  'photoism-bw',
  'y2k-chrome',
];

interface BeforeAfterFilterLabProps {
  locale: Locale;
  onLaunchWithFilter: (filter: FilterPresetId) => void;
}

export function BeforeAfterFilterLab({
  locale,
  onLaunchWithFilter,
}: BeforeAfterFilterLabProps) {
  const [splitPct, setSplitPct] = useState(52);
  const [activeLook, setActiveLook] = useState<FilterPresetId>('sunset-saigon');
  const [sampleIdx, setSampleIdx] = useState(1); // pose-2 (Iced Coffee) or pose-3 (Couple)

  const spec = FILTER_PRESETS[activeLook];
  const cssFilter = buildPreviewCssFilter({
    ...DEFAULT_FILTER,
    preset: activeLook,
    intensity: 0.92,
    glow: spec.defaultGlow,
    skinSmooth: spec.defaultSkinSmooth,
    grain: spec.defaultGrain,
    vignette: spec.defaultVignette,
  });

  const sampleSrc = `./demo-shots/pose-${sampleIdx + 1}.webp`;

  return (
    <div className="bezel-shell h-full">
      <div className="bezel-core flex h-full flex-col justify-between gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p
              className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ color: 'var(--hivis)' }}
            >
              {locale === 'vi' ? 'PHÒNG THỬ MÀU WEBGL2 TRỰC TIẾP' : 'LIVE WEBGL2 COLOR LAB'}
            </p>
            <h3 className="font-display mt-1 text-xl font-bold sm:text-2xl">
              {locale === 'vi'
                ? 'Kéo thanh so sánh 20 chất màu studio'
                : 'Drag to compare 20 studio color looks'}
            </h3>
          </div>

          <div className="flex items-center gap-1">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSampleIdx(idx)}
                aria-label={`Mẫu ảnh ${idx + 1}`}
                className="h-8 w-8 overflow-hidden rounded-full border-2 transition-transform hover:scale-105"
                style={{
                  borderColor: sampleIdx === idx ? 'var(--hivis)' : 'var(--border)',
                }}
              >
                <img
                  src={`./demo-shots/pose-${idx + 1}.webp`}
                  alt={`Pose ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Before / After Split Viewport */}
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border select-none"
          style={{ borderColor: 'var(--border)' }}
        >
          {/* Base layer: Original */}
          <img
            src={sampleSrc}
            alt="Original studio portrait"
            className="h-full w-full object-cover"
            draggable={false}
          />

          {/* Top clipped layer: Graded Look */}
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
          >
            <img
              src={sampleSrc}
              alt={`${spec.labelEn} graded portrait`}
              className="h-full w-full object-cover transition-[filter] duration-300"
              style={{ filter: cssFilter }}
              draggable={false}
            />
          </div>

          {/* Crisp optical split hairline & center drag handle */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.65)]"
            style={{ left: `${splitPct}%` }}
            aria-hidden="true"
          >
            <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-black/75 text-white shadow-lg backdrop-blur-md">
              <ArrowsLeftRight size={16} weight="bold" />
            </div>
          </div>

          {/* Floating corner labels */}
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {locale === 'vi' ? 'Nguyên bản' : 'Original'}
          </span>
          <span
            className="pointer-events-none absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm"
            style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
          >
            {locale === 'vi' ? spec.labelVi : spec.labelEn}
          </span>

          {/* Accessible native range overlay for smooth mouse, touch & keyboard sliding */}
          <input
            type="range"
            min={5}
            max={95}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            aria-label={
              locale === 'vi'
                ? 'Kéo so sánh ảnh gốc và ảnh đã áp bộ lọc màu'
                : 'Slide to compare original and graded color filter'
            }
            data-testid="landing-filter-compare-slider"
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          />
        </div>

        {/* Look switcher pills + Launch CTA — 100% visible wrapping pills, ZERO cutoff! */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {COMPARE_LOOKS.map((fid) => {
              const s = FILTER_PRESETS[fid];
              const active = activeLook === fid;
              return (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setActiveLook(fid)}
                  className="flex min-h-[36px] shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-all duration-200 active:scale-[0.97]"
                  style={{
                    backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                    color: active ? 'var(--primary-ink)' : 'var(--ink)',
                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                  }}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/30"
                    style={{ background: s.swatchGradient }}
                    aria-hidden="true"
                  />
                  <span>{locale === 'vi' ? s.labelVi : s.labelEn}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onLaunchWithFilter(activeLook)}
            className="btn-studio btn-hivis group !min-h-[38px] !py-1 !pl-3.5 !pr-1.5 !text-xs"
          >
            <Sparkle size={14} weight="fill" aria-hidden="true" />
            <span>{locale === 'vi' ? 'Dùng màu này chụp' : 'Use this look'}</span>
            <span className="btn-icon-capsule !h-6 !w-6">
              <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
