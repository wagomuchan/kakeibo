import type { GiftEntitlement, GiftRedemption } from '../types'

export type GiftStatus = 'mishoka' | 'mirai' | 'shokazumi'

//当日はもう未消化あつかい
export function getGiftStatus(e: GiftEntitlement, today: string): GiftStatus
{
    if(e.redemption_id!=''){
        return 'shokazumi';
    }
    if(today>=e.target_date){
        return 'mishoka';
    }else{
        return 'mirai';
    }
}//finished

export function isMaegari(target_date: string, redeemed_date: string): boolean
{
    //文字列のまま比べてok YYYY-MM-DDだから
    if(redeemed_date<target_date){
        return true;
    }else{
        return false;
    }
}//finished

export function findRedemption(e: GiftEntitlement, rs: GiftRedemption[]): GiftRedemption | undefined
{
    if(e.redemption_id==''){
        return undefined;
    }
    return rs.find(r => r.id==e.redemption_id);
}

//まとめて消化できるか 同じもらう人だけ
export function canRedeemTogether(es: GiftEntitlement[]): boolean
{
    const n=es.length;
    if(n==0){
        return false;
    }
    for(let i=0;i<n;i++){
        if(es[i].redemption_id!=''){
            return false;
        }
        if(es[i].recipient_id!=es[0].recipient_id){
            return false;
        }
    }
    return true;
}

//未消化→未来→消化済み 日付順
export function sortEntitlements(es: GiftEntitlement[], today: string): GiftEntitlement[]
{
    const order={ mishoka: 0, mirai: 1, shokazumi: 2 };
    return [...es].sort((a, b) => {
        const sa=order[getGiftStatus(a, today)];
        const sb=order[getGiftStatus(b, today)];
        if(sa!=sb){
            return sa-sb;
        }
        if(a.target_date<b.target_date){ return -1; }
        if(a.target_date>b.target_date){ return 1; }
        return 0;
    });
}

//贈る人は,区切りで何人でも
export function splitGivers(giver_id: string): string[]
{
    if(giver_id==''){
        return [];
    }
    return giver_id.split(',').filter(a => a!='');
}

//かぶりともらう人をぬく
export function joinGivers(ids: string[], recipient_id: string): string
{
    const r: string[]=[];
    for(let i=0;i<ids.length;i++){
        if(ids[i]!='' && ids[i]!=recipient_id && r.includes(ids[i])==false){
            r.push(ids[i]);
        }
    }
    return r.join(',');
}//finished
