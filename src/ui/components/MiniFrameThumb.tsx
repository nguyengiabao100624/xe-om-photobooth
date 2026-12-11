import type { FrameStyleSpec } from '@/engine/compositor/frameStyles';

interface MiniFrameThumbProps {
  spec: FrameStyleSpec;
}

/**
 * Renders an authentic miniature 4-cut strip graphic preview of each of the 25 frame styles
 * showing real pattern signatures (checkerboard, cherry gingham, film perforations, hi-vis bars, lanyard, receipt).
 */
export function MiniFrameThumb({ spec }: MiniFrameThumbProps) {
  const accent = spec.accentColor || spec.borderColor;
  const bgStyle: React.CSSProperties =
    spec.pattern === 'checkered'
      ? {
          backgroundColor: spec.bgColor,
          backgroundImage: `conic-gradient(${accent} 90deg, transparent 90deg 180deg, ${accent} 180deg 270deg, transparent 270deg)`,
          backgroundSize: '8px 8px',
        }
      : spec.pattern === 'cherry-gingham'
        ? {
            backgroundColor: spec.bgColor,
            backgroundImage: `linear-gradient(90deg, ${spec.bgSecondary ?? '#fecdd3'} 50%, transparent 50%), linear-gradient(${spec.bgSecondary ?? '#fecdd3'} 50%, transparent 50%)`,
            backgroundSize: '8px 8px',
          }
        : spec.bgSecondary
          ? {
              background: `linear-gradient(155deg, ${spec.bgColor}, ${spec.bgSecondary})`,
            }
          : { backgroundColor: spec.bgColor };

  return (
    <span
      className="relative flex h-10 w-6 shrink-0 flex-col items-center justify-between overflow-hidden rounded-[4px] border p-[3px] shadow-xs"
      style={{
        ...bgStyle,
        borderColor: accent,
      }}
      aria-hidden="true"
    >
      {spec.pattern === 'xeom-hivis' && (
        <span className="h-[2.5px] w-full rounded-full" style={{ backgroundColor: accent }} />
      )}
      {spec.pattern === 'lanyard' && (
        <span className="h-[3px] w-2.5 rounded-full" style={{ backgroundColor: accent }} />
      )}
      <span className="flex w-full flex-1 flex-col justify-center gap-[2px] py-[1px]">
        <span className="h-[5px] w-full rounded-[1px] bg-black/25 ring-1 ring-white/25" />
        <span className="h-[5px] w-full rounded-[1px] bg-black/25 ring-1 ring-white/25" />
        <span className="h-[5px] w-full rounded-[1px] bg-black/25 ring-1 ring-white/25" />
      </span>
      {spec.pattern === 'receipt' || spec.pattern === 'timecard' ? (
        <span
          className="h-[3px] w-full opacity-75"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #111 0 1px, transparent 1px 2.5px)',
          }}
        />
      ) : (
        <span
          className="h-[2px] w-3 rounded-full opacity-80"
          style={{ backgroundColor: spec.textColor }}
        />
      )}
    </span>
  );
}
