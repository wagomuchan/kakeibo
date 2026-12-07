import type { AllData, GiftEntitlement, GiftRedemption, Loan, Member, Settlement } from '../types'
import { upsert, type Repository } from './Repository'
import { makeDemoData } from './demoData'

const KEY='kashikari_demo_data';

//GASっぽく少し待たせる
function wait(ms: number)
{
    return new Promise(res => setTimeout(res, ms));
}

export class LocalStorageRepository implements Repository
{
    delay: number

    constructor(delay=400)
    {
        this.delay=delay;
    }

    read(): AllData
    {
        const s=localStorage.getItem(KEY);
        if(s==null){
            const data=makeDemoData();
            this.write(data);
            return data;
        }
        try{
            return JSON.parse(s) as AllData;
        }catch{
            //こわれてたら作り直し
            const data=makeDemoData();
            this.write(data);
            return data;
        }
    }

    write(data: AllData)
    {
        localStorage.setItem(KEY, JSON.stringify(data));
    }

    //ダミーデータに戻す
    reset()
    {
        this.write(makeDemoData());
    }

    async loadAll(): Promise<AllData>
    {
        await wait(this.delay);
        return this.read();
    }

    async saveMember(m: Member)
    {
        await wait(this.delay);
        const data=this.read();
        data.members=upsert(data.members, m);
        this.write(data);
    }

    async saveEntitlement(e: GiftEntitlement)
    {
        await wait(this.delay);
        const data=this.read();
        data.entitlements=upsert(data.entitlements, e);
        this.write(data);
    }

    async deleteEntitlement(id: string)
    {
        await wait(this.delay);
        const data=this.read();
        const e=data.entitlements.find(a => a.id==id);
        if(e && e.redemption_id!=''){
            throw new Error('消化済みの枠は消せないよ（先に消化を取り消してね）');
        }
        data.entitlements=data.entitlements.filter(a => a.id!=id);
        this.write(data);
    }

    async redeemGifts(entitlement_ids: string[], r: GiftRedemption)
    {
        await wait(this.delay);
        const data=this.read();
        const n=entitlement_ids.length;
        for(let i=0;i<n;i++){
            const e=data.entitlements.find(a => a.id==entitlement_ids[i]);
            if(e==undefined || e.redemption_id!=''){
                throw new Error('もう消化済みか、見つからない枠があるよ');
            }
        }
        data.redemptions=[...data.redemptions, r];
        data.entitlements=data.entitlements.map(a => entitlement_ids.includes(a.id) ? { ...a, redemption_id: r.id } : a);
        this.write(data);
    }

    async cancelRedemption(redemption_id: string)
    {
        await wait(this.delay);
        const data=this.read();
        data.entitlements=data.entitlements.map(a => a.redemption_id==redemption_id ? { ...a, redemption_id: '' } : a);
        data.redemptions=data.redemptions.filter(a => a.id!=redemption_id);
        this.write(data);
    }

    async saveLoan(l: Loan)
    {
        await wait(this.delay);
        const data=this.read();
        data.loans=upsert(data.loans, l);
        this.write(data);
    }

    async deleteLoan(id: string)
    {
        await wait(this.delay);
        const data=this.read();
        const l=data.loans.find(a => a.id==id);
        if(l && l.settlement_id!=''){
            throw new Error('精算済みは消せないよ（先に精算を取り消してね）');
        }
        data.loans=data.loans.filter(a => a.id!=id);
        this.write(data);
    }

    async settleLoans(loan_ids: string[], s: Settlement)
    {
        await wait(this.delay);
        const data=this.read();
        for(let i=0;i<loan_ids.length;i++){
            const l=data.loans.find(a => a.id==loan_ids[i]);
            if(l==undefined || l.settlement_id!=''){
                throw new Error('もう精算済みか、見つからない項目があるよ');
            }
        }
        data.settlements=[...data.settlements, s];
        data.loans=data.loans.map(a => loan_ids.includes(a.id) ? { ...a, settlement_id: s.id } : a);
        this.write(data);
    }

    async cancelSettlement(settlement_id: string)
    {
        await wait(this.delay);
        const data=this.read();
        data.loans=data.loans.map(a => a.settlement_id==settlement_id ? { ...a, settlement_id: '' } : a);
        data.settlements=data.settlements.filter(a => a.id!=settlement_id);
        this.write(data);
    }
}
