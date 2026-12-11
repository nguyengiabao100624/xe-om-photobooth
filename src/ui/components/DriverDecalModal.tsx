import { useEffect, useRef, useState } from 'react';
import { DownloadSimple, QrCode, X } from '@phosphor-icons/react';
import { renderDriverBackDecalCanvas } from '@/engine/export/driverDecalMaker';
import { triggerBrowserDownload } from '@/engine/export/mediaExporter';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';

export function DriverDecalModal() {
  const open = useBoothStore((s) => s.decalModalOpen);
  const setOpen = useBoothStore((s) => s.setDecalModalOpen);
  const locale = useBoothStore((s) => s.booth.config.locale);
  const showToast = useBoothStore((s) => s.showToast);
  const t = COPY[locale];

  const defaultUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://xeom-ptb.app';

  const [targetUrl, setTargetUrl] = useState(defaultUrl);
  const [headlineVi, setHeadlineVi] = useState('KẸT XE CHÁN QUÁ?');
  const [sublineVi, setSublineVi] = useState('QUÉT CHỤP PHOTOBOOTH 4-CUT · CHẤM CÔNG NGAY!');
  const [driverTag, setDriverTag] = useState('XE ÔM PTB · 5★ FREE STUDIO');
  const [previewSrc, setPreviewSrc] = useState<string>('');
  const latestCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void renderDriverBackDecalCanvas({
      targetUrl,
      headlineVi,
      sublineVi,
      driverTag,
    }).then((canvas) => {
      if (cancelled) {
        canvas.width = 0;
        canvas.height = 0;
        return;
      }
      if (latestCanvasRef.current) {
        latestCanvasRef.current.width = 0;
        latestCanvasRef.current.height = 0;
      }
      latestCanvasRef.current = canvas;
      setPreviewSrc(canvas.toDataURL('image/png'));
    });

    return () => {
      cancelled = true;
    };
  }, [open, targetUrl, headlineVi, sublineVi, driverTag]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = latestCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      triggerBrowserDownload(blob, 'xe-om-ptb-driver-decal-300dpi.png');
      showToast(
        locale === 'vi'
          ? 'Đã tải file Decal dán lưng tài xế 300 DPI!'
          : 'Downloaded 300-DPI Rider Back-Decal PNG!',
      );
    }, 'image/png');
  };

  return (
    <div
      className="fixed inset-0 flex items-end justify-center overflow-y-auto bg-black/80 p-2 sm:items-center sm:p-4"
      style={{ zIndex: 'var(--z-modal)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.decal.title}
      data-testid="driver-decal-modal"
    >
      <div className="studio-panel my-auto flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden">
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-5"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <QrCode size={22} weight="bold" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold sm:text-lg">{t.decal.title}</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {t.decal.subtitle}
              </p>
            </div>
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

        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 pb-safe sm:grid-cols-12 sm:p-5">
          <div className="flex items-center justify-center rounded-xl border bg-black/30 p-3 sm:col-span-6" style={{ borderColor: 'var(--border)' }}>
            {previewSrc ? (
              <img
                src={previewSrc}
                alt="Driver Back Decal QR Preview"
                data-testid="decal-preview-img"
                className="max-h-[420px] max-w-full rounded-lg object-contain"
              />
            ) : (
              <div className="h-64 w-48 animate-pulse rounded-lg bg-[var(--surface-2)]" />
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 sm:col-span-6">
            <div className="space-y-3">
              <label className="block text-xs">
                <span className="mb-1 block font-bold">{t.decal.urlLabel}</span>
                <input
                  type="url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  className="font-mono-tabular min-h-[40px] w-full rounded-lg border px-3 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block font-bold">{t.decal.headlineLabel}</span>
                <input
                  type="text"
                  maxLength={32}
                  value={headlineVi}
                  onChange={(e) => setHeadlineVi(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border px-3 text-sm font-semibold"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block font-bold">{t.decal.sublineLabel}</span>
                <input
                  type="text"
                  maxLength={64}
                  value={sublineVi}
                  onChange={(e) => setSublineVi(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border px-3 text-xs"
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
                  className="font-mono-tabular min-h-[40px] w-full rounded-lg border px-3 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </label>
            </div>

            <button
              type="button"
              data-testid="download-decal-btn"
              onClick={handleDownload}
              className="btn-studio btn-hivis w-full"
            >
              <DownloadSimple size={18} weight="bold" aria-hidden="true" />
              <span>{t.decal.downloadBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
