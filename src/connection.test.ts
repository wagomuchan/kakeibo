import { expect, test } from 'vitest'
import { applyGasParam } from './connection'
import { parseGasId } from './repo/GasApiRepository'

const ID='AKfycbx1234567890abcdefghijklmnopqrstuvwxyz_-ABC';

test('parseGasId', () => {
    expect(parseGasId(ID)).toBe(ID);
    expect(parseGasId('https://script.google.com/macros/s/'+ID+'/exec')).toBe(ID);
    expect(parseGasId(' '+ID+' ')).toBe(ID);
    expect(parseGasId('abc')).toBeNull();
    expect(parseGasId('https://evil.example.com/?x=<script>')).toBeNull();
});

test('?gas=なしはそのまま', () => {
    const c={ mode: 'demo' as const, gas_id: '', token: '' };
    expect(applyGasParam(c, '')).toBe(c);
});

test('はじめての?gas=', () => {
    expect(applyGasParam({ mode: '', gas_id: '', token: '' }, '?gas='+ID)).toEqual({ mode: 'gas', gas_id: ID, token: '' });
});

test('同じGASならログインはそのまま', () => {
    const c={ mode: 'gas' as const, gas_id: ID, token: 'tok' };
    expect(applyGasParam(c, '?gas='+ID)).toBe(c);
});

test('ちがうGASならトークンを捨てる', () => {
    expect(applyGasParam({ mode: 'gas', gas_id: ID, token: 'tok' }, '?gas='+ID+'X')).toEqual({ mode: 'gas', gas_id: ID+'X', token: '' });
});

test('デモ中でも?gas=で本番へ', () => {
    expect(applyGasParam({ mode: 'demo', gas_id: '', token: '' }, '?gas='+ID).mode).toBe('gas');
});

test('へんな?gas=は無視', () => {
    const c={ mode: 'demo' as const, gas_id: '', token: '' };
    expect(applyGasParam(c, '?gas=xx')).toBe(c);
});
