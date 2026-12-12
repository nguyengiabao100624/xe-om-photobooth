export interface DonateBankProfile {
  /** 6-digit Napas BIN code (970406 = Vikki Digital Bank) */
  readonly bankBin: string;
  readonly bankShortName: string;
  readonly bankFullName: string;
  readonly accountNumber: string;
  readonly accountHolder: string;
  readonly defaultTransferNote: string;
  /** Official cropped static Vikki Digital Bank VietQR image bundled locally in public/ */
  readonly officialQrImageUrl: string;
}

export interface VietBankOption {
  bin: string;
  shortName: string;
  fullName: string;
}

export const POPULAR_VIET_BANKS: readonly VietBankOption[] = [
  { bin: '970406', shortName: 'Vikki Digital Bank', fullName: 'Ngân hàng Số Vikki (Vikki Digital Bank)' },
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
 * Permanently locked official creator VietQR profile (immutable at runtime — visitors cannot alter it).
 */
export const LOCKED_DONATE_PROFILE: DonateBankProfile = Object.freeze({
  bankBin: '970406',
  bankShortName: 'Vikki Digital Bank',
  bankFullName: 'Ngân hàng Số Vikki (Vikki Digital Bank)',
  accountNumber: '200720040',
  accountHolder: 'DUONG DANG KHOA',
  defaultTransferNote: 'UNG HO XE OM PTB',
  officialQrImageUrl: './vietqr-vikki-duongdangkhoa.png',
});

export function getDefaultDonateProfile(): DonateBankProfile {
  return LOCKED_DONATE_PROFILE;
}
