import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Coffee,
  Copy,
  GearSix,
  Heart,
  X,
} from '@phosphor-icons/react';
import {
  POPULAR_VIET_BANKS,
  TIP_PRESET_TIERS,
  type DonateBankProfile,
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
  const donateProfile = useBoothStore((s) => s.donateProfile);
  const updateDonateProfile = useBoothStore((s) => s.updateDonateProfile);
  const t = COPY[locale];

  const [selectedAmount, setSelectedAmount] = useState<number>(25_000);
  const [customAmountStr, setCustomAmountStr] = useState('');
  const [transferNote, setTransferNote] = useState(donateProfile.defaultTransferNote);
  const [copied, setCopied] = useState(false);
  const [editingHost, setEditingHost] = useState(false);
  const [hostDraft, setHostDraft] = useState<DonateBankProfile>(donateProfile);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setHostDraft(donateProfile);
  }, [donateProfile]);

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
        bankBin: donateProfile.bankBin,
        accountNumber: donateProfile.accountNumber,
        amountVnd: effectiveAmount,
        transferNote: transferNote || donateProfile.defaultTransferNote,
      }),
    [donateProfile, effectiveAmount, transferNote],
  );

  // Render crisp offline ISO-18004 QR code directly to Canvas (zero external API required!)
  useEffect(() => {
    const canvas = qrCanvasRef.current;
    if (!canvas || donateProfile.customQrImageUrl) return;
    void QRCode.toCanvas(canvas, vietQr.payload, {
      errorCorrectionLevel: 'M',
      width: 216,
      margin: 2,
      color: {
        dark: '#09090b',
        light: '#ffffff',
      },
    }).catch(() => {
      /* Ignore transient canvas sizing */
    });
  }, [vietQr.payload, donateProfile.customQrImageUrl]);

  const handleCopyAccount = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(donateProfile.accountNumber);
      } else {
        const ta = document.createElement('textarea');
        ta.value = donateProfile.accountNumber;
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

  const handleSaveHostProfile = async () => {
    const bankMatch = POPULAR_VIET_BANKS.find((b) => b.bin === hostDraft.bankBin);
    await updateDonateProfile({
      ...hostDraft,
      bankShortName: bankMatch?.shortName ?? hostDraft.bankShortName,
      bankFullName: bankMatch?.fullName ?? hostDraft.bankFullName,
    });
    setEditingHost(false);
  };

  return (
    <section
      data-testid="donate-qr-card"
      aria-label={t.donate.heading}
      className="rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--bg)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Sincere header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--surface-2)', color: 'var(--accent)' }}
          >
            <Coffee size={20} weight="fill" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold leading-snug sm:text-lg">
              {t.donate.heading}
            </h3>
            {!compact && (
              <p className="mt-1 text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--muted)' }}>
                {t.donate.sincereBody}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          data-testid="donate-host-config-btn"
          aria-label={t.donate.hostConfigBtn}
          onClick={() => setEditingHost(!editingHost)}
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          title={t.donate.hostConfigBtn}
        >
          <GearSix size={14} aria-hidden="true" />
          <span className="hidden sm:inline">{t.donate.hostConfigBtn}</span>
        </button>
      </div>

      {/* Host quick bank setup panel */}
      {editingHost && (
        <div
          className="mt-3 space-y-2.5 rounded-xl border p-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--hivis)' }}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">{t.donate.hostConfigTitle}</p>
            <button type="button" onClick={() => setEditingHost(false)} aria-label="Close">
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="text-xs">
              <span className="mb-1 block font-semibold">{t.donate.bankLabel}</span>
              <select
                value={hostDraft.bankBin}
                onChange={(e) => setHostDraft({ ...hostDraft, bankBin: e.target.value })}
                className="min-h-[38px] w-full rounded-lg border px-2.5 text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {POPULAR_VIET_BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.shortName} ({b.bin})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold">{t.donate.accountLabel}</span>
              <input
                type="text"
                value={hostDraft.accountNumber}
                onChange={(e) => setHostDraft({ ...hostDraft, accountNumber: e.target.value })}
                className="font-mono-tabular min-h-[38px] w-full rounded-lg border px-2.5 text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
            </label>
            <label className="text-xs sm:col-span-2">
              <span className="mb-1 block font-semibold">{t.donate.holderLabel}</span>
              <input
                type="text"
                value={hostDraft.accountHolder}
                onChange={(e) => setHostDraft({ ...hostDraft, accountHolder: e.target.value })}
                className="min-h-[38px] w-full rounded-lg border px-2.5 text-xs uppercase"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => void handleSaveHostProfile()}
            className="btn-studio btn-hivis w-full !min-h-[38px] !text-xs"
          >
            {t.donate.hostConfigSave}
          </button>
        </div>
      )}

      {/* Tip tiers + Live VietQR */}
      <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
        {/* Live QR code box */}
        <div className="flex flex-col items-center gap-2 sm:col-span-5">
          <div className="rounded-xl bg-white p-2.5">
            {donateProfile.customQrImageUrl ? (
              <img
                src={donateProfile.customQrImageUrl}
                alt="VietQR Bank Transfer"
                className="h-[196px] w-[196px] object-contain"
              />
            ) : (
              <canvas
                ref={qrCanvasRef}
                data-testid="vietqr-canvas"
                data-qr-payload={vietQr.payload}
                className="block h-[196px] w-[196px]"
              />
            )}
          </div>
          <p className="text-center text-[11px]" style={{ color: 'var(--muted)' }}>
            {t.donate.scanHint}
          </p>
        </div>

        {/* Amount selector & bank details */}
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
                  className="flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--hivis-soft)' : 'var(--surface)',
                    borderColor: active ? 'var(--hivis)' : 'var(--border)',
                  }}
                >
                  <span className="font-mono-tabular text-xs font-bold">
                    {locale === 'vi' ? tier.labelVi : tier.labelEn}
                  </span>
                  <span className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                    {locale === 'vi' ? tier.descVi : tier.descEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="tip-tier-0"
              onClick={() => {
                setCustomAmountStr('');
                setSelectedAmount(0);
              }}
              className="min-h-[38px] rounded-lg border px-2.5 text-xs font-semibold"
              style={{
                backgroundColor:
                  customAmountStr.trim() === '' && selectedAmount === 0
                    ? 'var(--primary)'
                    : 'var(--surface)',
                color:
                  customAmountStr.trim() === '' && selectedAmount === 0
                    ? 'var(--primary-ink)'
                    : 'var(--ink)',
                borderColor: 'var(--border)',
              }}
            >
              {t.donate.freeAmountOption}
            </button>

            <input
              type="text"
              inputMode="numeric"
              placeholder={t.donate.customAmountPlaceholder}
              value={customAmountStr}
              onChange={(e) => setCustomAmountStr(e.target.value)}
              data-testid="tip-custom-amount-input"
              className="font-mono-tabular min-h-[38px] rounded-lg border px-2.5 text-xs"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
          </div>

          <input
            type="text"
            maxLength={50}
            placeholder={t.donate.notePlaceholder}
            value={transferNote}
            onChange={(e) => setTransferNote(e.target.value)}
            className="min-h-[36px] w-full rounded-lg border px-2.5 text-xs"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          />

          {/* Account summary + 1-tap Copy STK */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              <p className="font-semibold">
                {donateProfile.bankShortName} · <span className="font-mono-tabular">{donateProfile.accountNumber}</span>
              </p>
              <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                {donateProfile.accountHolder}
                {effectiveAmount > 0 ? ` · ${formatVnd(effectiveAmount)}` : ''}
              </p>
            </div>
            <button
              type="button"
              data-testid="copy-bank-account-btn"
              onClick={() => void handleCopyAccount()}
              className="btn-studio btn-ghost !min-h-[34px] !px-2.5 !text-xs"
            >
              {copied ? <Check size={14} weight="bold" /> : <Copy size={14} />}
              <span>{copied ? t.donate.copied : t.donate.copyAccount}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Warm humble closing & respectful dismiss */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
        <p className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)' }}>
          <Heart size={14} weight="fill" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <span>{t.donate.sincereFootnote}</span>
        </p>
        {onDismiss && (
          <button
            type="button"
            data-testid="dismiss-donate-btn"
            onClick={onDismiss}
            className="text-xs font-semibold underline-offset-2 hover:underline"
            style={{ color: 'var(--muted)' }}
          >
            {t.donate.dismissLater}
          </button>
        )}
      </div>
    </section>
  );
}
