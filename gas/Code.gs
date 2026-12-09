// かしかりメモ GAS
// スプレッドシートの「拡張機能 → Apps Script」にまるごと貼る
// 手順は gas/README.md

const SHEETS = {
    members: ['id', 'name', 'is_archived', 'created_at'],
    gift_entitlements: ['id', 'recipient_id', 'giver_id', 'title', 'target_date', 'redemption_id', 'created_at'],
    gift_redemptions: ['id', 'item_name', 'redeemed_date', 'memo', 'photo_id', 'created_at'],
    loans: ['id', 'lender_id', 'borrower_id', 'amount', 'loan_date', 'memo', 'photo_id', 'settlement_id', 'created_at'],
    settlements: ['id', 'payer_id', 'payee_id', 'net_amount', 'settled_date', 'memo', 'created_at'],
    photos: ['id', 'base64_data', 'created_at'],
};

const PHOTO_LIMIT=45000;
const LOGIN_FAIL_MAX=10; //10分で10回まちがえたらちょっと止める

class ApiError extends Error
{
    constructor(code, message)
    {
        super(message);
        this.code=code;
    }
}


// ===== エディタから実行するやつ =====

//最初に1回 合言葉を変えたい時も
function setup()
{
    const ss=SpreadsheetApp.getActiveSpreadsheet();
    Object.keys(SHEETS).forEach(name => {
        let sh=ss.getSheetByName(name);
        if(sh==null){
            sh=ss.insertSheet(name);
        }
        const cols=SHEETS[name];
        sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@'); //日付が勝手に変わらないように
        sh.getRange(1, 1, 1, cols.length).setValues([cols]);
        sh.setFrozenRows(1);
    });

    const props=PropertiesService.getScriptProperties();
    if(props.getProperty('SALT')==null){
        props.setProperty('SALT', Utilities.getUuid());
    }
    if(props.getProperty('TOKEN_SECRET')==null){
        props.setProperty('TOKEN_SECRET', Utilities.getUuid()+Utilities.getUuid());
    }
    if(props.getProperty('AUTH_VERSION')==null){
        props.setProperty('AUTH_VERSION', '1');
    }

    let pass=props.getProperty('NEW_PASSPHRASE');
    if(pass!=null){
        pass=pass.trim();
        props.deleteProperty('NEW_PASSPHRASE'); //平文は残さない
        if(pass.length<6){
            throw new Error('合言葉は6文字以上にしてね');
        }
        props.setProperty('PASS_HASH', hashPass_(pass));
        bumpVersion_(); //前の合言葉の端末はログアウト
        Logger.log('合言葉をセットしたよ');
    }else if(props.getProperty('PASS_HASH')==null){
        //なければ作る
        pass=makePassphrase_();
        props.setProperty('PASS_HASH', hashPass_(pass));
        Logger.log('合言葉を作ったよ → '+pass+'  （メモしたらこのログは気にしなくてOK）');
    }else{
        Logger.log('シートを確認したよ（合言葉はそのまま）');
    }
}//finished

//全部の端末をログアウト
function logoutAll()
{
    bumpVersion_();
    Logger.log('全部の端末をログアウトしたよ');
}


// ===== web app =====

function doGet()
{
    return ContentService.createTextOutput('かしかりメモ API うごいてるよ');
}

function doPost(e)
{
    let res;
    try{
        const req=JSON.parse(e.postData.contents);
        res={ ok: true, data: handle_(req) };
    }catch(err){
        if(err instanceof ApiError){
            res={ ok: false, code: err.code, error: err.message };
        }else{
            //console.error(err)
            res={ ok: false, code: 'server', error: String(err && err.message ? err.message : err) };
        }
    }
    return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(req)
{
    if(req==null || typeof req.action!='string'){
        throw new ApiError('bad', 'へんなリクエスト');
    }
    const p=req.payload || {};
    if(req.action=='login'){
        return login_(p.passphrase);
    }

    checkAuth_(req.auth);

    switch(req.action){
        case 'ping': return { ok: true };
        case 'loadAll': return loadAll_();
        case 'getPhoto': return getPhoto_(p.id);
        case 'saveMember': return withLock_(() => saveMember_(p.member));
        case 'saveEntitlement': return withLock_(() => saveEntitlement_(p.entitlement));
        case 'deleteEntitlement': return withLock_(() => deleteEntitlement_(p.id));
        case 'redeemGifts': return withLock_(() => redeemGifts_(p.entitlement_ids, p.redemption, p.photo));
        case 'cancelRedemption': return withLock_(() => cancelRedemption_(p.redemption_id));
        case 'saveLoan': return withLock_(() => saveLoan_(p.loan, p.photo));
        case 'deleteLoan': return withLock_(() => deleteLoan_(p.id));
        case 'settleLoans': return withLock_(() => settleLoans_(p.loan_ids, p.settlement));
        case 'cancelSettlement': return withLock_(() => cancelSettlement_(p.settlement_id));
    }
    throw new ApiError('bad', 'しらないaction: '+req.action);
}


// ===== 認証 =====

function hashPass_(pass)
{
    const salt=PropertiesService.getScriptProperties().getProperty('SALT');
    const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt+':'+pass, Utilities.Charset.UTF_8);
    return Utilities.base64EncodeWebSafe(bytes);
}

function makeToken_()
{
    const props=PropertiesService.getScriptProperties();
    //合言葉が変わってもトークンが変わるように
    const v='v'+props.getProperty('AUTH_VERSION')+':'+props.getProperty('PASS_HASH');
    const sig=Utilities.computeHmacSha256Signature(v, props.getProperty('TOKEN_SECRET'));
    return Utilities.base64EncodeWebSafe(sig);
}

function bumpVersion_()
{
    const props=PropertiesService.getScriptProperties();
    const v=Number(props.getProperty('AUTH_VERSION') || '0');
    props.setProperty('AUTH_VERSION', String(v+1));
}

function makePassphrase_()
{
    const chars='abcdefghjkmnpqrstuvwxyz23456789'; //まぎらわしいのぬき
    let s='';
    for(let i=0;i<10;i++){
        s+=chars.charAt(Math.floor(Math.random()*chars.length));
        if(i==4){
            s+='-';
        }
    }
    return s;
}

function login_(passphrase)
{
    const props=PropertiesService.getScriptProperties();
    if(props.getProperty('PASS_HASH')==null){
        throw new ApiError('setup', 'まだsetupしてないみたい（gas/README.md見てね）');
    }
    const cache=CacheService.getScriptCache();
    const fails=Number(cache.get('login_fail') || '0');
    if(fails>=LOGIN_FAIL_MAX){
        throw new ApiError('locked', 'まちがいが多いので10分くらい待ってね');
    }
    if(typeof passphrase!='string' || hashPass_(passphrase.trim())!=props.getProperty('PASS_HASH')){
        cache.put('login_fail', String(fails+1), 600);
        Utilities.sleep(800); //!!総当たりよけ
        throw new ApiError('wrong_pass', '合言葉がちがうみたい');
    }
    return { token: makeToken_() };
}

function checkAuth_(token)
{
    const props=PropertiesService.getScriptProperties();
    if(props.getProperty('PASS_HASH')==null){
        throw new ApiError('setup', 'まだsetupしてないみたい');
    }
    if(typeof token!='string' || token=='' || token!=makeToken_()){
        throw new ApiError('auth', 'もう一回合言葉を入れてね');
    }
}


// ===== シート =====

function withLock_(fn)
{
    const lock=LockService.getScriptLock();
    lock.waitLock(20000);
    try{
        return fn();
    }finally{
        lock.releaseLock();
    }
}

function sheet_(name)
{
    const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
    if(sh==null){
        throw new ApiError('setup', 'シート '+name+' がない（setupしてね）');
    }
    return sh;
}

function fromCell_(v)
{
    if(v instanceof Date){
        return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd'); //日付になっちゃってた時
    }
    if(v==null){
        return '';
    }
    return String(v);
}

function toCell_(v)
{
    if(typeof v=='boolean'){
        return v ? 'true' : 'false';
    }
    if(typeof v=='number'){
        return String(v);
    }
    const s=String(v==null ? '' : v);
    //式にならないように
    if(/^[=+\-@]/.test(s)){
        return "'"+s;
    }
    return s;
}

function readRows_(name)
{
    const cols=SHEETS[name];
    const values=sheet_(name).getDataRange().getValues();
    const rows=[];
    for(let i=1;i<values.length;i++){
        if(fromCell_(values[i][0])==''){
            continue; //空行
        }
        const o={};
        for(let k=0;k<cols.length;k++){
            o[cols[k]]=fromCell_(values[i][k]);
        }
        o._row=i+1;
        rows.push(o);
    }
    return rows;
}

function clean_(o)
{
    const r={};
    Object.keys(o).forEach(k => {
        if(k!='_row'){
            r[k]=o[k];
        }
    });
    return r;
}

function writeRow_(name, obj, row)
{
    const cols=SHEETS[name];
    const arr=cols.map(c => toCell_(obj[c]));
    const sh=sheet_(name);
    if(row){
        sh.getRange(row, 1, 1, cols.length).setValues([arr]);
    }else{
        sh.appendRow(arr);
    }
}

function setField_(name, row, field, value)
{
    const col=SHEETS[name].indexOf(field)+1;
    sheet_(name).getRange(row, col).setValue(toCell_(value));
}

//下の行から消す ずれないように
function deleteRows_(name, rows)
{
    const sh=sheet_(name);
    const sorted=rows.slice().sort((a, b) => b-a);
    for(let i=0;i<sorted.length;i++){
        sh.deleteRow(sorted[i]);
    }
}

function findById_(name, id)
{
    if(id==''){
        return null;
    }
    const rows=readRows_(name);
    for(let i=0;i<rows.length;i++){
        if(rows[i].id==id){
            return rows[i];
        }
    }
    return null;
}


// ===== チェック =====

function isId_(s)
{
    return typeof s=='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

function needId_(s, what)
{
    if(isId_(s)==false){
        throw new ApiError('bad', what+' のidがへん');
    }
    return s;
}

function isDate_(s)
{
    if(typeof s!='string' || /^\d{4}-\d{2}-\d{2}$/.test(s)==false){
        return false;
    }
    const d=new Date(s+'T00:00:00Z');
    if(isNaN(d.getTime())){
        return false;
    }
    return d.toISOString().slice(0, 10)==s; //2/30とか
}

function needDate_(s, what)
{
    if(isDate_(s)==false){
        throw new ApiError('bad', what+' の日付がへん');
    }
    return s;
}

function needStr_(v, max, what, required)
{
    if(v==null){
        v='';
    }
    if(typeof v!='string'){
        throw new ApiError('bad', what+' がへん');
    }
    const s=v.trim();
    if(required && s==''){
        throw new ApiError('bad', what+' がからっぽ');
    }
    if(s.length>max){
        throw new ApiError('bad', what+' が長すぎ');
    }
    return s;
}

function needAmount_(v)
{
    if(typeof v!='number' || Number.isSafeInteger(v)==false || v<=0){
        throw new ApiError('bad', '金額は1円以上の整数でね');
    }
    return v;
}

function needMember_(id, what)
{
    needId_(id, what);
    if(findById_('members', id)==null){
        throw new ApiError('bad', what+' が見つからない');
    }
    return id;
}

function needPhoto_(photo, photo_id)
{
    if(photo==null){
        return null;
    }
    needId_(photo.id, '写真');
    if(photo.id!=photo_id){
        throw new ApiError('bad', '写真のidがずれてる');
    }
    const d=photo.base64_data;
    //svgはだめ デモだけ
    if(typeof d!='string' || d.length>PHOTO_LIMIT || /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d)==false){
        throw new ApiError('bad', '写真のデータがへん');
    }
    if(findById_('photos', photo.id)){
        throw new ApiError('bad', '写真のidがかぶってる');
    }
    return { id: photo.id, base64_data: d, created_at: now_() };
}

//今ついてる写真か、新しく送ってきた写真じゃないとだめ
function checkPhotoId_(photo_id, old_photo_id, photo)
{
    if(photo_id=='' || photo_id==old_photo_id){
        return;
    }
    if(photo==null){
        throw new ApiError('bad', '写真が送られてきてない');
    }
}

function now_()
{
    return new Date().toISOString();
}


// ===== 読む =====

function loadAll_()
{
    return {
        members: readRows_('members').map(r => {
            const o=clean_(r);
            o.is_archived=(o.is_archived=='true' || o.is_archived=='TRUE');
            return o;
        }),
        entitlements: readRows_('gift_entitlements').map(clean_),
        redemptions: readRows_('gift_redemptions').map(clean_),
        loans: readRows_('loans').map(r => {
            const o=clean_(r);
            o.amount=Number(o.amount);
            return o;
        }),
        settlements: readRows_('settlements').map(r => {
            const o=clean_(r);
            o.net_amount=Number(o.net_amount);
            return o;
        }),
    };
}

function getPhoto_(id)
{
    needId_(id, '写真');
    const r=findById_('photos', id);
    if(r==null){
        return null;
    }
    return clean_(r);
}


// ===== 書く =====

function saveMember_(m)
{
    if(m==null){
        throw new ApiError('bad', 'メンバーがない');
    }
    needId_(m.id, 'メンバー');
    const name=needStr_(m.name, 20, '名前', true);
    const rows=readRows_('members');
    if(rows.some(r => r.name==name && r.id!=m.id)){
        throw new ApiError('bad', 'おなじ名前がいるよ');
    }
    const old=rows.find(r => r.id==m.id);
    writeRow_('members', {
        id: m.id,
        name: name,
        is_archived: m.is_archived===true,
        created_at: old ? old.created_at : now_(),
    }, old ? old._row : null);
    return null;
}

function saveEntitlement_(e)
{
    if(e==null){
        throw new ApiError('bad', '枠がない');
    }
    needId_(e.id, '枠');
    const recipient_id=needMember_(e.recipient_id, 'もらう人');
    //贈る人は,区切りで何人でも
    if(e.giver_id!=null && typeof e.giver_id!='string'){
        throw new ApiError('bad', '贈る人がへん');
    }
    const givers=[];
    (e.giver_id || '').split(',').forEach(g => {
        if(g!='' && g!=recipient_id && givers.indexOf(g)<0){
            givers.push(needMember_(g, '贈る人'));
        }
    });
    if(givers.length>20){
        throw new ApiError('bad', '贈る人が多すぎ');
    }
    const old=findById_('gift_entitlements', e.id);
    writeRow_('gift_entitlements', {
        id: e.id,
        recipient_id: recipient_id,
        giver_id: givers.join(','),
        title: needStr_(e.title, 40, 'イベント名', true),
        target_date: needDate_(e.target_date, '対象の日'),
        redemption_id: old ? old.redemption_id : '', //ここでは変えない
        created_at: old ? old.created_at : now_(),
    }, old ? old._row : null);
    return null;
}

function deleteEntitlement_(id)
{
    needId_(id, '枠');
    const old=findById_('gift_entitlements', id);
    if(old==null){
        return null;
    }
    if(old.redemption_id!=''){
        throw new ApiError('bad', '消化済みの枠は消せないよ（先に消化を取り消してね）');
    }
    deleteRows_('gift_entitlements', [old._row]);
    return null;
}

function redeemGifts_(ids, r, photo)
{
    if(Array.isArray(ids)==false || ids.length==0 || r==null){
        throw new ApiError('bad', 'えらんだ枠がない');
    }
    needId_(r.id, '消化');
    const all=readRows_('gift_entitlements');
    const targets=[];
    for(let i=0;i<ids.length;i++){
        const e=all.find(a => a.id==ids[i]);
        if(e==null || e.redemption_id!=''){
            throw new ApiError('bad', 'もう消化済みか、見つからない枠があるよ');
        }
        if(targets.length>0 && targets[0].recipient_id!=e.recipient_id){
            throw new ApiError('bad', 'ちがう人の枠はまとめられないよ');
        }
        if(targets.indexOf(e)<0){
            targets.push(e);
        }
    }
    const photo_id=r.photo_id ? needId_(r.photo_id, '写真') : '';
    checkPhotoId_(photo_id, '', photo);
    const p=needPhoto_(photo, photo_id);

    const red={
        id: r.id,
        item_name: needStr_(r.item_name, 60, '買ったモノ', true),
        redeemed_date: needDate_(r.redeemed_date, '消化した日'),
        memo: needStr_(r.memo, 200, 'メモ', false),
        photo_id: photo_id,
        created_at: now_(),
    };
    if(findById_('gift_redemptions', red.id)){
        throw new ApiError('bad', '消化のidがかぶってる');
    }
    if(p){
        writeRow_('photos', p);
    }
    writeRow_('gift_redemptions', red);
    targets.forEach(e => setField_('gift_entitlements', e._row, 'redemption_id', red.id));
    return null;
}

function cancelRedemption_(id)
{
    needId_(id, '消化');
    const r=findById_('gift_redemptions', id);
    readRows_('gift_entitlements').forEach(e => {
        if(e.redemption_id==id){
            setField_('gift_entitlements', e._row, 'redemption_id', '');
        }
    });
    if(r){
        deleteRows_('gift_redemptions', [r._row]);
        removePhoto_(r.photo_id);
    }
    return null;
}

function removePhoto_(id)
{
    if(id==''){
        return;
    }
    const p=findById_('photos', id);
    if(p){
        deleteRows_('photos', [p._row]);
    }
}

function saveLoan_(l, photo)
{
    if(l==null){
        throw new ApiError('bad', '貸し借りがない');
    }
    needId_(l.id, '貸し借り');
    const lender_id=needMember_(l.lender_id, '貸した人');
    const borrower_id=needMember_(l.borrower_id, '借りた人');
    if(lender_id==borrower_id){
        throw new ApiError('bad', '自分に貸すのはなし');
    }
    const old=findById_('loans', l.id);
    if(old && old.settlement_id!=''){
        throw new ApiError('bad', '精算済みはなおせないよ（先に精算を取り消してね）');
    }
    const old_photo=old ? old.photo_id : '';
    const photo_id=l.photo_id ? needId_(l.photo_id, '写真') : '';
    checkPhotoId_(photo_id, old_photo, photo);
    const p=needPhoto_(photo, photo_id);

    if(p){
        writeRow_('photos', p);
    }
    writeRow_('loans', {
        id: l.id,
        lender_id: lender_id,
        borrower_id: borrower_id,
        amount: needAmount_(l.amount),
        loan_date: needDate_(l.loan_date, '貸した日'),
        memo: needStr_(l.memo, 200, 'メモ', false),
        photo_id: photo_id,
        settlement_id: '',
        created_at: old ? old.created_at : now_(),
    }, old ? old._row : null);
    if(old_photo!='' && old_photo!=photo_id){
        removePhoto_(old_photo);
    }
    return null;
}

function deleteLoan_(id)
{
    needId_(id, '貸し借り');
    const old=findById_('loans', id);
    if(old==null){
        return null;
    }
    if(old.settlement_id!=''){
        throw new ApiError('bad', '精算済みは消せないよ（先に精算を取り消してね）');
    }
    deleteRows_('loans', [old._row]);
    removePhoto_(old.photo_id);
    return null;
}

//差額はこっちでも計算しなおす 送られてきた金額は信じない
function calcNet_(ls)
{
    const a=ls[0].lender_id;
    const b=ls[0].borrower_id;
    let a_kashi=0;
    for(let i=0;i<ls.length;i++){
        const l=ls[i];
        if(l.lender_id==a && l.borrower_id==b){
            a_kashi+=Number(l.amount);
        }else if(l.lender_id==b && l.borrower_id==a){
            a_kashi-=Number(l.amount);
        }else{
            throw new ApiError('bad', 'ちがうペアがまざってる');
        }
    }
    if(a_kashi>0){
        return { payer_id: b, payee_id: a, amount: a_kashi };
    }else if(a_kashi<0){
        return { payer_id: a, payee_id: b, amount: -a_kashi };
    }
    return { payer_id: b, payee_id: a, amount: 0 };
}

function settleLoans_(ids, s)
{
    if(Array.isArray(ids)==false || ids.length==0 || s==null){
        throw new ApiError('bad', 'えらんだ項目がない');
    }
    needId_(s.id, '精算');
    const all=readRows_('loans');
    const targets=[];
    for(let i=0;i<ids.length;i++){
        const l=all.find(a => a.id==ids[i]);
        if(l==null || l.settlement_id!=''){
            throw new ApiError('bad', 'もう精算済みか、見つからない項目があるよ');
        }
        if(targets.indexOf(l)<0){
            targets.push(l);
        }
    }
    const net=calcNet_(targets);
    if(findById_('settlements', s.id)){
        throw new ApiError('bad', '精算のidがかぶってる');
    }
    writeRow_('settlements', {
        id: s.id,
        payer_id: net.payer_id,
        payee_id: net.payee_id,
        net_amount: net.amount,
        settled_date: needDate_(s.settled_date, '精算した日'),
        memo: needStr_(s.memo, 200, 'メモ', false),
        created_at: now_(),
    });
    targets.forEach(l => setField_('loans', l._row, 'settlement_id', s.id));
    return null;
}

function cancelSettlement_(id)
{
    needId_(id, '精算');
    readRows_('loans').forEach(l => {
        if(l.settlement_id==id){
            setField_('loans', l._row, 'settlement_id', '');
        }
    });
    const s=findById_('settlements', id);
    if(s){
        deleteRows_('settlements', [s._row]);
    }
    return null;
}
