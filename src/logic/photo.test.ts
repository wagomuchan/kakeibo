import { describe, expect, test } from 'vitest'
import { PHOTO_LIMIT, findSmallEnough, fitSize, isPhotoData } from './photo'

describe('findSmallEnough', () => {
    test('最初で入ればそれ', () => {
        const calls: string[]=[];
        const r=findSmallEnough((side, q) => { calls.push(side+':'+q); return 'x'.repeat(100); });
        expect(r?.length).toBe(100);
        expect(calls.length).toBe(1);
        expect(calls[0]).toBe('600:0.72');
    });

    test('画質→サイズの順に下げる', () => {
        //長辺と画質で大きさがきまるにせもの
        const fake=(side: number, q: number) => 'x'.repeat(Math.round(side*side*q*0.6));
        const r=findSmallEnough(fake);
        expect(r).not.toBeNull();
        expect(r!.length).toBeLessThanOrEqual(PHOTO_LIMIT);
        //600は0.25でも54000 480の0.25で入る
        expect(r!.length).toBe(Math.round(480*480*0.25*0.6));
    });

    test('ぜったい入らないとnull', () => {
        expect(findSmallEnough(() => 'x'.repeat(PHOTO_LIMIT+1))).toBeNull();
    });

    test('上限ちょうどはok', () => {
        expect(findSmallEnough(() => 'x'.repeat(PHOTO_LIMIT))?.length).toBe(PHOTO_LIMIT);
    });
});

describe('fitSize', () => {
    test('横長', () => {
        expect(fitSize(4000, 3000, 600)).toEqual([600, 450]);
    });
    test('縦長', () => {
        expect(fitSize(3000, 4000, 600)).toEqual([450, 600]);
    });
    test('小さいのはそのまま', () => {
        expect(fitSize(300, 200, 600)).toEqual([300, 200]);
    });
    test('ほそながくても0にならない', () => {
        expect(fitSize(10000, 5, 600)).toEqual([600, 1]);
    });
});

test('isPhotoData', () => {
    expect(isPhotoData('data:image/webp;base64,AAAA')).toBe(true);
    expect(isPhotoData('data:image/jpeg;base64,AA+/==')).toBe(true);
    expect(isPhotoData('data:text/html;base64,AAAA')).toBe(false);
    expect(isPhotoData('javascript:alert(1)')).toBe(false);
    expect(isPhotoData('data:image/webp;base64,'+'A'.repeat(PHOTO_LIMIT))).toBe(false);
});
