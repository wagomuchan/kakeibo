import { useState } from 'react'
import { Btn, Field } from '../components/ui'
import { parseGasId } from '../repo/GasApiRepository'

export function WelcomeScreen(props: { onDemo: () => void, onConnect: (gas_id: string) => void })
{
    const [connecting, setConnecting]=useState(false);
    const [url, setUrl]=useState('');
    const id=parseGasId(url);

    return (
        <div className="paper flex min-h-dvh flex-col">
            <div className="rings pt-3" />
            <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16">
                <h1 className="mb-2 text-center font-crayon text-4xl"><span className="crayon-line">かしかりメモ</span></h1>
                <p className="mb-10 text-center text-pencil">家族の「あれ、どうなったっけ？」を<br />ちゃんと覚えておくメモ</p>

                <div className="card doodle mb-6">
                    <span className="tape" />
                    <ul className="space-y-2 text-sm">
                        <li>🎁 プレゼントをもらう権利（後回し・まとめ・前借り）</li>
                        <li>💴 お金の貸し借り（差額でまとめて精算）</li>
                    </ul>
                </div>

                {connecting ? (
                    <form className="card doodle thin" onSubmit={e => { e.preventDefault(); if(id){ props.onConnect(id); } }}>
                        <Field label="GASのウェブアプリURL（またはデプロイID）" note="https://script.google.com/macros/s/……/exec">
                            <input className="field text-sm" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoFocus />
                        </Field>
                        {url!='' && id==null && <p className="mb-3 text-sm text-pencil">✎ URLの形がちがうみたい</p>}
                        <div className="flex items-center justify-between">
                            <button type="button" className="link-btn text-sm text-pencil" onClick={() => setConnecting(false)}>やめる</button>
                            <Btn type="submit" color="green" disabled={id==null}>つなぐ</Btn>
                        </div>
                        <p className="mt-3 text-xs text-pencil">作り方は <a className="underline" href="https://github.com/wagomuchan/kakeibo/blob/main/gas/README.md" target="_blank" rel="noreferrer">gas/README.md</a></p>
                    </form>
                ) : (
                    <div className="flex flex-col items-center gap-4">
                        <Btn color="yellow" onClick={props.onDemo}>デモモードで試す</Btn>
                        <Btn onClick={() => setConnecting(true)}>自分のGASに接続する</Btn>
                        <p className="mt-2 text-center text-xs text-pencil">デモのデータはこのブラウザの中だけに保存されるよ</p>
                    </div>
                )}
            </div>
        </div>
    );
}
