import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Sparkle } from '@phosphor-icons/react';
import { DEFAULT_CHECKIN } from '@/core/checkin/checkinDomain';
import { DEFAULT_FILTER, DEFAULT_FRAME } from '@/core/fsm/boothMachine';
import type {
  CapturedPhoto,
  CheckInStatusId,
  FilterPresetId,
  FrameStyleId,
  Locale,
} from '@/core/types';
import {
  DEMO_PORTRAIT_URLS,
  drawDemoStudioFrame,
  preloadDemoPortraits,
} from '@/engine/camera/cameraManager';
import { composeStripCanvas } from '@/engine/compositor/stripCompositor';

interface ShowcasePreset {
  id: string;
  titleVi: string;
  titleEn: string;
  tagVi: string;
  tagEn: string;
  filter: FilterPresetId;
  frame: FrameStyleId;
  checkInEnabled: boolean;
  checkInStatus: CheckInStatusId;
  caption: string;
  tiltDeg: number;
}

const SHOWCASE_PRESETS: readonly ShowcasePreset[] = [
  {
    id: 'haru',
    titleVi: 'Harufilm Hồng Đào',
    titleEn: 'Harufilm Cherry',
    tagVi: 'Pastel Hàn Quốc · Mịn da tươi tắn',
    tagEn: 'K-Pastel · Soft Skin Glow',
    filter: 'harufilm-dreamy',
    frame: 'cherry-soda',
    checkInEnabled: false,
    checkInStatus: 'going-out',
    caption: 'HARU MOMENT',
    tiltDeg: -5,
  },
  {
    id: 'timecard',
    titleVi: 'Hóa Đơn Tan Ca',
    titleEn: 'Clock-Out Receipt',
    tagVi: 'Tờ nhiệt Barcode · Giờ thực',
    tagEn: 'Thermal Barcode · Live Time',
    filter: 'sunset-saigon',
    frame: 'xeom-be-yellow',
    checkInEnabled: true,
    checkInStatus: 'clock-out',
    caption: 'SHIFT #08 · OFF DUTY',
    tiltDeg: -1.5,
  },
  {
    id: 'xeom',
    titleVi: 'Xe Ôm Phản Quang',
    titleEn: 'Xe Ôm Hi-Vis',
    tagVi: 'Cuốc xe 5★ · Mộc Chấm Công',
    tagEn: '5★ Ride · Check-In Stamp',
    filter: 'life4cut-vivid',
    frame: 'xeom-hivis',
    checkInEnabled: true,
    checkInStatus: 'on-ride',
    caption: 'XE ÔM PTB · SAIGON',
    tiltDeg: 2.5,
  },
  {
    id: 'photoism',
    titleVi: 'Photoism Đen Trắng',
    titleEn: 'Photoism Noir',
    tagVi: 'Cuộn phim 35mm · Điện ảnh',
    tagEn: '35mm Film · Cinema Noir',
    filter: 'photoism-bw',
    frame: 'film-perforation',
    checkInEnabled: false,
    checkInStatus: 'clock-in',
    caption: 'MONO STUDIO',
    tiltDeg: 6,
  },
];

async function createRealPortraitPool(): Promise<CapturedPhoto[]> {
  await preloadDemoPortraits();
  const photos: CapturedPhoto[] = [];
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  for (let i = 0; i < DEMO_PORTRAIT_URLS.length; i++) {
    drawDemoStudioFrame(ctx, 560, 420, 1200 + i * 2400, i);
    photos.push({
      id: `sample-${i}`,
      dataUrl: canvas.toDataURL('image/jpeg', 0.88),
      width: 560,
      height: 420,
      capturedAt: new Date(2026, 11, 12, 8 + i * 3, 30, 15).getTime(),
      mirrored: false,
      source: 'demo',
      crop: { offsetX: 0, offsetY: 0, zoom: 1 },
    });
  }
  canvas.width = 0;
  canvas.height = 0;
  return photos;
}

interface HeroStripShowcaseProps {
  locale: Locale;
  onSelectPreset: (preset: {
    filter: FilterPresetId;
    frame: FrameStyleId;
    checkInStatus: CheckInStatusId;
    enableCheckIn: boolean;
  }) => void;
}

export function HeroStripShowcase({ locale, onSelectPreset }: HeroStripShowcaseProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [stripUrls, setStripUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const pool = await createRealPortraitPool();
      if (cancelled || pool.length === 0) return;

      const rendered: Record<string, string> = {};
      for (const p of SHOWCASE_PRESETS) {
        if (cancelled) return;
        try {
          const canvas = await composeStripCanvas({
            capturedPool: pool,
            locale,
            scale: 0.48,
            studio: {
              layoutId: 'strip-1x4',
              selectedSlotIds: pool.map((x) => x.id),
              filter: { ...DEFAULT_FILTER, preset: p.filter },
              frame: {
                ...DEFAULT_FRAME,
                style: p.frame,
                caption: p.caption,
              },
              checkIn: {
                ...DEFAULT_CHECKIN,
                enabled: p.checkInEnabled,
                status: p.checkInStatus,
                stampStyle: p.id === 'timecard' ? 'thermal-receipt' : 'ink-stamp',
                personName: 'Minh Anh',
                locationTag: 'Quận 1, TP.HCM',
                energyPct: 94,
              },
              overlays:
                p.id === 'xeom'
                  ? [
                      {
                        id: 'hero-stk-1',
                        kind: 'sticker',
                        stickerId: 'prop-helmet',
                        xPct: 0.82,
                        yPct: 0.13,
                        scale: 0.72,
                        rotationDeg: 10,
                        opacity: 1,
                        zIndex: 1,
                      },
                    ]
                  : p.id === 'haru'
                    ? [
                        {
                          id: 'hero-stk-2',
                          kind: 'sticker',
                          stickerId: 'prop-ribbon',
                          xPct: 0.82,
                          yPct: 0.12,
                          scale: 0.78,
                          rotationDeg: -10,
                          opacity: 1,
                          zIndex: 1,
                        },
                      ]
                    : [],
              mirrorExportMode: 'mirror-as-preview',
            },
          });
          rendered[p.id] = canvas.toDataURL('image/jpeg', 0.88);
          canvas.width = 0;
          canvas.height = 0;
        } catch {
          /* Safe in non-canvas environments */
        }
      }
      if (!cancelled) setStripUrls(rendered);
    })();

    return () => {
      cancelled = true;
    };
  }, [locale]);

  const active = SHOWCASE_PRESETS[activeIdx]!;

  return (
    <div className="relative flex w-full flex-col items-center gap-5">
      {/* Subtle studio softbox halo behind physical prints */}
      <div
        className="pointer-events-none absolute -inset-x-4 top-6 h-[320px] rounded-full opacity-55 blur-3xl sm:h-[400px]"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, color-mix(in oklch, var(--hivis) 26%, transparent), transparent 68%)',
        }}
        aria-hidden="true"
      />

      {/* Floating Editorial Studio Callout Chips (Figma Make Neon signature detail, desktop/tablet only) */}
      <div
        className="pointer-events-none absolute left-2 top-3 z-20 hidden items-center gap-2 rounded-2xl border px-3 py-2 sm:flex"
        style={{
          backgroundColor: 'color-mix(in oklch, var(--bg) 90%, transparent)',
          borderColor: 'var(--border)',
          backdropFilter: 'blur(12px)',
          boxShadow: 'var(--shadow-sm)',
        }}
        aria-hidden="true"
      >
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--hivis)' }} />
        <div className="leading-tight">
          <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            DIRECT FLASH
          </p>
          <p className="text-xs font-bold">
            {locale === 'vi' ? 'Ánh sáng Seoul' : 'Soft & Glossy'}
          </p>
        </div>
      </div>

      <div
        className="pointer-events-none absolute right-2 top-3 z-20 hidden items-center gap-1.5 rounded-full border px-3 py-1.5 sm:flex"
        style={{
          backgroundColor: 'color-mix(in oklch, var(--bg) 90%, transparent)',
          borderColor: 'var(--border)',
          backdropFilter: 'blur(12px)',
          boxShadow: 'var(--shadow-sm)',
        }}
        aria-hidden="true"
      >
        <Sparkle size={13} weight="fill" style={{ color: 'var(--primary)' }} />
        <span className="font-mono-tabular text-[11px] font-bold">300 DPI · 4:3 TRUE RATIO</span>
      </div>

      {/* Interactive 3D-Tilted Physical 4-Cut Strip Fan */}
      <div className="relative flex min-h-[360px] w-full items-center justify-center sm:min-h-[450px]">
        <div className="flex items-end justify-center gap-2 sm:gap-3.5">
          {SHOWCASE_PRESETS.map((preset, idx) => {
            const isSelected = idx === activeIdx;
            const imgUrl = stripUrls[preset.id];
            return (
              <motion.button
                key={preset.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                aria-pressed={isSelected}
                aria-label={locale === 'vi' ? preset.titleVi : preset.titleEn}
                initial={{ opacity: 0, y: 28, rotate: preset.tiltDeg }}
                animate={{
                  opacity: isSelected ? 1 : 0.78,
                  y: isSelected ? -14 : 10,
                  scale: isSelected ? 1.05 : 0.93,
                  rotate: isSelected ? 0 : preset.tiltDeg,
                }}
                whileHover={{ y: isSelected ? -18 : -2, scale: isSelected ? 1.06 : 0.97, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                className="group relative flex flex-col items-center rounded-2xl focus-visible:z-20"
                style={{ zIndex: isSelected ? 10 : 2 + idx }}
              >
                <div
                  className="photo-sheen overflow-hidden rounded-xl border-2 transition-colors duration-300"
                  style={{
                    width: isSelected ? 'clamp(118px, 31vw, 168px)' : 'clamp(62px, 16vw, 108px)',
                    aspectRatio: '1 / 3',
                    borderColor: isSelected ? 'var(--hivis)' : 'var(--border)',
                    backgroundColor: 'var(--surface)',
                    boxShadow: isSelected
                      ? 'var(--shadow-lg)'
                      : 'var(--shadow-md)',
                  }}
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={locale === 'vi' ? preset.titleVi : preset.titleEn}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col justify-between p-2">
                      {[0, 1, 2, 3].map((k) => (
                        <div
                          key={k}
                          className="h-[20%] w-full animate-pulse rounded"
                          style={{ backgroundColor: 'var(--surface-2)' }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Double-Bezel Active Strip Dock with Button-in-Button CTA */}
      <div className="bezel-shell w-full max-w-md">
        <div className="bezel-core flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkle size={13} weight="fill" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
              <p className="truncate text-sm font-bold">
                {locale === 'vi' ? active.titleVi : active.titleEn}
              </p>
            </div>
            <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
              {locale === 'vi' ? active.tagVi : active.tagEn}
            </p>
          </div>
          <button
            type="button"
            data-testid="showcase-try-preset"
            onClick={() =>
              onSelectPreset({
                filter: active.filter,
                frame: active.frame,
                checkInStatus: active.checkInStatus,
                enableCheckIn: active.checkInEnabled,
              })
            }
            className="btn-studio btn-primary group shrink-0 !min-h-[40px] !py-1 !pl-4 !pr-1.5 !text-xs"
          >
            <span>{locale === 'vi' ? 'Chụp mẫu này' : 'Shoot this look'}</span>
            <span className="btn-icon-capsule !h-7 !w-7">
              <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
