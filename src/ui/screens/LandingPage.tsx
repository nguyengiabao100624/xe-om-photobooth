import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Clock,
  DeviceMobile,
  FilmStrip,
  Heart,
  Image as ImageIcon,
  LockSimple,
  Printer,
  QrCode,
  Sliders,
  Sparkle,
} from '@phosphor-icons/react';
import {
  ALL_CHECKIN_STATUS_IDS,
  CHECKIN_STATUS_CATALOG,
  formatCheckInClock,
} from '@/core/checkin/checkinDomain';
import { generateDriverDecalCanvas } from '@/engine/export/driverDecalMaker';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';
import { BeforeAfterFilterLab } from '@/ui/components/BeforeAfterFilterLab';
import { HeroStripShowcase } from '@/ui/components/HeroStripShowcase';

const MARQUEE_TAGS_VI = [
  '25+ KHUNG THIẾT KẾ 300 DPI',
  '20 CHẤT MÀU WEBGL2 STUDIO',
  '42 STICKER & PHỤ KIỆN VECTOR',
  'CHẤM CÔNG VÔ LÀM · TAN CA · ĐI CHƠI',
  'HÓA ĐƠN BARCODE GIỜ THỰC',
  'CHỤP 6 CHỌN 4 & CHỤP LẠI TỪNG Ô',
  'BẢN IN 4×6 PDF & STORY 9:16',
  'BOOMERANG GIF & LIVE MOMENT VIDEO',
  '100% OFFLINE · 0 BYTE LÊN SERVER',
];

const MARQUEE_TAGS_EN = [
  '25+ 300-DPI DESIGNER FRAMES',
  '20 WEBGL2 STUDIO COLOR LUTS',
  '42 CRISP VECTOR STICKERS & PROPS',
  'DAILY CHECK-IN TIME-CARD MODE',
  'LIVE BARCODE RECEIPT STAMPS',
  'SHOOT 6 PICK 4 & PER-SLOT RETAKE',
  '4×6 PRINT PDF & 9:16 STORY CARD',
  'BOOMERANG GIF & LIVE MOMENT VIDEO',
  '100% OFFLINE · ZERO CLOUD UPLOAD',
];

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

  const [liveClock, setLiveClock] = useState(() => formatCheckInClock(Date.now(), true));
  const [miniDecalUrl, setMiniDecalUrl] = useState<string | null>(null);

  // Live ticking studio clock in the Check-In section
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveClock(formatCheckInClock(Date.now(), true));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Render an authentic miniature of the 300-DPI Driver Back-Decal QR Poster right on the Landing page!
  useEffect(() => {
    let cancelled = false;
    void generateDriverDecalCanvas({
      targetUrl:
        typeof window !== 'undefined' && window.location.href.startsWith('http')
          ? window.location.href
          : 'https://nguyengiabao100624.github.io/xe-om-photobooth/',
      headline: locale === 'vi' ? 'KẸT XE CHÁN QUÁ?' : 'STUCK IN TRAFFIC?',
      subline:
        locale === 'vi'
          ? 'QUÉT CHỤP PHOTOBOOTH 4-CUT · CHẤM CÔNG NGAY!'
          : 'SCAN FOR FREE 4-CUT STUDIO & CHECK-IN!',
      driverTag: 'XE ÔM PTB · 5★ FREE STUDIO',
      locale,
    })
      .then((c) => {
        if (!cancelled) setMiniDecalUrl(c.toDataURL('image/jpeg', 0.85));
        c.width = 0;
        c.height = 0;
      })
      .catch(() => {
        /* Ignore in headless fallback */
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const marqueeItems = locale === 'vi' ? MARQUEE_TAGS_VI : MARQUEE_TAGS_EN;

  return (
    <main className="relative w-full max-w-full flex-1 overflow-x-clip">
      {/* Ambient Studio Softbox Spotlight */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-24 h-[760px]"
        style={{ background: 'var(--ambient-glow)' }}
        aria-hidden="true"
      />

      {/* Unsaved draft recovery bar (F5 resilience) */}
      {hasRestorableDraft && (
        <div
          className="relative mx-auto mt-3 max-w-6xl px-4 sm:px-6"
          style={{ zIndex: 5 }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs sm:text-sm"
            style={{ backgroundColor: 'var(--hivis-soft)', borderColor: 'var(--hivis)' }}
          >
            <span className="font-semibold">
              {locale === 'vi'
                ? 'Bạn có một bộ ảnh đang chỉnh dở từ lần trước trên máy này.'
                : 'You have an unfinished photo strip saved locally on this device.'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void restoreDraft()}
                className="btn-studio btn-hivis !min-h-[34px] !px-3.5 !text-xs"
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

      {/* SECTION 1: CINEMATIC ASYMMETRIC STUDIO HERO */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:pb-24 lg:pt-14">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
            className="flex flex-col items-start gap-6 lg:col-span-6"
          >
            {/* Pulsing Live Street-Studio Pill */}
            <div
              className="inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold tracking-[0.12em]"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
              }}
            >
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span
                  className="animate-live-dot absolute inset-0 rounded-full"
                  style={{ backgroundColor: 'var(--hivis)' }}
                />
                <span
                  className="relative h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--hivis)' }}
                />
              </span>
              <span className="font-mono-tabular uppercase">
                XE ÔM PTB · 5★ STREET PHOTOBOOTH
              </span>
            </div>

            <h1 className="font-display max-w-2xl text-[clamp(2.05rem,5.2vw,3.6rem)] font-bold leading-[1.06]">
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

            {/* Primary Tactile Button-in-Button CTA Cluster */}
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <button
                type="button"
                data-testid="hero-start-booth"
                onClick={() => dispatch({ type: 'ENTER_BOOTH' })}
                className="btn-studio btn-hivis group w-full !min-h-[54px] !py-1.5 !pl-6 !pr-2 !text-base sm:w-auto"
              >
                <Camera size={20} weight="bold" aria-hidden="true" />
                <span>{t.heroCtaPrimary}</span>
                <span className="btn-icon-capsule !h-9 !w-9">
                  <ArrowRight size={17} weight="bold" aria-hidden="true" />
                </span>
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
                className="btn-studio btn-primary w-full !min-h-[54px] !px-5 sm:w-auto"
              >
                <Clock size={19} weight="bold" aria-hidden="true" />
                <span>{t.heroCtaCheckIn}</span>
              </button>

              <button
                type="button"
                data-testid="hero-start-upload"
                onClick={() => quickLaunch({ uploadMode: true })}
                className="btn-studio btn-ghost w-full !min-h-[54px] !px-5 sm:w-auto"
              >
                <ImageIcon size={19} weight="regular" aria-hidden="true" />
                <span>{t.heroCtaUpload}</span>
              </button>
            </div>

            {/* Compact Studio Spec Strip */}
            <div className="grid w-full max-w-lg grid-cols-3 gap-2.5 pt-1">
              {[
                { val: '25+', vi: 'Khung & Màu', en: 'Frames & Colors' },
                { val: '20', vi: 'Chất màu WebGL2', en: 'WebGL2 Looks' },
                { val: '42', vi: 'Phụ kiện 300 DPI', en: '300-DPI Props' },
              ].map((stat) => (
                <div
                  key={stat.val}
                  className="rounded-2xl border px-3.5 py-2.5"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
                  }}
                >
                  <p className="font-mono-tabular text-lg font-bold leading-none sm:text-xl">
                    {stat.val}
                  </p>
                  <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                    {locale === 'vi' ? stat.vi : stat.en}
                  </p>
                </div>
              ))}
            </div>

            <p className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--muted)' }}>
              <LockSimple size={15} weight="bold" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
              <span>{t.heroTrustNote}</span>
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.32, 0.72, 0, 1] }}
            className="lg:col-span-6"
          >
            <HeroStripShowcase
              locale={locale}
              onSelectPreset={(preset) => quickLaunch(preset)}
            />
          </motion.div>
        </div>
      </section>

      {/* SECTION 2: INFINITE KINETIC FILMSTRIP MARQUEE */}
      <section
        aria-label="Studio capabilities ticker"
        className="w-full overflow-hidden border-y py-3.5"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div className="animate-kroma-marquee flex items-center gap-6">
          {[...marqueeItems, ...marqueeItems].map((item, idx) => (
            <div key={idx} className="flex shrink-0 items-center gap-6">
              <span className="font-mono-tabular text-xs font-bold tracking-[0.14em]">
                {item}
              </span>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: 'var(--hivis)' }}
                aria-hidden="true"
              />
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE BEFORE/AFTER FILTER LAB + ASYMMETRIC STUDIO BENTO */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <BeforeAfterFilterLab
              locale={locale}
              onLaunchWithFilter={(filter) => quickLaunch({ filter })}
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            {[
              {
                icon: Printer,
                badgeVi: '8 ĐỊNH DẠNG XUẤT',
                badgeEn: '8 EXPORT FORMATS',
                titleVi: 'In 4×6 PDF, Story 9:16, GIF & Live Video',
                titleEn: '4×6 Print PDF, 9:16 Story, GIF & Live Video',
                descVi:
                  'Xuất ảnh gốc 300 DPI không nén, tự ghép 2 dải có đường cắt in tiệm ảnh, ảnh động Boomerang GIF Web Worker và video Live Moment.',
                descEn:
                  'Uncompressed 300-DPI PNG, 2-up 4×6 print PDF with cut guides, Web Worker Boomerang GIF & Live Moment Video.',
              },
              {
                icon: Sliders,
                badgeVi: 'ĐIỀU KHIỂN CHUẨN STUDIO',
                badgeEn: 'PRO STUDIO CONTROL',
                titleVi: 'Chụp 6 chọn 4, Crop/Zoom & Chụp lại từng ô',
                titleEn: 'Shoot 6 Pick 4, Per-Slot Crop & Retake',
                descVi:
                  'Lỡ nhắm mắt ô số 2? Bấm chụp lại riêng ô số 2, phóng to căn góc từng ảnh, phối màu khung vô hạn hoặc tải khung PNG Idol riêng.',
                descEn:
                  'Blinked on shot #2? Retake any individual slot, fine-tune zoom/pan per photo, pick unlimited custom colors or custom PNG frames.',
              },
              {
                icon: DeviceMobile,
                badgeVi: 'CẦM 1 TAY · MỌI MÀN HÌNH',
                badgeEn: 'ONE-HANDED AUTO-FIT',
                titleVi: 'Mở mượt ngay cả dưới hầm xe mất mạng',
                titleEn: 'Smooth offline even with zero signal',
                descVi:
                  'Tối ưu riêng cho người ngồi yên sau cầm 1 tay (320px–2560px & xoay ngang), tích hợp đèn vòng sáng ảo tôn da khi chụp buổi tối.',
                descEn:
                  'Built for one-handed phone use from 320px to 2560px & landscape, with a built-in virtual ring light for night rides.',
              },
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={i}
                  whileHover={{ y: -4 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  className="bezel-shell flex-1"
                >
                  <div className="bezel-core flex h-full flex-col justify-between gap-2.5 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-tabular text-[10px] font-bold tracking-[0.16em]"
                        style={{ color: 'var(--hivis)' }}
                      >
                        {locale === 'vi' ? card.badgeVi : card.badgeEn}
                      </span>
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-xl border"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--hivis)',
                        }}
                      >
                        <Icon size={17} weight="duotone" aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold sm:text-lg">
                      {locale === 'vi' ? card.titleVi : card.titleEn}
                    </h3>
                    <p className="text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi' ? card.descVi : card.descEn}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: DAILY CHECK-IN ("CHẤM CÔNG ĐỜI THƯỜNG") LIVE INTERACTIVE DECK */}
      <section
        className="border-y py-16 sm:py-24"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p
                className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em]"
                style={{ color: 'var(--hivis)' }}
              >
                {locale === 'vi' ? 'CHẾ ĐỘ ĐỘC QUYỀN · LIFE TIME-CARD' : 'SIGNATURE LIFE TIME-CARD'}
              </p>
              <h2 className="font-display mt-2 text-[clamp(1.7rem,4.2vw,2.75rem)] font-bold leading-tight">
                {t.checkinSectionTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
                {t.checkinSectionDesc}
              </p>
            </div>

            {/* Live Ticking Check-In Clock */}
            <div
              className="flex items-center gap-3 rounded-2xl border px-4 py-2.5"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
              }}
            >
              <Clock size={18} weight="bold" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  {locale === 'vi' ? 'Giờ chấm công thực' : 'Live Punch Clock'}
                </p>
                <p className="font-mono-tabular text-base font-bold leading-tight">{liveClock}</p>
              </div>
            </div>
          </div>

          <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {ALL_CHECKIN_STATUS_IDS.filter((id) => id !== 'custom').map((statusId) => {
              const spec = CHECKIN_STATUS_CATALOG[statusId];
              return (
                <motion.button
                  key={statusId}
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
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
                  className="group flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-colors duration-200 hover:border-[var(--hivis)]"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className="font-mono-tabular rounded-md px-2 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: spec.badgeBgHex, color: spec.badgeTextHex }}
                    >
                      {spec.code}
                    </span>
                    <ArrowUpRight
                      size={16}
                      weight="bold"
                      className="opacity-45 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm font-bold">
                    {locale === 'vi' ? spec.labelVi : spec.labelEn}
                  </p>
                  <p className="line-clamp-2 text-xs leading-snug" style={{ color: 'var(--muted)' }}>
                    {locale === 'vi' ? spec.taglineVi : spec.taglineEn}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: RIDER BACK-DECAL QR CAMPAIGN SHOWCASE (WITH REAL LIVE 300-DPI PREVIEW) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="bezel-shell">
          <div className="bezel-core grid grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:grid-cols-12">
            <div className="flex flex-col items-start gap-4 lg:col-span-7">
              <div
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
              >
                <QrCode size={15} weight="bold" aria-hidden="true" />
                <span>{locale === 'vi' ? 'QUẢNG BÁ XE ÔM CÔNG NGHỆ' : 'RIDER BACK-DECAL CAMPAIGN'}</span>
              </div>
              <h2 className="font-display text-[clamp(1.7rem,4vw,2.65rem)] font-bold leading-tight">
                {t.decalSectionTitle}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: 'var(--muted)' }}>
                {t.decalSectionDesc}
              </p>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setDecalModalOpen(true)}
                  data-testid="landing-open-decal"
                  className="btn-studio btn-hivis group !min-h-[48px] !py-1.5 !pl-5 !pr-2"
                >
                  <QrCode size={18} weight="bold" aria-hidden="true" />
                  <span>{t.decalSectionCta}</span>
                  <span className="btn-icon-capsule !h-8 !w-8">
                    <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => dispatch({ type: 'ENTER_BOOTH' })}
                  className="btn-studio btn-ghost !min-h-[48px] !px-5"
                >
                  <FilmStrip size={18} aria-hidden="true" />
                  <span>{locale === 'vi' ? 'Thử chụp ngay trên máy' : 'Try studio now'}</span>
                </button>
              </div>
            </div>

            {/* Real Live Rendered Mini Decal Poster Preview */}
            <div className="flex justify-center lg:col-span-5">
              <motion.div
                whileHover={{ rotate: -1, scale: 1.03 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className="photo-sheen w-full max-w-[260px] overflow-hidden rounded-2xl border-2 shadow-[0_28px_60px_-18px_rgba(0,0,0,0.65)]"
                style={{ borderColor: 'var(--hivis)', backgroundColor: '#09090b' }}
              >
                {miniDecalUrl ? (
                  <img
                    src={miniDecalUrl}
                    alt={t.decalSectionTitle}
                    className="block h-auto w-full object-contain"
                  />
                ) : (
                  <div className="flex aspect-[3/4] items-center justify-center p-6 text-xs text-zinc-400">
                    <Sparkle size={22} className="animate-spin" />
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Commercial Footer */}
      <footer
        className="border-t px-4 py-9 pb-safe sm:px-6"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t.footerLine}
          </p>
          <button
            type="button"
            onClick={() => setSupportModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            <Heart size={15} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span>
              {locale === 'vi'
                ? 'Ủng hộ tác giả ly cà phê (VietQR MB Bank)'
                : 'Buy creator a coffee (MB Bank VietQR)'}
            </span>
          </button>
        </div>
      </footer>
    </main>
  );
}
