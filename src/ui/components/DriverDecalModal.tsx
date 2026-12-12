import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowCounterClockwise,
  ArrowsOutCardinal,
  DownloadSimple,
  Eye,
  EyeSlash,
  FrameCorners,
  Palette,
  Plus,
  QrCode,
  Sliders,
  Sparkle,
  TextAlignCenter,
  TextAlignLeft,
  TextAlignRight,
  TextT,
  Trash,
  Warning,
  X,
} from '@phosphor-icons/react';
import {
  buildDecalElementsForLayout,
  computeHexContrastRatio,
  DECAL_EDGE_PATTERNS,
  DECAL_ELEMENT_LABELS,
  DECAL_LAYOUT_PRESETS,
  DECAL_QUICK_SWATCHES,
  DECAL_SIZE_PRESETS,
  DECAL_TEMPLATES,
  generateDriverDecalCanvas,
  getDefaultDecalSteps,
  getTemplateColors,
  resolveDecalPixelSize,
  type DecalColorConfig,
  type DecalEdgePattern,
  type DecalElementId,
  type DecalElementsMap,
  type DecalExtraTextItem,
  type DecalLayoutPresetId,
  type DecalSizePresetId,
  type DecalStepItem,
  type DecalTemplateId,
  type DecalTextAlign,
} from '@/engine/export/driverDecalMaker';
import { triggerBrowserDownload } from '@/engine/export/mediaExporter';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';

type DecalStudioTab = 'template' | 'content' | 'position' | 'colors';

const ELEMENT_ORDER: readonly DecalElementId[] = [
  'badge',
  'headline',
  'subline',
  'qr',
  'steps',
  'featureStrip',
  'domainPill',
  'footerNote',
];

const COLOR_FIELDS: ReadonlyArray<{
  key: keyof DecalColorConfig;
  vi: string;
  en: string;
}> = [
  { key: 'bgPrimary', vi: 'Màu nền trên', en: 'Top Background' },
  { key: 'bgSecondary', vi: 'Màu nền dưới (gradient)', en: 'Bottom Background' },
  { key: 'ink', vi: 'Màu tiêu đề chính', en: 'Headline Color' },
  { key: 'subInk', vi: 'Màu mô tả & chân trang', en: 'Subtitle Color' },
  { key: 'trustBg', vi: 'Nền nhãn trên cùng', en: 'Top Badge BG' },
  { key: 'trustInk', vi: 'Chữ nhãn trên cùng', en: 'Top Badge Text' },
  { key: 'accent', vi: 'Viền hộp QR & Caro', en: 'QR Accent & Pattern' },
  { key: 'borderColor', vi: 'Viền khung ngoài', en: 'Outer Frame Border' },
  { key: 'qrDark', vi: 'Màu chấm mã QR', en: 'QR Code Dots' },
  { key: 'cardBg', vi: 'Màu nền hộp QR', en: 'QR Box Surface' },
  { key: 'domainBg', vi: 'Nền khung tên miền', en: 'Domain Pill BG' },
  { key: 'domainInk', vi: 'Chữ khung tên miền', en: 'Domain Pill Text' },
];

const QUICK_EXTRA_SNIPPETS: ReadonlyArray<{
  vi: string;
  en: string;
  textVi: string;
  textEn: string;
  pill?: boolean;
}> = [
  { vi: '+ Tên bác tài', en: '+ Driver Tag', textVi: 'Bác tài 5★ · Chúc bạn đi đường vui vẻ!', textEn: '5★ Rider · Enjoy your ride!', pill: true },
  { vi: '+ Nhấn mạnh 0Đ', en: '+ 0Đ Free Note', textVi: 'KHÔNG THU PHÍ · KHÔNG QUẢNG CÁO', textEn: 'NO FEES · ZERO ADS', pill: true },
  { vi: '+ Gợi ý chụp', en: '+ Pose Hint', textVi: 'Ngồi sau chụp 4-cut siêu xinh cùng bạn bè!', textEn: 'Snap a cute 4-cut strip from the back seat!' },
  { vi: '+ SĐT / Zalo', en: '+ Contact Line', textVi: 'Đặt xe quen / Zalo: 09xx.xxx.xxx', textEn: 'Book direct: 09xx.xxx.xxx' },
];

export function DriverDecalModal() {
  const open = useBoothStore((s) => s.decalModalOpen);
  const setOpen = useBoothStore((s) => s.setDecalModalOpen);
  const locale = useBoothStore((s) => s.booth.config.locale);
  const showToast = useBoothStore((s) => s.showToast);
  const t = COPY[locale];

  const defaultUrl = 'https://xeomptb.io.vn/';
  const defaultHeadline = locale === 'vi' ? 'KẸT XE CHÁN QUÁ?' : 'STUCK IN TRAFFIC?';
  const defaultSubline =
    locale === 'vi' ? 'Quét chụp 4-cut miễn phí · Không tải app' : 'Scan & shoot free · No app';
  const defaultTag = locale === 'vi' ? '✓ MIỄN PHÍ 100% · 0Đ' : '✓ 100% FREE · NO FEES';
  const defaultFeatureStrip =
    locale === 'vi'
      ? 'MIỄN PHÍ 100% · 109 AR · 25+ KHUNG · KHÔNG CẦN TẢI APP'
      : '100% FREE · 109 AR EFFECTS · 25+ FRAMES · NO APP';
  const defaultFooter =
    locale === 'vi'
      ? 'Chụp 1 tay cực nhanh · 100% ảnh ở lại trên điện thoại bạn · HARUKI STUDIO'
      : 'One-hand quick snap · 100% photos stay on your phone · HARUKI STUDIO';

  const [activeTab, setActiveTab] = useState<DecalStudioTab>('template');
  const [templateId, setTemplateId] = useState<DecalTemplateId>('minimal-white');
  const [sizePreset, setSizePreset] = useState<DecalSizePresetId>('a5-portrait');
  const [customWidthCm, setCustomWidthCm] = useState(14.8);
  const [customHeightCm, setCustomHeightCm] = useState(21.0);
  const [layoutPreset, setLayoutPreset] = useState<DecalLayoutPresetId>('classic-center');
  const [edgePattern, setEdgePattern] = useState<DecalEdgePattern>('none');
  const [elements, setElements] = useState<DecalElementsMap>(() =>
    buildDecalElementsForLayout('classic-center'),
  );
  const [colors, setColors] = useState<DecalColorConfig>(() => getTemplateColors('minimal-white'));
  const [borderWidth, setBorderWidth] = useState(10);
  const [borderRadius, setBorderRadius] = useState(56);
  const [qrBorderRadius, setQrBorderRadius] = useState(52);

  const [targetUrl, setTargetUrl] = useState(defaultUrl);
  const [headline, setHeadline] = useState(defaultHeadline);
  const [subline, setSubline] = useState(defaultSubline);
  const [driverTag, setDriverTag] = useState(defaultTag);
  const [featureStripText, setFeatureStripText] = useState(defaultFeatureStrip);
  const [footerNote, setFooterNote] = useState(defaultFooter);
  const [domainLabel, setDomainLabel] = useState('');
  const [qrEmblemText, setQrEmblemText] = useState('FREE');
  const [showQrEmblem, setShowQrEmblem] = useState(true);
  const [steps, setSteps] = useState<DecalStepItem[]>(() => getDefaultDecalSteps(locale));
  const [extraTexts, setExtraTexts] = useState<DecalExtraTextItem[]>([]);

  const [selectedTarget, setSelectedTarget] = useState<string>('headline');
  const [isDraggingStage, setIsDraggingStage] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    targetId: string;
    pointerId: number;
  } | null>(null);

  const resolvedSize = useMemo(
    () => resolveDecalPixelSize(sizePreset, customWidthCm, customHeightCm),
    [sizePreset, customWidthCm, customHeightCm],
  );

  const qrContrast = useMemo(
    () => computeHexContrastRatio(colors.qrDark, colors.cardBg),
    [colors.qrDark, colors.cardBg],
  );

  const buildRenderOptions = useCallback(
    () => ({
      targetUrl,
      headline,
      subline,
      driverTag,
      featureStripText,
      footerNote,
      steps,
      domainLabel,
      qrEmblemText,
      showQrEmblem,
      locale,
      templateId,
      sizePreset,
      customWidthCm,
      customHeightCm,
      layoutPreset,
      edgePattern,
      elements,
      colors,
      borderWidth,
      borderRadius,
      qrBorderRadius,
      extraTexts,
    }),
    [
      targetUrl,
      headline,
      subline,
      driverTag,
      featureStripText,
      footerNote,
      steps,
      domainLabel,
      qrEmblemText,
      showQrEmblem,
      locale,
      templateId,
      sizePreset,
      customWidthCm,
      customHeightCm,
      layoutPreset,
      edgePattern,
      elements,
      colors,
      borderWidth,
      borderRadius,
      qrBorderRadius,
      extraTexts,
    ],
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void generateDriverDecalCanvas(buildRenderOptions())
        .then((canvas) => {
          if (cancelled) return;
          setPreviewUrl(canvas.toDataURL('image/png'));
          canvas.width = 0;
          canvas.height = 0;
        })
        .catch(() => {
          /* Safe ignore */
        });
    }, 65);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, buildRenderOptions]);

  if (!open) return null;

  const isCoreElement = (id: string): id is DecalElementId =>
    (ELEMENT_ORDER as readonly string[]).includes(id);

  const selectedExtra = extraTexts.find((it) => it.id === selectedTarget) ?? null;
  const selectedCore: DecalElementId | null = isCoreElement(selectedTarget) ? selectedTarget : null;

  const updateCoreElement = (
    id: DecalElementId,
    patch: Partial<DecalElementsMap[DecalElementId]>,
  ) => {
    setElements((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const updateExtraText = (id: string, patch: Partial<DecalExtraTextItem>) => {
    setExtraTexts((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleSelectTemplate = (id: DecalTemplateId) => {
    setTemplateId(id);
    setColors(getTemplateColors(id));
  };

  const handleSelectSizePreset = (preset: DecalSizePresetId) => {
    setSizePreset(preset);
    const meta = DECAL_SIZE_PRESETS.find((s) => s.id === preset);
    if (meta && preset !== 'custom') {
      setCustomWidthCm(meta.widthCm);
      setCustomHeightCm(meta.heightCm);
      setLayoutPreset(meta.recommendedLayout);
      setElements(buildDecalElementsForLayout(meta.recommendedLayout));
    }
  };

  const handleSelectLayout = (layout: DecalLayoutPresetId) => {
    setLayoutPreset(layout);
    setElements(buildDecalElementsForLayout(layout));
  };

  const handleAddExtraText = (initialText?: string, usePill = false) => {
    const id = `extra-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const next: DecalExtraTextItem = {
      id,
      text: initialText || (locale === 'vi' ? 'Bác tài 5★ · Chụp miễn phí!' : '5★ Rider · Free Booth!'),
      xPct: 0.5,
      yPct: Math.min(0.95, 0.232 + extraTexts.length * 0.045),
      scale: 0.78,
      color: usePill ? colors.trustInk : colors.ink,
      bgColor: usePill ? colors.trustBg : null,
      align: 'center',
    };
    setExtraTexts((prev) => [...prev, next]);
    setSelectedTarget(id);
  };

  const handleAddStep = () => {
    if (steps.length >= 4) return;
    const nextNum = `0${steps.length + 1}`;
    setSteps((prev) => [
      ...prev,
      {
        id: `step-${Date.now().toString(36)}`,
        num: nextNum,
        label: locale === 'vi' ? 'TẢI ẢNH NGAY' : 'SAVE STRIP',
      },
    ]);
    updateCoreElement('steps', { visible: true });
  };

  const handleRemoveStep = (id: string) => {
    setSteps((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        updateCoreElement('steps', { visible: false });
      }
      return next;
    });
  };

  const handleResetAll = () => {
    setTemplateId('minimal-white');
    setColors(getTemplateColors('minimal-white'));
    setSizePreset('a5-portrait');
    setCustomWidthCm(14.8);
    setCustomHeightCm(21.0);
    setLayoutPreset('classic-center');
    setEdgePattern('none');
    setElements(buildDecalElementsForLayout('classic-center'));
    setBorderWidth(10);
    setBorderRadius(56);
    setQrBorderRadius(52);
    setTargetUrl(defaultUrl);
    setHeadline(defaultHeadline);
    setSubline(defaultSubline);
    setDriverTag(defaultTag);
    setFeatureStripText(defaultFeatureStrip);
    setFooterNote(defaultFooter);
    setDomainLabel('');
    setQrEmblemText('FREE');
    setShowQrEmblem(true);
    setSteps(getDefaultDecalSteps(locale));
    setExtraTexts([]);
    setSelectedTarget('headline');
  };

  const findClosestTargetAt = (nx: number, ny: number): string => {
    let bestId = selectedTarget;
    let bestDist = Infinity;
    for (const id of ELEMENT_ORDER) {
      const el = elements[id];
      if (!el.visible) continue;
      const d = Math.hypot(el.xPct - nx, el.yPct - ny);
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
      }
    }
    for (const it of extraTexts) {
      const d = Math.hypot(it.xPct - nx, it.yPct - ny);
      if (d < bestDist) {
        bestDist = d;
        bestId = it.id;
      }
    }
    return bestId;
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = previewStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const nx = Math.min(0.95, Math.max(0.05, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.96, Math.max(0.04, (e.clientY - rect.top) / rect.height));
    const picked = findClosestTargetAt(nx, ny);
    setSelectedTarget(picked);
    setIsDraggingStage(true);
    dragStateRef.current = { targetId: picked, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const stage = previewStageRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const nx = Math.min(0.95, Math.max(0.05, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.96, Math.max(0.04, (e.clientY - rect.top) / rect.height));
    const rx = Math.round(nx * 1000) / 1000;
    const ry = Math.round(ny * 1000) / 1000;

    if (isCoreElement(drag.targetId)) {
      updateCoreElement(drag.targetId, { xPct: rx, yPct: ry });
    } else {
      updateExtraText(drag.targetId, { xPct: rx, yPct: ry });
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
      setIsDraggingStage(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const canvas = await generateDriverDecalCanvas(buildRenderOptions());
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Export decal failed'))),
          'image/png',
        );
      });
      const w = canvas.width;
      const h = canvas.height;
      canvas.width = 0;
      canvas.height = 0;
      triggerBrowserDownload(blob, `xeomptb-decal-${sizePreset}-${w}x${h}-300dpi.png`);
      showToast(
        locale === 'vi'
          ? `Đã tải Decal Custom 300 DPI (${w}×${h}px)!`
          : `Downloaded Custom 300-DPI Decal (${w}×${h}px)!`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-end justify-center overflow-y-auto bg-black/82 p-2 backdrop-blur-md sm:items-center sm:p-4"
      style={{ zIndex: 'var(--z-modal)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.decal.title}
      data-testid="driver-decal-modal"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="bezel-shell my-auto w-full max-w-5xl"
      >
        <div className="bezel-core flex max-h-[94dvh] w-full flex-col overflow-hidden">
          {/* Header */}
          <div
            className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis)' }}
              >
                <QrCode size={20} weight="bold" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold sm:text-lg">
                  {locale === 'vi' ? 'Xưởng thiết kế Decal QR tự do' : t.decal.title}
                </h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {locale === 'vi'
                    ? 'Thêm/bớt từng khối, bước 01-02-03, kéo thả vị trí, chỉnh cỡ to nhỏ & phối mọi màu'
                    : 'Add/remove blocks & 01-02-03 steps, drag anywhere, scale & recolor everything'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetAll}
                data-testid="decal-reset-btn"
                title={locale === 'vi' ? 'Đặt lại mặc định' : 'Reset defaults'}
                className="flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors hover:bg-[var(--surface-2)]"
                style={{ borderColor: 'var(--border)' }}
              >
                <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
                <span className="hidden sm:inline">{locale === 'vi' ? 'Mặc định' : 'Reset'}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
                style={{ borderColor: 'var(--border)' }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Main 2-Column Studio Body */}
          <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 sm:grid-cols-12 sm:p-5">
            {/* LEFT: Clean Unobstructed Direct-Drag Live Decal Preview */}
            <div className="flex flex-col items-center justify-start gap-2.5 sm:col-span-5">
              <div className="flex w-full max-w-[340px] items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1 font-bold" style={{ color: 'var(--muted)' }}>
                  <ArrowsOutCardinal size={14} style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                  <span>
                    {locale === 'vi'
                      ? 'Chạm & kéo trực tiếp trên Decal để dời vị trí'
                      : 'Touch & drag directly on Decal to move'}
                  </span>
                </span>
              </div>

              <div
                className="photo-sheen flex w-full max-w-[340px] items-center justify-center overflow-hidden rounded-2xl border p-2.5 shadow-[0_24px_54px_-18px_rgba(15,23,42,0.35)]"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {previewUrl ? (
                  <div
                    ref={previewStageRef}
                    onPointerDown={handleStagePointerDown}
                    onPointerMove={handleStagePointerMove}
                    onPointerUp={handleStagePointerUp}
                    onPointerCancel={handleStagePointerUp}
                    className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-xl active:cursor-grabbing"
                    style={{
                      aspectRatio: `${resolvedSize.width} / ${resolvedSize.height}`,
                      maxHeight: '420px',
                    }}
                  >
                    <img
                      src={previewUrl}
                      alt="Driver Back-Decal QR Preview"
                      draggable={false}
                      className="h-full w-full object-contain"
                      data-testid="decal-preview-img"
                    />

                    {/* Subtle non-intrusive visual crosshair ONLY while dragging or in Position tab (zero text obstruction!) */}
                    {(isDraggingStage || activeTab === 'position') &&
                      (() => {
                        const pos = selectedCore
                          ? elements[selectedCore].visible
                            ? elements[selectedCore]
                            : null
                          : selectedExtra;
                        if (!pos) return null;
                        const label = selectedCore
                          ? DECAL_ELEMENT_LABELS[selectedCore][locale]
                          : locale === 'vi'
                            ? 'Chữ tự do'
                            : 'Custom Text';
                        return (
                          <div
                            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-lg"
                            style={{
                              left: `${pos.xPct * 100}%`,
                              top: `${pos.yPct * 100}%`,
                              backgroundColor: 'var(--hivis)',
                            }}
                          >
                            ↔ {label}
                          </div>
                        );
                      })()}
                  </div>
                ) : (
                  <div className="flex h-72 items-center justify-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <Sparkle size={16} className="animate-spin" />
                    <span>{locale === 'vi' ? 'Đang dựng Poster 300 DPI...' : 'Rendering 300-DPI Poster...'}</span>
                  </div>
                )}
              </div>

              <span className="font-mono-tabular text-center text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                {resolvedSize.widthCm}×{resolvedSize.heightCm}cm · {resolvedSize.width}×{resolvedSize.height}px · 300 DPI · ECC-H
              </span>

              {qrContrast < 4.2 && (
                <div
                  className="flex w-full max-w-[340px] items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--sunny-soft)',
                    borderColor: 'var(--sunny)',
                    color: 'var(--sunny)',
                  }}
                >
                  <Warning size={16} weight="fill" className="shrink-0" aria-hidden="true" />
                  <span>
                    {locale === 'vi'
                      ? 'Độ tương phản mã QR hơi thấp — nên chọn chấm QR tối & nền hộp QR sáng để quét siêu nhạy!'
                      : 'Low QR contrast — pick a darker QR dot color on a light QR box for fast scanning!'}
                  </span>
                </div>
              )}
            </div>

            {/* RIGHT: 4 Clean Studio Customization Tabs */}
            <div className="flex flex-col justify-between gap-4 sm:col-span-7">
              <div className="space-y-3.5">
                {/* Tab Bar */}
                <div
                  className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5"
                  role="tablist"
                  aria-label="Decal customizer sections"
                >
                  {(
                    [
                      { id: 'template', icon: FrameCorners, vi: 'Mẫu & Khổ', en: 'Size & Style' },
                      { id: 'content', icon: TextT, vi: 'Chữ & Bước', en: 'Text & Steps' },
                      { id: 'position', icon: Sliders, vi: 'Vị trí & Cỡ', en: 'Position & Size' },
                      { id: 'colors', icon: Palette, vi: 'Màu sắc', en: 'All Colors' },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`decal-tab-${tab.id}`}
                        onClick={() => setActiveTab(tab.id)}
                        className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-all active:scale-95"
                        style={{
                          backgroundColor: active ? 'var(--hivis)' : 'var(--bg)',
                          color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                          borderColor: active ? 'var(--hivis)' : 'var(--border)',
                        }}
                      >
                        <Icon size={15} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                        <span className="whitespace-nowrap">{locale === 'vi' ? tab.vi : tab.en}</span>
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: TEMPLATES, PRINT SIZE, 5 LAYOUTS (INCL. CLASSIC 3-STEP), EDGE PATTERN & BORDER */}
                {activeTab === 'template' && (
                  <div className="space-y-3.5">
                    <div>
                      <p className="mb-1.5 text-xs font-bold">
                        {locale === 'vi' ? '1. Chọn nhanh phong cách Decal (5 mẫu xưởng in)' : '1. Starter Print Templates'}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {DECAL_TEMPLATES.map((tpl) => {
                          const active = templateId === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              data-testid={`decal-tpl-${tpl.id}`}
                              onClick={() => handleSelectTemplate(tpl.id)}
                              className="flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-all active:scale-[0.98]"
                              style={{
                                backgroundColor: active ? 'var(--hivis-soft)' : 'var(--bg)',
                                borderColor: active ? 'var(--hivis)' : 'var(--border)',
                              }}
                            >
                              <span
                                className="h-5 w-5 shrink-0 rounded-md border"
                                style={{
                                  backgroundColor: tpl.bgPrimary,
                                  borderColor: tpl.accent,
                                  boxShadow: `inset 0 0 0 2px ${tpl.accent}`,
                                }}
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {locale === 'vi' ? tpl.labelVi : tpl.labelEn}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-xs font-bold">
                        {locale === 'vi' ? '2. Khổ in Decal (to / nhỏ / tự nhập cm)' : '2. Decal Print Size'}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {DECAL_SIZE_PRESETS.map((sz) => {
                          const active = sizePreset === sz.id;
                          return (
                            <button
                              key={sz.id}
                              type="button"
                              data-testid={`decal-size-${sz.id}`}
                              onClick={() => handleSelectSizePreset(sz.id)}
                              className="min-h-[38px] rounded-xl border px-2.5 text-left text-xs font-bold transition-all active:scale-95"
                              style={{
                                backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                                color: active ? 'var(--primary-ink)' : 'var(--ink)',
                                borderColor: active ? 'var(--primary)' : 'var(--border)',
                              }}
                            >
                              <span className="block truncate">{locale === 'vi' ? sz.labelVi : sz.labelEn}</span>
                            </button>
                          );
                        })}
                      </div>

                      {sizePreset === 'custom' && (
                        <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                          <label className="text-xs">
                            <span className="mb-1 block font-bold">{locale === 'vi' ? 'Chiều rộng (cm)' : 'Width (cm)'}</span>
                            <input
                              type="number"
                              min={6}
                              max={40}
                              step={0.5}
                              data-testid="decal-custom-width-cm"
                              value={customWidthCm}
                              onChange={(e) => setCustomWidthCm(Number(e.target.value) || 14.8)}
                              className="font-mono-tabular min-h-[36px] w-full rounded-lg border px-2.5 text-xs font-bold"
                              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                            />
                          </label>
                          <label className="text-xs">
                            <span className="mb-1 block font-bold">{locale === 'vi' ? 'Chiều cao (cm)' : 'Height (cm)'}</span>
                            <input
                              type="number"
                              min={6}
                              max={40}
                              step={0.5}
                              data-testid="decal-custom-height-cm"
                              value={customHeightCm}
                              onChange={(e) => setCustomHeightCm(Number(e.target.value) || 21)}
                              className="font-mono-tabular min-h-[36px] w-full rounded-lg border px-2.5 text-xs font-bold"
                              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mb-1.5 text-xs font-bold">
                        {locale === 'vi' ? '3. Kiểu bố cục (Ít chữ gọn / Đầy đủ 3 bước 01-02-03)' : '3. Layout Arrangement'}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {DECAL_LAYOUT_PRESETS.map((ly) => {
                          const active = layoutPreset === ly.id;
                          return (
                            <button
                              key={ly.id}
                              type="button"
                              data-testid={`decal-layout-${ly.id}`}
                              onClick={() => handleSelectLayout(ly.id)}
                              className="min-h-[38px] rounded-xl border px-3 text-left text-xs font-bold transition-all active:scale-95"
                              style={{
                                backgroundColor: active ? 'var(--hivis-soft)' : 'var(--bg)',
                                color: active ? 'var(--hivis-text)' : 'var(--ink)',
                                borderColor: active ? 'var(--hivis)' : 'var(--border)',
                              }}
                            >
                              {locale === 'vi' ? ly.labelVi : ly.labelEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2.5 rounded-2xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <div>
                        <p className="mb-1.5 text-xs font-bold">
                          {locale === 'vi' ? '4. Họa tiết viền Decal (Caro Xe Ôm / Nét đứt / Góc máy ảnh)' : '4. Decorative Edge Pattern'}
                        </p>
                        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
                          {DECAL_EDGE_PATTERNS.map((ep) => {
                            const active = edgePattern === ep.id;
                            return (
                              <button
                                key={ep.id}
                                type="button"
                                data-testid={`decal-edge-${ep.id}`}
                                onClick={() => setEdgePattern(ep.id)}
                                className="min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-bold transition-all active:scale-95"
                                style={{
                                  backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                                  color: active ? 'var(--primary-ink)' : 'var(--ink)',
                                  borderColor: active ? 'var(--primary)' : 'var(--border)',
                                }}
                              >
                                {locale === 'vi' ? ep.labelVi : ep.labelEn}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <label className="text-xs">
                          <div className="mb-1 flex justify-between font-bold">
                            <span>{locale === 'vi' ? 'Độ dày viền' : 'Border Width'}</span>
                            <span className="font-mono-tabular">{borderWidth}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={28}
                            step={2}
                            value={borderWidth}
                            onChange={(e) => setBorderWidth(Number(e.target.value))}
                            className="w-full accent-[var(--hivis)]"
                          />
                        </label>
                        <label className="text-xs">
                          <div className="mb-1 flex justify-between font-bold">
                            <span>{locale === 'vi' ? 'Bo góc viền' : 'Corner Radius'}</span>
                            <span className="font-mono-tabular">{borderRadius}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={120}
                            step={4}
                            value={borderRadius}
                            onChange={(e) => setBorderRadius(Number(e.target.value))}
                            className="w-full accent-[var(--hivis)]"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: ADD/REMOVE ALL 8 MODULAR BLOCKS, EDIT 01-02-03 STEPS, FEATURE STRIP & UNLIMITED FREE TEXTS */}
                {activeTab === 'content' && (
                  <div className="space-y-3">
                    {/* Quick 1-Tap Add/Remove Bar for ALL 8 Built-in Blocks */}
                    <div className="space-y-1.5 rounded-2xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <span className="text-xs font-bold">
                        {locale === 'vi'
                          ? 'Bật / Tắt nhanh các khối trên Decal (thêm hoặc bớt 1 chạm):'
                          : 'Toggle Decal Sections ON / OFF:'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ELEMENT_ORDER.map((id) => {
                          const vis = elements[id].visible;
                          return (
                            <button
                              key={`toggle-${id}`}
                              type="button"
                              data-testid={`decal-toggle-${id}`}
                              onClick={() => updateCoreElement(id, { visible: !vis })}
                              className="flex min-h-[34px] items-center gap-1 rounded-full border px-2.5 text-xs font-bold transition-all active:scale-95"
                              style={{
                                backgroundColor: vis ? 'var(--mint-soft)' : 'var(--surface)',
                                color: vis ? 'var(--mint)' : 'var(--muted)',
                                borderColor: vis ? 'var(--mint)' : 'var(--border)',
                              }}
                            >
                              {vis ? <Eye size={13} weight="bold" /> : <EyeSlash size={13} />}
                              <span>{DECAL_ELEMENT_LABELS[id][locale]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Core Text Fields */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="block text-xs sm:col-span-2">
                        <span className="mb-1 block font-bold">{t.decal.urlLabel}</span>
                        <input
                          type="url"
                          value={targetUrl}
                          onChange={(e) => setTargetUrl(e.target.value)}
                          className="font-mono-tabular min-h-[38px] w-full rounded-xl border px-3 text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-bold">{t.decal.headlineLabel}</span>
                        <input
                          type="text"
                          maxLength={40}
                          value={headline}
                          data-testid="decal-headline-input"
                          onChange={(e) => setHeadline(e.target.value)}
                          className="min-h-[38px] w-full rounded-xl border px-3 text-xs font-bold"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-bold">{t.decal.driverTagLabel}</span>
                        <input
                          type="text"
                          maxLength={36}
                          value={driverTag}
                          onChange={(e) => setDriverTag(e.target.value)}
                          className="font-mono-tabular min-h-[38px] w-full rounded-xl border px-3 text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-bold">{t.decal.sublineLabel}</span>
                        <input
                          type="text"
                          maxLength={64}
                          value={subline}
                          onChange={(e) => setSubline(e.target.value)}
                          className="min-h-[38px] w-full rounded-xl border px-3 text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 flex items-center justify-between font-bold">
                          <span>{locale === 'vi' ? 'Nhãn giữa mã QR' : 'QR Center Emblem'}</span>
                          <button
                            type="button"
                            onClick={() => setShowQrEmblem((v) => !v)}
                            className="text-[11px] font-bold underline"
                            style={{ color: showQrEmblem ? 'var(--mint)' : 'var(--muted)' }}
                          >
                            {showQrEmblem ? 'Hiện' : 'Ẩn'}
                          </button>
                        </span>
                        <input
                          type="text"
                          maxLength={8}
                          value={qrEmblemText}
                          onChange={(e) => setQrEmblemText(e.target.value)}
                          className="font-mono-tabular min-h-[38px] w-full rounded-xl border px-3 text-xs font-bold uppercase"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs sm:col-span-2">
                        <span className="mb-1 block font-bold">
                          {locale === 'vi' ? 'Dải tính năng nổi bật (bật "Dải tính năng" ở trên để hiện)' : 'Feature Highlights Strip'}
                        </span>
                        <input
                          type="text"
                          maxLength={88}
                          value={featureStripText}
                          onChange={(e) => setFeatureStripText(e.target.value)}
                          className="min-h-[38px] w-full rounded-xl border px-3 text-xs font-semibold"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-bold">
                          {locale === 'vi' ? 'Chữ hiển thị khung tên miền' : 'Domain Pill Text'}
                        </span>
                        <input
                          type="text"
                          maxLength={40}
                          placeholder="xeomptb.io.vn"
                          value={domainLabel}
                          onChange={(e) => setDomainLabel(e.target.value)}
                          className="font-mono-tabular min-h-[38px] w-full rounded-xl border px-3 text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-bold">
                          {locale === 'vi' ? 'Dòng cam kết cuối Decal' : 'Footer Note'}
                        </span>
                        <input
                          type="text"
                          maxLength={84}
                          value={footerNote}
                          onChange={(e) => setFooterNote(e.target.value)}
                          className="min-h-[38px] w-full rounded-xl border px-3 text-xs"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        />
                      </label>
                    </div>

                    {/* Modular Guide Steps Builder (01 · 02 · 03 · 04 like the classic decal!) */}
                    <div className="space-y-2 rounded-2xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          {locale === 'vi'
                            ? `Các ô bước hướng dẫn (${steps.length}/4 bước)`
                            : `Guide Step Cards (${steps.length}/4)`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateCoreElement('steps', { visible: !elements.steps.visible })}
                            className="min-h-[30px] rounded-full border px-2.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: elements.steps.visible ? 'var(--mint-soft)' : 'var(--surface)',
                              color: elements.steps.visible ? 'var(--mint)' : 'var(--muted)',
                              borderColor: elements.steps.visible ? 'var(--mint)' : 'var(--border)',
                            }}
                          >
                            {elements.steps.visible ? 'Đang hiện' : 'Đang ẩn'}
                          </button>
                          <button
                            type="button"
                            disabled={steps.length >= 4}
                            data-testid="decal-add-step-btn"
                            onClick={handleAddStep}
                            className="flex min-h-[30px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold disabled:opacity-40"
                            style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis-text)', borderColor: 'var(--hivis)' }}
                          >
                            <Plus size={12} weight="bold" />
                            <span>{locale === 'vi' ? 'Thêm bước' : 'Add step'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {steps.map((st, idx) => (
                          <div key={st.id} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              maxLength={4}
                              aria-label={`Step ${idx + 1} number`}
                              value={st.num}
                              onChange={(e) =>
                                setSteps((prev) =>
                                  prev.map((x) => (x.id === st.id ? { ...x, num: e.target.value } : x)),
                                )
                              }
                              className="font-mono-tabular min-h-[34px] w-12 rounded-lg border px-2 text-center text-xs font-bold"
                              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                            />
                            <input
                              type="text"
                              maxLength={28}
                              aria-label={`Step ${idx + 1} text`}
                              value={st.label}
                              onChange={(e) =>
                                setSteps((prev) =>
                                  prev.map((x) => (x.id === st.id ? { ...x, label: e.target.value } : x)),
                                )
                              }
                              className="min-h-[34px] flex-1 rounded-lg border px-2.5 text-xs font-semibold"
                              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                            />
                            <button
                              type="button"
                              aria-label={`Remove step ${idx + 1}`}
                              onClick={() => handleRemoveStep(st.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border"
                              style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                            >
                              <Trash size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Unlimited Extra Free Text Blocks + 1-Tap Quick Snippets */}
                    <div className="space-y-2 rounded-2xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          {locale === 'vi' ? 'Thêm dòng chữ tự do đặt bất kỳ đâu' : 'Extra Free Text Blocks'}
                        </span>
                        <button
                          type="button"
                          data-testid="decal-add-extra-text-btn"
                          onClick={() => handleAddExtraText()}
                          className="flex min-h-[32px] items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors hover:border-[var(--hivis)]"
                          style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis-text)', borderColor: 'var(--hivis)' }}
                        >
                          <Plus size={14} weight="bold" aria-hidden="true" />
                          <span>{locale === 'vi' ? 'Thêm dòng chữ' : 'Add Text'}</span>
                        </button>
                      </div>

                      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
                        {QUICK_EXTRA_SNIPPETS.map((sn) => (
                          <button
                            key={sn.vi}
                            type="button"
                            onClick={() =>
                              handleAddExtraText(locale === 'vi' ? sn.textVi : sn.textEn, Boolean(sn.pill))
                            }
                            className="min-h-[30px] shrink-0 rounded-full border px-2.5 text-[11px] font-bold transition-colors hover:border-[var(--primary)]"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                          >
                            {locale === 'vi' ? sn.vi : sn.en}
                          </button>
                        ))}
                      </div>

                      {extraTexts.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {extraTexts.map((it, idx) => (
                            <div key={it.id} className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                aria-label={`Extra decal text ${idx + 1}`}
                                value={it.text}
                                onChange={(e) => updateExtraText(it.id, { text: e.target.value })}
                                className="min-h-[36px] min-w-[140px] flex-1 rounded-xl border px-2.5 text-xs font-semibold"
                                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                              />
                              <input
                                type="color"
                                aria-label={`Text color for extra text ${idx + 1}`}
                                value={it.color}
                                onChange={(e) => updateExtraText(it.id, { color: e.target.value })}
                                className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateExtraText(it.id, {
                                    bgColor: it.bgColor ? null : colors.trustBg,
                                  })
                                }
                                className="min-h-[34px] rounded-lg border px-2 text-[10px] font-bold"
                                style={{
                                  backgroundColor: it.bgColor ? 'var(--primary)' : 'var(--surface)',
                                  color: it.bgColor ? 'var(--primary-ink)' : 'var(--ink)',
                                  borderColor: 'var(--border)',
                                }}
                              >
                                {locale === 'vi' ? 'Nền' : 'Pill'}
                              </button>
                              {it.bgColor && (
                                <input
                                  type="color"
                                  aria-label={`Background color for extra text ${idx + 1}`}
                                  value={it.bgColor}
                                  onChange={(e) => updateExtraText(it.id, { bgColor: e.target.value })}
                                  className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                                />
                              )}
                              <button
                                type="button"
                                aria-label={`Delete extra text ${idx + 1}`}
                                onClick={() => {
                                  setExtraTexts((prev) => prev.filter((x) => x.id !== it.id));
                                  if (selectedTarget === it.id) setSelectedTarget('headline');
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                                style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                              >
                                <Trash size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: POSITION (X/Y), SIZE SCALE (BIG/SMALL), ALIGNMENT & VISIBILITY */}
                {activeTab === 'position' && (
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1.5 text-xs font-bold">
                        {locale === 'vi'
                          ? 'Chọn thành phần muốn chỉnh to/nhỏ & vị trí:'
                          : 'Select block to scale & reposition:'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ELEMENT_ORDER.map((id) => {
                          const active = selectedTarget === id;
                          const vis = elements[id].visible;
                          return (
                            <button
                              key={id}
                              type="button"
                              data-testid={`decal-select-${id}`}
                              onClick={() => setSelectedTarget(id)}
                              className="flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-xs font-bold transition-all active:scale-95"
                              style={{
                                backgroundColor: active ? 'var(--hivis)' : 'var(--bg)',
                                color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                                borderColor: active ? 'var(--hivis)' : 'var(--border)',
                                opacity: vis ? 1 : 0.55,
                              }}
                            >
                              <span>{DECAL_ELEMENT_LABELS[id][locale]}</span>
                            </button>
                          );
                        })}

                        {extraTexts.map((it, idx) => {
                          const active = selectedTarget === it.id;
                          return (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() => setSelectedTarget(it.id)}
                              className="min-h-[34px] rounded-full border px-3 text-xs font-bold"
                              style={{
                                backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                                color: active ? 'var(--primary-ink)' : 'var(--ink)',
                                borderColor: active ? 'var(--primary)' : 'var(--border)',
                              }}
                            >
                              {locale === 'vi' ? `Chữ tự do #${idx + 1}` : `Extra #${idx + 1}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedCore && (
                      <div
                        className="space-y-3 rounded-2xl border p-3.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold">
                            {DECAL_ELEMENT_LABELS[selectedCore][locale]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCoreElement(selectedCore, {
                                visible: !elements[selectedCore].visible,
                              })
                            }
                            className="flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold"
                            style={{
                              backgroundColor: elements[selectedCore].visible
                                ? 'var(--mint-soft)'
                                : 'var(--surface)',
                              color: elements[selectedCore].visible
                                ? 'var(--mint)'
                                : 'var(--muted)',
                              borderColor: elements[selectedCore].visible
                                ? 'var(--mint)'
                                : 'var(--border)',
                            }}
                          >
                            {elements[selectedCore].visible ? (
                              <Eye size={14} weight="bold" />
                            ) : (
                              <EyeSlash size={14} weight="bold" />
                            )}
                            <span>
                              {elements[selectedCore].visible
                                ? locale === 'vi'
                                  ? 'Đang hiện'
                                  : 'Visible'
                                : locale === 'vi'
                                  ? 'Đã ẩn'
                                  : 'Hidden'}
                            </span>
                          </button>
                        </div>

                        <label className="block text-xs">
                          <div className="mb-1 flex items-center justify-between font-bold">
                            <span>
                              {selectedCore === 'qr'
                                ? locale === 'vi'
                                  ? 'Kích thước mã QR (to / nhỏ)'
                                  : 'QR Code Size'
                                : locale === 'vi'
                                  ? 'Kích thước khối / cỡ chữ (to / nhỏ)'
                                  : 'Size Scale'}
                            </span>
                            <span className="font-mono-tabular">
                              {Math.round(elements[selectedCore].scale * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            data-testid="decal-element-scale-slider"
                            min={selectedCore === 'qr' ? 0.3 : 0.45}
                            max={selectedCore === 'qr' ? 0.84 : 2.1}
                            step={0.02}
                            value={elements[selectedCore].scale}
                            onChange={(e) =>
                              updateCoreElement(selectedCore, { scale: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--hivis)]"
                          />
                        </label>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="block text-xs">
                            <div className="mb-1 flex items-center justify-between font-bold">
                              <span>{locale === 'vi' ? 'Vị trí Ngang (Trái ↔ Phải)' : 'Horizontal X'}</span>
                              <span className="font-mono-tabular">
                                {Math.round(elements[selectedCore].xPct * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.05}
                              max={0.95}
                              step={0.01}
                              value={elements[selectedCore].xPct}
                              onChange={(e) =>
                                updateCoreElement(selectedCore, { xPct: Number(e.target.value) })
                              }
                              className="w-full accent-[var(--hivis)]"
                            />
                          </label>

                          <label className="block text-xs">
                            <div className="mb-1 flex items-center justify-between font-bold">
                              <span>{locale === 'vi' ? 'Vị trí Dọc (Trên ↕ Dưới)' : 'Vertical Y'}</span>
                              <span className="font-mono-tabular">
                                {Math.round(elements[selectedCore].yPct * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.04}
                              max={0.96}
                              step={0.01}
                              value={elements[selectedCore].yPct}
                              onChange={(e) =>
                                updateCoreElement(selectedCore, { yPct: Number(e.target.value) })
                              }
                              className="w-full accent-[var(--hivis)]"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                              {locale === 'vi' ? 'Căn lề:' : 'Align:'}
                            </span>
                            {(['left', 'center', 'right'] as DecalTextAlign[]).map((al) => (
                              <button
                                key={al}
                                type="button"
                                aria-label={`Align ${al}`}
                                onClick={() => updateCoreElement(selectedCore, { align: al })}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                                style={{
                                  backgroundColor:
                                    elements[selectedCore].align === al
                                      ? 'var(--primary)'
                                      : 'var(--surface)',
                                  color:
                                    elements[selectedCore].align === al
                                      ? 'var(--primary-ink)'
                                      : 'var(--ink)',
                                  borderColor: 'var(--border)',
                                }}
                              >
                                {al === 'left' ? (
                                  <TextAlignLeft size={14} />
                                ) : al === 'center' ? (
                                  <TextAlignCenter size={14} />
                                ) : (
                                  <TextAlignRight size={14} />
                                )}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => updateCoreElement(selectedCore, { xPct: 0.5 })}
                            className="min-h-[32px] rounded-lg border px-2.5 text-xs font-bold"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                          >
                            {locale === 'vi' ? 'Căn giữa ngang (50%)' : 'Center X (50%)'}
                          </button>
                        </div>

                        {selectedCore === 'qr' && (
                          <label className="block border-t pt-2.5 text-xs" style={{ borderColor: 'var(--border)' }}>
                            <div className="mb-1 flex justify-between font-bold">
                              <span>{locale === 'vi' ? 'Bo góc hộp QR' : 'QR Box Corner Radius'}</span>
                              <span className="font-mono-tabular">{qrBorderRadius}px</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={110}
                              step={4}
                              value={qrBorderRadius}
                              onChange={(e) => setQrBorderRadius(Number(e.target.value))}
                              className="w-full accent-[var(--hivis)]"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    {selectedExtra && (
                      <div
                        className="space-y-3 rounded-2xl border p-3.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold">
                            {locale === 'vi' ? 'Chỉnh dòng chữ tự do' : 'Custom Extra Text'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setExtraTexts((prev) => prev.filter((x) => x.id !== selectedExtra.id));
                              setSelectedTarget('headline');
                            }}
                            className="flex items-center gap-1 text-xs font-bold"
                            style={{ color: 'var(--danger)' }}
                          >
                            <Trash size={14} />
                            <span>{locale === 'vi' ? 'Xóa chữ' : 'Delete'}</span>
                          </button>
                        </div>
                        <label className="block text-xs">
                          <div className="mb-1 flex justify-between font-bold">
                            <span>{locale === 'vi' ? 'Cỡ chữ (to / nhỏ)' : 'Text Size'}</span>
                            <span className="font-mono-tabular">{Math.round(selectedExtra.scale * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.45}
                            max={2.2}
                            step={0.05}
                            value={selectedExtra.scale}
                            onChange={(e) =>
                              updateExtraText(selectedExtra.id, { scale: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--hivis)]"
                          />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-xs">
                            <div className="mb-1 flex justify-between font-bold">
                              <span>X</span>
                              <span className="font-mono-tabular">{Math.round(selectedExtra.xPct * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0.05}
                              max={0.95}
                              step={0.01}
                              value={selectedExtra.xPct}
                              onChange={(e) =>
                                updateExtraText(selectedExtra.id, { xPct: Number(e.target.value) })
                              }
                              className="w-full accent-[var(--hivis)]"
                            />
                          </label>
                          <label className="block text-xs">
                            <div className="mb-1 flex justify-between font-bold">
                              <span>Y</span>
                              <span className="font-mono-tabular">{Math.round(selectedExtra.yPct * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0.04}
                              max={0.96}
                              step={0.01}
                              value={selectedExtra.yPct}
                              onChange={(e) =>
                                updateExtraText(selectedExtra.id, { yPct: Number(e.target.value) })
                              }
                              className="w-full accent-[var(--hivis)]"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: FULL UNLIMITED COLOR CUSTOMIZER FOR EVERY SINGLE PART */}
                {activeTab === 'colors' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold">
                        {locale === 'vi'
                          ? 'Chọn màu tùy ý cho từng thành phần trên Decal'
                          : 'Customize Every Decal Color'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setColors((c) => ({ ...c, bgSecondary: c.bgPrimary }))}
                        className="min-h-[30px] rounded-full border px-2.5 text-[11px] font-bold"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        {locale === 'vi' ? 'Nền 1 màu phẳng' : 'Solid Flat BG'}
                      </button>
                    </div>

                    <div className="space-y-1.5 rounded-2xl border p-2.5" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                      <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        {locale === 'vi' ? 'Chạm đổi nhanh màu nền Decal' : 'Quick Background Swatches'}
                      </span>
                      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
                        {DECAL_QUICK_SWATCHES.map((hex) => (
                          <button
                            key={`decal-sw-${hex}`}
                            type="button"
                            aria-label={`Decal background ${hex}`}
                            onClick={() =>
                              setColors((prev) => ({
                                ...prev,
                                bgPrimary: hex,
                                bgSecondary: hex,
                              }))
                            }
                            className="h-7 w-7 shrink-0 rounded-full border-2 transition-transform active:scale-90"
                            style={{
                              backgroundColor: hex,
                              borderColor:
                                colors.bgPrimary === hex ? 'var(--hivis)' : 'var(--border)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {COLOR_FIELDS.map((field) => (
                        <label
                          key={field.key}
                          className="flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                        >
                          <span className="truncate">{locale === 'vi' ? field.vi : field.en}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="font-mono-tabular text-[10px] uppercase" style={{ color: 'var(--muted)' }}>
                              {colors[field.key]}
                            </span>
                            <input
                              type="color"
                              aria-label={locale === 'vi' ? field.vi : field.en}
                              data-testid={`decal-color-${field.key}`}
                              value={colors[field.key]}
                              onChange={(e) =>
                                setColors((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.value,
                                }))
                              }
                              className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDownload()}
                data-testid="download-decal-btn"
                className="btn-studio btn-hivis w-full !min-h-[50px]"
              >
                <DownloadSimple size={19} weight="bold" aria-hidden="true" />
                <span>
                  {locale === 'vi'
                    ? `Tải Decal 300 DPI (${resolvedSize.width}×${resolvedSize.height}px)`
                    : `Download 300-DPI Decal (${resolvedSize.width}×${resolvedSize.height}px)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
