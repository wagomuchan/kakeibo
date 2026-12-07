import type { AllData } from '../types'
import { toDateStr } from '../logic/date'

//今日からずらした日付
function d(days: number): string
{
    const t=new Date();
    t.setDate(t.getDate()+days);
    return toDateStr(t);
}

export function makeDemoData(): AllData
{
    const now=new Date().toISOString();
    const papa=crypto.randomUUID();
    const mama=crypto.randomUUID();
    const taro=crypto.randomUUID();
    const hana=crypto.randomUUID();

    const r1=crypto.randomUUID();
    const s1=crypto.randomUUID();

    return {
        members: [
            { id: papa, name: 'パパ', is_archived: false, created_at: now },
            { id: mama, name: 'ママ', is_archived: false, created_at: now },
            { id: taro, name: 'たろう', is_archived: false, created_at: now },
            { id: hana, name: 'はな', is_archived: false, created_at: now },
        ],
        entitlements: [
            { id: crypto.randomUUID(), recipient_id: taro, giver_id: '', title: '誕生日', target_date: d(-40), redemption_id: '', created_at: now },
            { id: crypto.randomUUID(), recipient_id: taro, giver_id: papa, title: '合格祝い', target_date: d(-12), redemption_id: '', created_at: now },
            { id: crypto.randomUUID(), recipient_id: taro, giver_id: '', title: 'クリスマス', target_date: d(18), redemption_id: '', created_at: now },
            { id: crypto.randomUUID(), recipient_id: hana, giver_id: '', title: 'クリスマス', target_date: d(18), redemption_id: '', created_at: now },
            //合算＋前借りの例
            { id: crypto.randomUUID(), recipient_id: hana, giver_id: '', title: '誕生日', target_date: d(-60), redemption_id: r1, created_at: now },
            { id: crypto.randomUUID(), recipient_id: hana, giver_id: mama, title: 'こどもの日', target_date: d(120), redemption_id: r1, created_at: now },
        ],
        redemptions: [
            { id: r1, item_name: '自転車', redeemed_date: d(-55), memo: '2つ分まとめて', photo_id: '', created_at: now },
        ],
        loans: [
            { id: crypto.randomUUID(), lender_id: mama, borrower_id: taro, amount: 500, loan_date: d(-20), memo: '文房具', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: taro, borrower_id: mama, amount: 200, loan_date: d(-9), memo: 'ジュース立て替え', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: mama, borrower_id: taro, amount: 1200, loan_date: d(-3), memo: 'ゲームの課金', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: papa, borrower_id: mama, amount: 3000, loan_date: d(-6), memo: 'スーパー', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: papa, borrower_id: hana, amount: 800, loan_date: d(-30), memo: '本', photo_id: '', settlement_id: s1, created_at: now },
            { id: crypto.randomUUID(), lender_id: hana, borrower_id: papa, amount: 300, loan_date: d(-25), memo: 'おかし', photo_id: '', settlement_id: s1, created_at: now },
        ],
        settlements: [
            { id: s1, payer_id: hana, payee_id: papa, net_amount: 500, settled_date: d(-15), memo: 'おこづかいから', created_at: now },
        ],
    };
}
