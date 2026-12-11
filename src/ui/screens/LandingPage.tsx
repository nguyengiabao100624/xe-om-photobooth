import {
  ArrowRight,
  Camera,
  CheckCircle,
  Clock,
  DeviceMobile,
  Heart,
  Image as ImageIcon,
  LockSimple,
  Printer,
  QrCode,
  Sparkle,
} from '@phosphor-icons/react';
import {
  ALL_CHECKIN_STATUS_IDS,
  CHECKIN_STATUS_CATALOG,
} from '@/core/checkin/checkinDomain';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';
import { HeroStripShowcase } from '@/ui/components/HeroStripShowcase';

export function LandingPage() {
  const booth = useBoothStore((s) => s.booth);
  const hasRestorableDraft = useBoothStore((s) => s.hasRestorableDraft);
  const dispatch = useBoothStore((s) => s.dispatch);
  const quickLaunch = useBoothStore((s) => s.quickLaunchWithPreset);
  const restoreDraft = useBoothStore((s) => s.restoreDraft);
  const dismissDraft = useBoothStore((s) => s.dismissDraft);
  const setDecalModalOpen = useBoothStore((s) => s.setDecalModalOpen);
  const setSupportModalOpen = useBoothStore((s) => s.setSupportModalOpen);

  const locale = booth.config.locale;
  const t = COPY[locale];

  return (
    <main className="w-full max-w-full flex-1 overflow-x-clip">
      {/* Unsaved draft recovery bar (F5 resilience) */}
      {hasRestorableDraft && (
        <div
          className="border-b px-4 py-2.5"
          style={{ backgroundColor: 'var(--hivis-soft)', borderColor: 'var(--border)' }}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-medium">
              {locale === 'vi'
                ? 'Bạn có một bộ ảnh đang chỉnh dở từ lần trước trên máy này.'
                : 'You have an unfinished photo strip saved locally on this device.'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void restoreDraft()}
                className="btn-studio btn-hivis !min-h-[34px] !px-3 !text-xs"
              >
                {locale === 'vi' ? 'Mở tiếp tục' : 'Resume strip'}
              </button>
              <button
                type="button"
                onClick={() => void dismissDraft()}
                className="btn-studio btn-ghost !min-h-[34px] !px-3 !text-xs"
              >
                {locale === 'vi' ? 'Bỏ qua' : 'Dismiss'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HERO SECTION — Mobile-First 1-tap Booth Entry + Real Commercial Showcase */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-14 lg:pb-24 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col items-start gap-5 lg:col-span-6">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--hivis)' }}
                aria-hidden="true"
              />
              <span className="font-mono-tabular">XE ÔM PTB · 5★ STREET PHOTOBOOTH</span>
            </div>

            <h1 className="font-display max-w-3xl text-[clamp(1.85rem,4.6vw,3.15rem)] font-bold leading-[1.1]">
              {t.heroTitleLine1}
              <br />
              <span style={{ color: 'var(--hivis)' }}>{t.heroTitleLine2}</span>
            </h1>

            <p
              className="max-w-xl text-base leading-relaxed sm:text-lg"
              style={{ color: 'var(--muted)' }}
            >
              {t.heroDesc}
            </p>

            {/* Primary thumb-ready CTAs */}
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
              <button
                type="button"
                data-testid="hero-start-booth"
                onClick={() => dispatch({ type: 'ENTER_BOOTH' })}
                className="btn-studio btn-hivis w-full !min-h-[50px] !px-6 !text-base sm:w-auto"
              >
                <Camera size={20} weight="bold" aria-hidden="true" />
                <span>{t.heroCtaPrimary}</span>
                <ArrowRight size={18} weight="bold" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="hero-start-checkin"
                onClick={() =>
                  quickLaunch({
                    frame: 'xeom-hivis',
                    checkInStatus: 'on-ride',
                    enableCheckIn: true,
                  })
                }
                className="btn-studio btn-primary w-full !min-h-[50px] !px-5 sm:w-auto"
              >
                <Clock size={19} weight="bold" aria-hidden="true" />
                <span>{t.heroCtaCheckIn}</span>
              </button>

              <button
                type="button"
                data-testid="hero-start-upload"
                onClick={() => quickLaunch({ uploadMode: true })}
                className="btn-studio btn-ghost w-full !min-h-[50px] !px-5 sm:w-auto"
              >
                <ImageIcon size={19} weight="regular" aria-hidden="true" />
                <span>{t.heroCtaUpload}</span>
              </button>
            </div>

            <p className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--muted)' }}>
              <LockSimple size={15} weight="bold" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
              <span>{t.heroTrustNote}</span>
            </p>
          </div>

          <div className="lg:col-span-6">
            <HeroStripShowcase
              locale={locale}
              onSelectPreset={(preset) => quickLaunch(preset)}
            />
          </div>
        </div>
      </section>

      {/* SECTION 2: DAILY CHECK-IN & XE OM RIDE STATUSES */}
      <section
        className="border-t py-14 sm:py-20"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-[clamp(1.6rem,4vw,2.5rem)] font-bold leading-tight">
              {t.checkinSectionTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
              {t.checkinSectionDesc}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {ALL_CHECKIN_STATUS_IDS.filter((id) => id !== 'custom').map((statusId) => {
              const spec = CHECKIN_STATUS_CATALOG[statusId];
              return (
                <button
                  key={statusId}
                  type="button"
                  onClick={() =>
                    quickLaunch({
                      frame:
                        statusId === 'on-ride' || statusId === 'arrived'
                          ? 'xeom-hivis'
                          : statusId === 'clock-in' || statusId === 'clock-out'
                            ? 'timecard-paper'
                            : 'classic-white',
                      checkInStatus: statusId,
                      enableCheckIn: true,
                    })
                  }
                  className="group flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors hover:border-[var(--hivis)]"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className="font-mono-tabular rounded px-2 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: spec.badgeBgHex, color: spec.badgeTextHex }}
                    >
                      {spec.code}
                    </span>
                    <ArrowRight
                      size={15}
                      weight="bold"
                      className="opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm font-bold">
                    {locale === 'vi' ? spec.labelVi : spec.labelEn}
                  </p>
                  <p className="line-clamp-2 text-xs leading-snug" style={{ color: 'var(--muted)' }}>
                    {locale === 'vi' ? spec.taglineVi : spec.taglineEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: COMMERCIAL SPECS + RIDER BACK-DECAL PROMO */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Privacy & Studio specs */}
          <div className="studio-panel flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
            <div>
              <h2 className="font-display text-[clamp(1.5rem,3.6vw,2.15rem)] font-bold leading-tight">
                {t.privacyTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
                {t.privacyDesc}
              </p>
            </div>

            <ul className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {[
                {
                  icon: DeviceMobile,
                  vi: 'Tối ưu cầm 1 tay trên điện thoại (320px–2560px)',
                  en: 'One-handed mobile auto-fit (320px–2560px)',
                },
                {
                  icon: Sparkle,
                  vi: '20 chất màu WebGL2, 25+ khung & 42 phụ kiện 300 DPI',
                  en: '20 WebGL2 looks, 25+ frames & 42 300-DPI props',
                },
                {
                  icon: Printer,
                  vi: 'Xuất PNG 300 DPI, Bản in 4×6 PDF, Story 9:16, GIF & Video',
                  en: '300-DPI PNG, 4×6 Print PDF, 9:16 Story, GIF & Video',
                },
                {
                  icon: CheckCircle,
                  vi: 'Chụp lại từng ô, Chụp 6 chọn 4, Crop/Zoom từng ảnh & Tự tải khung PNG',
                  en: 'Per-slot retake, Shoot-6-pick-4, Per-slot crop/zoom & Custom PNG',
                },
              ].map((row, idx) => {
                const Icon = row.icon;
                return (
                  <li key={idx} className="flex items-start gap-2.5">
                    <Icon
                      size={18}
                      weight="bold"
                      className="mt-0.5 shrink-0"
                      style={{ color: 'var(--hivis)' }}
                      aria-hidden="true"
                    />
                    <span>{locale === 'vi' ? row.vi : row.en}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Rider Back-Decal QR Promo Card */}
          <div
            className="flex flex-col justify-between gap-6 rounded-[14px] border p-6 sm:p-8 lg:col-span-5"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--hivis)',
            }}
          >
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}>
                <QrCode size={15} weight="bold" aria-hidden="true" />
                <span>{locale === 'vi' ? 'QUẢNG BÁ XE ÔM CÔNG NGHỆ' : 'RIDER BACK-DECAL'}</span>
              </div>
              <h2 className="font-display text-2xl font-bold leading-tight">
                {t.decalSectionTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                {t.decalSectionDesc}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDecalModalOpen(true)}
              data-testid="landing-open-decal"
              className="btn-studio btn-hivis w-full"
            >
              <QrCode size={18} weight="bold" aria-hidden="true" />
              <span>{t.decalSectionCta}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean Commercial Footer */}
      <footer
        className="border-t px-4 py-8 pb-safe sm:px-6"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t.footerLine}
          </p>
          <button
            type="button"
            onClick={() => setSupportModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
          >
            <Heart size={15} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span>{locale === 'vi' ? 'Ủng hộ tác giả ly cà phê' : 'Support the creator'}</span>
          </button>
        </div>
      </footer>
    </main>
  );
}
