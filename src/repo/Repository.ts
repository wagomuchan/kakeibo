import type { AllData, GiftEntitlement, GiftRedemption, Loan, Member, Photo, Settlement } from '../types'

//GASのactionと1対1にする予定
export interface Repository {
    loadAll(): Promise<AllData>
    getPhoto(id: string): Promise<Photo | null>

    saveMember(m: Member): Promise<void>

    saveEntitlement(e: GiftEntitlement): Promise<void>
    deleteEntitlement(id: string): Promise<void>
    redeemGifts(entitlement_ids: string[], r: GiftRedemption, photo?: Photo): Promise<void>
    cancelRedemption(redemption_id: string): Promise<void>

    saveLoan(l: Loan, photo?: Photo): Promise<void> //写真もいっしょに 1回で
    deleteLoan(id: string): Promise<void>
    settleLoans(loan_ids: string[], s: Settlement): Promise<void>
    cancelSettlement(settlement_id: string): Promise<void>
}

//saveは id があれば上書き なければ追加
export function upsert<T extends { id: string }>(list: T[], x: T): T[]
{
    const idx=list.findIndex(a => a.id==x.id);
    if(idx<0){
        return [...list, x];
    }
    const r=[...list];
    r[idx]=x;
    return r;
}//finished

//写真のidがあってるか 先に見る
export function checkPhoto(photo_id: string, photo?: Photo)
{
    if(photo==undefined){
        return;
    }
    if(photo.id!=photo_id){
        throw new Error('写真のidがずれてる');
    }
}
