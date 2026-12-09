import type { AllData, Photo } from '../types'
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
    const p1=crypto.randomUUID();
    const p2=crypto.randomUUID();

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
            { id: crypto.randomUUID(), recipient_id: hana, giver_id: papa+','+mama, title: 'こどもの日', target_date: d(120), redemption_id: r1, created_at: now },
        ],
        redemptions: [
            { id: r1, item_name: '自転車', redeemed_date: d(-55), memo: '2つ分まとめて', photo_id: p1, created_at: now },
        ],
        loans: [
            { id: crypto.randomUUID(), lender_id: mama, borrower_id: taro, amount: 500, loan_date: d(-20), memo: '文房具', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: taro, borrower_id: mama, amount: 200, loan_date: d(-9), memo: 'ジュース立て替え', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: mama, borrower_id: taro, amount: 1200, loan_date: d(-3), memo: 'ゲームの課金', photo_id: '', settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: papa, borrower_id: mama, amount: 3000, loan_date: d(-6), memo: 'スーパー', photo_id: p2, settlement_id: '', created_at: now },
            { id: crypto.randomUUID(), lender_id: papa, borrower_id: hana, amount: 800, loan_date: d(-30), memo: '本', photo_id: '', settlement_id: s1, created_at: now },
            { id: crypto.randomUUID(), lender_id: hana, borrower_id: papa, amount: 300, loan_date: d(-25), memo: 'おかし', photo_id: '', settlement_id: s1, created_at: now },
        ],
        settlements: [
            { id: s1, payer_id: hana, payee_id: papa, net_amount: 500, settled_date: d(-15), memo: 'おこづかいから', created_at: now },
        ],
    };
}

//日本語まじりでもbase64にする
function toBase64(s: string): string
{
    const bytes=new TextEncoder().encode(s);
    let bin='';
    for(let i=0;i<bytes.length;i++){
        bin+=String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
}

function svgData(svg: string): string
{
    return 'data:image/svg+xml;base64,'+toBase64(svg);
}

//クレヨンでかいた自転車
const BIKE=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
<rect width="400" height="300" fill="#fdf8e8"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M92 214c-2-30 22-54 50-52 27 2 46 26 42 52-4 27-27 42-51 40-24-2-40-18-41-40z" stroke="#3a3330" stroke-width="7"/>
<path d="M232 210c0-29 24-50 50-48 28 2 46 26 42 52-4 26-29 42-52 39-23-3-40-20-40-43z" stroke="#3a3330" stroke-width="7"/>
<path d="M137 212l52-78 92 3-4 74M190 135l52 79h-104M187 131l-10-26M164 103l32 1M282 139l-8-34 30-6" stroke="#d94f3b" stroke-width="9"/>
<path d="M40 268c80-6 240-8 330-2" stroke="#4a8f55" stroke-width="6" opacity=".6"/>
<path d="M318 52c14 2 22 14 18 26-6 12-22 14-30 4-8-12 0-30 12-30z" stroke="#f1c33f" stroke-width="7"/>
</g>
</svg>`;

//レシートっぽい紙
const RECEIPT=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">
<rect width="300" height="400" fill="#e9dfc6"/>
<path d="M60 30h180v320l-15-10-15 10-15-10-15 10-15-10-15 10-15-10-15 10-15-10-15 10-15-10-15 10z" fill="#fff" stroke="#bbb" stroke-width="2"/>
<g font-family="sans-serif" fill="#3a3330">
<text x="150" y="80" font-size="22" text-anchor="middle">スーパー</text>
<text x="80" y="130" font-size="15">やさい</text><text x="220" y="130" font-size="15" text-anchor="end">¥820</text>
<text x="80" y="160" font-size="15">おにく</text><text x="220" y="160" font-size="15" text-anchor="end">¥1,480</text>
<text x="80" y="190" font-size="15">ぎゅうにゅう</text><text x="220" y="190" font-size="15" text-anchor="end">¥700</text>
<path d="M80 212h140" stroke="#3a3330" stroke-dasharray="4 4"/>
<text x="80" y="245" font-size="18">ごうけい</text><text x="220" y="245" font-size="18" text-anchor="end">¥3,000</text>
</g>
</svg>`;

export function makeDemoPhotos(data: AllData): Record<string, Photo>
{
    const now=new Date().toISOString();
    const ps: Record<string, Photo>={};
    data.redemptions.forEach(r => {
        if(r.photo_id!=''){
            ps[r.photo_id]={ id: r.photo_id, base64_data: svgData(BIKE), created_at: now };
        }
    });
    data.loans.forEach(l => {
        if(l.photo_id!=''){
            ps[l.photo_id]={ id: l.photo_id, base64_data: svgData(RECEIPT), created_at: now };
        }
    });
    return ps;
}
