import {
  Aperture,
  ArrowUpRight,
  ClockCounterClockwise,
  Heart,
  House,
  Moon,
  QrCode,
  SpeakerHigh,
  SpeakerSlash,
  Sun,
} from '@phosphor-icons/react';
import { COPY } from '@/i18n/strings';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import { useBoothStore } from '@/store/useBoothStore';

export function TopNav() {
  const booth = useBoothStore((s) => s.booth);
  const savedCount = useBoothStore((s) => s.savedSessions.length);
  const checkInCount = useBoothStore((s) => s.checkInLogs.length);
  const dispatch = useBoothStore((s) => s.dispatch);
  const setTimelineOpen = useBoothStore((s) => s.setTimelineOpen);
  const setDecalModalOpen = useBoothStore((s) => s.setDecalModalOpen);
  const setSupportModalOpen = useBoothStore((s) => s.setSupportModalOpen);

  const t = COPY[booth.config.locale];
  const isLanding = booth.fsm.phase === 'landing';
  const isBusy =
    booth.fsm.phase === 'countdown' ||
    booth.fsm.phase === 'shutter_flash' ||
    booth.fsm.phase === 'exporting';

  const toggleTheme = () => {
    dispatch({
      type: 'UPDATE_CONFIG',
      patch: { theme: booth.config.theme === 'darkroom' ? 'lightbox' : 'darkroom' },
    });
  };

  const toggleLocale = () => {
    dispatch({
      type: 'UPDATE_CONFIG',
      patch: { locale: booth.config.locale === 'vi' ? 'en' : 'vi' },
    });
  };

  const toggleSound = () => {
    const next = !booth.config.soundEnabled;
    shutterAudio.setEnabled(next);
    if (next) {
      shutterAudio.play('toggle-on');
    }
    dispatch({
      type: 'UPDATE_CONFIG',
      patch: { soundEnabled: next },
    });
  };

  const totalVault = savedCount + checkInCount;

  return (
    <header
      className={
        isLanding
          ? 'sticky top-0 w-full px-2 pt-safe sm:px-5 sm:pt-3'
          : 'sticky top-0 w-full border-b pt-safe'
      }
      style={{
        zIndex: 'var(--z-sticky)',
        ...(isLanding
          ? {}
          : {
              backgroundColor: 'color-mix(in oklch, var(--bg) 92%, transparent)',
              backdropFilter: 'blur(16px)',
              borderColor: 'var(--border)',
            }),
      }}
    >
      <div
        className={
          isLanding
            ? 'mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 rounded-full border px-2.5 min-[360px]:gap-2 min-[360px]:px-3.5 sm:px-4'
            : 'mx-auto flex h-14 max-w-7xl items-center justify-between gap-1.5 px-2 min-[360px]:gap-2 min-[360px]:px-3 sm:px-5'
        }
        style={
          isLanding
            ? {
                backgroundColor: 'color-mix(in oklch, var(--bg) 88%, transparent)',
                backdropFilter: 'blur(18px)',
                borderColor: 'var(--border)',
                boxShadow: 'inset 0 1px 0 var(--inner-highlight), var(--shadow-md)',
              }
            : undefined
        }
      >
        {/* Brand mark — native text is the accessible name (WCAG 2.5.3 compliant on all viewports) */}
        <button
          type="button"
          disabled={isBusy}
          onClick={() => dispatch({ type: 'RETURN_LANDING' })}
          className="group flex min-h-[44px] min-w-0 shrink-0 items-center gap-1.5 rounded-full px-0.5 text-left transition-opacity hover:opacity-90 disabled:opacity-50 min-[360px]:gap-2 min-[360px]:px-1"
          title={t.booth.backHome}
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-sm transition-transform duration-300 group-hover:rotate-45 min-[360px]:h-8 min-[360px]:w-8"
            style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
          >
            <Aperture size={16} weight="bold" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="font-display whitespace-nowrap text-xs font-bold leading-tight min-[360px]:text-sm sm:text-base">
              {t.brandName}
            </span>
            <span
              className="font-mono-tabular hidden whitespace-nowrap text-[9.5px] tracking-[0.16em] sm:block"
              style={{ color: 'var(--muted)' }}
            >
              {t.brandSub}
            </span>
          </span>
        </button>

        {/* Right utility controls — guaranteed zero clipping even at 320px iPhone SE */}
        <nav aria-label="Studio controls" className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {!isLanding && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => dispatch({ type: 'RETURN_LANDING' })}
              className="hidden h-9 w-9 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] disabled:opacity-40 sm:inline-flex sm:h-9 sm:w-auto sm:gap-1.5 sm:px-3"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
              aria-label={t.booth.backHome}
              title={t.booth.backHome}
            >
              <House size={16} weight="regular" aria-hidden="true" />
              <span className="hidden text-xs font-semibold md:inline">{t.booth.backHome}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => setTimelineOpen(true)}
            data-testid="open-timeline-btn"
            className="relative flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] disabled:opacity-40 min-[360px]:h-9 min-[360px]:w-9 sm:w-auto sm:gap-1.5 sm:px-3"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label={
              totalVault > 0
                ? `${t.navTimeline} ${totalVault > 99 ? '99+' : totalVault}`
                : t.navTimeline
            }
            title={t.navTimeline}
          >
            <ClockCounterClockwise size={16} weight="regular" aria-hidden="true" />
            <span className="hidden text-xs font-semibold sm:inline">{t.navTimeline}</span>
            {totalVault > 0 && (
              <span
                className="font-mono-tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold sm:static"
                style={{ backgroundColor: 'var(--hivis)', color: 'var(--hivis-ink)' }}
              >
                {totalVault > 99 ? '99+' : totalVault}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => setDecalModalOpen(true)}
            data-testid="open-decal-btn"
            aria-label={t.navDecal}
            title={t.navDecal}
            className="flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] disabled:opacity-40 min-[360px]:h-9 min-[360px]:w-9 sm:w-auto sm:gap-1.5 sm:px-3"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <QrCode size={16} weight="regular" aria-hidden="true" />
            <span className="hidden text-xs font-semibold md:inline">{t.navDecal}</span>
          </button>

          <button
            type="button"
            onClick={() => setSupportModalOpen(true)}
            data-testid="open-support-btn"
            className="flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] min-[360px]:h-9 min-[360px]:w-9 sm:w-auto sm:gap-1.5 sm:px-3"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label={t.navSupport}
            title={t.navSupport}
          >
            <Heart size={15} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span className="hidden text-xs font-semibold lg:inline">{t.navSupport}</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            data-testid="toggle-sound-btn"
            className="hidden h-9 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] min-[400px]:flex"
            style={{
              borderColor: booth.config.soundEnabled ? 'var(--primary)' : 'var(--border)',
              backgroundColor: booth.config.soundEnabled ? 'var(--primary-soft)' : 'var(--bg)',
              color: booth.config.soundEnabled ? 'var(--primary-text)' : 'var(--muted)',
            }}
            aria-label={
              booth.config.soundEnabled
                ? booth.config.locale === 'vi'
                  ? 'Âm bật'
                  : 'Sound On'
                : booth.config.locale === 'vi'
                  ? 'Tắt tiếng'
                  : 'Muted'
            }
            title={booth.config.soundEnabled ? t.booth.soundOn : t.booth.soundOff}
          >
            {booth.config.soundEnabled ? (
              <SpeakerHigh size={15} weight="fill" aria-hidden="true" />
            ) : (
              <SpeakerSlash size={15} weight="regular" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {booth.config.soundEnabled
                ? booth.config.locale === 'vi'
                  ? 'Âm bật'
                  : 'Sound On'
                : booth.config.locale === 'vi'
                  ? 'Tắt tiếng'
                  : 'Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            data-testid="toggle-locale-btn"
            className="font-mono-tabular flex h-8 min-w-[32px] items-center justify-center rounded-full border px-1.5 text-[11px] font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] min-[360px]:h-9 min-[360px]:min-w-[36px] min-[360px]:px-2 min-[360px]:text-xs"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label={
              booth.config.locale === 'vi'
                ? 'VI — Switch to English'
                : 'EN — Chuyển sang Tiếng Việt'
            }
          >
            {booth.config.locale === 'vi' ? 'VI' : 'EN'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            data-testid="toggle-theme-btn"
            className="flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] min-[360px]:h-9 min-[360px]:w-9"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label={
              booth.config.theme === 'darkroom'
                ? 'Chuyển sang giao diện Sáng'
                : 'Chuyển sang phòng tối Darkroom'
            }
          >
            {booth.config.theme === 'darkroom' ? (
              <Sun size={16} weight="regular" aria-hidden="true" />
            ) : (
              <Moon size={16} weight="regular" aria-hidden="true" />
            )}
          </button>

          {isLanding && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'ENTER_BOOTH' })}
              data-testid="nav-enter-booth"
              className="btn-studio btn-hivis group hidden !min-h-[38px] !py-1 !pl-4 !pr-1.5 !text-xs sm:inline-flex"
            >
              <span>{t.navBooth}</span>
              <span className="btn-icon-capsule !h-6 !w-6">
                <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
              </span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
