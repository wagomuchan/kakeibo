//テスト用 GASのにせもの
import { createHash, createHmac, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import type { FetchLike } from '../repo/GasApiRepository'

class FakeRange
{
    sh: FakeSheet
    r: number
    c: number
    nr: number
    nc: number

    constructor(sh: FakeSheet, r: number, c: number, nr: number, nc: number)
    {
        this.sh=sh; this.r=r; this.c=c; this.nr=nr; this.nc=nc;
    }

    getValues()
    {
        const out: unknown[][]=[];
        for(let i=0;i<this.nr;i++){
            const row=[];
            for(let k=0;k<this.nc;k++){
                row.push(this.sh.rows[this.r-1+i]?.[this.c-1+k] ?? '');
            }
            out.push(row);
        }
        return out;
    }

    setValues(v: unknown[][])
    {
        if(v.length!=this.nr || v[0].length!=this.nc){
            throw new Error('setValues size mismatch');
        }
        for(let i=0;i<this.nr;i++){
            for(let k=0;k<this.nc;k++){
                this.sh.put(this.r-1+i, this.c-1+k, v[i][k]);
            }
        }
        return this;
    }

    setValue(v: unknown)
    {
        this.sh.put(this.r-1, this.c-1, v);
        return this;
    }

    setNumberFormat() { return this; }
}

class FakeSheet
{
    rows: unknown[][]=[]

    //本物みたいに先頭の'は消える 長いのはエラー
    put(r: number, c: number, v: unknown)
    {
        while(this.rows.length<=r){
            this.rows.push([]);
        }
        let x=v;
        if(typeof x=='string'){
            if(x.length>50000){
                throw new Error('セルの上限こえ');
            }
            if(x.startsWith("'")){
                x=x.slice(1);
            }else if(x.startsWith('=')){
                throw new Error('式になっちゃう: '+x);
            }
        }
        this.rows[r][c]=x;
    }

    width() { return Math.max(1, ...this.rows.map(r => r.length)); }
    getDataRange() { return new FakeRange(this, 1, 1, this.rows.length, this.width()); }
    getRange(r: number, c: number, nr=1, nc=1) { return new FakeRange(this, r, c, nr, nc); }
    getMaxRows() { return 1000; }
    getLastRow() { return this.rows.length; }
    appendRow(arr: unknown[])
    {
        const r=this.rows.length;
        arr.forEach((v, k) => this.put(r, k, v));
        return this;
    }
    deleteRow(r: number) { this.rows.splice(r-1, 1); }
    setFrozenRows() {}
}

export function makeFakeGas(passphrase='himitsu-123')
{
    const sheets=new Map<string, FakeSheet>();
    const props=new Map<string, string>();
    const cache=new Map<string, string>();
    const logs: string[]=[];
    const toBytes=(b: Buffer) => [...b].map(x => x>127 ? x-256 : x); //javaっぽい符号つき

    const ctx: Record<string, unknown>={
        SpreadsheetApp: {
            getActiveSpreadsheet: () => ({
                getSheetByName: (n: string) => sheets.get(n) ?? null,
                insertSheet: (n: string) => { const s=new FakeSheet(); sheets.set(n, s); return s; },
            }),
        },
        PropertiesService: {
            getScriptProperties: () => ({
                getProperty: (k: string) => props.get(k) ?? null,
                setProperty: (k: string, v: string) => { props.set(k, v); },
                deleteProperty: (k: string) => { props.delete(k); },
            }),
        },
        CacheService: {
            getScriptCache: () => ({
                get: (k: string) => cache.get(k) ?? null,
                put: (k: string, v: string) => { cache.set(k, v); },
                remove: (k: string) => { cache.delete(k); },
            }),
        },
        LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
        Utilities: {
            DigestAlgorithm: { SHA_256: 'sha256' },
            Charset: { UTF_8: 'utf8' },
            computeDigest: (_a: string, s: string) => toBytes(createHash('sha256').update(s, 'utf8').digest()),
            computeHmacSha256Signature: (v: string, k: string) => toBytes(createHmac('sha256', k).update(v, 'utf8').digest()),
            base64EncodeWebSafe: (b: number[]) => Buffer.from(b.map(x => x<0 ? x+256 : x)).toString('base64url')+'=',
            getUuid: () => randomUUID(),
            formatDate: (d: Date) => d.toISOString().slice(0, 10),
            sleep: () => {},
        },
        Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
        ContentService: {
            MimeType: { JSON: 'json' },
            createTextOutput: (s: string) => ({ setMimeType() { return this; }, getContent: () => s }),
        },
        Logger: { log: (s: string) => { logs.push(s); } },
    };
    vm.createContext(ctx);
    const code=readFileSync(fileURLToPath(new URL('../../gas/Code.gs', import.meta.url)), 'utf8');
    vm.runInContext(code, ctx);

    props.set('NEW_PASSPHRASE', passphrase);
    (ctx.setup as () => void)();

    const sent: { headers: Record<string, string>, body: string }[]=[];

    //fetchのかわりにdoPostをよぶ
    const fetchImpl: FetchLike=async (_url, init) => {
        sent.push({ headers: init.headers, body: init.body });
        const out=(ctx.doPost as (e: unknown) => { getContent: () => string })({ postData: { contents: init.body } });
        const text=out.getContent();
        return { ok: true, status: 200, json: async () => JSON.parse(text) };
    };

    return { ctx, sheets, props, cache, logs, fetchImpl, sent };
}
