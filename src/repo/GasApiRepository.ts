import type { AllData, GiftEntitlement, GiftRedemption, Loan, Member, Photo, Settlement } from '../types'
import type { Repository } from './Repository'

export class ApiError extends Error
{
    code: string

    constructor(code: string, message: string)
    {
        super(message);
        this.code=code;
    }
}

export type FetchLike = (url: string, init: { method: string, headers: Record<string, string>, body: string, redirect: 'follow', signal?: AbortSignal }) => Promise<{ ok: boolean, status: number, json: () => Promise<unknown> }>

export function gasUrl(gas_id: string): string
{
    return 'https://script.google.com/macros/s/'+gas_id+'/exec';
}

//IDだけでもURLまるごとでもok
export function parseGasId(s: string): string | null
{
    const t=s.trim();
    const m=t.match(/\/macros\/s\/([A-Za-z0-9_-]+)\//);
    const id=m ? m[1] : t;
    if(/^[A-Za-z0-9_-]{20,120}$/.test(id)){
        return id;
    }
    return null;
}

//プリフライトさせない text/plainのPOSTだけ
export async function callGas(url: string, action: string, auth: string, payload: unknown, fetchImpl: FetchLike=fetch as unknown as FetchLike): Promise<unknown>
{
    const ctrl=typeof AbortController!='undefined' ? new AbortController() : null;
    const timer=setTimeout(() => ctrl?.abort(), 30000);
    let res;
    try{
        res=await fetchImpl(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action, auth, payload }),
            redirect: 'follow',
            signal: ctrl?.signal,
        });
    }catch{
        throw new ApiError('network', 'つながらない…電波かGASのURLを見てね');
    }finally{
        clearTimeout(timer);
    }
    if(res.ok==false){
        throw new ApiError('network', 'GASがへんじしない（'+res.status+'）');
    }
    let body: { ok?: boolean, data?: unknown, code?: string, error?: string };
    try{
        body=await res.json() as typeof body;
    }catch{
        //公開設定がちがうとHTMLが返ってくる
        throw new ApiError('network', 'GASの返事がへん（公開設定を見てね）');
    }
    if(body.ok!==true){
        throw new ApiError(body.code ?? 'server', body.error ?? 'なにかしっぱいした');
    }
    return body.data;
}

export async function gasLogin(gas_id: string, passphrase: string, fetchImpl?: FetchLike): Promise<string>
{
    const data=await callGas(gasUrl(gas_id), 'login', '', { passphrase }, fetchImpl) as { token: string };
    return data.token;
}

export class GasApiRepository implements Repository
{
    url: string
    token: string
    onAuthError: () => void
    fetchImpl?: FetchLike

    constructor(gas_id: string, token: string, onAuthError: () => void, fetchImpl?: FetchLike)
    {
        this.url=gasUrl(gas_id);
        this.token=token;
        this.onAuthError=onAuthError;
        this.fetchImpl=fetchImpl;
    }

    async call(action: string, payload: unknown={}): Promise<unknown>
    {
        try{
            return await callGas(this.url, action, this.token, payload, this.fetchImpl);
        }catch(e){
            if(e instanceof ApiError && e.code=='auth'){
                this.onAuthError(); //ログインしなおし
            }
            throw e;
        }
    }

    async loadAll(): Promise<AllData>
    {
        return await this.call('loadAll') as AllData;
    }

    async getPhoto(id: string): Promise<Photo | null>
    {
        return await this.call('getPhoto', { id }) as Photo | null;
    }

    async saveMember(member: Member) { await this.call('saveMember', { member }); }

    async saveEntitlement(entitlement: GiftEntitlement) { await this.call('saveEntitlement', { entitlement }); }
    async deleteEntitlement(id: string) { await this.call('deleteEntitlement', { id }); }
    async redeemGifts(entitlement_ids: string[], redemption: GiftRedemption, photo?: Photo)
    {
        await this.call('redeemGifts', { entitlement_ids, redemption, photo: photo ?? null });
    }
    async cancelRedemption(redemption_id: string) { await this.call('cancelRedemption', { redemption_id }); }

    async saveLoan(loan: Loan, photo?: Photo) { await this.call('saveLoan', { loan, photo: photo ?? null }); }
    async deleteLoan(id: string) { await this.call('deleteLoan', { id }); }
    async settleLoans(loan_ids: string[], settlement: Settlement) { await this.call('settleLoans', { loan_ids, settlement }); }
    async cancelSettlement(settlement_id: string) { await this.call('cancelSettlement', { settlement_id }); }
}
