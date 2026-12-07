import { describe, expect, test } from 'vitest'
import { calcNet, getPair, isValidAmount, pairKey } from './loan'
import type { Loan } from '../types'

function makeLoan(lender_id: string, borrower_id: string, amount: number): Loan
{
    return { id: crypto.randomUUID(), lender_id, borrower_id, amount, loan_date: '2026-12-01', memo: '', photo_id: '', settlement_id: '', created_at: '' };
}

describe('calcNet', () => {
    test('1件だけ', () => {
        expect(calcNet([makeLoan('mama', 'taro', 500)])).toEqual({ payer_id: 'taro', payee_id: 'mama', amount: 500 });
    });
    test('同じ向きは足す', () => {
        expect(calcNet([makeLoan('mama', 'taro', 500), makeLoan('mama', 'taro', 300)])).toEqual({ payer_id: 'taro', payee_id: 'mama', amount: 800 });
    });
    test('逆向きは引く', () => {
        expect(calcNet([makeLoan('mama', 'taro', 500), makeLoan('taro', 'mama', 1200)])).toEqual({ payer_id: 'mama', payee_id: 'taro', amount: 700 });
    });
    test('0円相殺', () => {
        const r=calcNet([makeLoan('mama', 'taro', 500), makeLoan('taro', 'mama', 200), makeLoan('taro', 'mama', 300)]);
        expect(r?.amount).toBe(0);
    });
    test('ペアまざりはnull', () => {
        expect(calcNet([makeLoan('mama', 'taro', 500), makeLoan('mama', 'hana', 100)])).toBeNull();
    });
    test('空はnull', () => {
        expect(calcNet([])).toBeNull();
    });
    test('でかい金額', () => {
        expect(calcNet([makeLoan('papa', 'mama', 1000000), makeLoan('mama', 'papa', 1)])?.amount).toBe(999999);
    });
});

test('getPair 逆向きも同じペア', () => {
    expect(getPair([makeLoan('a', 'b', 1), makeLoan('b', 'a', 1)])).toEqual(['a', 'b']);
});

test('pairKey 順番関係なし', () => {
    expect(pairKey('a', 'b')).toBe(pairKey('b', 'a'));
});

test('isValidAmount', () => {
    expect(isValidAmount(100)).toBe(true);
    expect(isValidAmount(0)).toBe(false);
    expect(isValidAmount(-5)).toBe(false);
    expect(isValidAmount(1.5)).toBe(false);
    expect(isValidAmount(NaN)).toBe(false);
});
