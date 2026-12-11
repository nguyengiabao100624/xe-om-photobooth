import { clamp } from '@/core/layouts/layoutSolver';
import type {
  CheckInLogEntry,
  CheckInMeta,
  CheckInStampStyle,
  CheckInStatusId,
  Locale,
} from '@/core/types';

export interface CheckInStatusSpec {
  id: CheckInStatusId;
  code: string;
  labelVi: string;
  labelEn: string;
  stampTextVi: string;
  stampTextEn: string;
  taglineVi: string;
  taglineEn: string;
  accentHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  category: 'work' | 'life' | 'custom';
}

export const CHECKIN_STATUS_CATALOG: Record<CheckInStatusId, CheckInStatusSpec> = {
  'clock-in': {
    id: 'clock-in',
    code: 'IN',
    labelVi: 'Vô làm',
    labelEn: 'Clock In',
    stampTextVi: 'ĐÃ VÔ LÀM',
    stampTextEn: 'CLOCKED IN',
    taglineVi: 'Khởi động ca · Đúng giờ 100%',
    taglineEn: 'Shift Started · On Time',
    accentHex: '#2563eb',
    badgeBgHex: '#1d4ed8',
    badgeTextHex: '#ffffff',
    category: 'work',
  },
  working: {
    id: 'working',
    code: 'WORK',
    labelVi: 'Đang làm',
    labelEn: 'On Duty',
    stampTextVi: 'ĐANG CÀY VIỆC',
    stampTextEn: 'ON DUTY',
    taglineVi: 'Tập trung cao độ · Đừng làm phiền',
    taglineEn: 'Deep Work · In Progress',
    accentHex: '#0284c7',
    badgeBgHex: '#0369a1',
    badgeTextHex: '#ffffff',
    category: 'work',
  },
  break: {
    id: 'break',
    code: 'CAFE',
    labelVi: 'Nghỉ trưa / Cà phê',
    labelEn: 'Coffee Break',
    stampTextVi: 'SẠC PIN GIỮA CA',
    stampTextEn: 'BREAK TIME',
    taglineVi: 'Cà phê cứu rỗi · Nạp năng lượng',
    taglineEn: 'Caffeine Refuel · Recharge',
    accentHex: '#b45309',
    badgeBgHex: '#92400e',
    badgeTextHex: '#ffffff',
    category: 'work',
  },
  'clock-out': {
    id: 'clock-out',
    code: 'OUT',
    labelVi: 'Tan ca',
    labelEn: 'Clock Out',
    stampTextVi: 'ĐÃ TAN CA!',
    stampTextEn: 'OFF DUTY!',
    taglineVi: 'Hoàn thành nhiệm vụ · Tự do muôn năm',
    taglineEn: 'Shift Complete · Freedom Unlocked',
    accentHex: '#dc2626',
    badgeBgHex: '#b91c1c',
    badgeTextHex: '#ffffff',
    category: 'work',
  },
  'on-ride': {
    id: 'on-ride',
    code: 'RIDE',
    labelVi: 'Đang trên xe ôm',
    labelEn: 'On the Ride',
    stampTextVi: 'ĐANG TRÊN CUỐC XE',
    stampTextEn: 'ON THE RIDE',
    taglineVi: 'Sau lưng anh tài 5★ · Kẹt xe vẫn phải đẹp',
    taglineEn: 'Backseat 5★ Ride · Street Photobooth',
    accentHex: '#16a34a',
    badgeBgHex: '#166534',
    badgeTextHex: '#ffffff',
    category: 'life',
  },
  arrived: {
    id: 'arrived',
    code: 'DROP',
    labelVi: 'Tới nơi rồi',
    labelEn: 'Arrived Safe',
    stampTextVi: 'HẠ CÁNH AN TOÀN 5★',
    stampTextEn: 'ARRIVED 5★',
    taglineVi: 'Đã tới điểm đến · Cảm ơn anh tài xế!',
    taglineEn: 'Dropped Off Safely · 5-Star Driver',
    accentHex: '#0891b2',
    badgeBgHex: '#0e7490',
    badgeTextHex: '#ffffff',
    category: 'life',
  },
  'going-out': {
    id: 'going-out',
    code: 'PLAY',
    labelVi: 'Đi chơi',
    labelEn: 'Going Out',
    stampTextVi: 'LÊN ĐỒ ĐI CHƠI',
    stampTextEn: 'OUT & ABOUT',
    taglineVi: 'Bật chế độ vui chơi · Không nhận việc',
    taglineEn: 'Hangout Mode · Do Not Disturb',
    accentHex: '#7c3aed',
    badgeBgHex: '#6d28d9',
    badgeTextHex: '#ffffff',
    category: 'life',
  },
  'home-safe': {
    id: 'home-safe',
    code: 'HOME',
    labelVi: 'Đi chơi về',
    labelEn: 'Home Safe',
    stampTextVi: 'VỀ NHÀ AN TOÀN',
    stampTextEn: 'HOME SAFE',
    taglineVi: 'Chốt sổ hôm nay · Pin xã hội đã cạn',
    taglineEn: 'Back Home Safely · Day Wrapped',
    accentHex: '#059669',
    badgeBgHex: '#047857',
    badgeTextHex: '#ffffff',
    category: 'life',
  },
  overtime: {
    id: 'overtime',
    code: 'OT',
    labelVi: 'Tăng ca (OT)',
    labelEn: 'Overtime',
    stampTextVi: 'CHIẾN THẦN OT',
    stampTextEn: 'OVERTIME',
    taglineVi: 'Cày đêm bền bỉ · Nhớ uống nước',
    taglineEn: 'Late Shift Warrior · Stay Hydrated',
    accentHex: '#ea580c',
    badgeBgHex: '#c2410c',
    badgeTextHex: '#ffffff',
    category: 'work',
  },
  'day-off': {
    id: 'day-off',
    code: 'OFF',
    labelVi: 'Nghỉ phép / Cuối tuần',
    labelEn: 'Day Off',
    stampTextVi: 'NGÀY NGHỈ XẢ HƠI',
    stampTextEn: 'DAY OFF',
    taglineVi: 'Không báo thức · Không deadline',
    taglineEn: 'No Alarms · Pure Recharge',
    accentHex: '#0d9488',
    badgeBgHex: '#0f766e',
    badgeTextHex: '#ffffff',
    category: 'life',
  },
  custom: {
    id: 'custom',
    code: 'TAG',
    labelVi: 'Tự tạo nhãn',
    labelEn: 'Custom Tag',
    stampTextVi: 'CHẤM CÔNG',
    stampTextEn: 'CHECK-IN',
    taglineVi: 'Trạng thái cá nhân hóa',
    taglineEn: 'Custom Life Stamp',
    accentHex: '#db2777',
    badgeBgHex: '#be185d',
    badgeTextHex: '#ffffff',
    category: 'custom',
  },
};

export const ALL_CHECKIN_STATUS_IDS: CheckInStatusId[] = [
  'clock-in',
  'working',
  'break',
  'clock-out',
  'on-ride',
  'arrived',
  'going-out',
  'home-safe',
  'overtime',
  'day-off',
  'custom',
];

export const ALL_STAMP_STYLES: CheckInStampStyle[] = [
  'ink-stamp',
  'id-badge',
  'thermal-receipt',
  'minimal-pill',
];

export const DEFAULT_CHECKIN: CheckInMeta = {
  enabled: false,
  status: 'clock-in',
  customLabel: '',
  stampStyle: 'ink-stamp',
  personName: '',
  locationTag: '',
  note: '',
  energyPct: 85,
  showTimeSeconds: true,
  showBarcode: true,
  shiftCode: 'KR-01',
};

function cleanSingleLine(raw: string, maxCodePoints: number): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim();
  return Array.from(cleaned).slice(0, maxCodePoints).join('');
}

export function sanitizeCheckInMeta(meta: CheckInMeta): CheckInMeta {
  const safeStatus: CheckInStatusId = ALL_CHECKIN_STATUS_IDS.includes(meta.status)
    ? meta.status
    : 'clock-in';
  const safeStyle: CheckInStampStyle = ALL_STAMP_STYLES.includes(meta.stampStyle)
    ? meta.stampStyle
    : 'ink-stamp';

  return {
    enabled: Boolean(meta.enabled),
    status: safeStatus,
    customLabel: cleanSingleLine(meta.customLabel, 32),
    stampStyle: safeStyle,
    personName: cleanSingleLine(meta.personName, 36),
    locationTag: cleanSingleLine(meta.locationTag, 44),
    note: cleanSingleLine(meta.note, 64),
    energyPct: Math.round(clamp(Number.isFinite(meta.energyPct) ? meta.energyPct : 85, 0, 100)),
    showTimeSeconds: Boolean(meta.showTimeSeconds),
    showBarcode: Boolean(meta.showBarcode),
    shiftCode: cleanSingleLine(meta.shiftCode || 'KR-01', 16) || 'KR-01',
  };
}

export function resolveCheckInDisplayLabel(meta: CheckInMeta, locale: Locale): string {
  const spec = CHECKIN_STATUS_CATALOG[meta.status];
  if (meta.status === 'custom' && meta.customLabel.trim().length > 0) {
    return meta.customLabel.trim();
  }
  return locale === 'vi' ? spec.labelVi : spec.labelEn;
}

export function resolveCheckInStampHeadline(meta: CheckInMeta, locale: Locale): string {
  const spec = CHECKIN_STATUS_CATALOG[meta.status];
  if (meta.status === 'custom' && meta.customLabel.trim().length > 0) {
    return meta.customLabel.trim().toUpperCase();
  }
  return locale === 'vi' ? spec.stampTextVi : spec.stampTextEn;
}

export function toLocalDayKey(timestampMs: number): string {
  const safeTs = Number.isFinite(timestampMs) && timestampMs > 0 ? timestampMs : Date.now();
  const d = new Date(safeTs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatCheckInClock(timestampMs: number, showSeconds = true): string {
  const safeTs = Number.isFinite(timestampMs) && timestampMs > 0 ? timestampMs : Date.now();
  const d = new Date(safeTs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return showSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

export interface ShiftDurationSummary {
  /** Total valid work minutes paired between clock-in and clock-out/overtime (never negative!) */
  workMinutes: number | null;
  /** Total valid hangout minutes paired between going-out and home-safe (never negative!) */
  hangoutMinutes: number | null;
  /** Number of consecutive unique days with at least 1 check-in entry */
  streakDays: number;
  /** Entries sorted chronologically ascending */
  sortedEntries: CheckInLogEntry[];
}

/** Max plausible single continuous shift/hangout pairing window (24 hours) */
const MAX_PAIR_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Pure chronological shift & hangout duration + streak calculator.
 * Handles EVERY time-card edge case safely:
 * - Overnight shifts crossing midnight (e.g. 22:30 -> 06:15 next day)
 * - Out-of-order clock-out without prior clock-in (returns null instead of negative!)
 * - Duplicate clock-ins or clock-outs in the same day (pairs latest open start to next end)
 * - Clock skew / negative timestamps / NaN timestamps (sanitized, never NaN or negative!)
 */
export function summarizeCheckInHistory(entries: readonly CheckInLogEntry[]): ShiftDurationSummary {
  const valid = entries
    .filter((e) => Number.isFinite(e.timestamp) && e.timestamp > 0)
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp);

  let openWorkStart: number | null = null;
  let totalWorkMs = 0;
  let hasWorkPair = false;

  let openHangoutStart: number | null = null;
  let totalHangoutMs = 0;
  let hasHangoutPair = false;

  for (const entry of valid) {
    if (entry.status === 'clock-in') {
      openWorkStart = entry.timestamp;
    } else if (entry.status === 'clock-out') {
      if (openWorkStart !== null) {
        const diff = entry.timestamp - openWorkStart;
        if (diff >= 0 && diff <= MAX_PAIR_WINDOW_MS) {
          totalWorkMs += diff;
          hasWorkPair = true;
        }
        openWorkStart = null;
      }
    } else if (entry.status === 'going-out') {
      openHangoutStart = entry.timestamp;
    } else if (entry.status === 'home-safe') {
      if (openHangoutStart !== null) {
        const diff = entry.timestamp - openHangoutStart;
        if (diff >= 0 && diff <= MAX_PAIR_WINDOW_MS) {
          totalHangoutMs += diff;
          hasHangoutPair = true;
        }
        openHangoutStart = null;
      }
    }
  }

  // Compute unique-day streak from the latest day backwards
  const uniqueDays = Array.from(new Set(valid.map((e) => toLocalDayKey(e.timestamp)))).sort();
  let streakDays = 0;
  if (uniqueDays.length > 0) {
    streakDays = 1;
    for (let i = uniqueDays.length - 1; i > 0; i--) {
      const curr = parseDayKeyUtc(uniqueDays[i]!);
      const prev = parseDayKeyUtc(uniqueDays[i - 1]!);
      const dayDiff = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
      if (dayDiff === 1) {
        streakDays += 1;
      } else {
        break;
      }
    }
  }

  return {
    workMinutes: hasWorkPair ? Math.max(0, Math.round(totalWorkMs / 60_000)) : null,
    hangoutMinutes: hasHangoutPair ? Math.max(0, Math.round(totalHangoutMs / 60_000)) : null,
    streakDays,
    sortedEntries: valid,
  };
}

function parseDayKeyUtc(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return Date.UTC(y || 1970, (m || 1) - 1, d || 1);
}

export function formatDurationCompact(minutes: number | null, locale: Locale): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) {
    return locale === 'vi' ? 'Chưa ghép cặp' : 'Not paired';
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return locale === 'vi' ? `${m} phút` : `${m}m`;
  if (m === 0) return locale === 'vi' ? `${h} giờ` : `${h}h`;
  return locale === 'vi' ? `${h}g ${m}p` : `${h}h ${m}m`;
}

/**
 * Generates deterministic vector barcode bar widths (1..3 units) from any shift string.
 * Used for 300-DPI crisp thermal receipt & timecard rendering without external font dependencies.
 */
export function generateBarcodeBars(payload: string, barCount = 44): number[] {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const bars: number[] = [];
  for (let i = 0; i < barCount; i++) {
    // Guard bars on both ends
    if (i === 0 || i === 2 || i === barCount - 1 || i === barCount - 3) {
      bars.push(2);
      continue;
    }
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    bars.push(1 + (hash % 3));
  }
  return bars;
}
