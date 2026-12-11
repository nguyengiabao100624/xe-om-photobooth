import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { DownloadSimple, QrCode, Sparkle, X } from '@phosphor-icons/react';
import {
  DECAL_TEMPLATES,
  generateDriverDecalCanvas,
  type DecalTemplateId,
} from '@/engine/export/driverDecalMaker';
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
    typeof window !== 'undefined' &&
    window.location.href.startsWith('http') &&
    !window.location.hostname.includes('127.0.0.1') &&
    !window.location.hostname.includes('localhost')
      ? window.location.href
      : 'https://nguyengiabao100624.github.io/xe-om-photobooth/';

  const [templateId, setTemplateId] = useState<DecalTemplateId>('hivis-street');
  const [targetUrl, setTargetUrl] = useState(defaultUrl);
  const [headline, setHeadline] = useState(
    locale === 'vi' ? 'KẸT XE CHÁN QUÁ?' : 'STUCK IN TRAFFIC?',
  );
  const [subline, setSubline] = useState(
    locale === 'vi'
      ? 'QUÉT CHỤP PHOTOBOOTH 4-CUT · CHẤM CÔNG NGAY!'
      : 'SCAN FOR FREE 4-CUT STUDIO & CHECK-IN!',
  );
  const [driverTag, setDriverTag] = useState('XE ÔM PTB · 5★ FREE STUDIO');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void generateDriverDecalCanvas({
        targetUrl,
        headline,
        subline,
        driverTag,
        locale,
        templateId,
      })
        .then((canvas) => {
          if (cancelled) return;
          setPreviewUrl(canvas.toDataURL('image/png'));
          canvas.width = 0;
          canvas.height = 0;
        })
        .catch(() => {
          /* Safe ignore */
        });
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, targetUrl, headline, subline, driverTag, locale, templateId]);

  if (!open) return null;

  const handleDownload = async () => {
    setBusy(true);
    try {
      const canvas = await generateDriverDecalCanvas({
        targetUrl,
        headline,
        subline,
        driverTag,
        locale,
        templateId,
      });
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Export decal failed'))),
          'image/png',
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      triggerBrowserDownload(blob, `xe-om-ptb-decal-${templateId}-300dpi.png`);
      showToast(
        locale === 'vi'
          ? 'Đã tải Poster Decal 300 DPI (1480×2100px A5)!'
          : 'Downloaded 300-DPI A5 Driver Decal PNG!',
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
        className="bezel-shell my-auto w-full max-w-4xl"
      >
        <div className="bezel-core flex max-h-[92dvh] w-full flex-col overflow-hidden">
          <div
            className="flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6"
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-2)]"
              style={{ borderColor: 'var(--border)' }}
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-4 sm:grid-cols-12 sm:p-6">
            {/* Live High-Contrast Print Poster Preview */}
            <div className="flex flex-col items-center justify-center gap-3 sm:col-span-5">
              <div
                className="photo-sheen flex w-full max-w-[300px] items-center justify-center overflow-hidden rounded-2xl border p-2.5 shadow-[0_24px_54px_-18px_rgba(0,0,0,0.6)]"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Driver Back-Decal QR Preview"
                    className="max-h-[420px] w-full rounded-xl object-contain"
                    data-testid="decal-preview-img"
                  />
                ) : (
                  <div className="flex h-72 items-center justify-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <Sparkle size={16} className="animate-spin" />
                    <span>{locale === 'vi' ? 'Đang dựng Poster 300 DPI...' : 'Rendering 300-DPI Poster...'}</span>
                  </div>
                )}
              </div>
              <span className="font-mono-tabular text-center text-[10px] tracking-wide" style={{ color: 'var(--muted)' }}>
                A5 PRINT SPEC · 1480×2100px · 300 DPI · ECC-H
              </span>
            </div>

            {/* 5 Pro Templates + Live Customization Controls */}
            <div className="flex flex-col justify-between gap-4 sm:col-span-7">
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-bold">
                    {locale === 'vi' ? 'Chọn phong cách thiết kế Decal (5 mẫu xưởng in)' : 'Decal Poster Template (5 Print Styles)'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {DECAL_TEMPLATES.map((tpl) => {
                      const active = templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          data-testid={`decal-tpl-${tpl.id}`}
                          onClick={() => setTemplateId(tpl.id)}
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

                <div className="space-y-3">
                  <label className="block text-xs">
                    <span className="mb-1 block font-semibold">{t.decal.urlLabel}</span>
                    <input
                      type="url"
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      className="font-mono-tabular min-h-[40px] w-full rounded-xl border px-3 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>

                  <label className="block text-xs">
                    <span className="mb-1 block font-semibold">{t.decal.headlineLabel}</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border px-3 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1 block font-semibold">{t.decal.sublineLabel}</span>
                      <input
                        type="text"
                        maxLength={54}
                        value={subline}
                        onChange={(e) => setSubline(e.target.value)}
                        className="min-h-[40px] w-full rounded-xl border px-3 text-xs"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      />
                    </label>

                    <label className="block text-xs">
                      <span className="mb-1 block font-semibold">{t.decal.driverTagLabel}</span>
                      <input
                        type="text"
                        maxLength={32}
                        value={driverTag}
                        onChange={(e) => setDriverTag(e.target.value)}
                        className="font-mono-tabular min-h-[40px] w-full rounded-xl border px-3 text-xs"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDownload()}
                data-testid="download-decal-btn"
                className="btn-studio btn-hivis w-full !min-h-[48px]"
              >
                <DownloadSimple size={18} weight="bold" aria-hidden="true" />
                <span>{t.decal.downloadBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
