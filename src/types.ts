//シートの列名そのまま

export type Member = {
    id: string
    name: string
    is_archived: boolean
    created_at: string
}

export type GiftEntitlement = {
    id: string
    recipient_id: string
    giver_id: string //任意 なしは空 複数は,区切り
    title: string
    target_date: string //YYYY-MM-DD
    redemption_id: string //未消化なら空
    created_at: string
}

export type GiftRedemption = {
    id: string
    item_name: string
    redeemed_date: string
    memo: string
    photo_id: string
    created_at: string
}

export type Loan = {
    id: string
    lender_id: string
    borrower_id: string
    amount: number
    loan_date: string
    memo: string
    photo_id: string
    settlement_id: string //未返済なら空
    created_at: string
}

export type Settlement = {
    id: string
    payer_id: string
    payee_id: string
    net_amount: number
    settled_date: string
    memo: string
    created_at: string
}

export type AllData = {
    members: Member[]
    entitlements: GiftEntitlement[]
    redemptions: GiftRedemption[]
    loans: Loan[]
    settlements: Settlement[]
}

//一覧には入れない 開いた時だけ取る
export type Photo = {
    id: string
    base64_data: string //data:image/...;base64,... まるごと
    created_at: string
}
