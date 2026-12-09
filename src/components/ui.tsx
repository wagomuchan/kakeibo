import { useEffect, type ReactNode } from 'react'
import type { Member } from '../types'

//線をゆらすフィルター 1回だけ置く
export function DoodleDefs()
{
    return (
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <filter id="wobble">
                <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
                <feDisplacementMap in="SourceGraphic" scale="3.2" />
            </filter>
            <filter id="crayon">
                <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="7" result="n" />
                <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" result="m" />
                <feComposite in="SourceGraphic" in2="m" operator="in" result="c" />
                <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="1" seed="2" result="w" />
                <feDisplacementMap in="c" in2="w" scale="5" />
            </filter>
        </svg>
    );
}

export function Btn(props: {
    children: ReactNode
    onClick?: () => void
    color?: 'red' | 'blue' | 'green' | 'yellow'
    small?: boolean
    busy?: boolean
    disabled?: boolean
    type?: 'button' | 'submit'
    className?: string
})
{
    let cls='btn';
    if(props.color){
        cls+=' btn-'+props.color;
    }
    if(props.small){
        cls+=' btn-small';
    }
    if(props.className){
        cls+=' '+props.className;
    }
    return (
        <button type={props.type ?? 'button'} className={cls} onClick={props.onClick} disabled={props.disabled || props.busy}>
            {props.busy ? <><span className="scribbling">✎</span>かきかき…</> : props.children}
        </button>
    );
}//finished

export function Sheet(props: { title: string, onClose: () => void, children: ReactNode })
{
    //戻るキーでとじたい 後で
    const { onClose }=props;
    useEffect(() => {
        const prev=document.body.style.overflow;
        document.body.style.overflow='hidden';
        const f=(e: KeyboardEvent) => { if(e.key=='Escape'){ onClose(); } };
        window.addEventListener('keydown', f);
        return () => {
            document.body.style.overflow=prev;
            window.removeEventListener('keydown', f);
        };
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-ink/30" onClick={props.onClose}>
            <div className="paper sheet mx-auto w-full max-w-md max-h-[88dvh] overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]" onClick={e => e.stopPropagation()}>
                <div className="mb-4 flex items-start justify-between gap-3">
                    <h2 className="font-crayon text-xl crayon-line">{props.title}</h2>
                    <button className="link-btn text-pencil" onClick={props.onClose} aria-label="とじる">とじる</button>
                </div>
                {props.children}
            </div>
        </div>
    );
}

//ボタンを入れる時はgroupにする labelだと名前がまざる
export function Field(props: { label: string, children: ReactNode, note?: string, group?: boolean })
{
    if(props.group){
        return (
            <div className="mb-4" role="group" aria-label={props.label}>
                <span className="label">{props.label}</span>
                {props.children}
                {props.note && <span className="mt-1 block text-xs text-pencil">{props.note}</span>}
            </div>
        );
    }
    return (
        <label className="mb-4 block">
            <span className="label">{props.label}</span>
            {props.children}
            {props.note && <span className="mt-1 block text-xs text-pencil">{props.note}</span>}
        </label>
    );
}

export function MemberChips(props: {
    members: Member[]
    value: string
    onChange: (id: string) => void
    allowNone?: boolean
    disabledId?: string
})
{
    return (
        <div className="mt-1.5 flex flex-wrap gap-2">
            {props.allowNone && (
                <button type="button" className="chip text-pencil" aria-pressed={props.value==''} onClick={() => props.onChange('')}>なし</button>
            )}
            {props.members.map(m => (
                <button type="button" key={m.id} className="chip" aria-pressed={props.value==m.id} disabled={props.disabledId==m.id} style={props.disabledId==m.id ? { opacity: 0.35 } : undefined} onClick={() => props.onChange(m.id)}>
                    {m.name}
                </button>
            ))}
        </div>
    );
}

//何人でもえらべる版
export function MemberMultiChips(props: {
    members: Member[]
    value: string[]
    onChange: (ids: string[]) => void
    disabledId?: string
})
{
    function toggle(id: string)
    {
        if(props.value.includes(id)){
            props.onChange(props.value.filter(a => a!=id));
        }else{
            props.onChange([...props.value, id]);
        }
    }

    return (
        <div className="mt-1.5 flex flex-wrap gap-2">
            <button type="button" className="chip text-pencil" aria-pressed={props.value.length==0} onClick={() => props.onChange([])}>なし</button>
            {props.members.map(m => (
                <button type="button" key={m.id} className="chip" aria-pressed={props.value.includes(m.id)} disabled={props.disabledId==m.id} style={props.disabledId==m.id ? { opacity: 0.35 } : undefined} onClick={() => toggle(m.id)}>
                    {m.name}
                </button>
            ))}
        </div>
    );
}

export function Check(props: { on: boolean })
{
    return (
        <span className="check" aria-hidden="true">
            {props.on && (
                <svg viewBox="0 0 32 32">
                    <path d="M5 17 C 8 19, 10 22, 13 26 C 17 17, 22 10, 30 3" stroke="#d94f3b" strokeWidth="3.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )}
        </span>
    );
}

export function Stamp(props: { children: ReactNode })
{
    return <span className="stamp">{props.children}</span>;
}

export function Empty(props: { children: ReactNode })
{
    return <p className="py-6 text-center font-crayon text-pencil">{props.children}</p>;
}

export function SectionTitle(props: { children: ReactNode, right?: ReactNode })
{
    return (
        <div className="mb-3 mt-7 flex items-end justify-between first:mt-2">
            <h2 className="font-crayon text-lg">{props.children}</h2>
            {props.right}
        </div>
    );
}

//タブのアイコン 手がき風
export function TabIcon(props: { name: 'home' | 'gift' | 'money' | 'settings' })
{
    const p={ stroke: 'currentColor', strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    let body: ReactNode=null;
    if(props.name=='home'){
        body=<><path d="M4 14 L15 4.5 L26.5 14.5" {...p} /><path d="M7 12.5 L7.5 26 L23 25.5 L23.5 12" {...p} /><path d="M13 25.5 L13 18.5 L18 18.8 L18 25.5" {...p} /></>;
    }else if(props.name=='gift'){
        body=<><path d="M5 11 L26 10.5 L26 15 L5.5 15.5 Z" {...p} /><path d="M7 15.5 L7.5 26.5 L24 26 L24 15" {...p} /><path d="M15.5 10.5 L15.8 26.2" {...p} /><path d="M15.5 10 C 11 3, 6 6, 10 10 M15.6 10 C 20 3, 25.5 6, 21 10" {...p} /></>;
    }else if(props.name=='money'){
        body=<><path d="M15.5 4 C 23 4, 27 9, 26.5 16 C 26 23, 21 27, 15 26.5 C 8 26, 4 21, 4.5 15 C 5 8.5, 9 4.2, 15.5 4 Z" {...p} /><path d="M11 9.5 L15.5 15 L20 9.3 M15.5 15 L15.4 22 M11.5 15.5 L19.5 15.3 M11.6 18.5 L19.4 18.4" {...p} /></>;
    }else{
        body=<><path d="M15.5 10 C 19 10, 21 12.5, 21 15.5 C 21 18.5, 18.5 21, 15.5 21 C 12.5 21, 10 18.5, 10 15.5 C 10 12.6, 12.4 10.1, 15.5 10 Z" {...p} /><path d="M15.5 3.5 L15.5 7 M15.5 24 L15.6 27.5 M3.5 15.5 L7 15.4 M24 15.5 L27.5 15.6 M7 7 L9.5 9.4 M21.5 21.5 L24 24 M24 7 L21.5 9.5 M9.5 21.6 L7 24" {...p} /></>;
    }
    return <svg viewBox="0 0 31 31" width="28" height="28" aria-hidden="true">{body}</svg>;
}
