import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  FilmStrip,
  Fire,
  FolderOpen,
  Trash,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  ALL_CHECKIN_STATUS_IDS,
  CHECKIN_STATUS_CATALOG,
  formatCheckInClock,
  formatDurationCompact,
  summarizeCheckInHistory,
} from '@/core/checkin/checkinDomain';
import type { CapturedPhoto, CheckInStatusId } from '@/core/types';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';

export function DarkroomTimelineDrawer() {
  const open = useBoothStore((s) => s.timelineOpen);
  const setOpen = useBoothStore((s) => s.setTimelineOpen);
  const locale = useBoothStore((s) => s.booth.config.locale);
  const checkInLogs = useBoothStore((s) => s.checkInLogs);
  const savedSessions = useBoothStore((s) => s.savedSessions);
  const storageStatus = useBoothStore((s) => s.storageStatus);
  const dispatch = useBoothStore((s) => s.dispatch);
  const reopenSavedSession = useBoothStore((s) => s.reopenSavedSession);
  const deleteSavedSession = useBoothStore((s) => s.deleteSavedSession);
  const deleteCheckInEntry = useBoothStore((s) => s.deleteCheckInEntry);
  const wipeVaultPrivacy = useBoothStore((s) => s.wipeVaultPrivacy);

  const [activeTab, setActiveTab] = useState<'checkin' | 'gallery'>('checkin');
  const [statusFilter, setStatusFilter] = useState<CheckInStatusId | 'all'>('all');
  const [pickedLogIds, setPickedLogIds] = useState<string[]>([]);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const t = COPY[locale];

  const summary = useMemo(() => summarizeCheckInHistory(checkInLogs), [checkInLogs]);

  const filteredLogs = useMemo(() => {
    const base = [...checkInLogs].sort((a, b) => b.timestamp - a.timestamp);
    if (statusFilter === 'all') return base;
    return base.filter((e) => e.status === statusFilter);
  }, [checkInLogs, statusFilter]);

  if (!open) return null;

  const togglePickLog = (id: string) => {
    setPickedLogIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleBuildDayInLife = () => {
    const chosen = pickedLogIds
      .map((id) => checkInLogs.find((e) => e.id === id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .sort((a, b) => a.timestamp - b.timestamp);

    if (chosen.length === 0) return;

    const photos: CapturedPhoto[] = chosen.map((entry) => ({
      id: `day-${entry.id}`,
      dataUrl: entry.photoDataUrl,
      width: entry.width || 960,
      height: entry.height || 720,
      capturedAt: entry.timestamp,
      mirrored: false,
      source: 'upload',
      crop: { offsetX: 0, offsetY: 0, zoom: 1 },
      checkInSnapshot: {
        status: entry.status,
        label: entry.label,
        timestamp: entry.timestamp,
        locationTag: entry.locationTag,
        energyPct: entry.energyPct,
      },
    }));

    dispatch({ type: 'LOAD_DAY_IN_LIFE_PHOTOS', photos });
    setPickedLogIds([]);
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 flex justify-end bg-black/75"
      style={{ zIndex: 'var(--z-modal)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.timeline.title}
      data-testid="timeline-drawer"
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3 pt-safe"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="min-w-0">
            <h2 className="font-display truncate text-lg font-bold">{t.timeline.title}</h2>
            {storageStatus.mode === 'memory-fallback' && (
              <p className="text-[11px]" style={{ color: 'var(--warning)' }}>
                {locale === 'vi'
                  ? 'Chế độ Ẩn danh: dữ liệu lưu tạm trên RAM (đóng tab sẽ tự xóa)'
                  : 'Private mode: stored temporarily in memory'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full border hover:bg-[var(--surface-2)]"
            style={{ borderColor: 'var(--border)' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="grid shrink-0 grid-cols-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={() => setActiveTab('checkin')}
            className="min-h-[44px] border-b-2 text-xs font-bold"
            style={{
              borderBottomColor: activeTab === 'checkin' ? 'var(--hivis)' : 'transparent',
              color: activeTab === 'checkin' ? 'var(--ink)' : 'var(--muted)',
            }}
          >
            {t.timeline.tabCheckIn} ({checkInLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className="min-h-[44px] border-b-2 text-xs font-bold"
            style={{
              borderBottomColor: activeTab === 'gallery' ? 'var(--hivis)' : 'transparent',
              color: activeTab === 'gallery' ? 'var(--ink)' : 'var(--muted)',
            }}
          >
            {t.timeline.tabGallery} ({savedSessions.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {activeTab === 'checkin' && (
            <>
              {/* Shift & Hangout summary bar */}
              <div className="grid grid-cols-3 gap-2">
                <div className="studio-panel p-2.5">
                  <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {t.timeline.workDuration}
                  </p>
                  <p className="font-mono-tabular mt-1 text-sm font-bold">
                    {formatDurationCompact(summary.workMinutes, locale)}
                  </p>
                </div>
                <div className="studio-panel p-2.5">
                  <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {t.timeline.hangoutDuration}
                  </p>
                  <p className="font-mono-tabular mt-1 text-sm font-bold">
                    {formatDurationCompact(summary.hangoutMinutes, locale)}
                  </p>
                </div>
                <div className="studio-panel p-2.5">
                  <p className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                    <Fire size={12} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                    <span>{t.timeline.streak}</span>
                  </p>
                  <p className="font-mono-tabular mt-1 text-sm font-bold">
                    {summary.streakDays} {t.timeline.daysUnit}
                  </p>
                </div>
              </div>

              {/* Status filter rail */}
              <div className="rail-scroll">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-semibold"
                  style={{
                    backgroundColor: statusFilter === 'all' ? 'var(--primary)' : 'var(--surface)',
                    color: statusFilter === 'all' ? 'var(--primary-ink)' : 'var(--ink)',
                    borderColor: 'var(--border)',
                  }}
                >
                  {t.timeline.allFilter}
                </button>
                {ALL_CHECKIN_STATUS_IDS.map((sid) => {
                  const spec = CHECKIN_STATUS_CATALOG[sid];
                  const active = statusFilter === sid;
                  return (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setStatusFilter(sid)}
                      className="min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-semibold"
                      style={{
                        backgroundColor: active ? spec.badgeBgHex : 'var(--surface)',
                        color: active ? spec.badgeTextHex : 'var(--ink)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      {locale === 'vi' ? spec.labelVi : spec.labelEn}
                    </button>
                  );
                })}
              </div>

              {/* Day-in-a-Life Strip Builder Bar */}
              {pickedLogIds.length > 0 && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                  style={{ backgroundColor: 'var(--hivis-soft)', borderColor: 'var(--hivis)' }}
                >
                  <span className="text-xs font-bold">
                    {t.timeline.selectedCount}: {pickedLogIds.length}/4
                  </span>
                  <button
                    type="button"
                    data-testid="build-day-in-life-btn"
                    onClick={handleBuildDayInLife}
                    className="btn-studio btn-hivis !min-h-[36px] !px-3.5 !text-xs"
                  >
                    <FilmStrip size={15} weight="bold" aria-hidden="true" />
                    <span>{t.timeline.buildDayStrip}</span>
                  </button>
                </div>
              )}

              {/* Timeline entries */}
              {filteredLogs.length === 0 ? (
                <div className="studio-panel p-6 text-center text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  <Clock size={28} className="mx-auto mb-2 opacity-50" aria-hidden="true" />
                  <p>{t.timeline.emptyCheckIn}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredLogs.map((entry) => {
                    const spec = CHECKIN_STATUS_CATALOG[entry.status];
                    const pickedIdx = pickedLogIds.indexOf(entry.id);
                    const isPicked = pickedIdx >= 0;
                    return (
                      <div
                        key={entry.id}
                        className="studio-panel flex items-center gap-3 p-2.5"
                        style={{
                          borderColor: isPicked ? 'var(--hivis)' : 'var(--border)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => togglePickLog(entry.id)}
                          aria-pressed={isPicked}
                          aria-label={`Select ${entry.label}`}
                          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border"
                          style={{ borderColor: isPicked ? 'var(--hivis)' : 'var(--border)' }}
                        >
                          <img
                            src={entry.thumbnailDataUrl}
                            alt={entry.label}
                            className="h-full w-full object-cover"
                          />
                          {isPicked && (
                            <span
                              className="font-mono-tabular absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold"
                              style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
                            >
                              {pickedIdx + 1}
                            </span>
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: spec.badgeBgHex, color: spec.badgeTextHex }}
                            >
                              {entry.label}
                            </span>
                            <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--muted)' }}>
                              {formatCheckInClock(entry.timestamp, true)}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold">
                            {[entry.personName, entry.locationTag].filter(Boolean).join(' · ') ||
                              entry.dayKey}
                          </p>
                          <p className="font-mono-tabular text-[11px]" style={{ color: 'var(--muted)' }}>
                            {entry.dayKey} · PWR {entry.energyPct}%
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <button
                            type="button"
                            onClick={() => togglePickLog(entry.id)}
                            className="flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-semibold"
                            style={{
                              borderColor: isPicked ? 'var(--hivis)' : 'var(--border)',
                              color: isPicked ? 'var(--hivis)' : 'var(--ink)',
                            }}
                          >
                            <Check size={12} weight="bold" aria-hidden="true" />
                            <span>{isPicked ? `#${pickedIdx + 1}` : '+4-Cut'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteCheckInEntry(entry.id)}
                            aria-label={t.timeline.deleteItem}
                            className="p-1 hover:opacity-80"
                            style={{ color: 'var(--danger)' }}
                          >
                            <Trash size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'gallery' && (
            <>
              {savedSessions.length === 0 ? (
                <div className="studio-panel p-6 text-center text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  <FolderOpen size={28} className="mx-auto mb-2 opacity-50" aria-hidden="true" />
                  <p>{t.timeline.emptyGallery}</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {savedSessions.map((ses) => (
                    <div key={ses.id} className="studio-panel flex flex-col gap-2 p-2.5">
                      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-black/20 p-1">
                        <img
                          src={ses.thumbnailDataUrl}
                          alt={ses.title}
                          className="max-h-full max-w-full rounded object-contain"
                        />
                      </div>
                      <p className="truncate text-xs font-bold">{ses.title}</p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => reopenSavedSession(ses)}
                          className="btn-studio btn-primary flex-1 !min-h-[34px] !px-2 !text-[11px]"
                        >
                          {t.timeline.openSession}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteSavedSession(ses.id)}
                          aria-label={t.timeline.deleteItem}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-full border"
                          style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                        >
                          <Trash size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer 1-click Privacy Wipe (with explicit confirmation per better-interface escalation trigger) */}
        <div
          className="shrink-0 border-t p-3 pb-safe"
          style={{ borderColor: 'var(--border)' }}
        >
          {confirmWipe ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/50 bg-red-500/10 p-2.5 text-xs">
              <span className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--danger)' }}>
                <WarningCircle size={16} weight="fill" aria-hidden="true" />
                {t.timeline.wipeConfirm}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="btn-studio btn-ghost !min-h-[34px] !px-3 !text-xs"
                >
                  {t.booth.cancel}
                </button>
                <button
                  type="button"
                  data-testid="confirm-wipe-vault-btn"
                  onClick={() => {
                    setConfirmWipe(false);
                    void wipeVaultPrivacy();
                  }}
                  className="btn-studio btn-shutter !min-h-[34px] !px-3 !text-xs"
                >
                  {t.timeline.deleteItem}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors hover:bg-red-500/10"
              style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
            >
              <Trash size={15} aria-hidden="true" />
              <span>{t.timeline.wipeAll}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
