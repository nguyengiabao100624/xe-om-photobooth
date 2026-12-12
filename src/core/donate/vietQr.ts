/**
 * Pure EMVCo / Napas 247 VietQR Payload Generator (100% Offline, Spec-Compliant).
 * Implements Napas IBFT Account Transfer (`A000000727` + `QRIBFTTA`) with exact
 * TLV length encoding and CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF).
 */

export interface VietQrInput {
  /** 6-digit Napas bank BIN (e.g. '970422') */
  bankBin: string;
  /** Bank account number (digits/alphanumeric, max 19 chars per Napas spec) */
  accountNumber: string;
  /** Optional transfer amount in VND (integer in [0, 999_999_999]; 0 = dynamic user-entered) */
  amountVnd?: number;
  /** Optional transfer message (automatically stripped of diacritics & unsafe chars for Napas) */
  transferNote?: string;
}

export interface VietQrResult {
  payload: string;
  sanitizedBin: string;
  sanitizedAccount: string;
  sanitizedAmountVnd: number;
  sanitizedNote: string;
  crcHex: string;
}

export const MAX_DONATE_VND = 999_999_999;

/**
 * Formats an EMVCo TLV field: ID (2 chars) + Length (2 zero-padded decimal chars) + Value.
 */
export function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * Strips Vietnamese diacritics, emojis, control characters, and HTML/XSS symbols
 * so banking apps accept the transfer note cleanly (ASCII uppercase/digits/spaces, <= 50 chars).
 */
export function sanitizeNapasTransferNote(raw: string): string {
  if (typeof raw !== 'string') return '';
  const noDiacritics = raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const asciiOnly = noDiacritics
    .replace(/[^A-Za-z0-9 .\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  return asciiOnly.slice(0, 50);
}

export function sanitizeBankBin(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '').slice(0, 6);
  return digits.length === 6 ? digits : '970406';
}

export function sanitizeAccountNumber(raw: string): string {
  const cleaned = String(raw ?? '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 19);
  return cleaned.length > 0 ? cleaned : '0000000000';
}

export function sanitizeDonateAmount(raw: number | undefined): number {
  if (raw === undefined || !Number.isFinite(raw) || raw <= 0) return 0;
  const floored = Math.floor(raw);
  return Math.min(MAX_DONATE_VND, floored);
}

/**
 * CRC-16/CCITT-FALSE per EMVCo QR Code Specification:
 * Polynomial = 0x1021, Initial Value = 0xFFFF, No reflection, No final XOR.
 */
export function computeCrc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQrPayload(input: VietQrInput): VietQrResult {
  const sanitizedBin = sanitizeBankBin(input.bankBin);
  const sanitizedAccount = sanitizeAccountNumber(input.accountNumber);
  const sanitizedAmountVnd = sanitizeDonateAmount(input.amountVnd);
  const sanitizedNote = sanitizeNapasTransferNote(input.transferNote ?? '');

  // Field 38: Merchant Account Information (Napas 247 VietQR)
  const beneficiaryOrg = tlv('00', sanitizedBin) + tlv('01', sanitizedAccount);
  const merchantAccountInfo =
    tlv('00', 'A000000727') + tlv('01', beneficiaryOrg) + tlv('02', 'QRIBFTTA');

  const parts: string[] = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', sanitizedAmountVnd > 0 ? '12' : '11'), // 12 = Dynamic (fixed amount), 11 = Static
    tlv('38', merchantAccountInfo),
    tlv('53', '704'), // Currency: 704 = VND (ISO 4217)
  ];

  if (sanitizedAmountVnd > 0) {
    parts.push(tlv('54', String(sanitizedAmountVnd)));
  }

  parts.push(tlv('58', 'VN')); // Country Code

  if (sanitizedNote.length > 0) {
    const additionalData = tlv('08', sanitizedNote);
    parts.push(tlv('62', additionalData));
  }

  const payloadWithoutCrc = `${parts.join('')}6304`;
  const crcHex = computeCrc16CcittFalse(payloadWithoutCrc);
  const payload = `${payloadWithoutCrc}${crcHex}`;

  return {
    payload,
    sanitizedBin,
    sanitizedAccount,
    sanitizedAmountVnd,
    sanitizedNote,
    crcHex,
  };
}

/**
 * Independently verifies an EMVCo VietQR string's TLV structure and CRC-16 checksum.
 */
export function verifyVietQrPayload(payload: string): {
  valid: boolean;
  reason?: string;
  fields: Record<string, string>;
} {
  if (typeof payload !== 'string' || payload.length < 16) {
    return { valid: false, reason: 'Payload too short', fields: {} };
  }
  const fields: Record<string, string> = {};
  let idx = 0;
  while (idx < payload.length) {
    if (idx + 4 > payload.length) {
      return { valid: false, reason: `Truncated TLV header at ${idx}`, fields };
    }
    const id = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(lenStr)) {
      return { valid: false, reason: `Invalid TLV length '${lenStr}' for tag ${id}`, fields };
    }
    const len = Number(lenStr);
    const start = idx + 4;
    const end = start + len;
    if (end > payload.length) {
      return { valid: false, reason: `TLV value overflows payload for tag ${id}`, fields };
    }
    fields[id] = payload.slice(start, end);
    idx = end;
  }

  if (fields['00'] !== '01' || fields['53'] !== '704' || fields['58'] !== 'VN') {
    return { valid: false, reason: 'Missing mandatory VietQR header/currency/country tags', fields };
  }
  if (!fields['63'] || fields['63'].length !== 4) {
    return { valid: false, reason: 'Missing 4-char CRC tag 63', fields };
  }
  const expectedCrc = computeCrc16CcittFalse(payload.slice(0, -4));
  if (fields['63'] !== expectedCrc) {
    return {
      valid: false,
      reason: `CRC mismatch: got ${fields['63']}, expected ${expectedCrc}`,
      fields,
    };
  }
  return { valid: true, fields };
}

export function formatVnd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '0đ';
  return `${Math.floor(amount).toLocaleString('vi-VN')}đ`;
}
