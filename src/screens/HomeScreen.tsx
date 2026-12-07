import type { Store } from '../useStore'
import { getGiftStatus, sortEntitlements } from '../logic/gift'
import { calcNet, formatYen, pairKey } from '../logic/loan'
import { formatDate, todayStr } from '../logic/date'
import { getName } from '../logic/members'
import type { Loan } from '../types'
import { Btn, Empty, SectionTitle } from '../components/ui'

export function HomeScreen(props: { store: Store, goTab: (t: string) => void })
{
    const { members, entitlements, loans }=props.store.data;
    const today=todayStr();

    const sorted=sortEntitlements(entitlements, today);
    const mishoka=sorted.filter(e => getGiftStatus(e, today)=='mishoka');
    const next_mirai=sorted.filter(e => getGiftStatus(e, today)=='mirai').slice(0, 3);

    //ペアごとの差額
    const groups=new Map<string, Loan[]>();
    loans.filter(l => l.settlement_id=='').forEach(l => {
        const k=pairKey(l.lender_id, l.borrower_id);
        groups.set(k, [...(groups.get(k) ?? []), l]);
    });
    const nets=[...groups.values()].map(ls => ({ net: calcNet(ls), count: ls.length }));

    return (
        <div>
            <SectionTitle right={<button className="link-btn text-sm" onClick={() => props.goTab('gift')}>プレゼントへ</button>}>
                まだもらってないプレゼント
            </SectionTitle>
            {mishoka.length==0 ? <Empty>ぜんぶもらえてる！</Empty> : (
                <div className="card doodle">
                    <span className="tape" />
                    <ul className="space-y-1.5">
                        {mishoka.map(e => (
                            <li key={e.id} className="flex items-baseline justify-between gap-2">
                                <span><span className="text-sm text-pencil">{getName(members, e.recipient_id)}</span> <span className="hl-red font-crayon">{e.title}</span></span>
                                <span className="shrink-0 text-sm text-pencil">{formatDate(e.target_date)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {next_mirai.length>0 && (
                <>
                    <SectionTitle>もうすぐの枠</SectionTitle>
                    <ul className="space-y-1 px-1">
                        {next_mirai.map(e => (
                            <li key={e.id} className="flex items-baseline justify-between gap-2">
                                <span><span className="text-sm text-pencil">{getName(members, e.recipient_id)}</span> {e.title}</span>
                                <span className="shrink-0 text-sm text-pencil">{formatDate(e.target_date)}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <SectionTitle right={<button className="link-btn text-sm" onClick={() => props.goTab('money')}>お金へ</button>}>
                まだ返してないお金
            </SectionTitle>
            {nets.length==0 ? <Empty>貸し借りなし！すっきり</Empty> : (
                <div className="card doodle">
                    <span className="tape blue" />
                    <ul className="space-y-2">
                        {nets.map(({ net, count }) => net && (
                            <li key={net.payer_id+net.payee_id} className="flex items-baseline justify-between gap-2">
                                <span>
                                    {net.amount==0 ? <>{getName(members, net.payer_id)}⇄{getName(members, net.payee_id)}</> : <><b>{getName(members, net.payer_id)}</b> → <b>{getName(members, net.payee_id)}</b></>}
                                    <span className="ml-1 text-sm text-pencil">({count}件)</span>
                                </span>
                                <span className="hl shrink-0 font-crayon text-lg">{net.amount==0 ? 'ちゃら' : formatYen(net.amount)}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2 text-xs text-pencil">ぜんぶ相殺したらこうなるよ</p>
                </div>
            )}

            <div className="mt-8 flex justify-center gap-3">
                <Btn color="yellow" onClick={() => props.goTab('gift')}>🎁 プレゼント</Btn>
                <Btn color="blue" onClick={() => props.goTab('money')}>💴 お金</Btn>
            </div>
        </div>
    );
}
