import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowsOutSimple,
  Camera,
  Check,
  Clock,
  CopySimple,
  Crop,
  DownloadSimple,
  Eraser,
  FilmStrip,
  FloppyDisk,
  FrameCorners,
  Image as ImageIcon,
  MagicWand,
  PaintBrush,
  Palette,
  Printer,
  Shuffle,
  Sparkle,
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
import {
  ALL_LAYOUT_IDS,
  computeCoverCrop,
  LAYOUT_CATALOG,
  solveLayoutGeometry,
} from '@/core/layouts/layoutSolver';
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
  FilterPresetId,
  FrameStyleId,
  StickerOverlay,
  TextOverlay,
} from '@/core/types';
import {
  AR_FACE_PROPS,
  faceArEngine,
  LIVE_FX_OPTIONS,
  resolvePropPlacementForFace,
  type ArFacePropId,
} from '@/engine/ar/faceArEngine';
import {
  ALL_FRAME_IDS,
  CUSTOM_FRAME_SWATCHES,
  FRAME_STYLES,
  STICKER_CATALOG,
  type FrameCategory,
  type StickerCategory,
} from '@/engine/compositor/frameStyles';
import { SLOT_BORDER_CATALOG, SLOT_BORDER_SWATCHES } from '@/engine/compositor/slotBorders';
import { composeStripCanvas } from '@/engine/compositor/stripCompositor';
import { decodeUploadedImageSafe } from '@/engine/upload/imageDecoder';
import {
  ALL_FILTER_IDS,
  buildPreviewCssFilter,
  FILTER_PRESETS,
  type FilterCategory,
} from '@/engine/webgl/filterPresets';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';
import { MiniFrameThumb } from '@/ui/components/MiniFrameThumb';
import { StickerThumb } from '@/ui/components/StickerThumb';

type StudioTab = 'frame' | 'checkin' | 'color' | 'decor' | 'export';

const BRUSH_COLORS = ['#ffffff', '#18181b', '#22c55e', '#ef4444', '#3b82f6', '#facc15', '#ec4899'];
const TEXT_COLORS = ['#ffffff', '#111827', '#22c55e', '#ef4444', '#2563eb', '#facc15', '#f472b6'];

const FRAME_CATEGORIES: Array<{ id: FrameCategory; vi: string; en: string }> = [
  { id: 'xeom', vi: 'Xe Ôm', en: 'Street Ride' },
  { id: 'checkin', vi: 'Chấm công', en: 'Check-In' },
  { id: 'korean', vi: 'Hàn Quốc', en: 'K-4Cut' },
  { id: 'retro', vi: 'Retro / Phim', en: 'Retro & Film' },
];

const FILTER_CATEGORIES: Array<{ id: FilterCategory; vi: string; en: string }> = [
  { id: 'korean', vi: 'Hàn Quốc', en: 'K-Beauty' },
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
  { id: 'studio', vi: 'Phim', en: 'Film' },
];

const DATE_FORMATS: Array<'YYYY.MM.DD' | 'DD/MM/YYYY' | 'YY.MM.DD HH:mm'> = [
  'YYYY.MM.DD',
  'DD/MM/YYYY',
  'YY.MM.DD HH:mm',
];

const MAGIC_COMBOS: Array<{ frame: FrameStyleId; filter: FilterPresetId }> = [
  { frame: 'xeom-hivis', filter: 'life4cut-vivid' },
  { frame: 'xeom-be-yellow', filter: 'sunset-saigon' },
  { frame: 'cherry-soda', filter: 'harufilm-dreamy' },
  { frame: 'film-perforation', filter: 'kodak-warm' },
  { frame: 'obsidian-noir', filter: 'photoism-bw' },
  { frame: 'y2k-silver', filter: 'y2k-chrome' },
  { frame: 'checkered-retro', filter: 'cinestill-800t' },
  { frame: 'matcha-latte', filter: 'fuji-pro400h' },
];

interface ExportCardMeta {
  format: ExportFormat;
  labelVi: string;
  labelEn: string;
  subVi: string;
  subEn: string;
  badgeVi?: string;
  badgeEn?: string;
  hot: boolean;
  kind: 'image' | 'print' | 'motion';
}

const EXPORT_ITEMS: readonly ExportCardMeta[] = [
  {
    format: 'png-300dpi',
    labelVi: 'Ảnh gốc PNG 300 DPI',
    labelEn: 'Original 300-DPI PNG',
    subVi: 'Đúng tỷ lệ thật · nét căng không nén',
    subEn: 'True aspect ratio · lossless 300-DPI master',
    badgeVi: 'HOT',
    badgeEn: 'HOT',
    hot: true,
    kind: 'image',
  },
  {
    format: 'story-9x16-png',
    labelVi: 'Poster Story 9:16 (IG / TikTok)',
    labelEn: '9:16 Editorial Story Poster',
    subVi: 'Bố cục tạp chí đầy khung 1080×1920 · không chừa khoảng trống',
    subEn: 'Full-bleed 1080×1920 editorial spread · zero empty margins',
    badgeVi: 'HOT',
    badgeEn: 'HOT',
    hot: true,
    kind: 'image',
  },
  {
    format: 'gif-boomerang',
    labelVi: 'Ảnh động Boomerang GIF',
    labelEn: 'Animated Boomerang GIF',
    subVi: 'Khoảnh khắc nhúc nhích mượt như máy Hàn',
    subEn: 'Smooth looping motion reel via Web Worker',
    badgeVi: 'HOT',
    badgeEn: 'HOT',
    hot: true,
    kind: 'motion',
  },
  {
    format: 'print-4x6-pdf',
    labelVi: 'Bản In 4×6 Inch (PDF)',
    labelEn: '4×6 Inch Print Sheet (PDF)',
    subVi: 'Ghép sẵn 2 dải có đường cắt mang đi in',
    subEn: '2-up 4×6 photo paper PDF with cut guide',
    badgeVi: 'IN ẤN',
    badgeEn: 'PRINT',
    hot: true,
    kind: 'print',
  },
  {
    format: 'video-live',
    labelVi: 'Video Live 24 FPS (Reel 9:16)',
    labelEn: '24 FPS Live Reel (9:16 MP4)',
    subVi: 'Video HD 720×1280 giữ nguyên khung, màu & sticker động mượt',
    subEn: 'Smooth 24-FPS 9:16 HD reel preserving frame, LUT & stickers',
    badgeVi: 'HOT',
    badgeEn: 'HOT',
    hot: true,
    kind: 'motion',
  },
  {
    format: 'print-4x6-png',
    labelVi: 'Bản In 4×6 (PNG)',
    labelEn: '4×6 Sheet (PNG)',
    subVi: 'Khổ tiệm ảnh 10×15cm',
    subEn: 'Lab-ready 1200×1800 PNG',
    hot: false,
    kind: 'print',
  },
  {
    format: 'jpg-high',
    labelVi: 'JPEG nhẹ (95%)',
    labelEn: 'Fast JPEG (95%)',
    subVi: 'Gửi Zalo/Messenger nhanh',
    subEn: 'Fast lightweight sharing',
    hot: false,
    kind: 'image',
  },
  {
    format: 'webp-high',
    labelVi: 'WebP siêu nhẹ',
    labelEn: 'Compact WebP',
    subVi: 'Tối ưu dung lượng nhỏ',
    subEn: 'Ultra-compact web image',
    hot: false,
    kind: 'image',
  },
];

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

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

  const [activeTab, setActiveTab] = useState<StudioTab>('frame');
  const [frameCategory, setFrameCategory] = useState<FrameCategory>('xeom');
  const [filterCategory, setFilterCategory] = useState<FilterCategory>('korean');
  const [stickerCategory, setStickerCategory] = useState<StickerCategory>('props');
  const [activeCropSlotIdx, setActiveCropSlotIdx] = useState<number>(0);

  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [brushActive, setBrushActive] = useState(false);
  const [brushColor, setBrushColor] = useState('#22c55e');
  const [brushStyle, setBrushStyle] = useState<'pen' | 'highlighter' | 'neon'>('pen');
  const [brushWidthPct, setBrushWidthPct] = useState(0.012);
  const [newTextDraft, setNewTextDraft] = useState('');
  const [newTextColor, setNewTextColor] = useState('#ffffff');
  const [newTextBg, setNewTextBg] = useState<string | null>('#09090b');
  const [newTextFont, setNewTextFont] = useState<'sans' | 'display' | 'mono'>('sans');
  const [previewReady, setPreviewReady] = useState(false);
  const [aiFitting, setAiFitting] = useState(false);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [canvasBox, setCanvasBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const customFrameInputRef = useRef<HTMLInputElement | null>(null);
  const activeStrokeRef = useRef<BrushPoint[] | null>(null);
  const interactionRef = useRef<
    | {
        mode: 'drag';
        overlayId: string;
        startClientX: number;
        startClientY: number;
        origX: number;
        origY: number;
      }
    | {
        mode: 'scale';
        overlayId: string;
        centerX: number;
        centerY: number;
        startDist: number;
        origScale: number;
      }
    | {
        mode: 'rotate';
        overlayId: string;
        centerX: number;
        centerY: number;
        startAngle: number;
        origRot: number;
      }
    | null
  >(null);

  const isExporting = booth.fsm.phase === 'exporting';
  const exportProgress = booth.fsm.phase === 'exporting' ? booth.fsm.progressPct : 0;

  const measureCanvasOverlayBox = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const sr = stage.getBoundingClientRect();
    const cr = canvas.getBoundingClientRect();
    if (cr.width < 10 || cr.height < 10) return;
    setCanvasBox({
      left: cr.left - sr.left,
      top: cr.top - sr.top,
      width: cr.width,
      height: cr.height,
    });
  }, []);

  useEffect(() => {
    const ro = new ResizeObserver(() => measureCanvasOverlayBox());
    if (stageRef.current) ro.observe(stageRef.current);
    if (canvasRef.current) ro.observe(canvasRef.current);
    window.addEventListener('resize', measureCanvasOverlayBox);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureCanvasOverlayBox);
    };
  }, [measureCanvasOverlayBox]);

  // Live crisp preview render (with dashed guide only when not using DOM gizmo, keeping export clean)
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
      selectedOverlayId: null, // Interactive DOM transform gizmo handles crisp selection & drag/scale/rotate!
    })
      .then(() => {
        if (!cancelled) {
          setPreviewReady(true);
          requestAnimationFrame(measureCanvasOverlayBox);
        }
      })
      .catch(() => {
        /* Handled gracefully */
      });

    return () => {
      cancelled = true;
    };
  }, [booth.studio, booth.capturedPool, locale, measureCanvasOverlayBox]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y / Arrow nudge / Delete selected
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

  // Global pointer listeners for silky smooth drag / scale / rotate on the interactive DOM gizmo
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const active = interactionRef.current;
      const canvas = canvasRef.current;
      if (!active || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      const latest = useBoothStore.getState().booth;

      if (active.mode === 'drag') {
        const dx = (e.clientX - active.startClientX) / Math.max(1, rect.width);
        const dy = (e.clientY - active.startClientY) / Math.max(1, rect.height);
        let nextX = active.origX + dx;
        let nextY = active.origY + dy;

        // Magnetic center alignment snap (within 2.2% of center)
        const snapX = Math.abs(nextX - 0.5) < 0.022;
        const snapY = Math.abs(nextY - 0.5) < 0.022;
        if (snapX) nextX = 0.5;
        if (snapY) nextY = 0.5;
        setSnapGuide({ x: snapX, y: snapY });

        dispatch({
          type: 'UPDATE_STUDIO',
          studio: {
            ...latest.studio,
            overlays: updateOverlay(latest.studio.overlays, active.overlayId, (item) =>
              item.kind === 'brush' ? item : { ...item, xPct: nextX, yPct: nextY },
            ),
          },
        });
      } else if (active.mode === 'scale') {
        const dist = Math.hypot(e.clientX - active.centerX, e.clientY - active.centerY);
        const factor = dist / Math.max(12, active.startDist);
        const nextScale = Math.max(0.35, Math.min(2.6, active.origScale * factor));
        dispatch({
          type: 'UPDATE_STUDIO',
          studio: {
            ...latest.studio,
            overlays: updateOverlay(latest.studio.overlays, active.overlayId, (item) =>
              item.kind === 'brush' ? item : { ...item, scale: nextScale },
            ),
          },
        });
      } else if (active.mode === 'rotate') {
        const ang = Math.atan2(e.clientY - active.centerY, e.clientX - active.centerX);
        let deg = active.origRot + ((ang - active.startAngle) * 180) / Math.PI;
        // Soft snap to 0°, ±90°, ±180° within 4°
        for (const snap of [-180, -90, 0, 90, 180]) {
          if (Math.abs(deg - snap) < 4) deg = snap;
        }
        dispatch({
          type: 'UPDATE_STUDIO',
          studio: {
            ...latest.studio,
            overlays: updateOverlay(latest.studio.overlays, active.overlayId, (item) =>
              item.kind === 'brush' ? item : { ...item, rotationDeg: Math.round(deg) },
            ),
          },
        });
      }
    };

    const onPointerUp = () => {
      if (interactionRef.current) {
        interactionRef.current = null;
        setSnapGuide({ x: false, y: false });
        updateStudioWithHistory((prev) => ({ ...prev }));
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [dispatch, updateStudioWithHistory]);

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
      setSelectedOverlayId(hit.id);
      interactionRef.current = {
        mode: 'drag',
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
  };

  const handleAddSticker = (stickerId: string) => {
    setBrushActive(false);
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newItem: StickerOverlay = {
      kind: 'sticker',
      id,
      stickerId,
      xPct: 0.5 + (Math.random() - 0.5) * 0.16,
      yPct: 0.36 + (Math.random() - 0.5) * 0.22,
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

  // AI Auto-Fit Face Prop across ALL slots in the current strip using 478-point MediaPipe Landmarks!
  const handleAiAutoFitFaceProp = async (propId: ArFacePropId) => {
    if (propId === 'none' || propId === 'ar-blush-sparkle' || aiFitting) return;
    setAiFitting(true);
    setBrushActive(false);
    try {
      await faceArEngine.ensureReady();
      const geom = solveLayoutGeometry(booth.studio.layoutId, 1, {
        borderScale: booth.studio.frame.borderScale,
        slotCornerStyle: booth.studio.frame.slotCornerStyle,
        slotAspect: booth.studio.frame.slotAspect,
      });
      const photoMap = new Map(booth.capturedPool.map((p) => [p.id, p]));
      const baseStickerSize = Math.max(40, Math.round(geom.width * 0.17));
      const newStickers: StickerOverlay[] = [];

      for (let i = 0; i < geom.slots.length; i++) {
        const slot = geom.slots[i]!;
        const pid = booth.studio.selectedSlotIds[i];
        const photo = pid ? photoMap.get(pid) : undefined;
        if (!photo) continue;

        const img = await loadImageElement(photo.dataUrl);
        const faces = faceArEngine.detectOnSource(img, img.naturalWidth, img.naturalHeight, false);
        const crop = computeCoverCrop(img.naturalWidth, img.naturalHeight, slot.width, slot.height, photo.crop);
        const shouldUnmirror =
          photo.mirrored && booth.studio.mirrorExportMode === 'unmirror-true-text';

        for (const face of faces) {
          const placed = resolvePropPlacementForFace(
            face,
            propId,
            img.naturalWidth,
            img.naturalHeight,
            shouldUnmirror,
          );
          if (!placed) continue;

          // Map from cropped source pixels -> exact normalized strip canvas coordinates!
          const relX = (placed.x - crop.sx) / Math.max(1, crop.sw);
          const relY = (placed.y - crop.sy) / Math.max(1, crop.sh);
          if (relX < -0.15 || relX > 1.15 || relY < -0.15 || relY > 1.15) continue;

          const stripX = (slot.x + relX * slot.width) / geom.width;
          const stripY = (slot.y + relY * slot.height) / geom.height;
          const propScaleOnStrip = ((placed.size / Math.max(1, crop.sw)) * slot.width) / baseStickerSize;

          newStickers.push({
            kind: 'sticker',
            id: `ai-${propId}-${i}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            stickerId: propId,
            xPct: Math.max(0.05, Math.min(0.95, stripX)),
            yPct: Math.max(0.03, Math.min(0.95, stripY)),
            scale: Math.max(0.4, Math.min(2.2, propScaleOnStrip)),
            rotationDeg: Math.round((placed.rotationRad * 180) / Math.PI),
            opacity: 1,
            zIndex: 2,
          });
        }
      }

      if (newStickers.length > 0) {
        updateStudioWithHistory((prev) => {
          let nextOverlays = prev.overlays;
          for (const st of newStickers) {
            nextOverlays = addOverlay(nextOverlays, st);
          }
          return { ...prev, overlays: nextOverlays };
        });
        setSelectedOverlayId(newStickers[0]!.id);
        showToast(
          locale === 'vi'
            ? `AI đã nhận diện và tự gắn lên ${newStickers.length} khuôn mặt!`
            : `AI auto-fitted prop onto ${newStickers.length} detected face(s)!`,
        );
      } else {
        handleAddSticker(propId);
      }
    } finally {
      setAiFitting(false);
    }
  };

  const handleMagicSurpriseCombo = () => {
    const pick = MAGIC_COMBOS[Math.floor(Math.random() * MAGIC_COMBOS.length)]!;
    const spec = FILTER_PRESETS[pick.filter];
    updateStudioWithHistory((prev) => ({
      ...prev,
      frame: { ...prev.frame, style: pick.frame, customColor: null },
      filter: {
        ...prev.filter,
        preset: pick.filter,
        intensity: 0.88,
        glow: spec.defaultGlow,
        skinSmooth: spec.defaultSkinSmooth,
        grain: spec.defaultGrain,
        vignette: spec.defaultVignette,
      },
    }));
    showToast(
      locale === 'vi'
        ? `Phối nhanh: ${FRAME_STYLES[pick.frame].labelVi} × ${spec.labelVi}`
        : `Combo: ${FRAME_STYLES[pick.frame].labelEn} × ${spec.labelEn}`,
    );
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

  const handleDuplicateSelected = () => {
    if (!selectedOverlay) return;
    const copyId = `${selectedOverlay.kind === 'sticker' ? 'stk' : 'txt'}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const clone = {
      ...selectedOverlay,
      id: copyId,
      xPct: Math.min(0.92, selectedOverlay.xPct + 0.06),
      yPct: Math.min(0.92, selectedOverlay.yPct + 0.04),
    };
    updateStudioWithHistory((prev) => ({
      ...prev,
      overlays: addOverlay(prev.overlays, clone),
    }));
    setSelectedOverlayId(copyId);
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
  const firstPhotoPreviewUrl =
    booth.capturedPool.find((p) => p.id === booth.studio.selectedSlotIds[0])?.dataUrl ??
    booth.capturedPool[0]?.dataUrl ??
    './demo-shots/pose-1.webp';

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

  // Compute interactive DOM gizmo pixel geometry synced directly to the rendered canvas
  const gizmoRect =
    selectedOverlay && canvasBox
      ? {
          cx: canvasBox.left + selectedOverlay.xPct * canvasBox.width,
          cy: canvasBox.top + selectedOverlay.yPct * canvasBox.height,
          w:
            selectedOverlay.kind === 'text'
              ? Math.max(96, Math.min(canvasBox.width * 0.84, (selectedOverlay.text.length * 8.5 + 32) * selectedOverlay.scale))
              : Math.max(54, canvasBox.width * 0.25 * selectedOverlay.scale),
          h:
            selectedOverlay.kind === 'text'
              ? Math.max(36, canvasBox.width * 0.11 * selectedOverlay.scale)
              : Math.max(48, canvasBox.width * 0.22 * selectedOverlay.scale),
        }
      : null;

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
        id="studio-custom-frame-input"
        ref={customFrameInputRef}
        type="file"
        accept="image/*"
        aria-label={locale === 'vi' ? 'Tải khung PNG trong suốt tùy chỉnh' : 'Upload custom PNG frame'}
        className="sr-only"
        onChange={(e) => void handleCustomFrameUpload(e.target.files?.[0])}
      />

      {isExporting && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          aria-label={t.studio.exportingLabel}
        >
          <div className="bezel-shell w-full max-w-sm">
            <div className="bezel-core flex flex-col items-center gap-4 p-6 text-center">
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
        </div>
      )}

      {/* Main Split Studio Layout — strict minmax(0,1fr) row ensures entire 4-cut strip ALWAYS fits top-to-bottom! */}
      <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 flex-col gap-2 px-3 py-2 sm:px-5 lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-5 lg:py-3">
        {/* LEFT / TOP: Auto-Fit Live Strip Stage with Direct Interactive Transform Gizmo */}
        <div className="flex h-full min-h-0 flex-1 flex-col gap-2 lg:col-span-6 xl:col-span-7">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canUndoStudio || isExporting}
                onClick={undoStudio}
                aria-label={t.studio.undo}
                title={`${t.studio.undo} (Ctrl+Z)`}
                className="flex h-9 w-9 items-center justify-center rounded-xl border transition-transform active:scale-95 disabled:opacity-35"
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
                className="flex h-9 w-9 items-center justify-center rounded-xl border transition-transform active:scale-95 disabled:opacity-35"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <ArrowClockwise size={17} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleMagicSurpriseCombo}
                data-testid="studio-magic-combo-btn"
                aria-label={locale === 'vi' ? 'Phối nhanh' : 'Shuffle'}
                title={locale === 'vi' ? 'Phối nhanh Khung + Màu ngẫu nhiên' : 'Randomize frame & look'}
                className="flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-all hover:border-[var(--hivis)] active:scale-95"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <Shuffle size={15} style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                <span className="hidden sm:inline">
                  {locale === 'vi' ? 'Phối nhanh' : 'Shuffle'}
                </span>
              </button>

              {booth.capturedPool.length > 1 && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'BACK_TO_SELECT' })}
                  aria-label={locale === 'vi' ? 'Đổi ảnh' : 'Pick shots'}
                  title={locale === 'vi' ? 'Đổi ảnh' : 'Pick shots'}
                  className="flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold"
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
                className="flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <FloppyDisk size={15} aria-hidden="true" />
                <span className="hidden sm:inline">{t.studio.saveGallery}</span>
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'BACK_TO_PREVIEW' })}
                className="flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold"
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
            ref={stageRef}
            className="relative min-h-0 flex-1 overflow-hidden rounded-[22px] border"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
            }}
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
                className="block max-h-full max-w-full rounded-lg object-contain shadow-[0_22px_50px_-14px_rgba(0,0,0,0.65)]"
                style={{
                  width: 'auto',
                  height: 'auto',
                  touchAction: brushActive ? 'none' : 'manipulation',
                  cursor: brushActive ? 'crosshair' : 'grab',
                }}
              />
            </div>

            {/* Smart Magnetic Center Alignment Snap Guidelines */}
            {canvasBox && snapGuide.x && (
              <div
                className="pointer-events-none absolute w-px"
                style={{
                  left: canvasBox.left + canvasBox.width / 2,
                  top: canvasBox.top,
                  height: canvasBox.height,
                  backgroundColor: 'var(--hivis)',
                }}
                aria-hidden="true"
              />
            )}
            {canvasBox && snapGuide.y && (
              <div
                className="pointer-events-none absolute h-px"
                style={{
                  left: canvasBox.left,
                  top: canvasBox.top + canvasBox.height / 2,
                  width: canvasBox.width,
                  backgroundColor: 'var(--hivis)',
                }}
                aria-hidden="true"
              />
            )}

            {/* DIRECT ON-CANVAS INTERACTIVE TRANSFORM GIZMO (Drag · Scale ⤢ · Rotate ↻ · Duplicate · Delete) */}
            {selectedOverlay && gizmoRect && !brushActive && !isExporting && (
              <div
                data-testid="on-canvas-transform-gizmo"
                className="pointer-events-none absolute"
                style={{
                  left: gizmoRect.cx,
                  top: gizmoRect.cy,
                  width: gizmoRect.w,
                  height: gizmoRect.h,
                  transform: `translate(-50%, -50%) rotate(${selectedOverlay.rotationDeg}deg)`,
                  zIndex: 8,
                }}
              >
                {/* Drag body */}
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    interactionRef.current = {
                      mode: 'drag',
                      overlayId: selectedOverlay.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: selectedOverlay.xPct,
                      origY: selectedOverlay.yPct,
                    };
                  }}
                  className="pointer-events-auto h-full w-full cursor-move rounded-lg border-2 border-dashed shadow-sm"
                  style={{
                    borderColor: 'var(--hivis)',
                    backgroundColor: 'rgba(34, 197, 94, 0.06)',
                    touchAction: 'none',
                  }}
                />

                {/* Top Rotate Handle ↻ */}
                <div
                  className="pointer-events-none absolute -top-7 left-1/2 h-7 w-0.5 -translate-x-1/2"
                  style={{ backgroundColor: 'var(--hivis)' }}
                />
                <button
                  type="button"
                  aria-label={locale === 'vi' ? 'Xoay mục đang chọn' : 'Rotate item'}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const sr = stageRef.current?.getBoundingClientRect();
                    if (!sr) return;
                    const centerX = sr.left + gizmoRect.cx;
                    const centerY = sr.top + gizmoRect.cy;
                    interactionRef.current = {
                      mode: 'rotate',
                      overlayId: selectedOverlay.id,
                      centerX,
                      centerY,
                      startAngle: Math.atan2(e.clientY - centerY, e.clientX - centerX),
                      origRot: selectedOverlay.rotationDeg,
                    };
                  }}
                  className="pointer-events-auto absolute -top-10 left-1/2 flex h-7 w-7 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white shadow-md active:cursor-grabbing"
                  style={{
                    backgroundColor: 'var(--hivis)',
                    color: 'var(--hivis-ink)',
                    touchAction: 'none',
                  }}
                >
                  <ArrowClockwise size={13} weight="bold" />
                </button>

                {/* Top-Right Delete Button ✕ */}
                <button
                  type="button"
                  aria-label={t.studio.deleteSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateStudioWithHistory((prev) => ({
                      ...prev,
                      overlays: removeOverlay(prev.overlays, selectedOverlay.id),
                    }));
                    setSelectedOverlayId(null);
                  }}
                  className="pointer-events-auto absolute -right-3 -top-3 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-red-600 text-white shadow-md transition-transform hover:scale-110"
                >
                  <X size={12} weight="bold" />
                </button>

                {/* Bottom-Left Duplicate Button ⧉ */}
                <button
                  type="button"
                  aria-label={locale === 'vi' ? 'Nhân bản' : 'Duplicate'}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDuplicateSelected();
                  }}
                  className="pointer-events-auto absolute -bottom-3 -left-3 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-zinc-900 text-white shadow-md transition-transform hover:scale-110"
                >
                  <CopySimple size={12} weight="bold" />
                </button>

                {/* Bottom-Right Direct Scale Handle ⤢ */}
                <button
                  type="button"
                  aria-label={locale === 'vi' ? 'Phóng to thu nhỏ' : 'Resize item'}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const sr = stageRef.current?.getBoundingClientRect();
                    if (!sr) return;
                    const centerX = sr.left + gizmoRect.cx;
                    const centerY = sr.top + gizmoRect.cy;
                    interactionRef.current = {
                      mode: 'scale',
                      overlayId: selectedOverlay.id,
                      centerX,
                      centerY,
                      startDist: Math.hypot(e.clientX - centerX, e.clientY - centerY),
                      origScale: selectedOverlay.scale,
                    };
                  }}
                  className="pointer-events-auto absolute -bottom-3 -right-3 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-full border-2 border-white shadow-md"
                  style={{
                    backgroundColor: 'var(--primary)',
                    color: 'var(--primary-ink)',
                    touchAction: 'none',
                  }}
                >
                  <ArrowsOutSimple size={13} weight="bold" />
                </button>
              </div>
            )}

            {brushActive && (
              <span
                className="pointer-events-none absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold shadow-md"
                style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
              >
                {locale === 'vi'
                  ? 'Đang vẽ tay — chạm & kéo lên ảnh'
                  : 'Brush active — drag on strip'}
              </span>
            )}
          </div>
        </div>

        {/* RIGHT / BOTTOM: Machined 5-Tab Visual-First Inspector */}
        <aside
          className="flex max-h-[48%] min-h-[230px] shrink-0 flex-col overflow-hidden rounded-[22px] border lg:col-span-6 lg:max-h-full lg:min-h-0 xl:col-span-5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
          }}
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
                  className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors"
                  style={{
                    color: active ? 'var(--ink)' : 'var(--muted)',
                    backgroundColor: active ? 'var(--bg)' : 'transparent',
                  }}
                >
                  <Icon size={17} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="studio-active-tab-bar"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full"
                      style={{ backgroundColor: 'var(--hivis)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5 pb-safe">
            {/* TAB 1: VISUAL 25 FRAMES + COLOR PICKER + DATE FORMAT + PER-SLOT CROP/ZOOM & RETAKE */}
            {activeTab === 'frame' && (
              <>
                <div>
                  <p className="mb-2 text-xs font-bold">{t.booth.layout}</p>
                  <div className="flex flex-wrap gap-1.5">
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
                          className="min-h-[32px] rounded-xl border px-2.5 text-xs font-semibold transition-all active:scale-[0.97]"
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

                {/* Live Frame Border Size, Slot Corners & True Output Aspect Ratio Controls */}
                <div
                  className="grid grid-cols-1 gap-2.5 rounded-2xl border p-3 sm:grid-cols-2"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div>
                    <p className="mb-1.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi' ? 'Độ dày viền khung ngoài' : 'Outer Frame Border'}
                    </p>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'thin', vi: 'Mỏng', en: 'Thin' },
                          { id: 'normal', vi: 'Chuẩn', en: 'Std' },
                          { id: 'thick', vi: 'Dày', en: 'Wide' },
                          { id: 'extra-thick', vi: 'Siêu dày', en: 'XL' },
                        ] as const
                      ).map((opt) => {
                        const active = (booth.studio.frame.borderScale ?? 'normal') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`frame-border-${opt.id}`}
                            onClick={() =>
                              updateStudioWithHistory((prev) => ({
                                ...prev,
                                frame: { ...prev.frame, borderScale: opt.id },
                              }))
                            }
                            className="min-h-[34px] rounded-xl border px-1 text-[11px] font-bold transition-all active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--hivis)' : 'var(--surface)',
                              color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            {locale === 'vi' ? opt.vi : opt.en}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi' ? 'Bo góc ô ảnh' : 'Slot Corners'}
                    </p>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'sharp', vi: 'Vuông', en: '0px' },
                          { id: 'soft', vi: 'Nhẹ', en: '8px' },
                          { id: 'rounded', vi: 'Tròn', en: '22px' },
                          { id: 'pill', vi: 'Mềm', en: '36px' },
                        ] as const
                      ).map((opt) => {
                        const active = (booth.studio.frame.slotCornerStyle ?? 'soft') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`frame-radius-${opt.id}`}
                            onClick={() =>
                              updateStudioWithHistory((prev) => ({
                                ...prev,
                                frame: { ...prev.frame, slotCornerStyle: opt.id },
                              }))
                            }
                            className="min-h-[34px] rounded-xl border px-1 text-[11px] font-bold transition-all active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? 'var(--primary-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--primary)' : 'var(--border)',
                            }}
                          >
                            {locale === 'vi' ? opt.vi : opt.en}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                        {locale === 'vi' ? 'Tỉ lệ ô ảnh thành phẩm' : 'Output Slot Ratio'}
                      </p>
                      <span className="font-mono-tabular text-[11px] font-bold" style={{ color: 'var(--hivis-text)' }}>
                        {booth.studio.frame.slotAspect ?? booth.config.viewfinderAspect ?? '4:3'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: '3:4', vi: '3:4 Dọc', en: '3:4' },
                          { id: '4:3', vi: '4:3 Ngang', en: '4:3' },
                          { id: '1:1', vi: '1:1 Vuông', en: '1:1' },
                          { id: '16:9', vi: '16:9 Rộng', en: '16:9' },
                        ] as const
                      ).map((opt) => {
                        const currentAspect =
                          booth.studio.frame.slotAspect ?? booth.config.viewfinderAspect ?? '4:3';
                        const active = currentAspect === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`studio-slot-aspect-${opt.id}`}
                            onClick={() =>
                              updateStudioWithHistory((prev) => ({
                                ...prev,
                                frame: { ...prev.frame, slotAspect: opt.id },
                              }))
                            }
                            className="font-mono-tabular min-h-[34px] rounded-xl border px-1 text-[11px] font-bold transition-all active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--hivis)' : 'var(--surface)',
                              color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            {locale === 'vi' ? opt.vi : opt.en}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Per-Slot Cute Game-Avatar & Sticker Borders (14 Styles + Color Palette — Swipeable!) */}
                <div
                  className="space-y-2.5 rounded-2xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  data-testid="slot-border-section"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <Sparkle size={14} weight="fill" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                      <span>
                        {locale === 'vi'
                          ? 'Viền từng tấm ảnh (Avatar Game / Sticker — 14 kiểu)'
                          : 'Per-Photo Cute & Game Avatar Borders (14)'}
                      </span>
                    </span>
                    {(booth.studio.frame.slotBorderStyle ?? 'none') !== 'none' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: {
                              ...prev.frame,
                              slotBorderStyle: 'none',
                              slotBorderColor: null,
                            },
                          }))
                        }
                        className="rounded-lg border px-2 py-0.5 text-[11px] font-bold"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        {locale === 'vi' ? 'Tắt viền' : 'Clear'}
                      </button>
                    )}
                  </div>

                  {/* Horizontal swipeable cute avatar/sticker border strip */}
                  <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                    {SLOT_BORDER_CATALOG.map((item) => {
                      const active = (booth.studio.frame.slotBorderStyle ?? 'none') === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`slot-border-${item.id}`}
                          onClick={() =>
                            updateStudioWithHistory((prev) => ({
                              ...prev,
                              frame: {
                                ...prev.frame,
                                slotBorderStyle: item.id,
                                slotBorderColor:
                                  item.id === 'none' ? null : (prev.frame.slotBorderColor ?? null),
                              },
                            }))
                          }
                          className="flex min-h-[60px] min-w-[82px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-center transition-all active:scale-95"
                          style={{
                            backgroundColor: active ? 'var(--hivis-soft)' : 'var(--surface)',
                            borderColor: active ? 'var(--hivis)' : 'var(--border)',
                          }}
                        >
                          <span className="flex items-center gap-1 text-base leading-none">
                            <span aria-hidden="true">{item.iconEmoji}</span>
                            {item.id !== 'none' && (
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                                style={{ backgroundColor: item.defaultColor }}
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="line-clamp-1 w-full text-[10px] font-bold">
                            {locale === 'vi' ? item.labelVi : item.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Per-slot border color swatches + unlimited color picker */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="shrink-0 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi' ? 'Màu viền ô' : 'Slot color'}
                    </span>
                    <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                      {SLOT_BORDER_SWATCHES.map((sw) => {
                        const active = booth.studio.frame.slotBorderColor === sw.hex;
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            aria-label={`Slot border color ${sw.labelVi}`}
                            title={sw.labelVi}
                            onClick={() =>
                              updateStudioWithHistory((prev) => ({
                                ...prev,
                                frame: {
                                  ...prev.frame,
                                  slotBorderStyle:
                                    !prev.frame.slotBorderStyle || prev.frame.slotBorderStyle === 'none'
                                      ? 'solid-glow'
                                      : prev.frame.slotBorderStyle,
                                  slotBorderColor: sw.hex,
                                },
                              }))
                            }
                            className="h-7 w-7 shrink-0 rounded-full border-2 transition-transform active:scale-90"
                            style={{
                              backgroundColor: sw.hex,
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                              boxShadow: active ? '0 0 0 2px var(--hivis-soft)' : undefined,
                            }}
                          />
                        );
                      })}
                    </div>
                    <input
                      type="color"
                      aria-label={locale === 'vi' ? 'Chọn màu viền từng tấm' : 'Pick slot border color'}
                      data-testid="slot-border-color-picker"
                      value={booth.studio.frame.slotBorderColor || '#f43f5e'}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_STUDIO',
                          studio: {
                            ...booth.studio,
                            frame: {
                              ...booth.studio.frame,
                              slotBorderStyle:
                                !booth.studio.frame.slotBorderStyle ||
                                booth.studio.frame.slotBorderStyle === 'none'
                                  ? 'solid-glow'
                                  : booth.studio.frame.slotBorderStyle,
                              slotBorderColor: e.target.value,
                            },
                          },
                        })
                      }
                      className="h-7 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </div>

                {/* Prominent Outer Frame Background Color Picker (Like Real Korean Photobooth Machines!) */}
                <div
                  className="space-y-2 rounded-2xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {locale === 'vi'
                        ? 'Màu nền khung lớn (Chọn như máy PTB thật)'
                        : 'Outer Strip Background Color'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold">
                        <span>{locale === 'vi' ? 'Bảng màu' : 'Picker'}</span>
                        <input
                          type="color"
                          aria-label={
                            locale === 'vi' ? 'Chọn màu khung tùy ý' : 'Pick custom frame color'
                          }
                          value={
                            booth.studio.frame.customColor ||
                            FRAME_STYLES[booth.studio.frame.style].bgColor
                          }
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
                          className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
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
                        className="h-8 w-8 shrink-0 rounded-full border-2 transition-transform hover:scale-110 active:scale-95"
                        style={{
                          backgroundColor: hex,
                          borderColor:
                            booth.studio.frame.customColor === hex
                              ? 'var(--hivis)'
                              : 'var(--border)',
                          boxShadow:
                            booth.studio.frame.customColor === hex
                              ? '0 0 0 2px var(--hivis-soft)'
                              : undefined,
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Categorized 24+ frames with VISUAL MINI-STRIP THUMBNAILS */}
                <div className="space-y-2.5">
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                    {FRAME_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        data-testid={`frame-cat-${cat.id}`}
                        onClick={() => setFrameCategory(cat.id)}
                        className="min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-bold transition-all active:scale-[0.97]"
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

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                          className="flex min-h-[54px] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all hover:border-[var(--hivis)] active:scale-[0.98]"
                          style={{
                            backgroundColor: active ? 'var(--hivis-soft)' : 'var(--bg)',
                            borderColor: active ? 'var(--hivis)' : 'var(--border)',
                          }}
                        >
                          <MiniFrameThumb spec={spec} />
                          <span className="line-clamp-2 leading-tight">
                            {locale === 'vi' ? spec.labelVi : spec.labelEn}
                          </span>
                        </button>
                      );
                    })}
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
                      className="min-h-[38px] w-full rounded-xl border px-3 text-xs"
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
                          className="font-mono-tabular min-h-[30px] rounded-lg border px-2 text-[11px] font-semibold"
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
                          className="min-h-[36px] rounded-xl border px-2 text-xs font-semibold"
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
                      className="btn-studio btn-ghost !min-h-[36px] !px-3.5 !text-xs"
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
                    className="space-y-2.5 rounded-2xl border p-3"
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
                            className="font-mono-tabular h-7 min-w-[30px] rounded-lg border px-1.5 text-[11px] font-bold"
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
                      <span className="w-16 shrink-0">
                        {locale === 'vi' ? 'Ngang X' : 'Pan X'}
                      </span>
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
                  className="flex items-center justify-between gap-2 rounded-2xl border p-3"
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
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 text-left text-xs font-semibold transition-all active:scale-[0.98]"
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
                      className="min-h-[38px] w-full rounded-xl border px-3 text-xs"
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
                          className="min-h-[36px] rounded-xl border px-2.5 text-xs font-semibold"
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
                      className="min-h-[36px] w-full rounded-xl border px-2.5 text-xs"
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
                      className="min-h-[36px] w-full rounded-xl border px-2.5 text-xs"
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
                      className="font-mono-tabular min-h-[36px] w-full rounded-xl border px-2.5 text-xs"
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
                      className="min-h-[36px] w-full rounded-xl border px-2.5 text-xs"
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

            {/* TAB 3: LIVE PHOTO-APPLIED 20 WEBGL2 COLOR LOOKS + 8 SLIDERS */}
            {activeTab === 'color' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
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

                {/* Live Photo-Applied Filter Thumbnail Cards! */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {visibleFilters.map((fid) => {
                    const spec = FILTER_PRESETS[fid];
                    const active = booth.studio.filter.preset === fid;
                    const thumbCss = buildPreviewCssFilter({
                      ...DEFAULT_FILTER,
                      preset: fid,
                      intensity: 0.9,
                      glow: spec.defaultGlow,
                      skinSmooth: spec.defaultSkinSmooth,
                      grain: spec.defaultGrain,
                      vignette: spec.defaultVignette,
                    });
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
                        className="group overflow-hidden rounded-xl border text-left transition-all hover:border-[var(--hivis)] active:scale-[0.98]"
                        style={{
                          backgroundColor: active ? 'var(--hivis-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--hivis)' : 'var(--border)',
                        }}
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/30">
                          <img
                            src={firstPhotoPreviewUrl}
                            alt=""
                            aria-hidden="true"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            style={{ filter: thumbCss }}
                          />
                          {fid !== 'original' && (
                            <span
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background: spec.swatchGradient,
                                mixBlendMode: 'soft-light',
                                opacity: 0.34,
                              }}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                          <span className="truncate text-[11px] font-bold">
                            {locale === 'vi' ? spec.labelVi : spec.labelEn}
                          </span>
                          <span
                            className="font-mono-tabular shrink-0 text-[9px] font-bold"
                            style={{ color: active ? 'var(--hivis-text)' : 'var(--muted)' }}
                          >
                            {spec.badge}
                          </span>
                        </div>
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
                      <span
                        className="font-mono-tabular w-10 text-right text-[11px]"
                        style={{ color: 'var(--muted)' }}
                      >
                        {Math.round(booth.studio.filter[sl.key] * 100)}
                      </span>
                    </label>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      updateStudioWithHistory((prev) => ({
                        ...prev,
                        filter: {
                          ...DEFAULT_FILTER,
                          preset: 'original',
                          glow: 0,
                          skinSmooth: 0,
                          grain: 0,
                          vignette: 0,
                          contrast: 0,
                          warmth: 0,
                        },
                      }))
                    }
                    className="min-h-[34px] rounded-xl border px-3 text-xs font-semibold"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {locale === 'vi' ? 'Đặt lại màu gốc' : 'Reset color'}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: AI AUTO-FIT FACE PROPS + 42 VECTOR STICKERS + FULL TEXT + BRUSH */}
            {activeTab === 'decor' && (
              <div className="space-y-4">
                {/* 1-Tap AI Face Landmark Auto-Fit Strip */}
                <div
                  className="space-y-2 rounded-2xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--hivis)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <MagicWand size={15} weight="fill" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                      <span>
                        {locale === 'vi'
                          ? 'AI Tự gắn phụ kiện đúng mắt / đầu (478 điểm)'
                          : 'AI Auto-Fit Props onto Detected Faces'}
                      </span>
                    </span>
                    {aiFitting && (
                      <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--hivis)' }}>
                        AI...
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {AR_FACE_PROPS.filter((p) => Boolean(p.stickerId)).map((prop) => (
                      <button
                        key={prop.id}
                        type="button"
                        disabled={aiFitting}
                        data-testid={`ai-autofit-${prop.id}`}
                        onClick={() => void handleAiAutoFitFaceProp(prop.id)}
                        className="flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition-all hover:border-[var(--hivis)] active:scale-95 disabled:opacity-45"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        <MagicWand size={12} style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                        <span>{locale === 'vi' ? prop.labelVi : prop.labelEn}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Freehand Brush */}
                <div
                  className="rounded-2xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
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
                      <span>
                        {t.studio.brushMode}: {brushActive ? 'ON' : 'OFF'}
                      </span>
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
                            className="rounded-lg border px-2 py-1 text-[11px] font-semibold uppercase"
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
                      placeholder={
                        locale === 'vi'
                          ? 'Nhập chữ lên ảnh (Tiếng Việt, Emoji)...'
                          : 'Type overlay text...'
                      }
                      value={newTextDraft}
                      onChange={(e) => setNewTextDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddText();
                      }}
                      data-testid="add-text-input"
                      className="min-h-[38px] flex-1 rounded-xl border px-3 text-xs"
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
                        className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold uppercase"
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
                      className="ml-auto rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {newTextBg ? 'Nền: Bật' : 'Nền: Tắt'}
                    </button>
                  </div>
                </div>

                {/* Categorized 42 Vector Stickers & Props with LIVE rendered thumbnails! */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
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
                        className="flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-all hover:-translate-y-0.5 hover:border-[var(--hivis)] active:scale-95"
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

                {/* Selected Sticker / Text Inspector */}
                {selectedOverlay && (
                  <div
                    className="space-y-2.5 rounded-2xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--hivis)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold">
                        <ArrowsOutSimple size={14} aria-hidden="true" />
                        {locale === 'vi'
                          ? 'Kéo thả, phóng to ⤢ & xoay ↻ trực tiếp trên ảnh'
                          : 'Drag, resize & rotate directly on strip'}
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
                          className="min-h-[34px] w-full rounded-xl border px-2.5 text-xs"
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
                              className="flex h-7 w-7 items-center justify-center rounded-lg border"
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
                              className="h-7 rounded-lg border px-2 text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor:
                                  selectedOverlay.fontFamily === fn
                                    ? 'var(--primary)'
                                    : 'transparent',
                                color:
                                  selectedOverlay.fontFamily === fn
                                    ? 'var(--primary-ink)'
                                    : 'var(--ink)',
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
                              overlays: updateOverlay(
                                booth.studio.overlays,
                                selectedOverlay.id,
                                (o) =>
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
                              overlays: updateOverlay(
                                booth.studio.overlays,
                                selectedOverlay.id,
                                (o) =>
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
                              overlays: updateOverlay(
                                booth.studio.overlays,
                                selectedOverlay.id,
                                (o) =>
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

            {/* TAB 5: PRE-PRINT COLOR & LIVE FX PICKER + DPI + MULTI-FORMAT EXPORT */}
            {activeTab === 'export' && (
              <div className="space-y-3">
                {/* Pre-print instant Outer Background Color, Per-Slot Border & Live Video FX Picker */}
                <div
                  className="space-y-2.5 rounded-2xl border p-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  data-testid="export-preprint-picker"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {locale === 'vi'
                        ? 'Chọn nhanh màu nền khung trước khi in'
                        : 'Quick Frame Color Before Export'}
                    </span>
                    {booth.studio.frame.customColor && (
                      <button
                        type="button"
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: { ...prev.frame, customColor: null },
                          }))
                        }
                        className="rounded-lg border px-2 py-0.5 text-[10px] font-bold"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
                    {CUSTOM_FRAME_SWATCHES.map((hex) => (
                      <button
                        key={`exp-bg-${hex}`}
                        type="button"
                        aria-label={`Pre-export frame color ${hex}`}
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            frame: { ...prev.frame, customColor: hex },
                          }))
                        }
                        className="h-8 w-8 shrink-0 rounded-full border-2 transition-transform active:scale-90"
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

                  {/* Quick Per-Slot Cute Border Strip */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi' ? 'Viền từng tấm ảnh' : 'Per-Photo Border'}
                    </span>
                    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                      {SLOT_BORDER_CATALOG.map((item) => {
                        const active = (booth.studio.frame.slotBorderStyle ?? 'none') === item.id;
                        return (
                          <button
                            key={`exp-sb-${item.id}`}
                            type="button"
                            onClick={() =>
                              updateStudioWithHistory((prev) => ({
                                ...prev,
                                frame: {
                                  ...prev.frame,
                                  slotBorderStyle: item.id,
                                  slotBorderColor:
                                    item.id === 'none'
                                      ? null
                                      : (prev.frame.slotBorderColor ?? null),
                                },
                              }))
                            }
                            className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-all active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--hivis)' : 'var(--surface)',
                              color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            <span aria-hidden="true">{item.iconEmoji}</span>
                            <span>{locale === 'vi' ? item.labelVi : item.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Live Atmosphere FX selector for 24 FPS Video Live & Boomerang GIF */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi'
                        ? 'Hiệu ứng động cho Video Live / GIF'
                        : 'Animated FX for Live Video / GIF'}
                    </span>
                    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateStudioWithHistory((prev) => ({
                            ...prev,
                            liveFxId: undefined,
                          }))
                        }
                        className="min-h-[34px] shrink-0 rounded-full border px-2.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: !booth.studio.liveFxId ? 'var(--primary)' : 'var(--surface)',
                          color: !booth.studio.liveFxId ? 'var(--primary-ink)' : 'var(--ink)',
                          borderColor: !booth.studio.liveFxId ? 'var(--primary)' : 'var(--border)',
                        }}
                      >
                        {locale === 'vi' ? 'Không hiệu ứng' : 'No FX'}
                      </button>
                      {LIVE_FX_OPTIONS.filter((fx) => fx.id !== 'none').map((fx) => {
                        const active = booth.studio.liveFxId === fx.id;
                        return (
                          <button
                            key={fx.id}
                            type="button"
                            data-testid={`export-livefx-${fx.id}`}
                            onClick={() =>
                              updateStudioWithHistory((prev) => ({
                                ...prev,
                                liveFxId: active ? undefined : fx.id,
                              }))
                            }
                            className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-all active:scale-95"
                            style={{
                              backgroundColor: active ? 'var(--hivis)' : 'var(--surface)',
                              color: active ? 'var(--hivis-ink)' : 'var(--ink)',
                              borderColor: active ? 'var(--hivis)' : 'var(--border)',
                            }}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: fx.primary }}
                              aria-hidden="true"
                            />
                            <span>{locale === 'vi' ? fx.labelVi : fx.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {([300, 150] as const).map((dpi) => (
                    <button
                      key={dpi}
                      type="button"
                      onClick={() => dispatch({ type: 'UPDATE_CONFIG', patch: { highResDpi: dpi } })}
                      className="font-mono-tabular min-h-[36px] rounded-xl border px-2 text-xs font-bold"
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

                {/* 4 Curated HOT Export Options */}
                <div className="space-y-2">
                  {EXPORT_ITEMS.filter((it) => it.hot).map((item) => (
                    <button
                      key={item.format}
                      type="button"
                      data-testid={`export-btn-${item.format}`}
                      disabled={isExporting}
                      onClick={() => dispatch({ type: 'START_EXPORT', format: item.format })}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--hivis)] active:scale-[0.99] disabled:opacity-40"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis-text)' }}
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
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-bold sm:text-sm">
                              {locale === 'vi' ? item.labelVi : item.labelEn}
                            </p>
                            {item.badgeVi && (
                              <span
                                className="font-mono-tabular shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                                style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis-text)' }}
                              >
                                {locale === 'vi' ? item.badgeVi : item.badgeEn}
                              </span>
                            )}
                          </div>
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

                {/* Compact Secondary Pro Formats */}
                <div className="pt-1">
                  <p className="mb-1.5 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                    {locale === 'vi' ? 'Định dạng bổ sung khác' : 'More formats'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {EXPORT_ITEMS.filter((it) => !it.hot).map((item) => (
                      <button
                        key={item.format}
                        type="button"
                        data-testid={`export-btn-${item.format}`}
                        disabled={isExporting}
                        onClick={() => dispatch({ type: 'START_EXPORT', format: item.format })}
                        className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors hover:border-[var(--primary)] active:scale-[0.98] disabled:opacity-40"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold">
                            {locale === 'vi' ? item.labelVi : item.labelEn}
                          </p>
                          <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                            {locale === 'vi' ? item.subVi : item.subEn}
                          </p>
                        </div>
                        <DownloadSimple size={14} className="shrink-0" style={{ color: 'var(--muted)' }} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
