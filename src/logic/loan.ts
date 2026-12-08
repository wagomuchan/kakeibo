import type { Loan } from '../types'

export type NetResult = {
    payer_id: string
    payee_id: string
    amount: number
}

export function isSamePair(l: Loan, a: string, b: string): boolean
{
    if(l.lender_id==a && l.borrower_id==b){
        return true;
    }
    if(l.lender_id==b && l.borrower_id==a){
        return true;
    }
    return false;
}//finished

export function pairKey(a: string, b: string): string
{
    if(a<b){
        return a+'|'+b;
    }else{
        return b+'|'+a;
    }
}

export function getPair(ls: Loan[]): [string, string] | null
{
    if(ls.length==0){
        return null;
    }
    const a=ls[0].lender_id;
    const b=ls[0].borrower_id;
    for(let i=0;i<ls.length;i++){
        if(isSamePair(ls[i], a, b)==false){
            return null; //ペアまざってる
        }
    }
    return [a, b];
}

//差額 0円もありうる
//payer_idがpayee_idにamount払う
export function calcNet(ls: Loan[]): NetResult | null
{
    const pair=getPair(ls);
    if(pair==null){
        return null;
    }
    const [a, b]=pair;
    let a_kashi=0; //aがbに貸してる分
    const n=ls.length;
    for(let i=0;i<n;i++){
        if(ls[i].lender_id==a){
            a_kashi+=ls[i].amount;
        }else{
            a_kashi-=ls[i].amount;
        }
        //console.log(i, a_kashi)
    }
    if(a_kashi>0){
        return { payer_id: b, payee_id: a, amount: a_kashi };
    }else if(a_kashi<0){
        return { payer_id: a, payee_id: b, amount: -a_kashi };
    }else{
        //0円相殺 向きはどっちでもいい
        return { payer_id: b, payee_id: a, amount: 0 };
    }
}

export function isValidAmount(x: number): boolean
{
    if(Number.isInteger(x)==false){
        return false;
    }
    if(x<=0){
        return false;
    }
    return Number.isSafeInteger(x); //!!
}

export function formatYen(x: number): string
{
    return x.toLocaleString('ja-JP')+'円';
}
