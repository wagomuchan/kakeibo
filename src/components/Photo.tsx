import { useEffect, useRef, useState } from 'react'
import type { Photo } from '../types'
import type { Store } from '../useStore'
import { approxKB, compressImage, isPhotoData } from '../logic/photo'
import { Btn, Sheet } from './ui'

//はりつけた写真っぽく
export function PhotoFrame(props: { src: string, alt: string })
{
    return (
        <figure className="relative mx-auto my-2 w-fit max-w-full rotate-[-1.2deg] border border-pencil/25 bg-white p-2 pb-3">
            <span className="tape" />
            <img src={props.src} alt={props.alt} className="block max-h-72 max-w-full object-contain" />
        </figure>
    );
}

//開いた時だけ取りにいく
export function LazyPhoto(props: { store: Store, photo_id: string, alt: string })
{
    const { store, photo_id }=props;
    const [src, setSrc]=useState('');
    const [state, setState]=useState<'loading' | 'ok' | 'none' | 'error'>('loading');

    useEffect(() => {
        let alive=true; //とじた後にsetしない
        store.getPhoto(photo_id)
            .then(s => {
                if(alive==false){ return; }
                if(s==null || isPhotoData(s)==false){
                    setState('none');
                }else{
                    setSrc(s);
                    setState('ok');
                }
            })
            .catch(() => { if(alive){ setState('error'); } });
        return () => { alive=false; };
    }, [store.getPhoto, photo_id]);

    if(state=='loading'){
        return <p className="py-8 text-center font-crayon text-pencil"><span className="scribbling">✎</span> 写真をとってくる…</p>;
    }
    if(state=='none'){
        return <p className="py-4 text-center text-sm text-pencil">写真が見つからなかった…</p>;
    }
    if(state=='error'){
        return <p className="py-4 text-center text-sm text-kred">写真がよみこめなかった…</p>;
    }
    return <PhotoFrame src={src} alt={props.alt} />;
}

export function PhotoSheet(props: { store: Store, photo_id: string, title: string, onClose: () => void })
{
    return (
        <Sheet title={props.title} onClose={props.onClose}>
            <LazyPhoto store={props.store} photo_id={props.photo_id} alt={props.title} />
        </Sheet>
    );
}

//📷マーク
export function CameraMark()
{
    return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-label="写真あり" className="inline-block shrink-0 text-pencil">
            <path d="M3.5 8 L8 7.6 L9.5 5 L14.8 5.2 L16.2 7.8 L20.6 8 L20.4 19 L3.7 18.8 Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
            <path d="M12 9.8 C 14.2 9.8, 15.3 11.4, 15.2 13.2 C 15 15, 13.6 16, 12 16 C 10.2 15.9, 8.9 14.6, 9 12.8 C 9.1 11, 10.4 9.8, 12 9.8 Z" stroke="currentColor" strokeWidth="1.8" fill="none" />
        </svg>
    );
}

//写真えらぶところ
//photo_id: 今ついてるやつ newPhoto: これからつけるやつ
export function PhotoPicker(props: {
    store: Store
    photo_id: string
    newPhoto: Photo | null
    onPick: (p: Photo) => void
    onRemove: () => void
    onWorking: (b: boolean) => void
})
{
    const input=useRef<HTMLInputElement>(null);
    const [working, setWorking]=useState(false);
    const [err, setErr]=useState('');

    async function pick(file: File | undefined)
    {
        if(file==undefined){
            return;
        }
        setErr('');
        setWorking(true);
        props.onWorking(true);
        try{
            const data=await compressImage(file);
            props.onPick({ id: crypto.randomUUID(), base64_data: data, created_at: new Date().toISOString() });
        }catch(e){
            setErr(e instanceof Error ? e.message : String(e));
        }
        setWorking(false);
        props.onWorking(false);
        if(input.current){
            input.current.value=''; //同じのもう1回えらべるように
        }
    }

    const has=props.newPhoto!=null || props.photo_id!='';

    return (
        <div className="mb-4">
            <span className="label">写真（なくてもいい・1まい）</span>
            {props.newPhoto ? (
                <>
                    <PhotoFrame src={props.newPhoto.base64_data} alt="えらんだ写真" />
                    <p className="text-center text-xs text-pencil">ちぢめたよ（だいたい{approxKB(props.newPhoto.base64_data)}KB）</p>
                </>
            ) : props.photo_id!='' && (
                <LazyPhoto store={props.store} photo_id={props.photo_id} alt="今の写真" />
            )}
            {working && <p className="py-2 text-center font-crayon text-pencil"><span className="scribbling">✎</span> ちぢめ中…</p>}
            {err!='' && <p className="py-1 text-sm text-kred">{err}</p>}
            <div className="mt-2 flex items-center gap-4">
                <Btn small onClick={() => input.current?.click()} disabled={working}>📷 {has ? 'とりかえる' : '写真をえらぶ'}</Btn>
                {has && <button type="button" className="link-btn text-sm text-pencil" onClick={props.onRemove} disabled={working}>はずす</button>}
            </div>
            <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0])} />
        </div>
    );
}
