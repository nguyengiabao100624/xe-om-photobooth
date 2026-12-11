export interface DonateBankProfile {
  /** 6-digit Napas BIN code (e.g. 970422 MB Bank, 970436 Vietcombank, 970407 Techcombank, 970416 ACB) */
  bankBin: string;
  bankShortName: string;
  bankFullName: string;
  accountNumber: string;
  accountHolder: string;
  defaultTransferNote: string;
  /** Optional custom QR image URL (data URL or local asset) if host prefers uploading a static bank QR */
  customQrImageUrl?: string | null;
}

export interface VietBankOption {
  bin: string;
  shortName: string;
  fullName: string;
}

export const POPULAR_VIET_BANKS: readonly VietBankOption[] = [
  { bin: '970422', shortName: 'MB Bank', fullName: 'Ngân hàng TMCP Quân Đội (MB)' },
  { bin: '970436', shortName: 'Vietcombank', fullName: 'Ngân hàng TMCP Ngoại Thương (VCB)' },
  { bin: '970407', shortName: 'Techcombank', fullName: 'Ngân hàng TMCP Kỹ Thương (TCB)' },
  { bin: '970416', shortName: 'ACB', fullName: 'Ngân hàng TMCP Á Châu (ACB)' },
  { bin: '970423', shortName: 'TPBank', fullName: 'Ngân hàng TMCP Tiên Phong (TPBank)' },
  { bin: '970418', shortName: 'BIDV', fullName: 'Ngân hàng TMCP Đầu Tư & Phát Triển (BIDV)' },
  { bin: '970415', shortName: 'VietinBank', fullName: 'Ngân hàng TMCP Công Thương (VietinBank)' },
  { bin: '970432', shortName: 'VPBank', fullName: 'Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)' },
  { bin: '970403', shortName: 'Sacombank', fullName: 'Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)' },
  { bin: '970441', shortName: 'VIB', fullName: 'Ngân hàng TMCP Quốc Tế (VIB)' },
];

export interface TipPresetTier {
  id: string;
  amountVnd: number;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}

export const TIP_PRESET_TIERS: readonly TipPresetTier[] = [
  {
    id: 'tra-da',
    amountVnd: 10_000,
    labelVi: '10.000đ',
    labelEn: '10k VND',
    descVi: 'Ly trà đá mát lòng',
    descEn: 'Iced tea refresher',
  },
  {
    id: 'ca-phe',
    amountVnd: 25_000,
    labelVi: '25.000đ',
    labelEn: '25k VND',
    descVi: 'Cà phê sữa đá fix bug',
    descEn: 'Vietnamese iced coffee',
  },
  {
    id: 'to-pho',
    amountVnd: 50_000,
    labelVi: '50.000đ',
    labelEn: '50k VND',
    descVi: 'Tô phở đầy đặn',
    descEn: 'Warm bowl of Pho',
  },
  {
    id: 'tiep-lua',
    amountVnd: 100_000,
    labelVi: '100.000đ',
    labelEn: '100k VND',
    descVi: 'Tiếp lửa ra khung mới',
    descEn: 'Fuel next studio release',
  },
];

/**
 * Default creator donate profile (override easily via .env VITE_DONATE_* or in-app Host Setup).
 * Uses safe sample placeholder digits until the site owner puts their own real bank account.
 */
export function getDefaultDonateProfile(): DonateBankProfile {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return {
    bankBin: env.VITE_DONATE_BANK_BIN?.trim() || '970422',
    bankShortName: env.VITE_DONATE_BANK_SHORT?.trim() || 'MB Bank',
    bankFullName: env.VITE_DONATE_BANK_FULL?.trim() || 'Ngân hàng TMCP Quân Đội (MB)',
    accountNumber: env.VITE_DONATE_ACCOUNT_NUMBER?.trim() || '098765432100',
    accountHolder: env.VITE_DONATE_ACCOUNT_HOLDER?.trim() || 'NGUYEN GIA BAO',
    defaultTransferNote: env.VITE_DONATE_NOTE?.trim() || 'UNG HO KROMA BOOTH',
    customQrImageUrl: null,
  };
}
