import { useState } from 'react'
import type { Loan, Photo, Settlement } from '../types'
import type { Store } from '../useStore'
import { calcNet, formatYen, getPair, isSamePair, isValidAmount, pairKey } from '../logic/loan'
import { formatDate, isDateStr, todayStr } from '../logic/date'
import { getActiveMembers, getName } from '../logic/members'
import { Btn, Check, Empty, Field, MemberChips, SectionTitle, Sheet } from '../components/ui'
import { useConfirm } from '../components/Confirm'
import { CameraMark, PhotoPicker, PhotoSheet } from '../components/Photo'

function LoanForm(props: { store: Store, editing: Loan | null, onClose: () => void })
{
    const { store, editing }=props;
    const members=getActiveMembers(store.data.members);
    const confirm=useConfirm();
    const [lender_id, setLender]=useState(editing?.lender_id ?? '');
    const [borrower_id, setBorrower]=useState(editing?.borrower_id ?? '');
    const [loan_date, setLoanDate]=useState(editing?.loan_date ?? todayStr());
    const [amount_str, setAmountStr]=useState(editing ? String(editing.amount) : '');
    const [memo, setMemo]=useState(editing?.memo ?? '');
    const [photo_id, setPhotoId]=useState(editing?.photo_id ?? ''); //今ついてる方
    const [photo, setPhoto]=useState<Photo | null>(null); //新しくつける方
    const [working, setWorking]=useState(false);

    //全角数字もok
    const amount=Number(amount_str.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0)-0xfee0)).replace(/[,，]/g, ''));

    let err='';
    if(working){
        err='写真をちぢめ中…';
    }else if(lender_id==''){
        err='貸した人をえらんでね';
    }else if(borrower_id=='' || borrower_id==lender_id){
        err='借りた人をえらんでね';
    }else if(isDateStr(loan_date)==false){
        err='日付をいれてね';
    }else if(isValidAmount(amount)==false){
        err='金額は1円以上の整数でね';
    }

    async function save()
    {
        if(err!=''){
            return;
        }
        const l: Loan={
            id: editing?.id ?? crypto.randomUUID(),
            lender_id,
            borrower_id,
            amount,
            loan_date,
            memo: memo.trim(),
            photo_id: photo ? photo.id : photo_id,
            settlement_id: editing?.settlement_id ?? '',
            created_at: editing?.created_at ?? new Date().toISOString(),
        };
        const ok=await store.run(repo => repo.saveLoan(l, photo ?? undefined), editing ? 'なおしたよ' : 'メモしたよ');
        if(ok){
            props.onClose();
        }
    }

    async function remove()
    {
        if(editing==null){
            return;
        }
        if(await confirm(formatYen(editing.amount)+'の貸し借りを消す？', '消す')==false){
            return;
        }
        const ok=await store.run(repo => repo.deleteLoan(editing.id), '消したよ');
        if(ok){
            props.onClose();
        }
    }

    return (
        <Sheet title={editing ? '貸し借りをなおす' : '貸し借りをメモ'} onClose={props.onClose}>
            <Field label="貸した人" group>
                <MemberChips members={members} value={lender_id} onChange={id => { setLender(id); if(id==borrower_id){ setBorrower(''); } }} />
            </Field>
            <Field label="借りた人" group>
                <MemberChips members={members} value={borrower_id} onChange={setBorrower} disabledId={lender_id} />
            </Field>
            <Field label="金額（円）">
                <input className="field font-crayon text-2xl" inputMode="numeric" value={amount_str} onChange={e => setAmountStr(e.target.value)} placeholder="500" />
            </Field>
            <Field label="貸した日">
                <input className="field" type="date" value={loan_date} onChange={e => setLoanDate(e.target.value)} />
            </Field>
            <Field label="なにに？（なくてもいい）">
                <input className="field" value={memo} onChange={e => setMemo(e.target.value)} placeholder="ジュース、本…" maxLength={200} />
            </Field>
            <PhotoPicker store={store} photo_id={photo_id} newPhoto={photo} onPick={setPhoto} onRemove={() => { setPhoto(null); setPhotoId(''); }} onWorking={setWorking} />
            {err!='' && <p className="mb-3 text-sm text-pencil">✎ {err}</p>}
            <div className="flex items-center justify-between gap-3">
                {editing ? <button className="link-btn text-kred" onClick={remove} disabled={store.busy}>これを消す</button> : <span />}
                <Btn color="yellow" onClick={save} busy={store.busy} disabled={err!=''}>{editing ? 'なおす' : 'メモする'}</Btn>
            </div>
        </Sheet>
    );
}

function SettleForm(props: { store: Store, selected: Loan[], onClose: () => void, onDone: () => void })
{
    const { store, selected }=props;
    const members=store.data.members;
    const [settled_date, setSettledDate]=useState(todayStr());
    const [memo, setMemo]=useState('');
    const net=calcNet(selected);

    async function save()
    {
        if(net==null || isDateStr(settled_date)==false){
            return;
        }
        const s: Settlement={
            id: crypto.randomUUID(),
            payer_id: net.payer_id,
            payee_id: net.payee_id,
            net_amount: net.amount,
            settled_date,
            memo: memo.trim(),
            created_at: new Date().toISOString(),
        };
        const ok=await store.run(repo => repo.settleLoans(selected.map(l => l.id), s), '精算したよ！');
        if(ok){
            props.onDone();
        }
    }

    return (
        <Sheet title="精算する" onClose={props.onClose}>
            {net && (
                <div className="card doodle mb-5 text-center">
                    {net.amount==0 ? (
                        <p className="font-crayon text-xl">0円 ちゃら！</p>
                    ) : (
                        <p className="font-crayon text-xl leading-relaxed">
                            {getName(members, net.payer_id)} → {getName(members, net.payee_id)}<br />
                            <span className="hl text-3xl">{formatYen(net.amount)}</span>
                        </p>
                    )}
                    <p className="mt-1 text-sm text-pencil">{selected.length}件をまとめて返済ずみにするよ</p>
                </div>
            )}
            <Field label="精算した日">
                <input className="field" type="date" value={settled_date} onChange={e => setSettledDate(e.target.value)} />
            </Field>
            <Field label="メモ（なくてもいい）">
                <input className="field" value={memo} onChange={e => setMemo(e.target.value)} maxLength={200} />
            </Field>
            <div className="flex justify-end">
                <Btn color="green" onClick={save} busy={store.busy} disabled={net==null || isDateStr(settled_date)==false}>精算した！</Btn>
            </div>
        </Sheet>
    );
}

export function MoneyScreen(props: { store: Store })
{
    const { store }=props;
    const { members, loans, settlements }=store.data;
    const confirm=useConfirm();
    const [filter, setFilter]=useState(''); //pairKey
    const [selected, setSelected]=useState<string[]>([]);
    const [editing, setEditing]=useState<Loan | null | 'new'>(null);
    const [settling, setSettling]=useState(false);
    const [viewing, setViewing]=useState<Loan | null>(null);

    const mihensai=loans
        .filter(l => l.settlement_id=='')
        .sort((a, b) => a.loan_date<b.loan_date ? -1 : 1);

    //ペアのチップ 未返済があるペアだけ
    const pairs: { key: string, a: string, b: string }[]=[];
    for(let i=0;i<mihensai.length;i++){
        const k=pairKey(mihensai[i].lender_id, mihensai[i].borrower_id);
        if(pairs.some(p => p.key==k)==false){
            pairs.push({ key: k, a: mihensai[i].lender_id, b: mihensai[i].borrower_id });
        }
    }
    const shown=mihensai.filter(l => filter=='' || pairKey(l.lender_id, l.borrower_id)==filter);

    const sel_loans=loans.filter(l => selected.includes(l.id));
    const sel_pair=getPair(sel_loans);
    const net=calcNet(sel_loans);

    const shown_ss=settlements
        .map(s => ({ s, ls: loans.filter(l => l.settlement_id==s.id) }))
        .filter(x => x.ls.length>0 && (filter=='' || pairKey(x.s.payer_id, x.s.payee_id)==filter))
        .sort((a, b) => a.s.settled_date<b.s.settled_date ? 1 : -1);

    function toggle(l: Loan)
    {
        if(selected.includes(l.id)){
            setSelected(selected.filter(a => a!=l.id));
            return;
        }
        if(sel_pair && isSamePair(l, sel_pair[0], sel_pair[1])==false){
            return;
        }
        setSelected([...selected, l.id]);
    }

    //ペアの全部えらぶ
    function selectAllOfPair()
    {
        if(sel_pair==null){
            return;
        }
        setSelected(mihensai.filter(l => isSamePair(l, sel_pair[0], sel_pair[1])).map(l => l.id));
    }

    async function cancel(s: Settlement)
    {
        if(await confirm(formatDate(s.settled_date)+'の精算を取り消す？\nぜんぶ未返済にもどるよ', '取り消す')==false){
            return;
        }
        await store.run(repo => repo.cancelSettlement(s.id), '取り消したよ');
    }

    return (
        <div>
            {pairs.length>0 && (
                <div className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
                    <button className="chip shrink-0" aria-pressed={filter==''} onClick={() => setFilter('')}>ぜんぶ</button>
                    {pairs.map(p => (
                        <button key={p.key} className="chip shrink-0" aria-pressed={filter==p.key} onClick={() => setFilter(p.key)}>
                            {getName(members, p.a)}⇄{getName(members, p.b)}
                        </button>
                    ))}
                </div>
            )}

            <SectionTitle right={<Btn small color="yellow" onClick={() => setEditing('new')}>＋ メモする</Btn>}>
                まだ返してない <span className="text-kred">{shown.length}</span>
            </SectionTitle>
            {shown.length==0 ? <Empty>貸し借りなし！すっきり</Empty> : (
                <ul className="space-y-4">
                    {shown.map(l => {
                        const on=selected.includes(l.id);
                        const lock=sel_pair!=null && isSamePair(l, sel_pair[0], sel_pair[1])==false;
                        return (
                            <li key={l.id} className={'card doodle flex items-stretch gap-3'+(lock ? ' opacity-40' : '')}>
                                <button className="flex items-center" onClick={() => toggle(l)} disabled={lock} aria-label="えらぶ" aria-pressed={on}>
                                    <Check on={on} />
                                </button>
                                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(l)}>
                                    <div className="text-sm">
                                        <b>{getName(members, l.lender_id)}</b> が <b>{getName(members, l.borrower_id)}</b> に貸した
                                    </div>
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span className="flex min-w-0 items-center gap-1 text-sm text-pencil">
                                            <span className="truncate">{formatDate(l.loan_date)}{l.memo!='' && ' ・ '+l.memo}</span>
                                            {l.photo_id!='' && <CameraMark />}
                                        </span>
                                        <span className="hl-red shrink-0 font-crayon text-xl">{formatYen(l.amount)}</span>
                                    </div>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <SectionTitle>精算ずみ</SectionTitle>
            {shown_ss.length==0 ? <Empty>まだないよ</Empty> : (
                <ul className="space-y-4">
                    {shown_ss.map(({ s, ls }) => (
                        <li key={s.id} className="card doodle thin">
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm text-pencil">{formatDate(s.settled_date)}</span>
                                <span className="font-crayon">
                                    {s.net_amount==0 ? '0円 ちゃら' : getName(members, s.payer_id)+' → '+getName(members, s.payee_id)+' '+formatYen(s.net_amount)}
                                </span>
                            </div>
                            <ul className="mt-1 text-sm text-pencil">
                                {ls.map(l => (
                                    <li key={l.id} className="flex items-center gap-1">
                                        <span>・{getName(members, l.lender_id)}→{getName(members, l.borrower_id)} {formatYen(l.amount)}{l.memo!='' && '（'+l.memo+'）'}</span>
                                        {l.photo_id!='' && <button onClick={() => setViewing(l)} aria-label="写真を見る" className="p-1"><CameraMark /></button>}
                                    </li>
                                ))}
                            </ul>
                            {s.memo!='' && <p className="mt-1 text-sm text-pencil">メモ：{s.memo}</p>}
                            <div className="mt-1 text-right">
                                <button className="link-btn text-sm" onClick={() => cancel(s)} disabled={store.busy}>取り消す</button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {selected.length>0 && net && (
                <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md px-4">
                    <div className="paper doodle px-3 py-2">
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm">{selected.length}件</span>
                            <span className="font-crayon text-lg">
                                {net.amount==0 ? '0円 ちゃら！' : <>{getName(members, net.payer_id)}→{getName(members, net.payee_id)} <span className="hl">{formatYen(net.amount)}</span></>}
                            </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                            <button className="link-btn text-sm" onClick={selectAllOfPair}>このペア全部</button>
                            <div className="flex gap-2">
                                <Btn small onClick={() => setSelected([])}>やめる</Btn>
                                <Btn small color="green" onClick={() => setSettling(true)}>精算へ</Btn>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {viewing && <PhotoSheet store={store} photo_id={viewing.photo_id} title={(viewing.memo || '貸し借り')+' '+formatYen(viewing.amount)} onClose={() => setViewing(null)} />}
            {editing!=null && <LoanForm store={store} editing={editing=='new' ? null : editing} onClose={() => setEditing(null)} />}
            {settling && <SettleForm store={store} selected={sel_loans} onClose={() => setSettling(false)} onDone={() => { setSettling(false); setSelected([]); }} />}
        </div>
    );
}
