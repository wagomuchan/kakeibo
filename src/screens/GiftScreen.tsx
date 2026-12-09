import { useState } from 'react'
import type { GiftEntitlement, GiftRedemption, Photo } from '../types'
import type { Store } from '../useStore'
import { canRedeemTogether, getGiftStatus, isMaegari, joinGivers, sortEntitlements, splitGivers } from '../logic/gift'
import { formatDate, isDateStr, todayStr } from '../logic/date'
import { getActiveMembers, getName } from '../logic/members'
import { Btn, Check, Empty, Field, MemberChips, MemberMultiChips, SectionTitle, Sheet, Stamp } from '../components/ui'
import { useConfirm } from '../components/Confirm'
import { CameraMark, PhotoPicker, PhotoSheet } from '../components/Photo'

function EntitlementForm(props: { store: Store, editing: GiftEntitlement | null, defaultRecipient: string, onClose: () => void })
{
    const { store, editing }=props;
    const members=getActiveMembers(store.data.members);
    const confirm=useConfirm();
    const [recipient_id, setRecipient]=useState(editing?.recipient_id ?? props.defaultRecipient);
    const [giver_ids, setGivers]=useState<string[]>(splitGivers(editing?.giver_id ?? ''));
    const [title, setTitle]=useState(editing?.title ?? '');
    const [target_date, setTargetDate]=useState(editing?.target_date ?? '');

    let err='';
    if(recipient_id==''){
        err='もらう人をえらんでね';
    }else if(title.trim()==''){
        err='イベント名をかいてね';
    }else if(isDateStr(target_date)==false){
        err='対象の日をいれてね';
    }

    async function save()
    {
        if(err!=''){
            return;
        }
        const e: GiftEntitlement={
            id: editing?.id ?? crypto.randomUUID(),
            recipient_id,
            giver_id: joinGivers(giver_ids, recipient_id),
            title: title.trim(),
            target_date,
            redemption_id: editing?.redemption_id ?? '',
            created_at: editing?.created_at ?? new Date().toISOString(),
        };
        const ok=await store.run(repo => repo.saveEntitlement(e), editing ? 'なおしたよ' : '枠をふやしたよ');
        if(ok){
            props.onClose();
        }
    }

    async function remove()
    {
        if(editing==null){
            return;
        }
        if(await confirm('「'+editing.title+'」の枠を消す？', '消す')==false){
            return;
        }
        const ok=await store.run(repo => repo.deleteEntitlement(editing.id), '消したよ');
        if(ok){
            props.onClose();
        }
    }

    return (
        <Sheet title={editing ? '枠をなおす' : 'プレゼントの枠をふやす'} onClose={props.onClose}>
            <Field label="もらう人" group>
                <MemberChips members={members} value={recipient_id} onChange={setRecipient} />
            </Field>
            <Field label="贈る人（なくてもいい・何人でも）" group>
                <MemberMultiChips members={members} value={giver_ids.filter(a => a!=recipient_id)} onChange={setGivers} disabledId={recipient_id} />
            </Field>
            <Field label="イベント名">
                <input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder="誕生日、クリスマス、合格祝い…" maxLength={40} />
            </Field>
            <Field label="対象の日" note="この日を過ぎたら「まだもらってない」になるよ">
                <input className="field" type="date" value={target_date} onChange={e => setTargetDate(e.target.value)} />
            </Field>
            {err!='' && <p className="mb-3 text-sm text-pencil">✎ {err}</p>}
            <div className="flex items-center justify-between gap-3">
                {editing ? <button className="link-btn text-kred" onClick={remove} disabled={store.busy}>この枠を消す</button> : <span />}
                <Btn color="yellow" onClick={save} busy={store.busy} disabled={err!=''}>{editing ? 'なおす' : 'ふやす'}</Btn>
            </div>
        </Sheet>
    );
}

function RedeemForm(props: { store: Store, selected: GiftEntitlement[], onClose: () => void, onDone: () => void })
{
    const { store, selected }=props;
    const [item_name, setItemName]=useState('');
    const [redeemed_date, setRedeemedDate]=useState(todayStr());
    const [memo, setMemo]=useState('');
    const [photo, setPhoto]=useState<Photo | null>(null);
    const [working, setWorking]=useState(false);

    let err='';
    if(working){
        err='写真をちぢめ中…';
    }else if(item_name.trim()==''){
        err='買ったモノをかいてね';
    }else if(isDateStr(redeemed_date)==false){
        err='消化した日をいれてね';
    }

    async function save()
    {
        if(err!='' || canRedeemTogether(selected)==false){
            return;
        }
        const r: GiftRedemption={
            id: crypto.randomUUID(),
            item_name: item_name.trim(),
            redeemed_date,
            memo: memo.trim(),
            photo_id: photo?.id ?? '',
            created_at: new Date().toISOString(),
        };
        const ok=await store.run(repo => repo.redeemGifts(selected.map(e => e.id), r, photo ?? undefined), 'もらったよ！');
        if(ok){
            props.onDone();
        }
    }

    return (
        <Sheet title="プレゼントもらった！" onClose={props.onClose}>
            <p className="label mb-2">{getName(store.data.members, selected[0]?.recipient_id ?? '')} の枠をつかう</p>
            <ul className="mb-5 space-y-1.5">
                {selected.map(e => (
                    <li key={e.id} className="flex items-center gap-2">
                        <span>・{e.title}</span>
                        <span className="text-sm text-pencil">{formatDate(e.target_date)}</span>
                        {isDateStr(redeemed_date) && isMaegari(e.target_date, redeemed_date) && <span className="text-sm text-kred">← 前借り</span>}
                    </li>
                ))}
            </ul>
            <Field label="買ったモノ">
                <input className="field" value={item_name} onChange={e => setItemName(e.target.value)} placeholder="自転車、ゲーム…" maxLength={60} />
            </Field>
            <Field label="消化した日">
                <input className="field" type="date" value={redeemed_date} onChange={e => setRedeemedDate(e.target.value)} />
            </Field>
            <Field label="メモ（なくてもいい）">
                <input className="field" value={memo} onChange={e => setMemo(e.target.value)} maxLength={200} />
            </Field>
            <PhotoPicker store={store} photo_id="" newPhoto={photo} onPick={setPhoto} onRemove={() => setPhoto(null)} onWorking={setWorking} />
            {err!='' && <p className="mb-3 text-sm text-pencil">✎ {err}</p>}
            <div className="flex justify-end">
                <Btn color="red" onClick={save} busy={store.busy} disabled={err!=''}>もらったことにする</Btn>
            </div>
        </Sheet>
    );
}

export function GiftScreen(props: { store: Store })
{
    const { store }=props;
    const { members, entitlements, redemptions }=store.data;
    const confirm=useConfirm();
    const today=todayStr();
    const [filter, setFilter]=useState(''); //''はみんな
    const [selected, setSelected]=useState<string[]>([]);
    const [editing, setEditing]=useState<GiftEntitlement | null | 'new'>(null);
    const [redeeming, setRedeeming]=useState(false);
    const [viewing, setViewing]=useState<GiftRedemption | null>(null);

    const shown=sortEntitlements(entitlements.filter(e => filter=='' || e.recipient_id==filter), today);
    const mishoka=shown.filter(e => getGiftStatus(e, today)=='mishoka');
    const mirai=shown.filter(e => getGiftStatus(e, today)=='mirai');
    const sel_ents=entitlements.filter(e => selected.includes(e.id));
    const sel_recipient=sel_ents.length>0 ? sel_ents[0].recipient_id : '';

    //もらったものは消化日の新しい順
    const shown_rs=redemptions
        .map(r => ({ r, es: entitlements.filter(e => e.redemption_id==r.id) }))
        .filter(x => x.es.length>0 && (filter=='' || x.es[0].recipient_id==filter))
        .sort((a, b) => a.r.redeemed_date<b.r.redeemed_date ? 1 : -1);

    function toggle(e: GiftEntitlement)
    {
        if(selected.includes(e.id)){
            setSelected(selected.filter(a => a!=e.id));
            return;
        }
        if(sel_recipient!='' && sel_recipient!=e.recipient_id){
            return; //ちがう人はまぜない
        }
        setSelected([...selected, e.id]);
    }

    async function cancel(r: GiftRedemption)
    {
        if(await confirm('「'+r.item_name+'」の消化を取り消す？\n枠は「まだ」にもどるよ', '取り消す')==false){
            return;
        }
        await store.run(repo => repo.cancelRedemption(r.id), '取り消したよ');
    }

    function renderEnt(e: GiftEntitlement, late: boolean)
    {
        const on=selected.includes(e.id);
        const lock=sel_recipient!='' && sel_recipient!=e.recipient_id;
        return (
            <li key={e.id} className={'card doodle flex items-stretch gap-3'+(lock ? ' opacity-40' : '')}>
                {late && <span className="tape pink" />}
                <button className="flex items-center" onClick={() => toggle(e)} disabled={lock} aria-label={e.title+'をえらぶ'} aria-pressed={on}>
                    <Check on={on} />
                </button>
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(e)}>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-sm text-pencil">{getName(members, e.recipient_id)}</span>
                        <span className={'font-crayon text-lg '+(late ? 'hl-red' : '')}>{e.title}</span>
                    </div>
                    <div className="text-sm text-pencil">
                        {formatDate(e.target_date)}
                        {e.giver_id!='' && <> ・ {splitGivers(e.giver_id).map(id => getName(members, id)).join('・')}から</>}
                    </div>
                </button>
            </li>
        );
    }

    const active=getActiveMembers(members);

    return (
        <div>
            <div className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
                <button className="chip shrink-0" aria-pressed={filter==''} onClick={() => setFilter('')}>みんな</button>
                {active.map(m => (
                    <button key={m.id} className="chip shrink-0" aria-pressed={filter==m.id} onClick={() => setFilter(m.id)}>{m.name}</button>
                ))}
            </div>

            <SectionTitle right={<Btn small color="yellow" onClick={() => setEditing('new')}>＋ 枠をふやす</Btn>}>
                まだもらってない <span className="text-kred">{mishoka.length}</span>
            </SectionTitle>
            {mishoka.length==0 ? <Empty>ぜんぶもらえてる！</Empty> : <ul className="space-y-4">{mishoka.map(e => renderEnt(e, true))}</ul>}

            <SectionTitle>これからの枠</SectionTitle>
            {mirai.length==0 ? <Empty>まだないよ</Empty> : <ul className="space-y-4">{mirai.map(e => renderEnt(e, false))}</ul>}

            <SectionTitle>もらったもの</SectionTitle>
            {shown_rs.length==0 ? <Empty>まだないよ</Empty> : (
                <ul className="space-y-4">
                    {shown_rs.map(({ r, es }) => (
                        <li key={r.id} className="card doodle thin">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="text-sm text-pencil">{getName(members, es[0].recipient_id)} ・ {formatDate(r.redeemed_date)}</div>
                                    <div className="font-crayon text-lg">🎁 {r.item_name}</div>
                                </div>
                                {es.some(e => isMaegari(e.target_date, r.redeemed_date)) && <Stamp>前借り</Stamp>}
                            </div>
                            <ul className="mt-1 text-sm">
                                {es.map(e => (
                                    <li key={e.id}>
                                        ・{e.title}（{formatDate(e.target_date)}）
                                        {isMaegari(e.target_date, r.redeemed_date) && <span className="text-kred"> 前借り</span>}
                                    </li>
                                ))}
                            </ul>
                            {r.memo!='' && <p className="mt-1 text-sm text-pencil">メモ：{r.memo}</p>}
                            <div className="mt-1 flex items-center justify-end gap-4">
                                {r.photo_id!='' && <button className="link-btn flex items-center gap-1 text-sm" onClick={() => setViewing(r)}><CameraMark />写真</button>}
                                <button className="link-btn text-sm" onClick={() => cancel(r)} disabled={store.busy}>取り消す</button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {/* えらんでる時だけ出る */}
            {selected.length>0 && (
                <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md items-center justify-between gap-2 px-4">
                    <div className="paper doodle flex w-full items-center justify-between gap-2 px-3 py-2">
                        <span className="text-sm">{selected.length}こ えらんでる</span>
                        <div className="flex gap-2">
                            <Btn small onClick={() => setSelected([])}>やめる</Btn>
                            <Btn small color="red" onClick={() => setRedeeming(true)} disabled={canRedeemTogether(sel_ents)==false}>もらった！</Btn>
                        </div>
                    </div>
                </div>
            )}

            {editing!=null && (
                <EntitlementForm store={store} editing={editing=='new' ? null : editing} defaultRecipient={filter} onClose={() => setEditing(null)} />
            )}
            {viewing && <PhotoSheet store={store} photo_id={viewing.photo_id} title={'🎁 '+viewing.item_name} onClose={() => setViewing(null)} />}
            {redeeming && (
                <RedeemForm store={store} selected={sel_ents} onClose={() => setRedeeming(false)} onDone={() => { setRedeeming(false); setSelected([]); }} />
            )}
        </div>
    );
}
