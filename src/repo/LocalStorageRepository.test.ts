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

const PNG='data:image/png;base64,iVBORw0KGgo=';

test('写真つき貸し借り とりかえ・はずし・削除で古い写真が消える', async () => {
    const repo=new LocalStorageRepository(0);
    const data=await repo.loadAll();
    const l={ ...data.loans.find(a => a.settlement_id=='' && a.photo_id=='')! };

    const p1={ id: crypto.randomUUID(), base64_data: PNG, created_at: '' };
    await repo.saveLoan({ ...l, photo_id: p1.id }, p1);
    expect((await repo.getPhoto(p1.id))?.base64_data).toBe(PNG);

    //とりかえ
    const p2={ id: crypto.randomUUID(), base64_data: PNG, created_at: '' };
    await repo.saveLoan({ ...l, photo_id: p2.id }, p2);
    expect(await repo.getPhoto(p1.id)).toBeNull();
    expect(await repo.getPhoto(p2.id)).not.toBeNull();

    //写真なしで保存しなおしても消えない
    await repo.saveLoan({ ...l, photo_id: p2.id, memo: 'なおした' });
    expect(await repo.getPhoto(p2.id)).not.toBeNull();

    //はずす
    await repo.saveLoan({ ...l, photo_id: '' });
    expect(await repo.getPhoto(p2.id)).toBeNull();

    //削除
    const p3={ id: crypto.randomUUID(), base64_data: PNG, created_at: '' };
    await repo.saveLoan({ ...l, photo_id: p3.id }, p3);
    await repo.deleteLoan(l.id);
    expect(await repo.getPhoto(p3.id)).toBeNull();
});

test('idがずれてる写真・へんなデータははじく', async () => {
    const repo=new LocalStorageRepository(0);
    const data=await repo.loadAll();
    const l=data.loans.find(a => a.settlement_id=='')!;
    await expect(repo.saveLoan({ ...l, photo_id: 'aaa' }, { id: 'bbb', base64_data: PNG, created_at: '' })).rejects.toThrow();
    await expect(repo.saveLoan({ ...l, photo_id: 'ccc' }, { id: 'ccc', base64_data: 'data:text/html;base64,AAAA', created_at: '' })).rejects.toThrow();
    //失敗したら記録も変わらない
    const d2=await repo.loadAll();
    expect(d2.loans.find(a => a.id==l.id)?.photo_id).toBe(l.photo_id);
});

test('消化取り消しで写真も消える', async () => {
    const repo=new LocalStorageRepository(0);
    const data=await repo.loadAll();
    const e=data.entitlements.find(a => a.redemption_id=='')!;
    const p={ id: crypto.randomUUID(), base64_data: PNG, created_at: '' };
    const rid=crypto.randomUUID();
    await repo.redeemGifts([e.id], { id: rid, item_name: 'ほん', redeemed_date: '2026-12-07', memo: '', photo_id: p.id, created_at: '' }, p);
    expect(await repo.getPhoto(p.id)).not.toBeNull();
    await repo.cancelRedemption(rid);
    expect(await repo.getPhoto(p.id)).toBeNull();
});

test('デモ写真がある', async () => {
    const repo=new LocalStorageRepository(0);
    const data=await repo.loadAll();
    const r=data.redemptions.find(a => a.photo_id!='')!;
    expect((await repo.getPhoto(r.photo_id))?.base64_data.startsWith('data:image/svg+xml;base64,')).toBe(true);
});
