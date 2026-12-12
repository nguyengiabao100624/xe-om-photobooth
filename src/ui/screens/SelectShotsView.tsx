import { useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Image as ImageIcon,
  MagicWand,
  Sparkle,
  Trash,
  X,
} from '@phosphor-icons/react';
import { LAYOUT_CATALOG } from '@/core/layouts/layoutSolver';
import { decodeUploadedPhotosBatch } from '@/engine/upload/imageDecoder';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';

export function SelectShotsView() {
  const booth = useBoothStore((s) => s.booth);
  const dispatch = useBoothStore((s) => s.dispatch);
  const showToast = useBoothStore((s) => s.showToast);

  const addMoreInputRef = useRef<HTMLInputElement | null>(null);

  const locale = booth.config.locale;
  const t = COPY[locale];
  const layoutMeta = LAYOUT_CATALOG[booth.studio.layoutId];
  const slotCap = layoutMeta.slotCount;
  const selectedIds = booth.studio.selectedSlotIds;
  const isFull = selectedIds.length >= slotCap;
  const activeAspect = booth.studio.frame.slotAspect ?? booth.config.viewfinderAspect ?? '4:3';
  const thumbAspectClass =
    activeAspect === '3:4'
      ? 'aspect-[3/4]'
      : activeAspect === '1:1'
        ? 'aspect-square'
        : activeAspect === '16:9'
          ? 'aspect-video'
          : 'aspect-[4/3]';

  const handleClearSelection = () => {
    for (const id of [...selectedIds]) {
      dispatch({ type: 'TOGGLE_SELECT_PHOTO', photoId: id });
    }
  };

  const handleAutoPickFirst = () => {
    // Clear existing selection then pick the first `slotCap` photos cleanly via pure FSM events
    for (const id of [...selectedIds]) {
      dispatch({ type: 'TOGGLE_SELECT_PHOTO', photoId: id });
    }
    for (const photo of booth.capturedPool.slice(0, slotCap)) {
      dispatch({ type: 'TOGGLE_SELECT_PHOTO', photoId: photo.id });
    }
  };

  const handleUploadExtra = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const { photos, errors } = await decodeUploadedPhotosBatch(files, 12);
    if (errors.length > 0) {
      showToast(locale === 'vi' ? errors[0]!.messageVi : errors[0]!.messageEn);
    }
    if (photos.length > 0) {
      dispatch({ type: 'ADD_UPLOADED_PHOTOS', photos });
      showToast(
        locale === 'vi'
          ? `Đã thêm ${photos.length} ảnh vào kho chọn`
          : `Added ${photos.length} photos to contact sheet`,
      );
    }
    if (addMoreInputRef.current) addMoreInputRef.current.value = '';
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 pb-safe sm:px-6 sm:py-8">
      <input
        id="select-add-more-input"
        ref={addMoreInputRef}
        type="file"
        accept="image/*"
        multiple
        aria-label={locale === 'vi' ? 'Tải thêm ảnh vào kho chọn' : 'Upload more photos'}
        className="sr-only"
        onChange={(e) => void handleUploadExtra(e.target.files)}
        data-testid="select-add-more-input"
      />

      {/* Header + Primary Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-tabular inline-flex items-center rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: 'var(--hivis-soft)', color: 'var(--hivis-text)' }}
            >
              {locale === 'vi'
                ? `CHỌN ẢNH ĐƯA VÀO STUDIO · ${selectedIds.length}/${slotCap}`
                : `PICK BEST SHOTS · ${selectedIds.length}/${slotCap}`}
            </span>
            <span
              className="font-mono-tabular inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              {locale === 'vi' ? layoutMeta.labelVi : layoutMeta.labelEn}
            </span>
          </div>
          <h1 className="font-display mt-2 text-2xl font-extrabold sm:text-3xl">
            {t.select.title}
          </h1>
          <p className="mt-1 text-sm sm:text-[15px]" style={{ color: 'var(--muted)' }}>
            {locale === 'vi'
              ? `Bạn có ${booth.capturedPool.length} tấm trong kho — chạm để chọn đúng ${slotCap} tấm ưng ý nhất và đổi thứ tự #1–#${slotCap} trước khi trang trí.`
              : `You have ${booth.capturedPool.length} shots — tap to pick your favorite ${slotCap} frames and reorder #1–#${slotCap} before Studio editing.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'BACK_TO_PREVIEW' })}
            className="btn-studio btn-ghost !min-h-[44px] !px-4 !text-sm"
          >
            <Camera size={17} aria-hidden="true" />
            <span>{t.select.backCapture}</span>
          </button>
          <button
            type="button"
            data-testid="confirm-selection-btn"
            disabled={selectedIds.length === 0}
            onClick={() => dispatch({ type: 'CONFIRM_SELECTION' })}
            className="btn-studio btn-hivis !min-h-[44px] !px-5 !text-sm shadow-sm"
          >
            <Sparkle size={17} weight="bold" aria-hidden="true" />
            <span>
              {t.select.confirm} ({selectedIds.length}/{slotCap})
            </span>
          </button>
        </div>
      </div>

      {/* Live Strip Slot Order Dock (#1..#slotCap) — filled + dashed remaining placeholders */}
      <section
        aria-label={locale === 'vi' ? 'Thứ tự các ô trên dải ảnh' : 'Strip slot order'}
        className="rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold">
            {locale === 'vi'
              ? 'Thứ tự trên dải ảnh (bấm ← / → để đổi chỗ hoặc ✕ để bỏ):'
              : 'Strip order (use ← / → to swap slots or ✕ to remove):'}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="select-auto-pick-btn"
              onClick={handleAutoPickFirst}
              className="flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors hover:border-[var(--primary)]"
              style={{
                backgroundColor: 'var(--primary-soft)',
                borderColor: 'var(--border)',
                color: 'var(--primary-text)',
              }}
            >
              <MagicWand size={14} weight="bold" aria-hidden="true" />
              <span>
                {locale === 'vi' ? `Chọn nhanh ${slotCap} tấm` : `Auto-pick ${slotCap}`}
              </span>
            </button>

            <button
              type="button"
              data-testid="select-clear-all-btn"
              disabled={selectedIds.length === 0}
              onClick={handleClearSelection}
              className="flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors hover:border-[var(--danger)] disabled:opacity-40"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            >
              <Trash size={14} aria-hidden="true" />
              <span>{locale === 'vi' ? 'Bỏ chọn hết' : 'Clear all'}</span>
            </button>

            <button
              type="button"
              data-testid="select-add-more-btn"
              onClick={() => addMoreInputRef.current?.click()}
              className="flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors hover:border-[var(--primary)]"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            >
              <ImageIcon size={14} aria-hidden="true" />
              <span>{locale === 'vi' ? 'Tải thêm ảnh' : 'Add photos'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
          {Array.from({ length: slotCap }, (_, idx) => {
            const id = selectedIds[idx];
            const photo = id ? booth.capturedPool.find((p) => p.id === id) : undefined;

            if (!photo) {
              return (
                <div
                  key={`empty-${idx}`}
                  className={`flex ${thumbAspectClass} flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-2 text-center`}
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--muted)',
                  }}
                >
                  <span className="font-mono-tabular text-xs font-bold">#{idx + 1}</span>
                  <span className="text-[11px] font-medium">
                    {locale === 'vi' ? 'Chạm ảnh dưới' : 'Tap below'}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={photo.id}
                className="flex flex-col gap-1.5 rounded-xl border p-2"
                style={{
                  borderColor: 'var(--hivis)',
                  backgroundColor: 'var(--bg)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div className={`relative ${thumbAspectClass} w-full overflow-hidden rounded-lg`}>
                  <img
                    src={photo.dataUrl}
                    alt={`Slot ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className="font-mono-tabular absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold shadow-sm"
                    style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
                  >
                    #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_SELECT_PHOTO', photoId: photo.id })}
                    aria-label={locale === 'vi' ? `Bỏ chọn ô #${idx + 1}` : `Remove slot #${idx + 1}`}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white transition-transform hover:scale-105"
                  >
                    <X size={12} weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      dispatch({
                        type: 'REORDER_SELECTED_SLOTS',
                        fromIndex: idx,
                        toIndex: idx - 1,
                      })
                    }
                    aria-label={t.select.moveLeft}
                    title={t.select.moveLeft}
                    className="flex h-7 flex-1 items-center justify-center rounded-lg border transition-colors hover:bg-[var(--surface-2)] disabled:opacity-30"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === selectedIds.length - 1}
                    onClick={() =>
                      dispatch({
                        type: 'REORDER_SELECTED_SLOTS',
                        fromIndex: idx,
                        toIndex: idx + 1,
                      })
                    }
                    aria-label={t.select.moveRight}
                    title={t.select.moveRight}
                    className="flex h-7 flex-1 items-center justify-center rounded-lg border transition-colors hover:bg-[var(--surface-2)] disabled:opacity-30"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact-Sheet Hint when full */}
      {isFull && booth.capturedPool.length > slotCap && (
        <p className="text-xs font-semibold sm:text-sm" style={{ color: 'var(--primary-text)' }}>
          {locale === 'vi'
            ? `Đã chọn đủ ${slotCap} tấm! Bạn có thể bấm "Tiếp tục trang trí" ngay, hoặc chạm bỏ 1 tấm đang chọn để đổi sang tấm khác.`
            : `All ${slotCap} slots filled! Click "Continue to Studio", or tap any selected photo to swap it out.`}
        </p>
      )}

      {/* Full Captured Contact-Sheet Grid (True 4:3 cards, zero cropping distortion) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {booth.capturedPool.map((photo, idx) => {
          const orderIdx = selectedIds.indexOf(photo.id);
          const isSelected = orderIdx >= 0;
          const lockedUnselected = !isSelected && isFull;
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_SELECT_PHOTO', photoId: photo.id })}
              aria-pressed={isSelected}
              data-testid={`contact-shot-${idx}`}
              className={`group relative ${thumbAspectClass} overflow-hidden rounded-2xl border-2 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]`}
              style={{
                borderColor: isSelected ? 'var(--hivis)' : 'var(--border)',
                boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-sm)',
              }}
            >
              <img
                src={photo.dataUrl}
                alt={`Captured shot ${idx + 1}`}
                className="h-full w-full object-cover transition-all duration-300 group-hover:scale-[1.03]"
                style={{ opacity: lockedUnselected ? 0.58 : 1 }}
              />
              <span className="font-mono-tabular absolute bottom-2 left-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                {locale === 'vi' ? `Tấm #${idx + 1}` : `Shot #${idx + 1}`}
              </span>
              <span
                className="font-mono-tabular absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold shadow-md"
                style={{
                  backgroundColor: isSelected ? 'var(--hivis)' : 'rgba(15, 23, 42, 0.72)',
                  color: isSelected ? 'var(--hivis-ink)' : '#ffffff',
                }}
              >
                {isSelected ? orderIdx + 1 : <Check size={15} className="opacity-65" />}
              </span>
            </button>
          );
        })}
      </div>
    </main>
  );
}
