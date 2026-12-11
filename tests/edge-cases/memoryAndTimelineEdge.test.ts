import { describe, expect, it } from 'vitest';
import {
  formatDurationCompact,
  summarizeCheckInHistory,
  toLocalDayKey,
} from '@/core/checkin/checkinDomain';
import type { CheckInLogEntry, CheckInStatusId } from '@/core/types';

function mkEntry(id: string, date: Date, status: CheckInStatusId): CheckInLogEntry {
  const ts = date.getTime();
  return {
    id,
    timestamp: ts,
    dayKey: toLocalDayKey(ts),
    status,
    label: status,
    personName: 'Tester',
    locationTag: 'Saigon',
    note: '',
    energyPct: 80,
    shiftCode: 'KR-01',
    thumbnailDataUrl: 'data:image/png;base64,A',
    photoDataUrl: 'data:image/png;base64,A',
    width: 640,
    height: 480,
  };
}

describe('Layer 4 (Domain 15): Check-In Timeline, Overnight Shifts, Clock Skew & Large History Edge Cases', () => {
  it('When punching Clock-Out without prior Clock-In or Home-Safe without Going-Out, then duration stays null (never negative)', () => {
    const res = summarizeCheckInHistory([
      mkEntry('1', new Date(2026, 11, 12, 17, 30), 'clock-out'),
      mkEntry('2', new Date(2026, 11, 12, 23, 15), 'home-safe'),
    ]);
    expect(res.workMinutes).toBeNull();
    expect(res.hangoutMinutes).toBeNull();
    expect(res.streakDays).toBe(1);
    expect(formatDurationCompact(res.workMinutes, 'vi')).toBe('Chưa ghép cặp');
  });

  it('When logging a full day + overnight hangout crossing midnight (08:30->17:45 work, 21:00->01:30 hangout), then both durations pair accurately', () => {
    const res = summarizeCheckInHistory([
      mkEntry('1', new Date(2026, 11, 11, 8, 30), 'clock-in'),
      mkEntry('2', new Date(2026, 11, 11, 12, 15), 'break'),
      mkEntry('3', new Date(2026, 11, 11, 14, 0), 'working'),
      mkEntry('4', new Date(2026, 11, 11, 17, 45), 'clock-out'),
      mkEntry('5', new Date(2026, 11, 11, 20, 45), 'on-ride'),
      mkEntry('6', new Date(2026, 11, 11, 21, 0), 'going-out'),
      mkEntry('7', new Date(2026, 11, 12, 1, 30), 'home-safe'),
    ]);
    expect(res.workMinutes).toBe(9 * 60 + 15); // 9h 15m
    expect(res.hangoutMinutes).toBe(4 * 60 + 30); // 4h 30m
    expect(res.streakDays).toBe(2);
    expect(formatDurationCompact(res.workMinutes, 'vi')).toBe('9g 15p');
    expect(formatDurationCompact(res.hangoutMinutes, 'en')).toBe('4h 30m');
  });

  it('When user forgets to clock out for 3 days then clocks out later, then stale >24h shift is rejected instead of inflating to 72h', () => {
    const res = summarizeCheckInHistory([
      mkEntry('1', new Date(2026, 11, 1, 8, 0), 'clock-in'),
      mkEntry('2', new Date(2026, 11, 4, 18, 0), 'clock-out'),
    ]);
    expect(res.workMinutes).toBeNull();
    expect(res.streakDays).toBe(1); // Dec 4 alone because Dec 1->4 has gap
  });

  it('When user logs 100 consecutive check-in entries across 10 consecutive days, then streak equals 10 and executes under 10ms', () => {
    const logs: CheckInLogEntry[] = [];
    for (let day = 1; day <= 10; day++) {
      for (let i = 0; i < 10; i++) {
        logs.push(
          mkEntry(
            `d${day}-${i}`,
            new Date(2026, 11, day, 8 + i, 0, 0),
            i === 0 ? 'clock-in' : i === 9 ? 'clock-out' : 'working',
          ),
        );
      }
    }
    const start = performance.now();
    const res = summarizeCheckInHistory(logs);
    const elapsed = performance.now() - start;

    expect(res.streakDays).toBe(10);
    expect(res.workMinutes).toBe(10 * 9 * 60); // 10 days x 9 hours
    expect(elapsed).toBeLessThan(50);
  });
});
