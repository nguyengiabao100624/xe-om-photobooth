import fc from 'fast-check';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { POPULAR_VIET_BANKS } from '@/config/donateConfig';
import {
  buildVietQrPayload,
  computeCrc16CcittFalse,
  formatVnd,
  MAX_DONATE_VND,
  sanitizeNapasTransferNote,
  verifyVietQrPayload,
} from '@/core/donate/vietQr';

describe('Layer 4 (Domain 16): VietQR EMVCo Payload, CRC-16 & Hostile Input Edge Cases', () => {
  it('When computing CRC-16/CCITT-FALSE on standard test vector "123456789", then equals ISO standard 0x29B1', () => {
    expect(computeCrc16CcittFalse('123456789')).toBe('29B1');
  });

  it('When generating VietQR for every major Vietnamese bank with static & dynamic amounts, then TLV structure and CRC-16 validate 100% and ISO-18004 QR matrix renders cleanly', () => {
    for (const bank of POPULAR_VIET_BANKS) {
      for (const amount of [0, 10_000, 25_000, 50_000, 100_000, 500_000]) {
        const res = buildVietQrPayload({
          bankBin: bank.bin,
          accountNumber: '098765432100',
          amountVnd: amount,
          transferNote: 'Ủng hộ Haruki Studio — cà phê sữa đá!',
        });

        const check = verifyVietQrPayload(res.payload);
        expect(check.valid, `${bank.shortName} (${amount}): ${check.reason}`).toBe(true);
        expect(check.fields['01']).toBe(amount > 0 ? '12' : '11');
        expect(check.fields['53']).toBe('704');
        expect(check.fields['58']).toBe('VN');
        expect(check.fields['38']).toContain('A000000727');
        expect(check.fields['38']).toContain(bank.bin);
        expect(check.fields['38']).toContain('QRIBFTTA');

        // Confirm real ISO-18004 QR matrix encodes with Error Correction M cleanly
        const qr = QRCode.create(res.payload, { errorCorrectionLevel: 'M' });
        expect(qr.modules.size).toBeGreaterThanOrEqual(25);
        let darkCount = 0;
        for (let r = 0; r < qr.modules.size; r++) {
          for (let c = 0; c < qr.modules.size; c++) {
            if (qr.modules.get(r, c)) darkCount += 1;
          }
        }
        const total = qr.modules.size * qr.modules.size;
        expect(darkCount / total).toBeGreaterThan(0.25);
        expect(darkCount / total).toBeLessThan(0.75);
      }
    }
  });

  it('When fuzzing VietQR across 3,000 hostile amounts, XSS notes, Vietnamese diacritics, emojis & garbage BINs, then EVERY generated payload passes strict EMVCo + CRC-16 verification', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 30 }),
        fc.string({ minLength: 0, maxLength: 40 }),
        fc.oneof(
          fc.double({ min: -1e12, max: 1e15 }),
          fc.constant(Number.NaN),
          fc.constant(Number.POSITIVE_INFINITY),
          fc.constant(0),
        ),
        fc.oneof(
          fc.string({ minLength: 0, maxLength: 300 }),
          fc.constant('<script>alert(1)</script> Ủng hộ tác giả Đẹp Trai 👨‍👩‍👧‍👦'),
          fc.constant('đĐ ệ ử ẫ ắ ơ ư ỳ'),
        ),
        (bin, account, amount, note) => {
          const res = buildVietQrPayload({
            bankBin: bin,
            accountNumber: account,
            amountVnd: amount,
            transferNote: note,
          });
          expect(res.sanitizedAmountVnd).toBeGreaterThanOrEqual(0);
          expect(res.sanitizedAmountVnd).toBeLessThanOrEqual(MAX_DONATE_VND);
          expect(res.sanitizedNote.length).toBeLessThanOrEqual(50);
          expect(/^[A-Z0-9 .\-_]*$/.test(res.sanitizedNote)).toBe(true);
          expect(verifyVietQrPayload(res.payload).valid).toBe(true);
        },
      ),
      { numRuns: 3_000, seed: 20261216 },
    );

    expect(sanitizeNapasTransferNote('Ủng hộ Đẹp Trai <script>')).toBe('UNG HO DEP TRAI SCRIPT');
    expect(formatVnd(25000)).toContain('25');
    expect(formatVnd(-500)).toBe('0đ');
  });
});
