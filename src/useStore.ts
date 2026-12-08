import { useCallback, useEffect, useRef, useState } from 'react'
import type { AllData } from './types'
import type { Repository } from './repo/Repository'

const EMPTY: AllData={ members: [], entitlements: [], redemptions: [], loans: [], settlements: [] };

export type Store = {
    data: AllData
    loading: boolean
    busy: boolean
    message: string
    run: (fn: (repo: Repository) => Promise<void>, done_msg?: string) => Promise<boolean>
    reload: () => Promise<void>
    clearMessage: () => void
    getPhoto: (id: string) => Promise<string | null>
}

export function useStore(repo: Repository): Store
{
    const [data, setData]=useState<AllData>(EMPTY);
    const [loading, setLoading]=useState(true);
    const [busy, setBusy]=useState(false);
    const [message, setMessage]=useState('');
    const busy_ref=useRef(false); //二重送信よけ stateだと間に合わない

    const reload=useCallback(async () => {
        try{
            const d=await repo.loadAll();
            setData(d);
        }catch(e){
            setMessage('読みこみ失敗… '+String(e instanceof Error ? e.message : e));
        }
    }, [repo]);

    useEffect(() => {
        reload().finally(() => setLoading(false));
    }, [reload]);

    //更新系はぜんぶこれを通す
    const run=useCallback(async (fn: (repo: Repository) => Promise<void>, done_msg?: string) => {
        if(busy_ref.current){
            return false;
        }
        busy_ref.current=true;
        setBusy(true);
        let ok=false;
        try{
            await fn(repo);
            ok=true;
            if(done_msg){
                setMessage(done_msg);
            }
        }catch(e){
            setMessage('しっぱい… '+String(e instanceof Error ? e.message : e));
        }
        await reload(); //失敗しても最新にしとく
        busy_ref.current=false;
        setBusy(false);
        return ok;
    }, [repo, reload]);

    const clearMessage=useCallback(() => setMessage(''), []);

    //写真は1回取ったらおぼえとく
    const photo_cache=useRef(new Map<string, string>());
    const getPhoto=useCallback(async (id: string) => {
        const c=photo_cache.current.get(id);
        if(c!=undefined){
            return c;
        }
        const p=await repo.getPhoto(id);
        if(p==null){
            return null;
        }
        photo_cache.current.set(id, p.base64_data);
        return p.base64_data;
    }, [repo]);

    return { data, loading, busy, message, run, reload, clearMessage, getPhoto };
}
