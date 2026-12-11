import { useEffect, useState } from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import { DEFAULT_CHECKIN } from '@/core/checkin/checkinDomain';
import { DEFAULT_FILTER, DEFAULT_FRAME } from '@/core/fsm/boothMachine';
import type {
  CapturedPhoto,
  CheckInStatusId,
  FilterPresetId,
  FrameStyleId,
  Locale,
} from '@/core/types';
import { drawDemoStudioFrame } from '@/engine/camera/cameraManager';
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
}

const SHOWCASE_PRESETS: readonly ShowcasePreset[] = [
  {
    id: 'xeom',
    titleVi: 'Xe Ôm Phản Quang',
    titleEn: 'Xe Ôm Hi-Vis',
    tagVi: 'Cuốc xe 5★ · Chấm công',
    tagEn: '5★ Ride · Check-In',
    filter: 'life4cut-vivid',
    frame: 'xeom-hivis',
    checkInEnabled: true,
    checkInStatus: 'on-ride',
    caption: 'XE ÔM PTB · SAIGON',
  },
  {
    id: 'timecard',
    titleVi: 'Thẻ Chấm Công Tan Ca',
    titleEn: 'Clock-Out Time-Card',
    tagVi: 'Mộc đỏ + Barcode',
    tagEn: 'Ink Stamp + Barcode',
    filter: 'photomatic-editorial',
    frame: 'timecard-paper',
    checkInEnabled: true,
    checkInStatus: 'clock-out',
    caption: 'SHIFT #08 · OFF DUTY',
  },
  {
    id: 'haru',
    titleVi: 'Harufilm Trong Trẻo',
    titleEn: 'Harufilm Dreamy',
    tagVi: 'Pastel mềm mịn da',
    tagEn: 'Soft Pastel Glow',
    filter: 'harufilm-dreamy',
    frame: 'haru-sky',
    checkInEnabled: false,
    checkInStatus: 'going-out',
    caption: 'HARU MOMENT',
  },
  {
    id: 'photoism',
    titleVi: 'Photoism Đen Trắng',
    titleEn: 'Photoism Noir',
    tagVi: 'Tương phản điện ảnh',
    tagEn: 'Cinema Monochrome',
    filter: 'photoism-bw',
    frame: 'obsidian-noir',
    checkInEnabled: false,
    checkInStatus: 'clock-in',
    caption: 'MONO STUDIO',
  },
];

function createSamplePool(): CapturedPhoto[] {
  const photos: CapturedPhoto[] = [];
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  for (let i = 0; i < 4; i++) {
    drawDemoStudioFrame(ctx, 480, 360, 1200 + i * 2400, i);
    photos.push({
      id: `sample-${i}`,
      dataUrl: canvas.toDataURL('image/jpeg', 0.85),
      width: 480,
      height: 360,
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
    const pool = createSamplePool();
    if (pool.length === 0) return;

    void (async () => {
      const rendered: Record<string, string> = {};
      for (const p of SHOWCASE_PRESETS) {
        if (cancelled) return;
        try {
          const canvas = await composeStripCanvas({
            capturedPool: pool,
            locale,
            scale: 0.42,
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
                energyPct: 92,
              },
              overlays:
                p.id === 'xeom'
                  ? [
                      {
                        id: 'hero-stk-1',
                        kind: 'sticker',
                        stickerId: 'prop-helmet',
                        xPct: 0.82,
                        yPct: 0.14,
                        scale: 0.72,
                        rotationDeg: 12,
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
                          scale: 0.75,
                          rotationDeg: -10,
                          opacity: 1,
                          zIndex: 1,
                        },
                      ]
                    : [],
              mirrorExportMode: 'mirror-as-preview',
            },
          });
          rendered[p.id] = canvas.toDataURL('image/jpeg', 0.86);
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
    <div className="flex w-full flex-col items-center gap-4">
      {/* Real rendered strip fan — tactile physical booth prints */}
      <div className="relative flex min-h-[340px] w-full items-center justify-center sm:min-h-[420px]">
        <div className="flex items-end justify-center gap-3 sm:gap-4">
          {SHOWCASE_PRESETS.map((preset, idx) => {
            const isSelected = idx === activeIdx;
            const imgUrl = stripUrls[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                aria-pressed={isSelected}
                aria-label={locale === 'vi' ? preset.titleVi : preset.titleEn}
                className="group relative flex flex-col items-center rounded-xl transition-transform duration-300 focus-visible:z-10"
                style={{
                  transform: isSelected ? 'translateY(-8px) scale(1.04)' : 'translateY(8px) scale(0.92)',
                  opacity: isSelected ? 1 : 0.72,
                  zIndex: isSelected ? 4 : 1,
                }}
              >
                <div
                  className="overflow-hidden rounded-lg border"
                  style={{
                    width: isSelected ? 'clamp(112px, 30vw, 152px)' : 'clamp(64px, 16vw, 108px)',
                    aspectRatio: '1 / 3',
                    borderColor: isSelected ? 'var(--hivis)' : 'var(--border)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={locale === 'vi' ? preset.titleVi : preset.titleEn}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--muted)' }}>
                        4-CUT
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected strip action bar */}
      <div
        className="studio-panel flex w-full max-w-md flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {locale === 'vi' ? active.titleVi : active.titleEn}
          </p>
          <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
            {locale === 'vi' ? active.tagVi : active.tagEn}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onSelectPreset({
              filter: active.filter,
              frame: active.frame,
              checkInStatus: active.checkInStatus,
              enableCheckIn: active.checkInEnabled,
            })
          }
          className="btn-studio btn-primary !min-h-[38px] !px-3.5 !text-xs"
        >
          <span>{locale === 'vi' ? 'Chụp mẫu này' : 'Use look'}</span>
          <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
