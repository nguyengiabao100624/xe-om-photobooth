import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { WarningCircle, X } from '@phosphor-icons/react';
import { LOCKED_DONATE_PROFILE } from '@/config/donateConfig';
import { shutterAudio } from '@/engine/audio/shutterSynth';
import { useBoothStore } from '@/store/useBoothStore';
import { DarkroomTimelineDrawer } from '@/ui/components/DarkroomTimelineDrawer';
import { DonateQrCard } from '@/ui/components/DonateQrCard';
import { DriverDecalModal } from '@/ui/components/DriverDecalModal';
import { ExportDoneModal } from '@/ui/components/ExportDoneModal';
import { TopNav } from '@/ui/components/TopNav';
import { CaptureBoothView } from '@/ui/screens/CaptureBoothView';
import { LandingPage } from '@/ui/screens/LandingPage';
import { SelectShotsView } from '@/ui/screens/SelectShotsView';
import { StudioEditorView } from '@/ui/screens/StudioEditorView';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class StudioErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    /* Handled gracefully in fallback UI */
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6 text-center">
          <WarningCircle size={44} weight="fill" style={{ color: 'var(--accent)' }} />
          <h1 className="font-display text-2xl font-bold">Đã có trục trặc hiển thị</h1>
          <p className="max-w-md text-sm" style={{ color: 'var(--muted)' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-studio btn-hivis"
          >
            Tải lại Studio
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function BoothShell() {
  const phase = useBoothStore((s) => s.booth.fsm.phase);
  const soundEnabled = useBoothStore((s) => s.booth.config.soundEnabled);
  const lastError = useBoothStore((s) => s.booth.lastError);
  const toastMessage = useBoothStore((s) => s.toastMessage);
  const supportModalOpen = useBoothStore((s) => s.supportModalOpen);
  const setSupportModalOpen = useBoothStore((s) => s.setSupportModalOpen);
  const timelineOpen = useBoothStore((s) => s.timelineOpen);
  const decalModalOpen = useBoothStore((s) => s.decalModalOpen);
  const dispatch = useBoothStore((s) => s.dispatch);
  const initApp = useBoothStore((s) => s.initApp);

  useEffect(() => {
    void initApp();
    // Eagerly preload official MB Bank VietQR PNG into browser memory cache for 100% offline resilience
    const preloadQr = new Image();
    preloadQr.src = LOCKED_DONATE_PROFILE.officialQrImageUrl;
  }, [initApp]);

  // Global soft tactile UI button click synthesizer (warm damped ceramic tap — respects Sound ON/OFF!)
  useEffect(() => {
    shutterAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!useBoothStore.getState().booth.config.soundEnabled) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const clickable = target.closest(
        'button:not(:disabled), [role="tab"], a, input[type="checkbox"], select, label',
      ) as HTMLElement | null;
      if (!clickable) return;
      // Shutter button plays full SLR shutter sound; sound toggle handles its own confirm chime
      if (
        clickable.dataset.testid === 'shutter-btn' ||
        clickable.dataset.testid === 'toggle-sound-btn'
      ) {
        return;
      }
      if (clickable.getAttribute('role') === 'tab') {
        shutterAudio.play('tab');
      } else if (clickable instanceof HTMLInputElement && clickable.type === 'checkbox') {
        shutterAudio.play(clickable.checked ? 'toggle-off' : 'toggle-on');
      } else {
        shutterAudio.play('click');
      }
    };
    document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, []);

  const showBooth =
    phase === 'camera_requesting' ||
    phase === 'camera_error' ||
    phase === 'preview' ||
    phase === 'countdown' ||
    phase === 'shutter_flash';

  const showStudio =
    phase === 'studio_edit' || phase === 'exporting' || phase === 'export_done';

  const hasOpenModal =
    phase === 'export_done' || timelineOpen || decalModalOpen || supportModalOpen;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip">
        <div className="studio-grain" aria-hidden="true" />
        <div
          aria-hidden={hasOpenModal || undefined}
          inert={hasOpenModal}
          className="flex min-h-[100dvh] w-full flex-col"
        >
          <TopNav />

          {phase === 'landing' && <LandingPage />}
          {showBooth && <CaptureBoothView />}
          {phase === 'select_shots' && <SelectShotsView />}
          {showStudio && <StudioEditorView />}
        </div>

      {/* Modals & Drawers */}
      <ExportDoneModal />
      <DarkroomTimelineDrawer />
      <DriverDecalModal />

      {/* Standalone Creator Support Modal (accessible anytime from Nav / Footer) */}
      {supportModalOpen && (
        <div
          className="fixed inset-0 flex items-end justify-center overflow-y-auto bg-black/80 p-2 sm:items-center sm:p-4"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          data-testid="standalone-support-modal"
        >
          <div className="relative my-auto w-full max-w-2xl">
            <button
              type="button"
              onClick={() => setSupportModalOpen(false)}
              aria-label="Close"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <X size={17} />
            </button>
            <DonateQrCard onDismiss={() => setSupportModalOpen(false)} />
          </div>
        </div>
      )}

      {/* Non-intrusive inline error toast */}
      {lastError && phase !== 'camera_error' && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 flex w-[min(92vw,420px)] -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-red-500/60 bg-zinc-950/95 px-4 py-3 text-xs text-white"
          style={{ zIndex: 'var(--z-toast)' }}
        >
          <span className="leading-snug">{lastError}</span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CLEAR_ERROR' })}
            aria-label="Dismiss error"
            className="shrink-0 p-1 opacity-75 hover:opacity-100"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Positive feedback toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="studio-toast"
          className="fixed bottom-4 left-1/2 flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold shadow-lg"
          style={{
            zIndex: 'var(--z-toast)',
            backgroundColor: 'var(--hivis)',
            color: 'var(--hivis-ink)',
          }}
        >
          <span>{toastMessage}</span>
        </div>
      )}
      </div>
    </MotionConfig>
  );
}

export function App() {
  return (
    <StudioErrorBoundary>
      <BoothShell />
    </StudioErrorBoundary>
  );
}
export default App;
