import { describe, expect, test } from 'vitest'
import { canRedeemTogether, getGiftStatus, isMaegari, joinGivers, sortEntitlements, splitGivers } from './gift'
import type { GiftEntitlement } from '../types'

function makeEnt(id: string, target_date: string, redemption_id='', recipient_id='kid'): GiftEntitlement
{
    return { id, recipient_id, giver_id: '', title: id, target_date, redemption_id, created_at: '' };
}

describe('getGiftStatus', () => {
    test('過ぎてたら未消化', () => {
        expect(getGiftStatus(makeEnt('a', '2026-12-01'), '2026-12-07')).toBe('mishoka');
    });
    test('当日も未消化', () => {
        expect(getGiftStatus(makeEnt('a', '2026-12-07'), '2026-12-07')).toBe('mishoka');
    });
    test('まだなら未来', () => {
        expect(getGiftStatus(makeEnt('a', '2026-12-25'), '2026-12-07')).toBe('mirai');
    });
    test('消化済み', () => {
        expect(getGiftStatus(makeEnt('a', '2026-12-25', 'r1'), '2026-12-07')).toBe('shokazumi');
        expect(getGiftStatus(makeEnt('a', '2020-01-01', 'r1'), '2026-12-07')).toBe('shokazumi');
    });
    test('年またぎ', () => {
        expect(getGiftStatus(makeEnt('a', '2027-01-01'), '2026-12-31')).toBe('mirai');
    });
});

describe('isMaegari', () => {
    test('前なら前借り', () => {
        expect(isMaegari('2026-12-25', '2026-12-24')).toBe(true);
    });
    test('当日はちがう', () => {
        expect(isMaegari('2026-12-25', '2026-12-25')).toBe(false);
    });
    test('後もちがう', () => {
        expect(isMaegari('2026-12-25', '2027-01-03')).toBe(false);
    });
    test('年をまたいで前', () => {
        expect(isMaegari('2027-03-01', '2026-12-31')).toBe(true);
    });
});

describe('canRedeemTogether', () => {
    test('同じ人なら合算ok', () => {
        expect(canRedeemTogether([makeEnt('a', '2026-12-25'), makeEnt('b', '2027-05-01')])).toBe(true);
    });
    test('ちがう人はだめ', () => {
        expect(canRedeemTogether([makeEnt('a', '2026-12-25'), makeEnt('b', '2027-05-01', '', 'other')])).toBe(false);
    });
    test('消化済みまざりはだめ', () => {
        expect(canRedeemTogether([makeEnt('a', '2026-12-25'), makeEnt('b', '2027-05-01', 'r1')])).toBe(false);
    });
    test('空はだめ', () => {
        expect(canRedeemTogether([])).toBe(false);
    });
});

test('sortEntitlements', () => {
    const es=[
        makeEnt('done', '2026-01-01', 'r1'),
        makeEnt('future2', '2027-06-01'),
        makeEnt('late2', '2026-11-01'),
        makeEnt('future1', '2027-01-01'),
        makeEnt('late1', '2026-05-01'),
    ];
    expect(sortEntitlements(es, '2026-12-07').map(e => e.id)).toEqual(['late1', 'late2', 'future1', 'future2', 'done']);
});

test('splitGivers', () => {
    expect(splitGivers('')).toEqual([]);
    expect(splitGivers('a')).toEqual(['a']);
    expect(splitGivers('a,b')).toEqual(['a', 'b']);
});

test('joinGivers かぶりともらう人はぬく', () => {
    expect(joinGivers(['papa', 'mama', 'papa', 'kid'], 'kid')).toBe('papa,mama');
    expect(joinGivers(['kid'], 'kid')).toBe('');
    expect(joinGivers([], 'kid')).toBe('');
});
