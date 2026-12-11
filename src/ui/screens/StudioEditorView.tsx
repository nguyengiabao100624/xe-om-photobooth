import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowsOutSimple,
  Camera,
  Check,
  Clock,
  Crop,
  DownloadSimple,
  Eraser,
  FilmStrip,
  FloppyDisk,
  FrameCorners,
  Image as ImageIcon,
  PaintBrush,
  Palette,
  Printer,
  Sticker,
  TextAlignCenter,
  TextAlignLeft,
  TextAlignRight,
  TextT,
  Trash,
  VideoCamera,
  X,
} from '@phosphor-icons/react';
import {
  ALL_CHECKIN_STATUS_IDS,
  CHECKIN_STATUS_CATALOG,
} from '@/core/checkin/checkinDomain';
import { DEFAULT_FILTER } from '@/core/fsm/boothMachine';
import { ALL_LAYOUT_IDS, LAYOUT_CATALOG } from '@/core/layouts/layoutSolver';
import {
  addOverlay,
  appendBrushPoint,
  bringOverlayToFront,
  clearBrushStrokes,
  removeLastBrushStroke,
  removeOverlay,
  updateOverlay,
} from '@/core/overlays/overlayOps';
import type {
  BrushPoint,
  BrushStroke,
  CheckInStampStyle,
  ExportFormat,
  FrameConfig,
  StickerOverlay,
  TextOverlay,
} from '@/core/types';
import {
  ALL_FRAME_IDS,
  CUSTOM_FRAME_SWATCHES,
  FRAME_STYLES,
  STICKER_CATALOG,
  type FrameCategory,
  type StickerCategory,
} from '@/engine/compositor/frameStyles';
import { composeStripCanvas } from '@/engine/compositor/stripCompositor';
import { decodeUploadedImageSafe } from '@/engine/upload/imageDecoder';
import {
  ALL_FILTER_IDS,
  FILTER_PRESETS,
  type FilterCategory,
} from '@/engine/webgl/filterPresets';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';
import { StickerThumb } from '@/ui/components/StickerThumb';

type StudioTab = 'frame' | 'checkin' | 'color' | 'decor' | 'export';

const BRUSH_COLORS = ['#ffffff', '#09090b', '#22c55e', '#dc4c36', '#2563eb', '#f59e0b', '#ec4899'];
const TEXT_COLORS = ['#ffffff', '#111113', '#22c55e', '#dc4c36', '#2563eb', '#fbbf24', '#f472b6'];

const FRAME_CATEGORIES: Array<{ id: FrameCategory; vi: string; en: string }> = [
  { id: 'xeom', vi: 'Xe Ôm', en: 'Street Ride' },
  { id: 'checkin', vi: 'Chấm công', en: 'Time-Card' },
  { id: 'korean', vi: 'Hàn Quốc', en: 'K-Studio' },
  { id: 'retro', vi: 'Retro / Phim', en: 'Retro & Film' },
];

const FILTER_CATEGORIES: Array<{ id: FilterCategory; vi: string; en: string }> = [
  { id: 'korean', vi: 'Hàn Quốc', en: 'Korean' },
  { id: 'film', vi: 'Phim 35mm', en: '35mm Film' },
  { id: 'street', vi: 'Đường phố', en: 'Street' },
  { id: 'mono', vi: 'Đen trắng', en: 'Mono' },
  { id: 'y2k', vi: 'Y2K', en: 'Y2K' },
];

const STICKER_CATEGORIES: Array<{ id: StickerCategory; vi: string; en: string }> = [
  { id: 'props', vi: 'Phụ kiện', en: 'Props' },
  { id: 'xeom', vi: 'Xe Ôm', en: 'Xe Ôm' },
  { id: 'checkin', vi: 'Chấm công', en: 'Check-In' },
  { id: 'y2k', vi: 'Y2K Cute', en: 'Y2K Cute' },
  { id: 'studio', vi: 'Phim', en: 'Studio' },
];

const DATE_FORMATS: FrameConfig['dateStampFormat'][] = [
  'YYYY.MM.DD',
  'DD/MM/YYYY',
  'YY.MM.DD HH:mm',
];

const EXPORT_ITEMS: Array<{
  format: ExportFormat;
  labelVi: string;
  labelEn: string;
  subVi: string;
  subEn: string;
  kind: 'image' | 'print' | 'motion';
}> = [
  {
    format: 'png-300dpi',
    labelVi: 'Ảnh gốc PNG 300 DPI',
    labelEn: 'Lossless PNG (300 DPI)',
    subVi: 'Nét căng không nén · chuẩn lưu giữ',
    subEn: 'Sharp lossless studio master',
    kind: 'image',
  },
  {
    format: 'story-9x16-png',
    labelVi: 'Card Story 9:16 (IG / TikTok)',
    labelEn: '9:16 Story Card',
    subVi: 'Nền studio sẵn sàng đăng Story',
    subEn: 'Framed 1080×1920 social ready',
    kind: 'image',
  },
  {
    format: 'print-4x6-pdf',
    labelVi: 'Bản in 4×6 inch (PDF)',
    labelEn: '4×6" Print Sheet (PDF)',
    subVi: 'Ghép sẵn 2 dải có đường cắt in tại nhà',
    subEn: '2-up home print layout with cut guide',
    kind: 'print',
  },
  {
    format: 'print-4x6-png',
    labelVi: 'Bản in 4×6 inch (PNG)',
    labelEn: '4×6" Print Sheet (PNG)',
    subVi: 'Đem ra tiệm ảnh in ngay khổ 10×15cm',
    subEn: 'Ready for 10×15cm photo lab print',
    kind: 'print',
  },
  {
    format: 'gif-boomerang',
    labelVi: 'Ảnh động Boomerang GIF',
    labelEn: 'Animated Boomerang GIF',
    subVi: 'Ghép chuyển động mượt chạy Web Worker',
    subEn: 'Looping retro motion sequence',
    kind: 'motion',
  },
  {
    format: 'video-live',
    labelVi: 'Video Live Moment (MP4/WebM)',
    labelEn: 'Live Moment Video (MP4)',
    subVi: 'Khoảnh khắc tạo dáng như máy Life4Cut',
    subEn: 'Behind-the-scenes clip export',
    kind: 'motion',
  },
  {
    format: 'jpg-high',
    labelVi: 'Ảnh JPEG nhẹ (95%)',
    labelEn: 'Compact JPEG (95%)',
    subVi: 'Nhẹ dung lượng để gửi Zalo/Messenger nhanh',
    subEn: 'Fast sharing file size',
    kind: 'image',
  },
  {
    format: 'webp-high',
    labelVi: 'Ảnh WebP hiện đại',
    labelEn: 'Modern WebP',
    subVi: 'Siêu gọn nhẹ cho web & blog',
    subEn: 'Compact web-ready format',
    kind: 'image',
  },
];

export function StudioEditorView() {
  const booth = useBoothStore((s) => s.booth);
  const dispatch = useBoothStore((s) => s.dispatch);
  const updateStudioWithHistory = useBoothStore((s) => s.updateStudioWithHistory);
  const undoStudio = useBoothStore((s) => s.undoStudio);
  const redoStudio = useBoothStore((s) => s.redoStudio);
  const canUndoStudio = useBoothStore((s) => s.canUndoStudio());
  const canRedoStudio = useBoothStore((s) => s.canRedoStudio());
  const saveCurrentToGallery = useBoothStore((s) => s.saveCurrentToGallery);
  const logCurrentCheckIn = useBoothStore((s) => s.logCurrentCheckIn);
  const showToast = useBoothStore((s) => s.showToast);

  const locale = booth.config.locale;
  const t = COPY[locale];

  const [activeTab, setActiveTab] = useState<StudioTab>(
    booth.studio.checkIn.enabled ? 'checkin' : 'frame',
  );
  const [frameCategory, setFrameCategory] = useState<FrameCategory>('xeom');
  const [filterCategory, setFilterCategory] = useState<FilterCategory>('korean');
  const [stickerCategory, setStickerCategory] = useState<StickerCategory>('props');
  const [activeCropSlotIdx, setActiveCropSlotIdx] = useState<number>(0);

  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [brushActive, setBrushActive] = useState(false);
  const [brushColor, setBrushColor] = useState('#ffffff');
  const [brushStyle, setBrushStyle] = useState<'pen' | 'highlighter' | 'neon'>('pen');
  const [brushWidthPct, setBrushWidthPct] = useState(0.012);
  const [newTextDraft, setNewTextDraft] = useState('');
  const [newTextColor, setNewTextColor] = useState('#ffffff');
  const [newTextBg, setNewTextBg] = useState<string | null>('#09090b');
  const [newTextFont, setNewTextFont] = useState<TextOverlay['fontFamily']>('sans');
  const [previewReady, setPreviewReady] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const customFrameInputRef = useRef<HTMLInputElement | null>(null);
  const activeStrokeRef = useRef<BrushPoint[] | null>(null);
  const dragStateRef = useRef<{
    overlayId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const isExporting = booth.fsm.phase === 'exporting';
  const exportProgress = booth.fsm.phase === 'exporting' ? booth.fsm.progressPct : 0;

  // Render live studio preview canvas pixel-accurately whenever document or selection changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    void composeStripCanvas({
      studio: booth.studio,
      capturedPool: booth.capturedPool,
      locale,
      scale: 0.65,
      targetCanvas: canvas,
      selectedOverlayId,
    }).then(() => {
      if (!cancelled) setPreviewReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [booth.studio, booth.capturedPool, locale, selectedOverlayId]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y Undo-Redo, Arrow-key overlay nudge, Delete overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoStudio();
        else undoStudio();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoStudio();
        return;
      }
      if (!selectedOverlayId) return;

      const step = e.shiftKey ? 0.04 : 0.012;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        updateStudioWithHistory((prev) => ({
          ...prev,
          overlays: updateOverlay(prev.overlays, selectedOverlayId, (item) =>
            item.kind === 'brush'
              ? item
              : { ...item, xPct: item.xPct + dx, yPct: item.yPct + dy },
          ),
        }));
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        updateStudioWithHistory((prev) => ({
          ...prev,
          overlays: removeOverlay(prev.overlays, selectedOverlayId),
        }));
        setSelectedOverlayId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redoStudio, selectedOverlayId, undoStudio, updateStudioWithHistory]);

  const toNormalizedPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { xPct: 0.5, yPct: 0.5 };
    const rect = canvas.getBoundingClientRect();
    return {
      xPct: (clientX - rect.left) / Math.max(1, rect.width),
      yPct: (clientY - rect.top) / Math.max(1, rect.height),
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isExporting) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = toNormalizedPoint(e.clientX, e.clientY);

    if (brushActive) {
      e.currentTarget.setPointerCapture(e.pointerId);
      activeStrokeRef.current = appendBrushPoint([], {
        xPct: pt.xPct,
        yPct: pt.yPct,
        pressure: e.pressure || 0.5,
      });
      return;
    }

    const sorted = [...booth.studio.overlays]
      .filter((o): o is StickerOverlay | TextOverlay => o.kind !== 'brush')
      .sort((a, b) => b.zIndex - a.zIndex);

    const hit = sorted.find(
      (item) => Math.hypot(item.xPct - pt.xPct, item.yPct - pt.yPct) < 0.14 * item.scale,
    );

    if (hit) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelectedOverlayId(hit.id);
      dragStateRef.current = {
        overlayId: hit.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: hit.xPct,
        origY: hit.yPct,
      };
      updateStudioWithHistory((prev) => ({
        ...prev,
        overlays: bringOverlayToFront(prev.overlays, hit.id),
      }));
    } else {
      setSelectedOverlayId(null);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (brushActive && activeStrokeRef.current) {
      const pt = toNormalizedPoint(e.clientX, e.clientY);
      activeStrokeRef.current = appendBrushPoint(activeStrokeRef.current, {
        xPct: pt.xPct,
        yPct: pt.yPct,
        pressure: e.pressure || 0.5,
      });
      const ctx = canvas.getContext('2d');
      const pts = activeStrokeRef.current;
      if (ctx && pts.length >= 2) {
        const a = pts[pts.length - 2]!;
        const b = pts[pts.length - 1]!;
        ctx.save();
        ctx.strokeStyle = brushColor;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, brushWidthPct * canvas.width);
        ctx.globalAlpha = brushStyle === 'highlighter' ? 0.4 : 1;
        ctx.beginPath();
        ctx.moveTo(a.xPct * canvas.width, a.yPct * canvas.height);
        ctx.lineTo(b.xPct * canvas.width, b.yPct * canvas.height);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (dragStateRef.current) {
      const rect = canvas.getBoundingClientRect();
      const dx = (e.clientX - dragStateRef.current.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - dragStateRef.current.startClientY) / Math.max(1, rect.height);
      const targetId = dragStateRef.current.overlayId;
      const nextX = dragStateRef.current.origX + dx;
      const nextY = dragStateRef.current.origY + dy;

      dispatch({
        type: 'UPDATE_STUDIO',
        studio: {
          ...booth.studio,
          overlays: updateOverlay(booth.studio.overlays, targetId, (item) =>
            item.kind === 'brush' ? item : { ...item, xPct: nextX, yPct: nextY },
          ),
        },
      });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (brushActive && activeStrokeRef.current && activeStrokeRef.current.length > 0) {
      const stroke: BrushStroke = {
        kind: 'brush',
        id: `br-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        points: activeStrokeRef.current,
        color: brushColor,
        widthPct: brushWidthPct,
        style: brushStyle,
        opacity: 1,
        zIndex: 1,
      };
      activeStrokeRef.current = null;
      updateStudioWithHistory((prev) => ({
        ...prev,
        overlays: addOverlay(prev.overlays, stroke),
      }));
    }

    if (dragStateRef.current) {
      dragStateRef.current = null;
      updateStudioWithHistory((prev) => ({ ...prev }));
    }
  };

  const handleAddSticker = (stickerId: string) => {
    setBrushActive(false);
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newItem: StickerOverlay = {
      kind: 'sticker',
      id,
      stickerId,
      xPct: 0.5 + (Math.random() - 0.5) * 0.24,
      yPct: 0.35 + (Math.random() - 0.5) * 0.28,
      scale: 1,
      rotationDeg: 0,
      opacity: 1,
      zIndex: 1,
    };
    updateStudioWithHistory((prev) => ({
      ...prev,
      overlays: addOverlay(prev.overlays, newItem),
    }));
    setSelectedOverlayId(id);
  };

  const handleAddText = () => {
    if (!newTextDraft.trim()) return;
    setBrushActive(false);
    const id = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const item: TextOverlay = {
      kind: 'text',
      id,
      text: newTextDraft.trim(),
      xPct: 0.5,
      yPct: 0.5,
      scale: 1,
      rotationDeg: 0,
      color: newTextColor,
      bgColor: newTextBg,
      fontFamily: newTextFont,
      fontSizePct: 0.052,
      align: 'center',
      opacity: 1,
      zIndex: 1,
    };
    updateStudioWithHistory((prev) => ({
      ...prev,
      overlays: addOverlay(prev.overlays, item),
    }));
    setSelectedOverlayId(id);
    setNewTextDraft('');
  };

  const handleCustomFrameUpload = async (file: File | undefined) => {
    if (!file) return;
    const outcome = await decodeUploadedImageSafe(file, { preserveAlpha: true });
    if (!outcome.ok) {
      showToast(locale === 'vi' ? outcome.messageVi : outcome.messageEn);
      return;
    }
    updateStudioWithHistory((prev) => ({
      ...prev,
      frame: {
        ...prev.frame,
        style: 'custom-png',
        customOverlayDataUrl: outcome.dataUrl,
        customOverlayName: file.name.slice(0, 32),
      },
    }));
    if (customFrameInputRef.current) customFrameInputRef.current.value = '';
  };

  const selectedOverlay = booth.studio.overlays.find(
    (o): o is StickerOverlay | TextOverlay => o.id === selectedOverlayId && o.kind !== 'brush',
  );

  const safeSlotIdx = Math.min(
    activeCropSlotIdx,
    Math.max(0, booth.studio.selectedSlotIds.length - 1),
  );
  const activeCropPhotoId = booth.studio.selectedSlotIds[safeSlotIdx];
  const activeCropPhoto = booth.capturedPool.find((p) => p.id === activeCropPhotoId);

  const stampStylesMeta: Array<{ id: CheckInStampStyle; vi: string; en: string }> = [
    { id: 'ink-stamp', vi: 'Mộc đỏ', en: 'Ink Stamp' },
    { id: 'thermal-receipt', vi: 'Hóa đơn Barcode', en: 'Receipt Barcode' },
    { id: 'id-badge', vi: 'Thẻ nhân viên', en: 'ID Badge' },
    { id: 'minimal-pill', vi: 'Nhãn gọn', en: 'Minimal Pill' },
  ];

  const sourceMode =
    booth.fsm.phase === 'studio_edit' ||
    booth.fsm.phase === 'exporting' ||
    booth.fsm.phase === 'export_done'
      ? booth.fsm.sourceMode
      : 'demo';

  const visibleFrames = ALL_FRAME_IDS.filter(
    (fid) => fid !== 'custom-png' && FRAME_STYLES[fid].category === frameCategory,
  );
  const visibleFilters = ALL_FILTER_IDS.filter(
    (fid) => FILTER_PRESETS[fid].category === filterCategory,
  );
  const visibleStickers = STICKER_CATALOG.filter((s) => s.category === stickerCategory);

  return (
    <section
      className="relative flex w-full max-w-full shrink-0 flex-col overflow-hidden"
      style={{
        height: 'calc(100dvh - 3.5rem)',
        maxHeight: 'calc(100dvh - 3.5rem)',
        minHeight: '300px',
      }}
    >
      <input
        ref={customFrameInputRef}
        type="file"
        accept="image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleCustomFrameUpload(e.target.files?.[0])}
      />

      {isExporting && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/75 p-4"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          aria-label={t.studio.exportingLabel}
        >
          <div className="studio-panel flex w-full max-w-sm flex-col items-center gap-4 p-6 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-[var(--hivis)]" />
            <div className="w-full">
              <p className="text-sm font-bold">{t.studio.exportingLabel}</p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className="h-full transition-[width] duration-200"
                  style={{ width: `${exportProgress}%`, backgroundColor: 'var(--hivis)' }}
                />
              </div>
              <p className="font-mono-tabular mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
                {exportProgress}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'CANCEL_EXPORT' })}
              className="btn-studio btn-ghost !min-h-[40px] !text-xs"
            >
              <X size={15} aria-hidden="true" />
              <span>{t.studio.cancelExport}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Split Studio Layout — strict minmax(0,1fr) row ensures entire 4-cut strip ALWAYS fits top-to-bottom! */}
      <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 flex-col gap-2 px-3 py-2 sm:px-5 lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-5 lg:py-3">
        {/* LEFT / TOP: Auto-Fit Live Strip Stage */}
        <div className="flex h-full min-h-0 flex-1 flex-col gap-2 lg:col-span-6 xl:col-span-7">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canUndoStudio || isExporting}
                onClick={undoStudio}
                aria-label={t.studio.undo}
                title={`${t.studio.undo} (Ctrl+Z)`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-35"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <ArrowCounterClockwise size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!canRedoStudio || isExporting}
                onClick={redoStudio}
                aria-label={t.studio.redo}
                title={`${t.studio.redo} (Ctrl+Y)`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-35"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <ArrowClockwise size={17} aria-hidden="true" />
              </button>

              {booth.capturedPool.length > 1 && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'BACK_TO_SELECT' })}
                  aria-label={locale === 'vi' ? 'Đổi ảnh' : 'Pick shots'}
                  title={locale === 'vi' ? 'Đổi ảnh' : 'Pick shots'}
                  className="flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <FilmStrip size={15} aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {locale === 'vi' ? 'Đổi ảnh' : 'Pick shots'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="save-gallery-btn"
                onClick={() => void saveCurrentToGallery()}
                aria-label={t.studio.saveGallery}
                title={t.studio.saveGallery}
                className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <FloppyDisk size={15} aria-hidden="true" />
                <span className="hidden sm:inline">{t.studio.saveGallery}</span>
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'BACK_TO_PREVIEW' })}
                className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <Camera size={15} aria-hidden="true" />
                <span>{t.studio.newSession}</span>
              </button>

              <button
                type="button"
                data-testid="quick-export-png-btn"
                disabled={isExporting}
                onClick={() => dispatch({ type: 'START_EXPORT', format: 'png-300dpi' })}
                className="btn-studio btn-hivis !min-h-[36px] !px-3.5 !text-xs"
              >
                <DownloadSimple size={15} weight="bold" aria-hidden="true" />
                <span>{locale === 'vi' ? 'Xuất ảnh' : 'Export'}</span>
              </button>
            </div>
          </div>

          <div
            className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="absolute inset-2.5 flex items-center justify-center sm:inset-4">
              <canvas
                ref={canvasRef}
                data-testid="studio-strip-canvas"
                data-render-status={previewReady ? 'ready' : 'loading'}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="block max-h-full max-w-full rounded-md object-contain shadow-sm"
                style={{
                  width: 'auto',
                  height: 'auto',
                  touchAction: brushActive ? 'none' : 'manipulation',
                  cursor: brushActive ? 'crosshair' : 'grab',
                }}
              />
            </div>

            {brushActive && (
              <span
                className="pointer-events-none absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
              >
                {locale === 'vi' ? 'Đang vẽ tay — chạm & kéo lên ảnh' : 'Brush active — drag on strip'}
              </span>
            )}
          </div>
        </div>

        {/* RIGHT / BOTTOM: Calm 5-Tab Full-Feature Inspector */}
        <aside
          className="flex max-h-[48%] min-h-[230px] shrink-0 flex-col overflow-hidden rounded-2xl border lg:col-span-6 lg:max-h-full lg:min-h-0 xl:col-span-5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="grid shrink-0 grid-cols-5 border-b"
            style={{ borderColor: 'var(--border)' }}
            role="tablist"
            aria-label="Studio editor tabs"
          >
            {[
              { id: 'frame' as const, icon: FrameCorners, label: t.studio.tabFrame },
              { id: 'checkin' as const, icon: Clock, label: t.studio.tabCheckIn },
              { id: 'color' as const, icon: Palette, label: t.studio.tabColor },
              { id: 'decor' as const, icon: Sticker, label: t.studio.tabDecor },
              { id: 'export' as const, icon: DownloadSimple, label: t.studio.tabExport },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`studio-tab-${tab.id}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'decor') setBrushActive(false);
                  }}
                  className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 border-b-2 px-1 text-[11px] font-semibold transition-colors"
                  style={{
                    borderBottomColor: active ? 'var(--hivis)' : 'transparent',
                    color: active ? 'var(--ink)' : 'var(--muted)',
                    backgroundColor: active ? 'var(--bg)' : 'transparent',
                  }}
                >
                  <Icon size={17} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5 pb-safe">
            {/* TAB 1: 24+ FRAMES + UNLIMITED COLOR PICKER + DATE FORMAT + PER-SLOT CROP/ZOOM & RETAKE */}
            {activeTab === 'frame' && (
              <>
                <div>
                  <p className="mb-2 text-xs font-bold">{t.booth.layout}</p>
                  <div className="rail-scroll">
                    {ALL_LAYOUT_IDS.map((lid) => {
                      const meta = LAYOUT_CATALOG[lid];
                      const active = booth.studio.layoutId === lid;
                      return (
                        <button
                          key={lid}
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'UPDATE_CONFIG', patch: { layoutId: lid } })
                          }
                          className="min-h-[34px] shrink-0 rounded-lg border px-2.5 text-xs font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                            color: active ? 'var(--primary-ink)' : 'var(--ink)',
                            borderColor: active ? 'var(--primary)' : 'var(--border)',
                          }}
                        >
                          {locale === 'vi' ? meta.labelVi : meta.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Categorized 24+ frames */}
                <div className="space-y-2.5">
                  <div className="rail-scroll">
                    {FRAME_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        data-testid={`frame-cat-${cat.id}`}
                        onClick={() => setFrameCategory(cat.id)}
                        className="min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-bold"
                        style={{
                          backgroundColor:
                            frameCategory === cat.id ? 'var(--hivis)' : 'var(--bg)',
                          color: frameCategory === cat.id ? 'var(--hivis-ink)' : 'var(--ink)',
                          borderColor:
                            frameCategory === cat.id ? 'var(--hivis)' : 'var(--border)',
                        }}
                      >
                        {locale === 'vi' ? cat.vi : cat.en}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {visibleFrames.map((fid) => {
                      const spec = FRAME_STYLES[fid];
                      const active =
                        booth.studio.frame.style === fid && !booth.studio.frame.customColor;
                      return (
                        <button
                          key={fid}
                          type="button"
                          data-testid={`frame-style-${fid}`}
                          onClick={() =>
                            updateStudioWithHistory((prev) => ({
                              ...prev,
                              frame: {
                                ...prev.frame,
                                style: fid,
                                customColor: null,
                              },
                            }))
                          }
                          className="flex min-h-[40px] items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--bg)' : 'transparent',
                            borderColor: active ? 'var(--hivis)' : 'var(--border)',
                          }}
                        >
                          <span
                            className="h-5 w-5 shrink-0 rounded border"
                            style={{
                              background: spec.bgSecondary
                                ? `linear-gradient(135deg, ${spec.bgColor}, ${spec.bgSecondary})`
                                : spec.bgColor,
                              borderColor: spec.accentColor || spec.borderColor,
                            }}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {locale === 'vi' ? spec.labelVi : spec.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Unlimited Custom Frame Color Picker + Swatches */}
                <div className="space-y-2 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {locale === 'vi' ? 'Tự phối màu khung (vô hạn màu)' : 'Custom Frame Color'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold">
                        <span>{locale === 'vi' ? 'Bảng màu' : 'Picker'}</span>
                        <input
                          type="color"
                          aria-label={locale === 'vi' ? 'Chọn màu khung tùy ý' : 'Pick custom frame color'}
                          value={booth.studio.frame.customColor || FRAME_STYLES[booth.studio.frame.style].bgColor}
                          onChange={(e) =>
                            dispatch({
                              type: 'UPDATE_STUDIO',
                              studio: {
                                ...booth.studio,
                                frame: { ...booth.studio.frame, customColor: e.target.value },
                              },
                            })
                          }
                          data-testid="custom-frame-color-picker"
                          className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                      {booth.studio.frame.customColor && (
                        <button
                          type="button"
                          onClick={() =>
                            updateStudioWithHistory((prev) => ({
                              ...prev,
                              frame: { ...prev.frame, customColor: null },
                            }))
                          }
                          className="rounded border px-2 py-0.5 text-[11px] font-semibold"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_FRAME_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Frame color ${hex}`}
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: { ...prev.frame, customColor: hex },
                          }))
                        }
                        className="h-6 w-6 rounded-full border-2"
                        style={{
                          backgroundColor: hex,
                          borderColor:
                            booth.studio.frame.customColor === hex
                              ? 'var(--hivis)'
                              : 'var(--border)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Caption, Date Format, Logo Mark, Mirror & Custom PNG Overlay */}
                <div className="space-y-2.5">
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold">{t.studio.captionLabel}</span>
                    <input
                      type="text"
                      maxLength={64}
                      value={booth.studio.frame.caption}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_STUDIO',
                          studio: {
                            ...booth.studio,
                            frame: { ...booth.studio.frame, caption: e.target.value },
                          },
                        })
                      }
                      className="min-h-[38px] w-full rounded-lg border px-3 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={booth.studio.frame.showDateStamp}
                        onChange={(e) =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: { ...prev.frame, showDateStamp: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--hivis)]"
                      />
                      <span>{t.studio.dateStamp}</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={booth.studio.frame.showLogoMark}
                        onChange={(e) =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: { ...prev.frame, showLogoMark: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--hivis)]"
                      />
                      <span>{t.studio.logoMark}</span>
                    </label>
                  </div>

                  {booth.studio.frame.showDateStamp && (
                    <div className="flex flex-wrap gap-1.5">
                      {DATE_FORMATS.map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() =>
                            updateStudioWithHistory((prev) => ({
                              ...prev,
                              frame: { ...prev.frame, dateStampFormat: fmt },
                            }))
                          }
                          className="font-mono-tabular min-h-[30px] rounded-md border px-2 text-[11px] font-semibold"
                          style={{
                            backgroundColor:
                              booth.studio.frame.dateStampFormat === fmt
                                ? 'var(--primary)'
                                : 'var(--bg)',
                            color:
                              booth.studio.frame.dateStampFormat === fmt
                                ? 'var(--primary-ink)'
                                : 'var(--ink)',
                            borderColor: 'var(--border)',
                          }}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    {(['mirror-as-preview', 'unmirror-true-text'] as const).map((mode) => {
                      const active = booth.studio.mirrorExportMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: 'UPDATE_CONFIG',
                              patch: { mirrorExportMode: mode },
                            })
                          }
                          className="min-h-[36px] rounded-lg border px-2 text-xs font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                            color: active ? 'var(--primary-ink)' : 'var(--ink)',
                            borderColor: active ? 'var(--primary)' : 'var(--border)',
                          }}
                        >
                          {mode === 'mirror-as-preview'
                            ? t.studio.mirrorExportSame
                            : t.studio.mirrorExportTrue}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => customFrameInputRef.current?.click()}
                      className="btn-studio btn-ghost !min-h-[36px] !px-3 !text-xs"
                    >
                      <ImageIcon size={15} aria-hidden="true" />
                      <span>{t.studio.customPngFrame}</span>
                    </button>
                    {booth.studio.frame.customOverlayDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: {
                              ...prev.frame,
                              style: 'classic-white',
                              customOverlayDataUrl: null,
                              customOverlayName: null,
                            },
                          }))
                        }
                        className="btn-studio btn-ghost !min-h-[36px] !px-3 !text-xs"
                      >
                        <X size={14} aria-hidden="true" />
                        <span>{t.studio.clearCustomFrame}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Per-Slot Crop, Pan, Zoom & Instant Retake */}
                {booth.studio.selectedSlotIds.length > 0 && activeCropPhoto && (
                  <div
                    className="space-y-2.5 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    data-testid="per-slot-crop-panel"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold">
                        <Crop size={14} style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                        <span>
                          {locale === 'vi'
                            ? 'Căn góc, Zoom & Chụp lại từng ô'
                            : 'Per-Slot Crop, Zoom & Retake'}
                        </span>
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {booth.studio.selectedSlotIds.map((pid, idx) => (
                          <button
                            key={`${pid}-${idx}`}
                            type="button"
                            onClick={() => setActiveCropSlotIdx(idx)}
                            className="font-mono-tabular h-7 min-w-[30px] rounded border px-1.5 text-[11px] font-bold"
                            style={{
                              backgroundColor:
                                safeSlotIdx === idx ? 'var(--hivis)' : 'var(--surface)',
                              color: safeSlotIdx === idx ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            #{idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-16 shrink-0">Zoom</span>
                      <input
                        type="range"
                        min={1}
                        max={2.6}
                        step={0.05}
                        value={activeCropPhoto.crop.zoom}
                        data-testid="slot-zoom-slider"
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_PHOTO_CROP',
                            photoId: activeCropPhoto.id,
                            crop: { zoom: Number(e.target.value) },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                      <span className="font-mono-tabular w-10 text-right text-[11px]">
                        {activeCropPhoto.crop.zoom.toFixed(1)}×
                      </span>
                    </label>

                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-16 shrink-0">{locale === 'vi' ? 'Ngang X' : 'Pan X'}</span>
                      <input
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.04}
                        value={activeCropPhoto.crop.offsetX}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_PHOTO_CROP',
                            photoId: activeCropPhoto.id,
                            crop: { offsetX: Number(e.target.value) },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                    </label>

                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-16 shrink-0">{locale === 'vi' ? 'Dọc Y' : 'Pan Y'}</span>
                      <input
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.04}
                        value={activeCropPhoto.crop.offsetY}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_PHOTO_CROP',
                            photoId: activeCropPhoto.id,
                            crop: { offsetY: Number(e.target.value) },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                    </label>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_PHOTO_CROP',
                            photoId: activeCropPhoto.id,
                            crop: { zoom: 1, offsetX: 0, offsetY: 0 },
                          })
                        }
                        className="min-h-[32px] rounded-lg border px-2.5 text-xs font-semibold"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        {locale === 'vi' ? 'Đặt lại góc' : 'Reset crop'}
                      </button>

                      {sourceMode !== 'upload' && (
                        <button
                          type="button"
                          data-testid={`retake-slot-${safeSlotIdx}`}
                          onClick={() =>
                            dispatch({ type: 'START_RETAKE_SLOT', slotIndex: safeSlotIdx })
                          }
                          className="flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold"
                          style={{ borderColor: 'var(--hivis)', color: 'var(--hivis)' }}
                        >
                          <Camera size={13} aria-hidden="true" />
                          <span>
                            {locale === 'vi'
                              ? `Chụp lại ô #${safeSlotIdx + 1}`
                              : `Retake #${safeSlotIdx + 1}`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* TAB 2: COMPLETE CHECK-IN TIME-CARD & XE OM STATUSES */}
            {activeTab === 'checkin' && (
              <div className="space-y-3">
                <div
                  className="flex items-center justify-between gap-2 rounded-xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold sm:text-sm">
                    <input
                      type="checkbox"
                      checked={booth.studio.checkIn.enabled}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { enabled: e.target.checked },
                        })
                      }
                      data-testid="studio-checkin-toggle"
                      className="h-4 w-4 accent-[var(--hivis)]"
                    />
                    <span>{t.studio.checkInToggle}</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {ALL_CHECKIN_STATUS_IDS.map((sid) => {
                    const spec = CHECKIN_STATUS_CATALOG[sid];
                    const active =
                      booth.studio.checkIn.enabled && booth.studio.checkIn.status === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        data-testid={`studio-checkin-status-${sid}`}
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CHECKIN',
                            patch: { enabled: true, status: sid },
                          })
                        }
                        className="flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-left text-xs font-semibold"
                        style={{
                          backgroundColor: active ? spec.badgeBgHex : 'var(--bg)',
                          color: active ? spec.badgeTextHex : 'var(--ink)',
                          borderColor: active ? spec.accentHex : 'var(--border)',
                        }}
                      >
                        <span className="font-mono-tabular text-[10px] font-bold">{spec.code}</span>
                        <span className="truncate">
                          {locale === 'vi' ? spec.labelVi : spec.labelEn}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {booth.studio.checkIn.status === 'custom' && (
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold">{t.studio.checkInCustom}</span>
                    <input
                      type="text"
                      maxLength={32}
                      placeholder={locale === 'vi' ? 'VD: Đi hẹn hò, Đi gym...' : 'e.g. Gym Time'}
                      value={booth.studio.checkIn.customLabel}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { enabled: true, customLabel: e.target.value },
                        })
                      }
                      className="min-h-[38px] w-full rounded-lg border px-3 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>
                )}

                <div>
                  <p className="mb-1.5 text-xs font-bold">{t.studio.checkInStyle}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {stampStylesMeta.map((st) => {
                      const active = booth.studio.checkIn.stampStyle === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          data-testid={`stamp-style-${st.id}`}
                          onClick={() =>
                            dispatch({
                              type: 'UPDATE_CHECKIN',
                              patch: { enabled: true, stampStyle: st.id },
                            })
                          }
                          className="min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                            color: active ? 'var(--primary-ink)' : 'var(--ink)',
                            borderColor: active ? 'var(--primary)' : 'var(--border)',
                          }}
                        >
                          {locale === 'vi' ? st.vi : st.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1 block font-semibold">{t.studio.checkInName}</span>
                    <input
                      type="text"
                      maxLength={36}
                      placeholder={locale === 'vi' ? 'Tên / Biệt danh' : 'Your name'}
                      value={booth.studio.checkIn.personName}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { personName: e.target.value },
                        })
                      }
                      className="min-h-[36px] w-full rounded-lg border px-2.5 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>

                  <label className="block text-xs">
                    <span className="mb-1 block font-semibold">{t.studio.checkInPlace}</span>
                    <input
                      type="text"
                      maxLength={44}
                      placeholder={locale === 'vi' ? 'VD: Quận 1, Hàng Xanh' : 'e.g. District 1'}
                      value={booth.studio.checkIn.locationTag}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { locationTag: e.target.value },
                        })
                      }
                      className="min-h-[36px] w-full rounded-lg border px-2.5 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>

                  <label className="block text-xs">
                    <span className="mb-1 block font-semibold">
                      {locale === 'vi' ? 'Mã ca / Biển số' : 'Shift / Ride Code'}
                    </span>
                    <input
                      type="text"
                      maxLength={16}
                      placeholder="KR-01 / 59-X1"
                      value={booth.studio.checkIn.shiftCode}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { shiftCode: e.target.value },
                        })
                      }
                      className="font-mono-tabular min-h-[36px] w-full rounded-lg border px-2.5 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>

                  <label className="block text-xs">
                    <span className="mb-1 block font-semibold">{t.studio.checkInNote}</span>
                    <input
                      type="text"
                      maxLength={64}
                      placeholder={locale === 'vi' ? 'Ghi chú nhanh...' : 'Quick note...'}
                      value={booth.studio.checkIn.note}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { note: e.target.value },
                        })
                      }
                      className="min-h-[36px] w-full rounded-lg border px-2.5 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={booth.studio.checkIn.showTimeSeconds}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { showTimeSeconds: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[var(--hivis)]"
                    />
                    <span>{locale === 'vi' ? 'Hiện giây (HH:mm:ss)' : 'Show seconds'}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={booth.studio.checkIn.showBarcode}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CHECKIN',
                          patch: { showBarcode: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[var(--hivis)]"
                    />
                    <span>{locale === 'vi' ? 'In mã vạch Barcode' : 'Print Barcode'}</span>
                  </label>
                </div>

                <label className="flex items-center gap-3 text-xs">
                  <span className="font-semibold">{t.studio.checkInEnergy}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={booth.studio.checkIn.energyPct}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_CHECKIN',
                        patch: { energyPct: Number(e.target.value) },
                      })
                    }
                    className="flex-1 accent-[var(--hivis)]"
                  />
                  <span className="font-mono-tabular w-10 text-right font-bold">
                    {booth.studio.checkIn.energyPct}%
                  </span>
                </label>

                <button
                  type="button"
                  data-testid="log-checkin-today-btn"
                  onClick={() => void logCurrentCheckIn()}
                  className="btn-studio btn-hivis w-full !min-h-[42px] !text-xs"
                >
                  <Check size={16} weight="bold" aria-hidden="true" />
                  <span>{t.studio.checkInSaveLog}</span>
                </button>
              </div>
            )}

            {/* TAB 3: 20 CATEGORIZED STUDIO COLOR LOOKS + 8 SLIDERS */}
            {activeTab === 'color' && (
              <div className="space-y-3">
                <div className="rail-scroll">
                  {FILTER_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`filter-cat-${cat.id}`}
                      onClick={() => setFilterCategory(cat.id)}
                      className="min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-bold"
                      style={{
                        backgroundColor:
                          filterCategory === cat.id ? 'var(--hivis)' : 'var(--bg)',
                        color: filterCategory === cat.id ? 'var(--hivis-ink)' : 'var(--ink)',
                        borderColor:
                          filterCategory === cat.id ? 'var(--hivis)' : 'var(--border)',
                      }}
                    >
                      {locale === 'vi' ? cat.vi : cat.en}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {visibleFilters.map((fid) => {
                    const spec = FILTER_PRESETS[fid];
                    const active = booth.studio.filter.preset === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        data-testid={`studio-filter-${fid}`}
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            filter: {
                              ...prev.filter,
                              preset: fid,
                              intensity: 0.85,
                              glow: spec.defaultGlow,
                              skinSmooth: spec.defaultSkinSmooth,
                              grain: spec.defaultGrain,
                              vignette: spec.defaultVignette,
                            },
                          }))
                        }
                        className="flex min-h-[40px] items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-semibold"
                        style={{
                          backgroundColor: active ? 'var(--primary)' : 'var(--bg)',
                          color: active ? 'var(--primary-ink)' : 'var(--ink)',
                          borderColor: active ? 'var(--primary)' : 'var(--border)',
                        }}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white/30"
                          style={{ background: spec.swatchGradient }}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {locale === 'vi' ? spec.labelVi : spec.labelEn}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  {[
                    { key: 'intensity' as const, vi: 'Cường độ màu', en: 'Intensity', min: 0, max: 1, step: 0.05 },
                    { key: 'glow' as const, vi: 'Phát sáng Glow', en: 'Soft Glow', min: 0, max: 1, step: 0.05 },
                    { key: 'skinSmooth' as const, vi: 'Mịn da tự nhiên', en: 'Skin Smooth', min: 0, max: 1, step: 0.05 },
                    { key: 'grain' as const, vi: 'Hạt phim 35mm', en: 'Film Grain', min: 0, max: 1, step: 0.05 },
                    { key: 'brightness' as const, vi: 'Độ sáng', en: 'Exposure', min: -0.3, max: 0.3, step: 0.02 },
                    { key: 'contrast' as const, vi: 'Tương phản', en: 'Contrast', min: -0.3, max: 0.3, step: 0.02 },
                    { key: 'warmth' as const, vi: 'Độ ấm màu', en: 'Warmth', min: -0.3, max: 0.3, step: 0.02 },
                    { key: 'vignette' as const, vi: 'Tối góc ống kính', en: 'Vignette', min: 0, max: 1, step: 0.05 },
                  ].map((sl) => (
                    <label key={sl.key} className="flex items-center gap-3 text-xs">
                      <span className="w-28 shrink-0 font-semibold">
                        {locale === 'vi' ? sl.vi : sl.en}
                      </span>
                      <input
                        type="range"
                        min={sl.min}
                        max={sl.max}
                        step={sl.step}
                        value={booth.studio.filter[sl.key]}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_STUDIO',
                            studio: {
                              ...booth.studio,
                              filter: {
                                ...booth.studio.filter,
                                [sl.key]: Number(e.target.value),
                              },
                            },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                      <span className="font-mono-tabular w-10 text-right text-[11px]" style={{ color: 'var(--muted)' }}>
                        {Math.round(booth.studio.filter[sl.key] * 100)}
                      </span>
                    </label>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      updateStudioWithHistory((prev) => ({
                        ...prev,
                        filter: { ...DEFAULT_FILTER, preset: 'original', glow: 0, skinSmooth: 0, grain: 0, vignette: 0, contrast: 0, warmth: 0 },
                      }))
                    }
                    className="min-h-[34px] rounded-lg border px-3 text-xs font-semibold"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {locale === 'vi' ? 'Đặt lại màu gốc' : 'Reset color'}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: 42 VECTOR STICKERS & PROPS (REAL THUMBNAILS!) + FULL TEXT EDITOR + BRUSH */}
            {activeTab === 'decor' && (
              <div className="space-y-4">
                {/* Freehand Brush */}
                <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="toggle-brush-btn"
                      onClick={() => setBrushActive(!brushActive)}
                      className={`btn-studio !min-h-[36px] !px-3.5 !text-xs ${
                        brushActive ? 'btn-hivis' : 'btn-ghost'
                      }`}
                    >
                      <PaintBrush size={15} weight="bold" aria-hidden="true" />
                      <span>{t.studio.brushMode}: {brushActive ? 'ON' : 'OFF'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            overlays: removeLastBrushStroke(prev.overlays),
                          }))
                        }
                        className="flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <Eraser size={13} aria-hidden="true" />
                        <span>{t.studio.undoBrush}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            overlays: clearBrushStrokes(prev.overlays),
                          }))
                        }
                        className="flex h-8 items-center rounded-lg border px-2 text-[11px] font-semibold"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        {t.studio.clearBrush}
                      </button>
                    </div>
                  </div>

                  {brushActive && (
                    <div className="mt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {BRUSH_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setBrushColor(col)}
                            aria-label={`Brush color ${col}`}
                            className="h-7 w-7 rounded-full border-2"
                            style={{
                              backgroundColor: col,
                              borderColor: brushColor === col ? 'var(--hivis)' : 'var(--border)',
                            }}
                          />
                        ))}
                        {(['pen', 'highlighter', 'neon'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setBrushStyle(st)}
                            className="rounded-md border px-2 py-1 text-[11px] font-semibold uppercase"
                            style={{
                              backgroundColor: brushStyle === st ? 'var(--primary)' : 'transparent',
                              color: brushStyle === st ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs">
                        <span>{locale === 'vi' ? 'Cỡ nét' : 'Size'}</span>
                        <input
                          type="range"
                          min={0.005}
                          max={0.035}
                          step={0.003}
                          value={brushWidthPct}
                          onChange={(e) => setBrushWidthPct(Number(e.target.value))}
                          className="flex-1 accent-[var(--hivis)]"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Add Text with Font & Color */}
                <div className="space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={120}
                      placeholder={locale === 'vi' ? 'Nhập chữ lên ảnh (Tiếng Việt, Emoji)...' : 'Type overlay text...'}
                      value={newTextDraft}
                      onChange={(e) => setNewTextDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddText();
                      }}
                      data-testid="add-text-input"
                      className="min-h-[38px] flex-1 rounded-lg border px-3 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                    <button
                      type="button"
                      data-testid="add-text-btn"
                      onClick={handleAddText}
                      className="btn-studio btn-primary !min-h-[38px] !px-3.5 !text-xs"
                    >
                      <TextT size={16} weight="bold" aria-hidden="true" />
                      <span>{t.studio.addText}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TEXT_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setNewTextColor(col)}
                        aria-label={`Text color ${col}`}
                        className="h-6 w-6 rounded-full border-2"
                        style={{
                          backgroundColor: col,
                          borderColor: newTextColor === col ? 'var(--hivis)' : 'var(--border)',
                        }}
                      />
                    ))}
                    {(['sans', 'display', 'mono'] as const).map((fn) => (
                      <button
                        key={fn}
                        type="button"
                        onClick={() => setNewTextFont(fn)}
                        className="rounded border px-2 py-0.5 text-[11px] font-semibold uppercase"
                        style={{
                          backgroundColor: newTextFont === fn ? 'var(--primary)' : 'var(--bg)',
                          color: newTextFont === fn ? 'var(--primary-ink)' : 'var(--ink)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        {fn}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setNewTextBg(newTextBg ? null : '#09090b')}
                      className="ml-auto rounded border px-2 py-0.5 text-[11px] font-semibold"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {newTextBg ? 'Nền: Bật' : 'Nền: Tắt'}
                    </button>
                  </div>
                </div>

                {/* Categorized 42 Vector Stickers & Props with LIVE rendered thumbnails! */}
                <div className="space-y-2">
                  <div className="rail-scroll">
                    {STICKER_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        data-testid={`sticker-cat-${cat.id}`}
                        onClick={() => setStickerCategory(cat.id)}
                        className="min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-bold"
                        style={{
                          backgroundColor:
                            stickerCategory === cat.id ? 'var(--hivis)' : 'var(--bg)',
                          color: stickerCategory === cat.id ? 'var(--hivis-ink)' : 'var(--ink)',
                          borderColor:
                            stickerCategory === cat.id ? 'var(--hivis)' : 'var(--border)',
                        }}
                      >
                        {locale === 'vi' ? cat.vi : cat.en}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {visibleStickers.map((stk) => (
                      <button
                        key={stk.id}
                        type="button"
                        data-testid={`add-sticker-${stk.id}`}
                        onClick={() => handleAddSticker(stk.id)}
                        className="flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-colors hover:border-[var(--hivis)]"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <StickerThumb sticker={stk} size={36} />
                        <span className="line-clamp-1 w-full text-[10px] font-semibold">
                          {locale === 'vi' ? stk.labelVi : stk.labelEn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Selected Sticker / Text Live Inspector */}
                {selectedOverlay && (
                  <div
                    className="space-y-2.5 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--hivis)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold">
                        <ArrowsOutSimple size={14} aria-hidden="true" />
                        {locale === 'vi' ? 'Chỉnh mục đang chọn' : 'Selected item'}
                      </span>
                      <button
                        type="button"
                        data-testid="delete-selected-overlay-btn"
                        onClick={() => {
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            overlays: removeOverlay(prev.overlays, selectedOverlay.id),
                          }));
                          setSelectedOverlayId(null);
                        }}
                        className="flex items-center gap-1 rounded px-2 py-1 text-xs font-bold hover:opacity-80"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash size={14} aria-hidden="true" />
                        <span>{t.studio.deleteSelected}</span>
                      </button>
                    </div>

                    {selectedOverlay.kind === 'text' && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          aria-label={
                            locale === 'vi'
                              ? 'Chỉnh nội dung chữ đang chọn'
                              : 'Edit selected text'
                          }
                          value={selectedOverlay.text}
                          onChange={(e) =>
                            dispatch({
                              type: 'UPDATE_STUDIO',
                              studio: {
                                ...booth.studio,
                                overlays: updateOverlay(
                                  booth.studio.overlays,
                                  selectedOverlay.id,
                                  (o) => (o.kind === 'text' ? { ...o, text: e.target.value } : o),
                                ),
                              },
                            })
                          }
                          className="min-h-[34px] w-full rounded-lg border px-2.5 text-xs"
                          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        />
                        <div className="flex flex-wrap items-center gap-1">
                          {(['left', 'center', 'right'] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              aria-label={`Align ${al}`}
                              onClick={() =>
                                updateStudioWithHistory((prev) => ({
                                  ...prev,
                                  overlays: updateOverlay(prev.overlays, selectedOverlay.id, (o) =>
                                    o.kind === 'text' ? { ...o, align: al } : o,
                                  ),
                                }))
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border"
                              style={{
                                backgroundColor:
                                  selectedOverlay.align === al ? 'var(--primary)' : 'transparent',
                                color:
                                  selectedOverlay.align === al ? 'var(--primary-ink)' : 'var(--ink)',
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
                          {(['sans', 'display', 'mono'] as const).map((fn) => (
                            <button
                              key={fn}
                              type="button"
                              onClick={() =>
                                updateStudioWithHistory((prev) => ({
                                  ...prev,
                                  overlays: updateOverlay(prev.overlays, selectedOverlay.id, (o) =>
                                    o.kind === 'text' ? { ...o, fontFamily: fn } : o,
                                  ),
                                }))
                              }
                              className="h-7 rounded border px-2 text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor:
                                  selectedOverlay.fontFamily === fn ? 'var(--primary)' : 'transparent',
                                color:
                                  selectedOverlay.fontFamily === fn ? 'var(--primary-ink)' : 'var(--ink)',
                                borderColor: 'var(--border)',
                              }}
                            >
                              {fn}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-16">{locale === 'vi' ? 'Cỡ' : 'Scale'}</span>
                      <input
                        type="range"
                        min={0.4}
                        max={2.4}
                        step={0.05}
                        value={selectedOverlay.scale}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_STUDIO',
                            studio: {
                              ...booth.studio,
                              overlays: updateOverlay(booth.studio.overlays, selectedOverlay.id, (o) =>
                                o.kind === 'brush' ? o : { ...o, scale: Number(e.target.value) },
                              ),
                            },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-16">{locale === 'vi' ? 'Xoay' : 'Rotate'}</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={3}
                        value={selectedOverlay.rotationDeg}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_STUDIO',
                            studio: {
                              ...booth.studio,
                              overlays: updateOverlay(booth.studio.overlays, selectedOverlay.id, (o) =>
                                o.kind === 'brush'
                                  ? o
                                  : { ...o, rotationDeg: Number(e.target.value) },
                              ),
                            },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <span className="w-16">{locale === 'vi' ? 'Độ mờ' : 'Opacity'}</span>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={selectedOverlay.opacity}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_STUDIO',
                            studio: {
                              ...booth.studio,
                              overlays: updateOverlay(booth.studio.overlays, selectedOverlay.id, (o) =>
                                o.kind === 'brush'
                                  ? o
                                  : { ...o, opacity: Number(e.target.value) },
                              ),
                            },
                          })
                        }
                        className="flex-1 accent-[var(--hivis)]"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: DPI SELECTOR + MULTI-FORMAT EXPORT */}
            {activeTab === 'export' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  {([300, 150] as const).map((dpi) => (
                    <button
                      key={dpi}
                      type="button"
                      onClick={() => dispatch({ type: 'UPDATE_CONFIG', patch: { highResDpi: dpi } })}
                      className="font-mono-tabular min-h-[36px] rounded-lg border px-2 text-xs font-bold"
                      style={{
                        backgroundColor:
                          booth.config.highResDpi === dpi ? 'var(--primary)' : 'var(--bg)',
                        color:
                          booth.config.highResDpi === dpi ? 'var(--primary-ink)' : 'var(--ink)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      {dpi === 300
                        ? locale === 'vi'
                          ? '300 DPI (Chuẩn in nét)'
                          : '300 DPI (Print Sharp)'
                        : locale === 'vi'
                          ? '150 DPI (Nhẹ & nhanh)'
                          : '150 DPI (Fast Light)'}
                    </button>
                  ))}
                </div>

                {EXPORT_ITEMS.map((item) => (
                  <button
                    key={item.format}
                    type="button"
                    data-testid={`export-btn-${item.format}`}
                    disabled={isExporting}
                    onClick={() => dispatch({ type: 'START_EXPORT', format: item.format })}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors hover:border-[var(--hivis)] disabled:opacity-40"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: 'var(--surface-2)' }}
                      >
                        {item.kind === 'print' ? (
                          <Printer size={18} aria-hidden="true" />
                        ) : item.kind === 'motion' ? (
                          <VideoCamera size={18} aria-hidden="true" />
                        ) : (
                          <DownloadSimple size={18} aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold sm:text-sm">
                          {locale === 'vi' ? item.labelVi : item.labelEn}
                        </p>
                        <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                          {locale === 'vi' ? item.subVi : item.subEn}
                        </p>
                      </div>
                    </div>
                    <DownloadSimple
                      size={17}
                      weight="bold"
                      style={{ color: 'var(--hivis)' }}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
