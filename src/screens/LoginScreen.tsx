import { useState } from 'react'
import { Btn } from '../components/ui'
import { ApiError, gasLogin } from '../repo/GasApiRepository'

export function LoginScreen(props: { gas_id: string, notice: string, onLogin: (token: string) => void, onBack: () => void })
{
    const [pass, setPass]=useState('');
    const [busy, setBusy]=useState(false);
    const [err, setErr]=useState('');
    const [hide, setHide]=useState(false); //passwordだと日本語が打てないので最初は見せる

    async function login()
    {
        if(busy || pass.trim()==''){
            return;
        }
        setBusy(true);
        setErr('');
        try{
            const token=await gasLogin(props.gas_id, pass);
            props.onLogin(token);
        }catch(e){
            setErr(e instanceof ApiError ? e.message : 'しっぱい…');
            setBusy(false);
        }
    }

    return (
        <div className="paper flex min-h-dvh flex-col">
            <div className="rings pt-3" />
            <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16">
                <h1 className="mb-8 text-center font-crayon text-3xl"><span className="crayon-line">かしかりメモ</span></h1>
                <form className="card doodle px-5 pb-5 pt-6" onSubmit={e => { e.preventDefault(); login(); }}>
                    <span className="tape green" />
                    {props.notice!='' && <p className="mb-3 text-center text-sm text-kred">{props.notice}</p>}
                    <label className="block">
                        <span className="label">合言葉</span>
                        <input className="field text-center font-crayon text-xl tracking-wider" type={hide ? 'password' : 'text'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={pass} onChange={e => setPass(e.target.value)} autoFocus />
                    </label>
                    <div className="mt-1 text-right">
                        <button type="button" className="link-btn text-xs text-pencil" onClick={() => setHide(!hide)}>{hide ? '見せる（日本語も打てる）' : 'かくす'}</button>
                    </div>
                    <p className="mt-2 text-xs text-pencil">冷蔵庫のメモとかに書いてあるやつ。日本語でもOK。1回入れたらこのスマホは覚えておくよ</p>
                    {err!='' && <p className="mt-3 text-sm text-kred">{err}</p>}
                    <div className="mt-5 flex justify-center">
                        <Btn type="submit" color="green" busy={busy} disabled={pass.trim()==''}>あける</Btn>
                    </div>
                </form>
                <div className="mt-8 text-center">
                    <button className="link-btn text-sm text-pencil" onClick={props.onBack}>はじめの画面にもどる</button>
                </div>
            </div>
        </div>
    );
}
