import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Sparkle,
} from '@phosphor-icons/react';
import { LAYOUT_CATALOG } from '@/core/layouts/layoutSolver';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';

export function SelectShotsView() {
  const booth = useBoothStore((s) => s.booth);
  const dispatch = useBoothStore((s) => s.dispatch);

  const locale = booth.config.locale;
  const t = COPY[locale];
  const slotCap = LAYOUT_CATALOG[booth.studio.layoutId].slotCount;
  const selectedIds = booth.studio.selectedSlotIds;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-5 pb-safe sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{t.select.title}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {t.select.subtitle} ({selectedIds.length}/{slotCap})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'BACK_TO_PREVIEW' })}
            className="btn-studio btn-ghost !min-h-[42px] !text-sm"
          >
            <Camera size={17} aria-hidden="true" />
            <span>{t.select.backCapture}</span>
          </button>
          <button
            type="button"
            data-testid="confirm-selection-btn"
            disabled={selectedIds.length === 0}
            onClick={() => dispatch({ type: 'CONFIRM_SELECTION' })}
            className="btn-studio btn-hivis !min-h-[42px] !text-sm"
          >
            <Sparkle size={17} weight="bold" aria-hidden="true" />
            <span>{t.select.confirm}</span>
          </button>
        </div>
      </div>

      {/* Selected order strip with accessible reorder buttons */}
      {selectedIds.length > 0 && (
        <div className="studio-panel p-3.5">
          <p className="mb-2.5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {locale === 'vi'
              ? 'Thứ tự trên dải ảnh (bấm mũi tên để đổi vị trí):'
              : 'Strip order (use arrows to reorder):'}
          </p>
          <div className="rail-scroll">
            {selectedIds.map((id, idx) => {
              const photo = booth.capturedPool.find((p) => p.id === id);
              if (!photo) return null;
              return (
                <div
                  key={id}
                  className="flex shrink-0 flex-col items-center gap-1.5 rounded-xl border p-2"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <div className="relative h-20 w-24 overflow-hidden rounded-lg">
                    <img
                      src={photo.dataUrl}
                      alt={`Slot ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className="font-mono-tabular absolute left-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
                    >
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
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
                      className="flex h-7 w-7 items-center justify-center rounded border disabled:opacity-30"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <ArrowLeft size={13} aria-hidden="true" />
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
                      className="flex h-7 w-7 items-center justify-center rounded border disabled:opacity-30"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full captured pool grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {booth.capturedPool.map((photo, idx) => {
          const orderIdx = selectedIds.indexOf(photo.id);
          const isSelected = orderIdx >= 0;
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_SELECT_PHOTO', photoId: photo.id })}
              aria-pressed={isSelected}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl border-2 text-left transition-transform active:scale-[0.98]"
              style={{
                borderColor: isSelected ? 'var(--hivis)' : 'var(--border)',
              }}
            >
              <img
                src={photo.dataUrl}
                alt={`Captured shot ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <span
                className="font-mono-tabular absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
                style={{
                  backgroundColor: isSelected ? 'var(--hivis)' : 'rgba(0,0,0,0.65)',
                  color: isSelected ? 'var(--hivis-ink)' : '#ffffff',
                }}
              >
                {isSelected ? orderIdx + 1 : <Check size={14} className="opacity-40" />}
              </span>
            </button>
          );
        })}
      </div>
    </main>
  );
}
