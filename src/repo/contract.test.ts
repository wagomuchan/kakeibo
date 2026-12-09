//デモとGAS 同じふるまいになってるか
import { beforeEach, describe, expect, test } from 'vitest'
import type { Repository } from './Repository'
import type { GiftEntitlement, Loan, Member, Settlement } from '../types'
import { LocalStorageRepository } from './LocalStorageRepository'
import { GasApiRepository, gasLogin } from './GasApiRepository'
import { makeFakeGas } from '../test/gasFake'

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

async function makeLocal(): Promise<Repository>
{
    const r=new LocalStorageRepository(0);
    r.write({ members: [], entitlements: [], redemptions: [], loans: [], settlements: [] });
    r.writePhotos({});
    return r;
}

async function makeGas(): Promise<Repository>
{
    const g=makeFakeGas();
    const token=await gasLogin('AKfycbxTESTTESTTESTTESTTEST', 'himitsu-123', g.fetchImpl);
    return new GasApiRepository('AKfycbxTESTTESTTESTTESTTEST', token, () => {}, g.fetchImpl);
}

const id=() => crypto.randomUUID();
const PNG='data:image/png;base64,iVBORw0KGgo=';

function mem(name: string): Member
{
    return { id: id(), name, is_archived: false, created_at: '' };
}

function ent(recipient_id: string, title: string, target_date='2026-12-25'): GiftEntitlement
{
    return { id: id(), recipient_id, giver_id: '', title, target_date, redemption_id: '', created_at: '' };
}

function loan(lender_id: string, borrower_id: string, amount: number, memo=''): Loan
{
    return { id: id(), lender_id, borrower_id, amount, loan_date: '2026-12-01', memo, photo_id: '', settlement_id: '', created_at: '' };
}

function settle(): Settlement
{
    //わざとでたらめな金額 サーバーが計算しなおすはず
    return { id: id(), payer_id: 'x', payee_id: 'y', net_amount: 999999, settled_date: '2026-12-07', memo: '', created_at: '' };
}

describe.each([
    ['デモ(localStorage)', makeLocal],
    ['GAS', makeGas],
])('%s', (_name, make) => {
    let repo: Repository;
    let mama: Member, taro: Member, hana: Member;

    beforeEach(async () => {
        repo=await make();
        mama=mem('ママ'); taro=mem('たろう'); hana=mem('はな');
        await repo.saveMember(mama);
        await repo.saveMember(taro);
        await repo.saveMember(hana);
    });

    test('メンバー 名前変更・アーカイブ・同じ名前はだめ', async () => {
        await repo.saveMember({ ...taro, name: 'タロウ' });
        await repo.saveMember({ ...hana, is_archived: true });
        const d=await repo.loadAll();
        expect(d.members.find(m => m.id==taro.id)?.name).toBe('タロウ');
        expect(d.members.find(m => m.id==hana.id)?.is_archived).toBe(true);
        expect(d.members.find(m => m.id==mama.id)?.is_archived).toBe(false);
        await expect(repo.saveMember(mem('ママ'))).rejects.toThrow();
    });

    test('プレゼント 贈る人は何人でも', async () => {
        const e={ ...ent(taro.id, '誕生日'), giver_id: mama.id+','+hana.id+','+mama.id+','+taro.id };
        await repo.saveEntitlement(e);
        let d=await repo.loadAll();
        expect(d.entitlements[0].giver_id).toBe(mama.id+','+hana.id); //かぶりともらう人はぬける
        await repo.saveEntitlement({ ...e, giver_id: '' });
        d=await repo.loadAll();
        expect(d.entitlements[0].giver_id).toBe('');
        //いない人がまざってたらだめ
        await expect(repo.saveEntitlement({ ...e, giver_id: mama.id+','+id() })).rejects.toThrow();
    });

    test('プレゼント 合算消化と取り消し', async () => {
        const e1=ent(taro.id, '誕生日', '2026-10-01');
        const e2=ent(taro.id, 'クリスマス');
        const e3=ent(hana.id, 'クリスマス');
        for(const e of [e1, e2, e3]){
            await repo.saveEntitlement(e);
        }
        const rid=id();
        const red={ id: rid, item_name: '自転車', redeemed_date: '2026-12-07', memo: '', photo_id: '', created_at: '' };

        //ちがう人はまぜられない
        await expect(repo.redeemGifts([e1.id, e3.id], red)).rejects.toThrow();
        await repo.redeemGifts([e1.id, e2.id], red);

        let d=await repo.loadAll();
        expect(d.entitlements.filter(e => e.redemption_id==rid).map(e => e.id).sort()).toEqual([e1.id, e2.id].sort());
        expect(d.redemptions.find(r => r.id==rid)?.redeemed_date).toBe('2026-12-07');
        expect(d.entitlements.find(e => e.id==e1.id)?.target_date).toBe('2026-10-01'); //日付が日付型にならない

        //二重はだめ 消化済みは消せない
        await expect(repo.redeemGifts([e1.id], { ...red, id: id() })).rejects.toThrow();
        await expect(repo.deleteEntitlement(e1.id)).rejects.toThrow();

        //なおしても消化はとれない
        await repo.saveEntitlement({ ...e1, title: '誕生日2', redemption_id: '' });
        d=await repo.loadAll();
        expect(d.entitlements.find(e => e.id==e1.id)?.redemption_id).toBe(rid);

        await repo.cancelRedemption(rid);
        d=await repo.loadAll();
        expect(d.entitlements.every(e => e.redemption_id=='')).toBe(true);
        expect(d.redemptions.length).toBe(0);

        await repo.deleteEntitlement(e3.id);
        d=await repo.loadAll();
        expect(d.entitlements.length).toBe(2);
    });

    test('お金 差額はサーバーで計算・精算済みはさわれない', async () => {
        const l1=loan(mama.id, taro.id, 500);
        const l2=loan(taro.id, mama.id, 200);
        const l3=loan(mama.id, taro.id, 1200);
        const l4=loan(mama.id, hana.id, 100);
        for(const l of [l1, l2, l3, l4]){
            await repo.saveLoan(l);
        }
        //ペアまざりはだめ
        await expect(repo.settleLoans([l1.id, l4.id], settle())).rejects.toThrow();

        const s=settle();
        await repo.settleLoans([l1.id, l2.id, l3.id], s);
        let d=await repo.loadAll();
        const saved=d.settlements.find(a => a.id==s.id)!;
        expect(saved.net_amount).toBe(1500);
        expect(saved.payer_id).toBe(taro.id);
        expect(saved.payee_id).toBe(mama.id);
        expect(typeof d.loans[0].amount).toBe('number');

        await expect(repo.saveLoan({ ...l1, amount: 1 })).rejects.toThrow();
        await expect(repo.deleteLoan(l1.id)).rejects.toThrow();
        await expect(repo.settleLoans([l1.id], settle())).rejects.toThrow();

        await repo.cancelSettlement(s.id);
        d=await repo.loadAll();
        expect(d.loans.every(l => l.settlement_id=='')).toBe(true);
        expect(d.settlements.length).toBe(0);

        //0円相殺
        const z=settle();
        await repo.saveLoan(loan(taro.id, mama.id, 1500)); //1700-200
        d=await repo.loadAll();
        await repo.settleLoans(d.loans.filter(l => l.borrower_id!=hana.id).map(l => l.id), z);
        d=await repo.loadAll();
        expect(d.settlements[0].net_amount).toBe(0);
    });

    test('お金 へんな入力ははじく', async () => {
        await expect(repo.saveLoan(loan(mama.id, taro.id, 0))).rejects.toThrow();
        await expect(repo.saveLoan(loan(mama.id, taro.id, 1.5))).rejects.toThrow();
        await expect(repo.saveLoan(loan(mama.id, mama.id, 100))).rejects.toThrow();
        await expect(repo.saveLoan(loan(mama.id, id(), 100))).rejects.toThrow(); //いない人
        await expect(repo.saveLoan({ ...loan(mama.id, taro.id, 100), loan_date: '2026-02-30' })).rejects.toThrow();
        expect((await repo.loadAll()).loans.length).toBe(0);
    });

    test('式っぽいメモもそのまま文字で', async () => {
        const l=loan(mama.id, taro.id, 100, '=HYPERLINK("x")');
        await repo.saveLoan(l);
        await repo.saveMember({ ...hana, name: '+はな' });
        const d=await repo.loadAll();
        expect(d.loans[0].memo).toBe('=HYPERLINK("x")');
        expect(d.members.find(m => m.id==hana.id)?.name).toBe('+はな');
    });

    test('写真 つける・とりかえる・はずす', async () => {
        const l=loan(mama.id, taro.id, 100);
        const p1={ id: id(), base64_data: PNG, created_at: '' };
        await repo.saveLoan({ ...l, photo_id: p1.id }, p1);
        expect((await repo.getPhoto(p1.id))?.base64_data).toBe(PNG);
        //loadAllには写真の中身はない
        expect(JSON.stringify(await repo.loadAll()).includes('base64')).toBe(false);

        //送ってない写真idはだめ
        await expect(repo.saveLoan({ ...l, photo_id: id() })).rejects.toThrow();

        const p2={ id: id(), base64_data: PNG, created_at: '' };
        await repo.saveLoan({ ...l, photo_id: p2.id }, p2);
        expect(await repo.getPhoto(p1.id)).toBeNull();
        await repo.saveLoan({ ...l, photo_id: p2.id, memo: 'メモだけ' });
        expect(await repo.getPhoto(p2.id)).not.toBeNull();
        await repo.saveLoan({ ...l, photo_id: '' });
        expect(await repo.getPhoto(p2.id)).toBeNull();
    });

    test('写真 消化の取り消しでいっしょに消える', async () => {
        const e=ent(taro.id, '誕生日');
        await repo.saveEntitlement(e);
        const p={ id: id(), base64_data: PNG, created_at: '' };
        const rid=id();
        await repo.redeemGifts([e.id], { id: rid, item_name: 'ほん', redeemed_date: '2026-12-07', memo: '', photo_id: p.id, created_at: '' }, p);
        expect(await repo.getPhoto(p.id)).not.toBeNull();
        await repo.cancelRedemption(rid);
        expect(await repo.getPhoto(p.id)).toBeNull();
    });
});
