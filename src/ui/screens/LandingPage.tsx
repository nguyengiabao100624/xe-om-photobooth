import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  CheckCircle,
  Clock,
  DeviceMobile,
  DownloadSimple,
  FilmStrip,
  Heart,
  Image as ImageIcon,
  LockSimple,
  Palette,
  Printer,
  QrCode,
  ShieldCheck,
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
  'KOREAN 4-CUT',
  'HARU GLOW',
  '300 DPI CHUẨN IN',
  'CHẤM CÔNG GIỜ THỰC',
  'CHỤP 6 CHỌN 4',
  'SAIGON SUNSHINE',
  'POSE · FLASH · PRINT',
  'BOOMERANG GIF',
  'POSTER STORY 9:16',
  '100% TẠI MÁY · RIÊNG TƯ',
];

const MARQUEE_TAGS_EN = [
  'KOREAN 4-CUT',
  'HARU GLOW',
  '300 DPI PRINT READY',
  'LIVE CHECK-IN STAMP',
  'SHOOT 6 PICK 4',
  'SAIGON SUNSHINE',
  'POSE · FLASH · PRINT',
  'BOOMERANG GIF',
  '9:16 EDITORIAL STORY',
  '100% LOCAL · ZERO UPLOAD',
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

            <h1 className="font-display max-w-2xl text-[clamp(2.25rem,5.2vw,3.85rem)] font-extrabold leading-[1.08] tracking-[-0.03em]">
              {t.heroTitleLine1}
              <br />
              <span style={{ color: 'var(--hivis)' }}>{t.heroTitleLine2}</span>
            </h1>

            <p
              className="max-w-xl text-base leading-relaxed sm:text-[17px]"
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
                className="btn-studio btn-hivis group w-full !min-h-[54px] !py-1.5 !pl-6 !pr-2 !text-base shadow-sm sm:w-auto"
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
                className="btn-studio btn-primary w-full !min-h-[54px] !px-5 !text-[15px] sm:w-auto"
              >
                <Clock size={19} weight="bold" aria-hidden="true" />
                <span>{t.heroCtaCheckIn}</span>
              </button>

              <button
                type="button"
                data-testid="hero-start-upload"
                onClick={() => quickLaunch({ uploadMode: true })}
                className="btn-studio btn-ghost w-full !min-h-[54px] !px-5 !text-[15px] sm:w-auto"
              >
                <ImageIcon size={19} weight="regular" aria-hidden="true" />
                <span>{t.heroCtaUpload}</span>
              </button>
            </div>

            {/* 3 Jade Authoritative Trust Badges — clear credibility on first glance */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  icon: ShieldCheck,
                  vi: '100% ảnh xử lý tại máy',
                  en: '100% On-Device Privacy',
                },
                {
                  icon: LockSimple,
                  vi: 'Không cần đăng nhập',
                  en: 'No Login Required',
                },
                {
                  icon: CheckCircle,
                  vi: 'Chuẩn in 300 DPI',
                  en: '300-DPI Print Master',
                },
              ].map((badge) => {
                const BIcon = badge.icon;
                return (
                  <span
                    key={badge.vi}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold sm:text-[13px]"
                    style={{
                      backgroundColor: 'var(--mint-soft)',
                      borderColor: 'color-mix(in oklch, var(--mint) 25%, var(--border))',
                      color: 'var(--mint)',
                    }}
                  >
                    <BIcon size={15} weight="fill" aria-hidden="true" />
                    <span>{locale === 'vi' ? badge.vi : badge.en}</span>
                  </span>
                );
              })}
            </div>

            {/* 3 Pastel-Tinted Studio Spec Cards (Rose · Cobalt · Jade) */}
            <div className="grid w-full max-w-xl grid-cols-3 gap-2.5 pt-1 sm:gap-3">
              {[
                {
                  val: '25+',
                  vi: 'Khung độc quyền',
                  en: 'Designer Frames',
                  bg: 'var(--hivis-soft)',
                  fg: 'var(--hivis-text)',
                },
                {
                  val: '20',
                  vi: 'Chất màu studio',
                  en: 'WebGL2 Looks',
                  bg: 'var(--primary-soft)',
                  fg: 'var(--primary-text)',
                },
                {
                  val: '42',
                  vi: 'Phụ kiện & Sticker',
                  en: 'Props & Stickers',
                  bg: 'var(--mint-soft)',
                  fg: 'var(--mint)',
                },
              ].map((stat) => (
                <div
                  key={stat.val}
                  className="rounded-2xl border px-3.5 py-3 transition-transform duration-200 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: stat.bg,
                    borderColor: 'var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <p
                    className="font-mono-tabular text-xl font-extrabold leading-none sm:text-2xl"
                    style={{ color: stat.fg }}
                  >
                    {stat.val}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold sm:text-[13px]" style={{ color: 'var(--ink)' }}>
                    {locale === 'vi' ? stat.vi : stat.en}
                  </p>
                </div>
              ))}
            </div>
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

      {/* SECTION 2: ACTIVELY AUTO-SCROLLING TILTED PASTEL RIBBON MARQUEE */}
      <section aria-label="Studio capabilities ticker" className="marquee-ribbon-wrap">
        <div className="marquee-ribbon-tilted">
          <div className="animate-kroma-marquee flex items-center gap-7" data-testid="tilted-marquee-track">
            {[...marqueeItems, ...marqueeItems].map((item, idx) => (
              <div key={idx} className="flex shrink-0 items-center gap-7">
                <span className="font-mono-tabular text-xs font-bold tracking-[0.14em] sm:text-[13px]">
                  {item}
                </span>
                <span
                  className="text-sm font-bold leading-none"
                  style={{ color: 'var(--hivis)' }}
                  aria-hidden="true"
                >
                  ✦
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2B: ZERO-FRICTION "CHỈ 3 BƯỚC CỰC DỄ" FIRST-TIME USER GUIDE */}
      <section className="mx-auto max-w-7xl px-4 pb-6 pt-12 sm:px-6 sm:pt-16">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p
              className="font-mono-tabular text-xs font-bold uppercase tracking-[0.14em]"
              style={{ color: 'var(--primary-text)' }}
            >
              {locale === 'vi' ? 'AI LẦN ĐẦU CŨNG DÙNG ĐƯỢC NGAY' : 'EFFORTLESS IN 3 STEPS'}
            </p>
            <h2 className="font-display mt-1.5 text-[clamp(1.75rem,3.4vw,2.5rem)] font-bold leading-[1.16]">
              {locale === 'vi'
                ? 'Chỉ 3 bước cực dễ để có dải ảnh xịn'
                : 'Three simple steps to your studio strip'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'ENTER_BOOTH' })}
            className="btn-studio btn-ghost !min-h-[42px] !px-4 !text-sm"
          >
            <span>{locale === 'vi' ? 'Bắt đầu chụp ngay' : 'Start shooting'}</span>
            <ArrowRight size={15} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
          {[
            {
              step: '01',
              icon: Camera,
              bg: 'var(--hivis-soft)',
              fg: 'var(--hivis-text)',
              titleVi: 'Chụp nhiều tấm hoặc tải ảnh sẵn',
              titleEn: 'Shoot extra frames or upload photos',
              descVi:
                'Mở camera chụp ngay với bộ đếm 0s–5s, bật chế độ Chụp 6 chọn 4 để tha hồ tạo dáng rồi lựa tấm ưng ý nhất, hoặc tải ảnh sẵn từ điện thoại.',
              descEn:
                'Shoot live with 0s–5s timers, toggle Shoot 6 Pick 4 to choose your best expressions, or upload photos directly from your gallery.',
            },
            {
              step: '02',
              icon: Palette,
              bg: 'var(--primary-soft)',
              fg: 'var(--primary-text)',
              titleVi: 'Chọn khung, màu đẹp & mộc chấm công',
              titleEn: 'Pick frame, film look & live check-in',
              descVi:
                'Phối 25+ khung 300 DPI, 20 chất màu WebGL2 làm mịn da, gắn 42 sticker & phụ kiện AI khớp mặt, kèm con dấu Chấm Công giờ thực.',
              descEn:
                'Mix 25+ 300-DPI frames, 20 WebGL2 looks with live skin smoothing, 42 AI face props & stickers, plus second-accurate Check-In stamps.',
            },
            {
              step: '03',
              icon: DownloadSimple,
              bg: 'var(--mint-soft)',
              fg: 'var(--mint)',
              titleVi: 'Nhận ảnh 300 DPI & Story 9:16',
              titleEn: 'Download 300-DPI PNG & 9:16 Story',
              descVi:
                'Khe nhả ảnh tức thì: tải ảnh gốc không nén, Poster Story 9:16 tràn khung tạp chí cho IG/TikTok, Boomerang GIF động hoặc bản in 4×6 PDF.',
              descEn:
                'Instant photo dispenser: save lossless 300-DPI PNG, full-bleed 9:16 editorial Story posters, Boomerang GIFs, or 4×6 print PDFs.',
            },
          ].map((item) => {
            const StepIcon = item.icon;
            return (
              <div
                key={item.step}
                className="flex flex-col gap-3.5 rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-1 sm:p-6"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono-tabular inline-flex items-center rounded-full px-3 py-1 text-xs font-bold"
                    style={{ backgroundColor: item.bg, color: item.fg }}
                  >
                    {locale === 'vi' ? `BƯỚC ${item.step}` : `STEP ${item.step}`}
                  </span>
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: item.bg, color: item.fg }}
                  >
                    <StepIcon size={20} weight="duotone" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold leading-snug sm:text-xl">
                  {locale === 'vi' ? item.titleVi : item.titleEn}
                </h3>
                <p className="text-sm leading-relaxed sm:text-[15px]" style={{ color: 'var(--muted)' }}>
                  {locale === 'vi' ? item.descVi : item.descEn}
                </p>
              </div>
            );
          })}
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
                tintBg: 'var(--hivis-soft)',
                tintFg: 'var(--hivis-text)',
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
                tintBg: 'var(--primary-soft)',
                tintFg: 'var(--primary-text)',
                badgeVi: 'AI FACE AR & STUDIO PRO',
                badgeEn: 'AI FACE AR & PRO CONTROL',
                titleVi: 'Gắn phụ kiện đúng mặt AI & Chụp lại từng ô',
                titleEn: '478-pt AI Face AR & Per-Slot Retake',
                descVi:
                  'AI tự nhận diện mắt/đầu gắn mũ, kính Y2K, tai mèo theo góc nghiêng. Lỡ nhắm mắt ô số 2? Bấm chụp lại riêng ô đó và căn zoom tùy ý.',
                descEn:
                  'Real-time AI attaches props accurately to detected faces. Blinked on shot #2? Retake any individual slot and fine-tune zoom/pan.',
              },
              {
                icon: DeviceMobile,
                tintBg: 'var(--mint-soft)',
                tintFg: 'var(--mint)',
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
                        className="font-mono-tabular rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-[0.12em]"
                        style={{ backgroundColor: card.tintBg, color: card.tintFg }}
                      >
                        {locale === 'vi' ? card.badgeVi : card.badgeEn}
                      </span>
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: card.tintBg,
                          color: card.tintFg,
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

      {/* SECTION 4: DAILY CHECK-IN ("CHẤM CÔNG ĐỜI THƯỜNG") — PASTEL HARU SKY DECK */}
      <section
        className="border-y py-16 sm:py-24"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--section-sky)' }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p
                className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em]"
                style={{ color: 'var(--primary-text)' }}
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
              className="flex items-center gap-3 rounded-2xl border px-4 py-2.5 shadow-sm"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'inset 0 1px 0 var(--inner-highlight)',
              }}
            >
              <Clock size={18} weight="bold" style={{ color: 'var(--primary)' }} aria-hidden="true" />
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
                  className="group flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left shadow-sm transition-colors duration-200 hover:border-[var(--hivis)]"
                  style={{
                    backgroundColor: 'var(--surface)',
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

      {/* SECTION 5: RIDER BACK-DECAL QR CAMPAIGN SHOWCASE — SUNNY BUTTERCREAM EDITION */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="bezel-shell">
          <div
            className="bezel-core grid grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:grid-cols-12"
            style={{ backgroundColor: 'var(--section-sun)' }}
          >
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
                className="photo-sheen w-full max-w-[260px] overflow-hidden rounded-2xl border-2"
                style={{
                  borderColor: 'var(--hivis)',
                  backgroundColor: '#09090b',
                  boxShadow: 'var(--shadow-lg)',
                }}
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
                ? 'Ủng hộ tác giả ly cà phê (VietQR Vikki Bank)'
                : 'Buy creator a coffee (Vikki Bank VietQR)'}
            </span>
          </button>
        </div>
      </footer>
    </main>
  );
}
