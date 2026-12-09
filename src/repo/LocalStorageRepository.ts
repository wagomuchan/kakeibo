import type { AllData, GiftEntitlement, GiftRedemption, Loan, Member, Photo, Settlement } from '../types'
import { upsert, type Repository } from './Repository'
import { makeDemoData, makeDemoPhotos } from './demoData'
import { calcNet } from '../logic/loan'
import { joinGivers, splitGivers } from '../logic/gift'
import { checkPhotoRef, needAmount, needDate, needId, needMember, needStr } from './validate'

const KEY='kashikari_demo_data';
const PHOTO_KEY='kashikari_demo_photos'; //重いので別にする

//GASっぽく少し待たせる
function wait(ms: number)
{
    return new Promise(res => setTimeout(res, ms));
}

function now()
{
    return new Date().toISOString();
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
            return this.reset();
        }
        try{
            return JSON.parse(s) as AllData;
        }catch{
            //こわれてたら作り直し
            return this.reset();
        }
    }

    write(data: AllData)
    {
        try{
            localStorage.setItem(KEY, JSON.stringify(data));
        }catch{
            throw new Error('デモの保存容量がいっぱい…');
        }
    }

    readPhotos(): Record<string, Photo>
    {
        const s=localStorage.getItem(PHOTO_KEY);
        if(s==null){
            return {};
        }
        try{
            return JSON.parse(s);
        }catch{
            return {};
        }
    }

    writePhotos(ps: Record<string, Photo>)
    {
        try{
            localStorage.setItem(PHOTO_KEY, JSON.stringify(ps));
        }catch{
            //容量オーバーだとここ
            throw new Error('デモの保存容量がいっぱい…「デモを最初にもどす」で空くよ');
        }
    }

    addPhoto(photo: Photo)
    {
        const ps=this.readPhotos();
        ps[photo.id]={ id: photo.id, base64_data: photo.base64_data, created_at: now() };
        this.writePhotos(ps);
    }

    removePhoto(id: string)
    {
        if(id==''){
            return;
        }
        const ps=this.readPhotos();
        delete ps[id];
        this.writePhotos(ps);
    }

    //ダミーデータに戻す
    reset(): AllData
    {
        const data=makeDemoData();
        this.write(data);
        this.writePhotos(makeDemoPhotos(data));
        return data;
    }

    async loadAll(): Promise<AllData>
    {
        await wait(this.delay);
        return this.read();
    }

    async getPhoto(id: string): Promise<Photo | null>
    {
        await wait(this.delay);
        return this.readPhotos()[id] ?? null;
    }

    async saveMember(m: Member)
    {
        await wait(this.delay);
        const data=this.read();
        needId(m.id, 'メンバー');
        const name=needStr(m.name, 20, '名前', true);
        if(data.members.some(a => a.name==name && a.id!=m.id)){
            throw new Error('おなじ名前がいるよ');
        }
        const old=data.members.find(a => a.id==m.id);
        data.members=upsert(data.members, { id: m.id, name, is_archived: m.is_archived===true, created_at: old?.created_at ?? now() });
        this.write(data);
    }

    async saveEntitlement(e: GiftEntitlement)
    {
        await wait(this.delay);
        const data=this.read();
        needId(e.id, '枠');
        const recipient_id=needMember(data, e.recipient_id, 'もらう人');
        const givers=splitGivers(e.giver_id ?? '');
        if(givers.length>20){
            throw new Error('贈る人が多すぎ');
        }
        givers.forEach(g => needMember(data, g, '贈る人'));
        const old=data.entitlements.find(a => a.id==e.id);
        data.entitlements=upsert(data.entitlements, {
            id: e.id,
            recipient_id,
            giver_id: joinGivers(givers, recipient_id),
            title: needStr(e.title, 40, 'イベント名', true),
            target_date: needDate(e.target_date, '対象の日'),
            redemption_id: old?.redemption_id ?? '', //ここでは変えない
            created_at: old?.created_at ?? now(),
        });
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

    async redeemGifts(entitlement_ids: string[], r: GiftRedemption, photo?: Photo)
    {
        await wait(this.delay);
        const data=this.read();
        if(entitlement_ids.length==0){
            throw new Error('えらんだ枠がない');
        }
        let recipient='';
        for(let i=0;i<entitlement_ids.length;i++){
            const e=data.entitlements.find(a => a.id==entitlement_ids[i]);
            if(e==undefined || e.redemption_id!=''){
                throw new Error('もう消化済みか、見つからない枠があるよ');
            }
            if(recipient!='' && recipient!=e.recipient_id){
                throw new Error('ちがう人の枠はまとめられないよ');
            }
            recipient=e.recipient_id;
        }
        needId(r.id, '消化');
        const photo_id=r.photo_id ? needId(r.photo_id, '写真') : '';
        checkPhotoRef(photo_id, '', photo);
        const red: GiftRedemption={
            id: r.id,
            item_name: needStr(r.item_name, 60, '買ったモノ', true),
            redeemed_date: needDate(r.redeemed_date, '消化した日'),
            memo: needStr(r.memo, 200, 'メモ', false),
            photo_id,
            created_at: now(),
        };
        if(photo){
            this.addPhoto(photo);
        }
        data.redemptions=[...data.redemptions, red];
        data.entitlements=data.entitlements.map(a => entitlement_ids.includes(a.id) ? { ...a, redemption_id: red.id } : a);
        this.write(data);
    }

    async cancelRedemption(redemption_id: string)
    {
        await wait(this.delay);
        const data=this.read();
        const r=data.redemptions.find(a => a.id==redemption_id);
        data.entitlements=data.entitlements.map(a => a.redemption_id==redemption_id ? { ...a, redemption_id: '' } : a);
        data.redemptions=data.redemptions.filter(a => a.id!=redemption_id);
        this.write(data);
        this.removePhoto(r?.photo_id ?? ''); //写真もいっしょに消える
    }

    async saveLoan(l: Loan, photo?: Photo)
    {
        await wait(this.delay);
        const data=this.read();
        needId(l.id, '貸し借り');
        const lender_id=needMember(data, l.lender_id, '貸した人');
        const borrower_id=needMember(data, l.borrower_id, '借りた人');
        if(lender_id==borrower_id){
            throw new Error('自分に貸すのはなし');
        }
        const old=data.loans.find(a => a.id==l.id);
        if(old && old.settlement_id!=''){
            throw new Error('精算済みはなおせないよ（先に精算を取り消してね）');
        }
        const old_photo=old?.photo_id ?? '';
        const photo_id=l.photo_id ? needId(l.photo_id, '写真') : '';
        checkPhotoRef(photo_id, old_photo, photo);
        const x: Loan={
            id: l.id,
            lender_id,
            borrower_id,
            amount: needAmount(l.amount),
            loan_date: needDate(l.loan_date, '貸した日'),
            memo: needStr(l.memo, 200, 'メモ', false),
            photo_id,
            settlement_id: '',
            created_at: old?.created_at ?? now(),
        };
        if(photo){
            this.addPhoto(photo);
        }
        data.loans=upsert(data.loans, x);
        this.write(data);
        //とりかえた/はずした古い写真
        if(old_photo!='' && old_photo!=photo_id){
            this.removePhoto(old_photo);
        }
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
        this.removePhoto(l?.photo_id ?? '');
    }

    async settleLoans(loan_ids: string[], s: Settlement)
    {
        await wait(this.delay);
        const data=this.read();
        const targets: Loan[]=[];
        for(let i=0;i<loan_ids.length;i++){
            const l=data.loans.find(a => a.id==loan_ids[i]);
            if(l==undefined || l.settlement_id!=''){
                throw new Error('もう精算済みか、見つからない項目があるよ');
            }
            targets.push(l);
        }
        //送られてきた金額は使わない
        const net=calcNet(targets);
        if(net==null){
            throw new Error('ちがうペアがまざってる');
        }
        needId(s.id, '精算');
        const x: Settlement={
            id: s.id,
            payer_id: net.payer_id,
            payee_id: net.payee_id,
            net_amount: net.amount,
            settled_date: needDate(s.settled_date, '精算した日'),
            memo: needStr(s.memo, 200, 'メモ', false),
            created_at: now(),
        };
        data.settlements=[...data.settlements, x];
        data.loans=data.loans.map(a => loan_ids.includes(a.id) ? { ...a, settlement_id: x.id } : a);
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
