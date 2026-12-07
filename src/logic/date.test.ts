import { expect, test } from 'vitest'
import { formatDate, isDateStr, toDateStr } from './date'

test('toDateStr ローカル時刻', () => {
    expect(toDateStr(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});

test('isDateStr', () => {
    expect(isDateStr('2026-12-07')).toBe(true);
    expect(isDateStr('2026-02-30')).toBe(false);
    expect(isDateStr('2026-12')).toBe(false);
    expect(isDateStr('')).toBe(false);
});

test('formatDate', () => {
    expect(formatDate('2026-01-05')).toBe('2026/1/5');
});
