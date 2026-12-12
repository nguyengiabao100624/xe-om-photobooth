import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import QRCode from 'qrcode';
import { Check, Coffee, Copy, Heart, ShieldCheck } from '@phosphor-icons/react';
import {
  LOCKED_DONATE_PROFILE,
  TIP_PRESET_TIERS,
} from '@/config/donateConfig';
import { buildVietQrPayload, formatVnd } from '@/core/donate/vietQr';
import { COPY } from '@/i18n/strings';
import { useBoothStore } from '@/store/useBoothStore';

interface DonateQrCardProps {
  compact?: boolean;
  onDismiss?: () => void;
}

export function DonateQrCard({ compact = false, onDismiss }: DonateQrCardProps) {
  const locale = useBoothStore((s) => s.booth.config.locale);
  const t = COPY[locale];
  const profile = LOCKED_DONATE_PROFILE;

  // Default to 0 = Official cropped static Vikki Digital Bank QR Card (DUONG DANG KHOA · 200720040)
  const [selectedAmount, setSelectedAmount] = useState<number>(0);
  const [customAmountStr, setCustomAmountStr] = useState('');
  const [transferNote, setTransferNote] = useState(profile.defaultTransferNote);
  const [copied, setCopied] = useState(false);
  const [officialImgFailed, setOfficialImgFailed] = useState(false);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const effectiveAmount = useMemo(() => {
    if (customAmountStr.trim().length > 0) {
      const parsed = Number(customAmountStr.replace(/[^\d]/g, ''));
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    return selectedAmount;
  }, [customAmountStr, selectedAmount]);

  const vietQr = useMemo(
    () =>
      buildVietQrPayload({
        bankBin: profile.bankBin,
        accountNumber: profile.accountNumber,
        amountVnd: effectiveAmount,
        transferNote: transferNote || profile.defaultTransferNote,
      }),
    [profile, effectiveAmount, transferNote],
  );

  const showOfflineCanvas = effectiveAmount > 0 || officialImgFailed;

  // Render crisp offline ISO-18004 VietQR canvas when a specific tip amount is chosen OR as seamless offline fallback
  useEffect(() => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !showOfflineCanvas) return;
    void QRCode.toCanvas(canvas, vietQr.payload, {
      errorCorrectionLevel: 'M',
      width: 212,
      margin: 2,
      color: {
        dark: '#111827',
        light: '#ffffff',
      },
    }).catch(() => {
      /* Ignore transient canvas sizing */
    });
  }, [vietQr.payload, showOfflineCanvas]);

  const handleCopyAccount = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profile.accountNumber);
      } else {
        const ta = document.createElement('textarea');
        ta.value = profile.accountNumber;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      data-testid="donate-qr-card"
      aria-label={t.donate.heading}
      className="bezel-shell"
    >
      <div className="bezel-core p-4 sm:p-5">
        {/* Sincere verified header — full-width balanced layout (ZERO wasted left gutter!) */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: 'var(--hivis-soft)',
                borderColor: 'var(--border)',
                color: 'var(--accent)',
              }}
            >
              <Coffee size={20} weight="duotone" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold leading-snug sm:text-lg">
                  {t.donate.heading}
                </h3>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ backgroundColor: 'var(--mint-soft)', color: 'var(--mint)' }}
                >
                  <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                  <span>{locale === 'vi' ? 'QR chính chủ cố định' : 'Verified Official QR'}</span>
                </span>
              </div>
            </div>
          </div>
          {!compact && (
            <p className="w-full text-[13px] leading-relaxed sm:text-sm" style={{ color: 'var(--muted)' }}>
              {t.donate.sincereBody}
            </p>
          )}
        </div>

        {/* Centerpiece Locked Vikki Digital Bank VietQR Card + Tip Tiers */}
        <div className="mt-4 grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
          {/* Official Cropped Vikki Digital Bank QR Card (static default) or matching dynamic card */}
          <div className="flex flex-col items-center gap-2.5 sm:col-span-5">
            <div className="relative overflow-hidden rounded-2xl bg-white p-2 shadow-[0_12px_28px_rgba(15,23,42,0.12)] ring-1 ring-black/10">
              {!showOfflineCanvas ? (
                <img
                  src={profile.officialQrImageUrl}
                  alt={`VietQR ${profile.bankShortName} ${profile.accountHolder} ${profile.accountNumber}`}
                  data-testid="official-vietqr-img"
                  data-qr-payload={vietQr.payload}
                  width={212}
                  height={224}
                  onError={() => setOfficialImgFailed(true)}
                  className="block h-auto w-[212px] rounded-xl object-contain"
                />
              ) : (
                <div
                  className="flex w-[212px] flex-col items-center rounded-xl bg-white px-2.5 py-2 text-[#1e293b]"
                  data-testid={effectiveAmount === 0 ? 'official-vietqr-img' : undefined}
                >
                  <div className="mb-1.5 flex w-full items-center justify-between border-b border-slate-100 pb-1.5">
                    <div className="text-left">
                      <p className="text-[11px] font-bold tracking-tight text-[#1e3a8a]">
                        {profile.accountHolder}
                      </p>
                      <p className="font-mono-tabular text-xs font-extrabold text-slate-900">
                        {profile.accountNumber}
                      </p>
                    </div>
                    {effectiveAmount > 0 && (
                      <span className="font-mono-tabular rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        {formatVnd(effectiveAmount)}
                      </span>
                    )}
                  </div>
                  <canvas
                    ref={qrCanvasRef}
                    data-testid="vietqr-canvas"
                    data-qr-payload={vietQr.payload}
                    className="block h-[196px] w-[196px]"
                  />
                  <div className="mt-1 flex w-full items-center justify-between px-1 text-[10px] font-extrabold">
                    <span className="text-red-600">VIETQR</span>
                    <span className="text-[#1e3a8a]">napas 247 · Vikki</span>
                  </div>
                </div>
              )}
            </div>
            <p className="text-center text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
              {t.donate.scanHint}
            </p>
          </div>

          {/* Locked Bank Account Info & Optional Tip Amount Shortcuts */}
          <div className="flex flex-col gap-2.5 sm:col-span-7">
            <div className="grid grid-cols-2 gap-1.5">
              {TIP_PRESET_TIERS.map((tier) => {
                const active = customAmountStr.trim() === '' && selectedAmount === tier.amountVnd;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    data-testid={`tip-tier-${tier.amountVnd}`}
                    onClick={() => {
                      setCustomAmountStr('');
                      setSelectedAmount(tier.amountVnd);
                    }}
                    className="flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all duration-200 active:scale-[0.98]"
                    style={{
                      backgroundColor: active ? 'var(--hivis-soft)' : 'var(--surface)',
                      borderColor: active ? 'var(--hivis)' : 'var(--border)',
                    }}
                  >
                    <span className="font-mono-tabular text-xs font-bold">
                      {locale === 'vi' ? tier.labelVi : tier.labelEn}
                    </span>
                    <span className="line-clamp-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                      {locale === 'vi' ? tier.descVi : tier.descEn}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Free amount (Official Cropped QR) + Custom VND */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="tip-tier-0"
                onClick={() => {
                  setCustomAmountStr('');
                  setSelectedAmount(0);
                }}
                className="min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-all active:scale-[0.98]"
                style={{
                  backgroundColor:
                    effectiveAmount === 0 ? 'var(--hivis-soft)' : 'var(--surface)',
                  borderColor:
                    effectiveAmount === 0 ? 'var(--hivis)' : 'var(--border)',
                }}
              >
                {locale === 'vi' ? 'QR gốc tùy tâm' : 'Official QR (Any)'}
              </button>

              <input
                type="text"
                inputMode="numeric"
                value={customAmountStr}
                onChange={(e) => setCustomAmountStr(e.target.value.replace(/[^\d]/g, '').slice(0, 8))}
                placeholder={t.donate.customAmountPlaceholder}
                aria-label={t.donate.customAmountPlaceholder}
                data-testid="tip-custom-amount-input"
                className="font-mono-tabular min-h-[38px] min-w-[120px] flex-1 rounded-xl border px-3 text-xs"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              />
            </div>

            {effectiveAmount > 0 && (
              <input
                type="text"
                maxLength={40}
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder={t.donate.notePlaceholder}
                aria-label={t.donate.noteLabel}
                className="min-h-[38px] w-full rounded-xl border px-3 text-xs"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              />
            )}

            {/* Locked immutable bank info box + 1-click copy */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              data-testid="locked-bank-details"
            >
              <div className="min-w-0">
                <p className="font-mono-tabular truncate font-bold">
                  {profile.bankShortName} · {profile.accountNumber}
                </p>
                <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                  {profile.accountHolder}
                  {effectiveAmount > 0 ? ` · ${formatVnd(effectiveAmount)}` : ''}
                </p>
              </div>
              <button
                type="button"
                data-testid="copy-bank-account-btn"
                onClick={() => void handleCopyAccount()}
                className="btn-studio btn-ghost !min-h-[36px] !px-3 !text-xs"
              >
                {copied ? (
                  <>
                    <Check size={14} weight="bold" style={{ color: 'var(--hivis)' }} aria-hidden="true" />
                    <span>{t.donate.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" />
                    <span>{t.donate.copyAccount}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Warm footnote + polite dismiss */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <p className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)' }}>
            <Heart size={14} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span>{t.donate.sincereFootnote}</span>
          </p>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              data-testid="dismiss-donate-btn"
              className="text-xs font-semibold underline-offset-4 hover:underline"
              style={{ color: 'var(--muted)' }}
            >
              {t.donate.dismissLater}
            </button>
          )}
        </div>
      </div>
    </motion.section>
  );
}
