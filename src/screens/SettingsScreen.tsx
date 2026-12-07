import { useState } from 'react'
import type { Member } from '../types'
import type { Store } from '../useStore'
import { Btn, Field, SectionTitle, Sheet } from '../components/ui'
import { useConfirm } from '../components/Confirm'
import type { Conn } from '../connection'
import { QrSheet } from '../components/QrSheet'

function MemberForm(props: { store: Store, editing: Member | null, onClose: () => void })
{
    const { store, editing }=props;
    const [name, setName]=useState(editing?.name ?? '');
    const n=name.trim();
    const dup=store.data.members.some(m => m.name==n && m.id!=editing?.id);

    async function save()
    {
        if(n=='' || dup){
            return;
        }
        const m: Member={
            id: editing?.id ?? crypto.randomUUID(),
            name: n,
            is_archived: editing?.is_archived ?? false,
            created_at: editing?.created_at ?? new Date().toISOString(),
        };
        const ok=await store.run(repo => repo.saveMember(m), editing ? 'なおしたよ' : 'ふやしたよ');
        if(ok){
            props.onClose();
        }
    }

    return (
        <Sheet title={editing ? '名前をなおす' : 'メンバーをふやす'} onClose={props.onClose}>
            <Field label="よびかた" note="ニックネームでOK（本名とかはやめとこ）">
                <input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={20} placeholder="ママ、たろう…" />
            </Field>
            {dup && <p className="mb-3 text-sm text-kred">おなじ名前がいるよ</p>}
            <div className="flex justify-end">
                <Btn color="yellow" onClick={save} busy={store.busy} disabled={n=='' || dup}>{editing ? 'なおす' : 'ふやす'}</Btn>
            </div>
        </Sheet>
    );
}

export function SettingsScreen(props: { store: Store, conn: Conn, onResetDemo: () => void, onLeave: () => void, onLogout: () => void })
{
    const { store }=props;
    const confirm=useConfirm();
    const [editing, setEditing]=useState<Member | null | 'new'>(null);
    const [qr, setQr]=useState(false);
    const active=store.data.members.filter(m => m.is_archived==false);
    const archived=store.data.members.filter(m => m.is_archived);

    async function toggleArchive(m: Member)
    {
        if(m.is_archived==false){
            if(await confirm(m.name+' をしまう？\n今までの記録はのこるよ', 'しまう')==false){
                return;
            }
        }
        await store.run(repo => repo.saveMember({ ...m, is_archived: !m.is_archived }), m.is_archived ? 'もどしたよ' : 'しまったよ');
    }

    async function logout()
    {
        if(await confirm('このスマホからログアウトする？\nまた合言葉が必要になるよ', 'ログアウト')){
            props.onLogout();
        }
    }

    async function resetDemo()
    {
        if(await confirm('デモのデータを最初にもどす？', 'もどす')){
            props.onResetDemo();
        }
    }

    return (
        <div>
            <SectionTitle right={<Btn small color="yellow" onClick={() => setEditing('new')}>＋ ふやす</Btn>}>メンバー</SectionTitle>
            <ul className="card doodle divide-y-2 divide-dashed divide-pencil/30">
                {active.map(m => (
                    <li key={m.id} className="flex items-center justify-between gap-2 py-2">
                        <span className="font-crayon text-lg">{m.name}</span>
                        <span className="flex gap-3">
                            <button className="link-btn text-sm" onClick={() => setEditing(m)}>なおす</button>
                            <button className="link-btn text-sm text-pencil" onClick={() => toggleArchive(m)} disabled={store.busy}>しまう</button>
                        </span>
                    </li>
                ))}
            </ul>

            {archived.length>0 && (
                <>
                    <SectionTitle>しまったメンバー</SectionTitle>
                    <ul className="space-y-1 px-1">
                        {archived.map(m => (
                            <li key={m.id} className="flex items-center justify-between">
                                <span className="text-pencil line-through decoration-pencil/50">{m.name}</span>
                                <button className="link-btn text-sm" onClick={() => toggleArchive(m)} disabled={store.busy}>もどす</button>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <SectionTitle>つなぎ先</SectionTitle>
            <div className="card doodle thin">
                {props.conn.mode=='demo' ? (
                    <>
                        <p>いまは <span className="hl font-crayon">デモモード</span>（このスマホの中だけ）</p>
                        <div className="mt-3 flex flex-wrap gap-3">
                            <Btn small onClick={resetDemo}>デモを最初にもどす</Btn>
                        </div>
                    </>
                ) : (
                    <>
                        <p>いまは <span className="hl font-crayon">うちのGAS</span> につないでるよ</p>
                        <p className="mt-1 break-all text-xs text-pencil">ID: {props.conn.gas_id.slice(0, 10)}…{props.conn.gas_id.slice(-6)}</p>
                        <div className="mt-3 flex flex-wrap gap-3">
                            <Btn small color="yellow" onClick={() => setQr(true)}>QRコード</Btn>
                            <Btn small onClick={logout}>このスマホからログアウト</Btn>
                        </div>
                        <p className="mt-2 text-xs text-pencil">全部の端末をまとめてログアウトしたい時は、GASのエディタで logoutAll を実行してね</p>
                    </>
                )}
                <div className="mt-3">
                    <button className="link-btn text-sm" onClick={props.onLeave}>はじめの画面にもどる</button>
                </div>
            </div>

            <p className="mt-10 text-center text-xs text-pencil">
                かしかりメモ ・ <a className="underline" href="https://github.com/wagomuchan/kakeibo" target="_blank" rel="noreferrer">GitHub</a>
            </p>

            {qr && <QrSheet gas_id={props.conn.gas_id} onClose={() => setQr(false)} />}
            {editing!=null && <MemberForm store={store} editing={editing=='new' ? null : editing} onClose={() => setEditing(null)} />}
        </div>
    );
}
