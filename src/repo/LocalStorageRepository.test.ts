import { beforeEach, expect, test } from 'vitest'
import { LocalStorageRepository } from './LocalStorageRepository'

//node用の簡単なlocalStorage
beforeEach(() => {
    const m=new Map<string, string>();
    globalThis.localStorage={
        getItem: (k: string) => m.has(k) ? m.get(k)! : null,
        setItem: (k: string, v: string) => { m.set(k, v); },
        removeItem: (k: string) => { m.delete(k); },
        clear: () => m.clear(),
        key: () => null,
        length: 0,
    } as Storage;
});

test('精算して取り消すと元にもどる', async () => {
    const repo=new LocalStorageRepository(0);
    const data=await repo.loadAll();
    const mishu=data.loans.filter(l => l.settlement_id=='');
    const ids=mishu.slice(0, 2).map(l => l.id);
    const sid=crypto.randomUUID();
    await repo.settleLoans(ids, { id: sid, payer_id: 'x', payee_id: 'y', net_amount: 300, settled_date: '2026-12-07', memo: '', created_at: '' });

    let d2=await repo.loadAll();
    expect(d2.loans.filter(l => l.settlement_id==sid).length).toBe(2);
    expect(d2.settlements.some(s => s.id==sid)).toBe(true);

    //二重精算はだめ
    await expect(repo.settleLoans(ids, { id: 'z', payer_id: 'x', payee_id: 'y', net_amount: 0, settled_date: '2026-12-07', memo: '', created_at: '' })).rejects.toThrow();

    await repo.cancelSettlement(sid);
    d2=await repo.loadAll();
    expect(d2.loans.filter(l => ids.includes(l.id)).every(l => l.settlement_id=='')).toBe(true);
    expect(d2.settlements.some(s => s.id==sid)).toBe(false);
});

test('合算消化して取り消す', async () => {
    const repo=new LocalStorageRepository(0);
    const data=await repo.loadAll();
    const es=data.entitlements.filter(e => e.redemption_id=='');
    const rid=crypto.randomUUID();
    await repo.redeemGifts([es[0].id, es[1].id], { id: rid, item_name: 'ゲーム', redeemed_date: '2026-12-07', memo: '', photo_id: '', created_at: '' });
    let d2=await repo.loadAll();
    expect(d2.entitlements.filter(e => e.redemption_id==rid).length).toBe(2);

    //消化済みは消せない
    await expect(repo.deleteEntitlement(es[0].id)).rejects.toThrow();

    await repo.cancelRedemption(rid);
    d2=await repo.loadAll();
    expect(d2.entitlements.filter(e => e.redemption_id==rid).length).toBe(0);
    expect(d2.redemptions.some(r => r.id==rid)).toBe(false);
});
