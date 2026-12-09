import { expect, test } from 'vitest'
import { ApiError, GasApiRepository, gasLogin } from './GasApiRepository'
import { makeFakeGas } from '../test/gasFake'

const GID='AKfycbxTESTTESTTESTTESTTEST';

test('setupで合言葉はハッシュだけ残る', () => {
    const g=makeFakeGas('aikotoba-xyz');
    expect(g.props.get('NEW_PASSPHRASE')).toBeUndefined();
    expect([...g.props.values()].some(v => v.includes('aikotoba-xyz'))).toBe(false);
    expect(g.props.get('PASS_HASH')).toBeTruthy();
    for(const name of ['members', 'gift_entitlements', 'gift_redemptions', 'loans', 'settlements', 'photos']){
        expect(g.sheets.get(name)?.rows[0][0]).toBe('id');
    }
});

test('合言葉なしでsetupすると作ってログに出す', () => {
    const g=makeFakeGas();
    g.props.delete('PASS_HASH');
    ;(g.ctx.setup as () => void)();
    const log=g.logs.find(s => s.includes('合言葉を作った'))!;
    const pass=log.split('→ ')[1].split(' ')[0];
    expect(pass).toMatch(/^[a-z0-9]{5}-[a-z0-9]{5}$/);
});

test('合言葉ちがいはだめ', async () => {
    const g=makeFakeGas();
    await expect(gasLogin(GID, 'ちがう', g.fetchImpl)).rejects.toMatchObject({ code: 'wrong_pass' });
    await expect(gasLogin(GID, ' himitsu-123 ', g.fetchImpl)).resolves.toBeTruthy(); //前後の空白はok
});

test('トークンなし・でたらめはだめ', async () => {
    const g=makeFakeGas();
    let called=0;
    const repo=new GasApiRepository(GID, 'でたらめ', () => { called++; }, g.fetchImpl);
    await expect(repo.loadAll()).rejects.toMatchObject({ code: 'auth' });
    expect(called).toBe(1);
});

test('logoutAllで全端末だめになる', async () => {
    const g=makeFakeGas();
    const token=await gasLogin(GID, 'himitsu-123', g.fetchImpl);
    const repo=new GasApiRepository(GID, token, () => {}, g.fetchImpl);
    await repo.loadAll();
    ;(g.ctx.logoutAll as () => void)();
    await expect(repo.loadAll()).rejects.toBeInstanceOf(ApiError);
    //ログインしなおせばok
    const t2=await gasLogin(GID, 'himitsu-123', g.fetchImpl);
    expect(t2).not.toBe(token);
});

test('合言葉をかえると前のトークンも合言葉もだめ', async () => {
    const g=makeFakeGas();
    const token=await gasLogin(GID, 'himitsu-123', g.fetchImpl);
    g.props.set('NEW_PASSPHRASE', 'atarashii-456');
    ;(g.ctx.setup as () => void)();
    const repo=new GasApiRepository(GID, token, () => {}, g.fetchImpl);
    await expect(repo.loadAll()).rejects.toMatchObject({ code: 'auth' });
    await expect(gasLogin(GID, 'himitsu-123', g.fetchImpl)).rejects.toMatchObject({ code: 'wrong_pass' });
    await expect(gasLogin(GID, 'atarashii-456', g.fetchImpl)).resolves.toBeTruthy();
});

test('短すぎる合言葉はsetupでとめる', () => {
    const g=makeFakeGas();
    g.props.set('NEW_PASSPHRASE', '123');
    expect(() => (g.ctx.setup as () => void)()).toThrow();
});

test('まちがい10回で止まる', async () => {
    const g=makeFakeGas();
    for(let i=0;i<10;i++){
        await expect(gasLogin(GID, 'x', g.fetchImpl)).rejects.toMatchObject({ code: 'wrong_pass' });
    }
    await expect(gasLogin(GID, 'himitsu-123', g.fetchImpl)).rejects.toMatchObject({ code: 'locked' });
});

test('送るのはtext/plainだけ（プリフライトなし）', async () => {
    const g=makeFakeGas();
    await gasLogin(GID, 'himitsu-123', g.fetchImpl);
    expect(g.sent[0].headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
    expect(JSON.parse(g.sent[0].body)).toMatchObject({ action: 'login', auth: '' });
});

test('GASはsvg写真を受けとらない', async () => {
    const g=makeFakeGas();
    const token=await gasLogin(GID, 'himitsu-123', g.fetchImpl);
    const repo=new GasApiRepository(GID, token, () => {}, g.fetchImpl);
    const m={ id: crypto.randomUUID(), name: 'a', is_archived: false, created_at: '' };
    const m2={ id: crypto.randomUUID(), name: 'b', is_archived: false, created_at: '' };
    await repo.saveMember(m);
    await repo.saveMember(m2);
    const pid=crypto.randomUUID();
    const l={ id: crypto.randomUUID(), lender_id: m.id, borrower_id: m2.id, amount: 1, loan_date: '2026-12-01', memo: '', photo_id: pid, settlement_id: '', created_at: '' };
    await expect(repo.saveLoan(l, { id: pid, base64_data: 'data:image/svg+xml;base64,PHN2Zz4=', created_at: '' })).rejects.toMatchObject({ code: 'bad' });
});

test('しらないactionはbad', async () => {
    const g=makeFakeGas();
    const token=await gasLogin(GID, 'himitsu-123', g.fetchImpl);
    const repo=new GasApiRepository(GID, token, () => {}, g.fetchImpl);
    await expect(repo.call('dropAll')).rejects.toMatchObject({ code: 'bad' });
});

test('通信エラーはnetwork', async () => {
    const repo=new GasApiRepository(GID, 't', () => {}, async () => { throw new Error('offline'); });
    await expect(repo.loadAll()).rejects.toMatchObject({ code: 'network' });
});

test('日本語の合言葉もok', async () => {
    const g=makeFakeGas('ねこのしっぽ7');
    await expect(gasLogin(GID, 'ねこのしっぽ7', g.fetchImpl)).resolves.toBeTruthy();
    await expect(gasLogin(GID, 'ねこのしっぽ', g.fetchImpl)).rejects.toMatchObject({ code: 'wrong_pass' });
});
