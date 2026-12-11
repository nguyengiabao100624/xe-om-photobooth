import { useState } from 'react';
import {
  Camera,
  CheckCircle,
  DownloadSimple,
  Heart,
  PencilSimple,
  ShareNetwork,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  triggerBrowserDownload,
  tryNativeShareFile,
} from '@/engine/export/mediaExporter';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';
import { DonateQrCard } from '@/ui/components/DonateQrCard';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExportDoneModal() {
  const booth = useBoothStore((s) => s.booth);
  const lastExportResult = useBoothStore((s) => s.lastExportResult);
  const dispatch = useBoothStore((s) => s.dispatch);
  const showToast = useBoothStore((s) => s.showToast);

  const [donateCollapsed, setDonateCollapsed] = useState(false);

  if (booth.fsm.phase !== 'export_done') return null;

  const done = booth.fsm;
  const locale = booth.config.locale;
  const t = COPY[locale];
  const isVideo = done.mimeType.startsWith('video/');

  const handleDownload = () => {
    if (!lastExportResult?.blob) return;
    triggerBrowserDownload(lastExportResult.blob, done.fileName);
    showToast(locale === 'vi' ? `Đang tải ${done.fileName}` : `Downloading ${done.fileName}`);
  };

  const handleShare = async () => {
    if (!lastExportResult?.blob) return;
    const status = await tryNativeShareFile(lastExportResult.blob, done.fileName, 'XE ÔM PTB · KROMA');
    if (status === 'unsupported') {
      handleDownload();
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-end justify-center overflow-y-auto bg-black/80 p-2 sm:items-center sm:p-4"
      style={{ zIndex: 'var(--z-modal)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.exportDone.title}
      data-testid="export-done-modal"
    >
      <div className="studio-panel my-auto flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-5"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle size={22} weight="fill" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold sm:text-lg">{t.exportDone.title}</h2>
              <p className="font-mono-tabular text-[11px]" style={{ color: 'var(--muted)' }}>
                {done.fileName} · {done.width}×{done.height}px · {formatBytes(done.byteSize)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CLOSE_EXPORT_DONE' })}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full border hover:bg-[var(--surface-2)]"
            style={{ borderColor: 'var(--border)' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body: Preview + Primary Download/Share (NEVER blocked!) + Sincere VietQR Tip Card */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 pb-safe sm:p-5">
          {/* Output Preview + Immediate Free Download Controls */}
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            <div
              className="flex max-h-[300px] items-center justify-center overflow-hidden rounded-xl border p-2 sm:col-span-5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              {isVideo ? (
                <video
                  src={done.previewUrl}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="max-h-[280px] max-w-full rounded-lg"
                />
              ) : (
                <img
                  src={done.previewUrl}
                  alt={done.fileName}
                  data-testid="export-result-image"
                  className="max-h-[280px] max-w-full rounded-lg object-contain"
                />
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:col-span-7">
              {lastExportResult?.fallbackNote && (
                <p
                  className="rounded-lg border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  {lastExportResult.fallbackNote}
                </p>
              )}

              {done.isInAppBrowserFallback && (
                <div
                  className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--warning)', backgroundColor: 'var(--bg)' }}
                >
                  <WarningCircle size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--warning)' }} />
                  <span>{t.exportDone.inAppHint}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="export-download-btn"
                onClick={handleDownload}
                className="btn-studio btn-hivis w-full !min-h-[48px]"
              >
                <DownloadSimple size={20} weight="bold" aria-hidden="true" />
                <span>{t.exportDone.downloadNow}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="btn-studio btn-primary !min-h-[42px] !text-xs"
                >
                  <ShareNetwork size={16} weight="bold" aria-hidden="true" />
                  <span>{t.exportDone.shareNow}</span>
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'CLOSE_EXPORT_DONE' })}
                  className="btn-studio btn-ghost !min-h-[42px] !text-xs"
                >
                  <PencilSimple size={16} aria-hidden="true" />
                  <span>{t.exportDone.editMore}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => dispatch({ type: 'RESET_SESSION' })}
                className="btn-studio btn-ghost w-full !min-h-[40px] !text-xs"
              >
                <Camera size={16} aria-hidden="true" />
                <span>{t.exportDone.shootAgain}</span>
              </button>
            </div>
          </div>

          {/* Sincere VietQR Creator Tip Card shown right after successful export */}
          {donateCollapsed ? (
            <button
              type="button"
              onClick={() => setDonateCollapsed(false)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              <Heart size={15} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>{t.donate.reopenCard}</span>
            </button>
          ) : (
            <DonateQrCard onDismiss={() => setDonateCollapsed(true)} />
          )}
        </div>
      </div>
    </div>
  );
}
