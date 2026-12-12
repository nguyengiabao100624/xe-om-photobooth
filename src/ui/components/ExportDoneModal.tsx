import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowCounterClockwise,
  Camera,
  CheckCircle,
  DownloadSimple,
  Heart,
  PencilSimple,
  ShareNetwork,
  X,
} from '@phosphor-icons/react';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import { triggerBrowserDownload } from '@/engine/export/mediaExporter';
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
  const lastExport = useBoothStore((s) => s.lastExportResult);
  const dispatch = useBoothStore((s) => s.dispatch);
  const showToast = useBoothStore((s) => s.showToast);

  const [donateCollapsed, setDonateCollapsed] = useState(false);
  const [printAnimKey, setPrintAnimKey] = useState(0);

  const isExportDone = booth.fsm.phase === 'export_done' && Boolean(lastExport);
  useEffect(() => {
    if (isExportDone) {
      shutterAudio.play('print');
    }
  }, [isExportDone, printAnimKey]);

  if (booth.fsm.phase !== 'export_done' || !lastExport) return null;

  const locale = booth.config.locale;
  const t = COPY[locale];
  const isVideo = lastExport.mimeType.startsWith('video/');
  const isPdf = lastExport.mimeType === 'application/pdf';

  const handleDownload = () => {
    triggerBrowserDownload(lastExport.blob, lastExport.fileName);
    showToast(
      locale === 'vi'
        ? `Đang tải xuống ${lastExport.fileName}`
        : `Downloading ${lastExport.fileName}`,
    );
  };

  const handleShare = async () => {
    try {
      const file = new File([lastExport.blob], lastExport.fileName, {
        type: lastExport.mimeType,
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: 'XE ÔM PTB · HARUKI STUDIO',
          text:
            locale === 'vi'
              ? 'Ảnh 4-cut vừa chụp tại XE ÔM PTB Studio!'
              : 'My 4-cut strip from XE OM PTB Studio!',
          files: [file],
        });
        return;
      }
    } catch {
      /* User canceled or share unavailable — fallback to download */
    }
    handleDownload();
  };

  return (
    <div
      className="fixed inset-0 flex items-end justify-center overflow-y-auto bg-black/84 p-2 backdrop-blur-md sm:items-center sm:p-4"
      style={{ zIndex: 'var(--z-modal)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.exportDone.title}
      data-testid="export-done-modal"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="bezel-shell my-auto w-full max-w-3xl"
      >
        <div className="bezel-core flex max-h-[92dvh] w-full flex-col overflow-hidden">
          {/* Header */}
          <div
            className="flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle
                size={24}
                weight="fill"
                style={{ color: 'var(--hivis)' }}
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-base font-bold sm:text-lg">
                  {t.exportDone.title}
                </h2>
                <p className="font-mono-tabular text-[11px]" style={{ color: 'var(--muted)' }}>
                  {lastExport.fileName} · {lastExport.width}×{lastExport.height}px ·{' '}
                  {formatBytes(lastExport.byteSize)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'CLOSE_EXPORT_DONE' })}
              aria-label="Close"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
              style={{ borderColor: 'var(--border)' }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Scrollable Body: Photobooth Dispenser Print-Out Slot + Actions + Locked MB Bank QR */}
          <div className="flex-1 space-y-5 overflow-y-auto p-4 pb-safe sm:p-6">
            {/* VIRAL PHOTOBOOTH PRINT-OUT SLOT DISPENSER */}
            <div
              className="relative flex flex-col items-center overflow-hidden rounded-2xl border px-4 pb-5 pt-4"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
              }}
            >
              {/* Machined Metallic Printer Slot Bar */}
              <div className="mb-3 flex w-full max-w-sm flex-col items-center">
                <div className="mb-1.5 flex w-full items-center justify-between px-1">
                  <span className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold tracking-[0.16em]" style={{ color: 'var(--muted)' }}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--hivis)' }} />
                    PHOTO DISPENSER · 300 DPI
                  </span>
                  <button
                    type="button"
                    onClick={() => setPrintAnimKey((k) => k + 1)}
                    className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors hover:bg-[var(--surface-2)]"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                  >
                    <ArrowCounterClockwise size={11} aria-hidden="true" />
                    <span>{locale === 'vi' ? 'Nhả lại ảnh' : 'Replay print'}</span>
                  </button>
                </div>
                <div
                  className="h-3.5 w-full rounded-full border shadow-inner"
                  style={{
                    background: 'linear-gradient(180deg, #050507 0%, #1c1e24 100%)',
                    borderColor: 'var(--border)',
                  }}
                />
              </div>

              {/* Sliding Photo Print Output with Spring Gravity + Chemical Develop Reveal */}
              <div className="relative -mt-1.5 flex w-full justify-center overflow-hidden pt-1">
                <motion.div
                  key={printAnimKey}
                  initial={{ y: -130, opacity: 0.5, scale: 0.97 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 185,
                    damping: 22,
                    mass: 1,
                  }}
                  className="photo-sheen rounded-xl shadow-[0_24px_48px_-14px_rgba(0,0,0,0.65)]"
                >
                  {isVideo ? (
                    <video
                      key={lastExport.previewUrl}
                      src={lastExport.previewUrl}
                      data-testid="export-video-preview"
                      controls
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="max-h-[320px] max-w-full rounded-xl bg-black sm:max-h-[380px]"
                    />
                  ) : isPdf ? (
                    <div className="flex flex-col items-center gap-2 rounded-xl border bg-[var(--surface)] px-8 py-6 text-center" style={{ borderColor: 'var(--border)' }}>
                      <p className="font-mono-tabular text-sm font-bold">
                        4×6 INCH PRINT SHEET (PDF)
                      </p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>
                        {locale === 'vi'
                          ? 'Sẵn sàng in ra giấy ảnh 10×15cm hoặc cắt đôi 2 dải'
                          : 'Ready for 4×6 photo paper printing with center cut guide'}
                      </p>
                    </div>
                  ) : (
                    <img
                      src={lastExport.previewUrl}
                      alt={lastExport.fileName}
                      className="animate-photo-develop max-h-[260px] w-auto max-w-full rounded-xl object-contain sm:max-h-[320px]"
                    />
                  )}
                </motion.div>
              </div>
            </div>

            {lastExport.fallbackNote && (
              <div
                className="rounded-xl border px-3.5 py-2 text-xs font-medium leading-relaxed"
                style={{
                  backgroundColor: 'var(--primary-soft)',
                  borderColor: 'var(--border)',
                  color: 'var(--primary-text)',
                }}
              >
                {lastExport.fallbackNote}
              </div>
            )}

            {lastExport.isInAppBrowserFallback && !isPdf && !isVideo && (
              <div
                className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--hivis-soft)',
                  borderColor: 'var(--hivis)',
                }}
              >
                {t.exportDone.inAppHint}
              </div>
            )}

            {/* Locked Official Creator VietQR Tip Jar (placed above Save/Share so users naturally see it!) */}
            {!donateCollapsed ? (
              <DonateQrCard onDismiss={() => setDonateCollapsed(true)} />
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setDonateCollapsed(false)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  <Heart size={14} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  <span>{t.donate.reopenCard}</span>
                </button>
              </div>
            )}

            {/* Primary Save & Share Actions — placed cleanly below Donate QR so users see & scroll naturally */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                data-testid="export-download-btn"
                onClick={handleDownload}
                className="btn-studio btn-hivis w-full !min-h-[50px] shadow-sm"
              >
                <DownloadSimple size={19} weight="bold" aria-hidden="true" />
                <span>{t.exportDone.downloadNow}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="btn-studio btn-primary w-full !min-h-[50px]"
              >
                <ShareNetwork size={18} weight="bold" aria-hidden="true" />
                <span>{t.exportDone.shareNow}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => dispatch({ type: 'CLOSE_EXPORT_DONE' })}
                className="btn-studio btn-ghost !min-h-[40px] !px-4 !text-xs"
              >
                <PencilSimple size={15} aria-hidden="true" />
                <span>{t.exportDone.editMore}</span>
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'BACK_TO_PREVIEW' })}
                className="btn-studio btn-ghost !min-h-[40px] !px-4 !text-xs"
              >
                <Camera size={15} aria-hidden="true" />
                <span>{t.exportDone.shootAgain}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
