import { parseGasId } from './repo/GasApiRepository'

//localStorageのキー
const MODE_KEY='kashikari_mode';
const GAS_KEY='kashikari_gas_id';
const TOKEN_KEY='kashikari_token';

export type Mode = '' | 'demo' | 'gas'

export type Conn = {
    mode: Mode
    gas_id: string
    token: string
}

export function readConn(): Conn
{
    const m=localStorage.getItem(MODE_KEY);
    return {
        mode: m=='demo' || m=='gas' ? m : '',
        gas_id: localStorage.getItem(GAS_KEY) ?? '',
        token: localStorage.getItem(TOKEN_KEY) ?? '',
    };
}

export function saveConn(c: Conn)
{
    localStorage.setItem(MODE_KEY, c.mode);
    localStorage.setItem(GAS_KEY, c.gas_id);
    localStorage.setItem(TOKEN_KEY, c.token);
}

//?gas=があったらそっちを使う ちがうGASならトークンは捨てる
export function applyGasParam(c: Conn, search: string): Conn
{
    const raw=new URLSearchParams(search).get('gas');
    if(raw==null){
        return c;
    }
    const id=parseGasId(raw);
    if(id==null){
        return c; //へんなのは無視
    }
    if(c.mode=='gas' && c.gas_id==id){
        return c;
    }
    return { mode: 'gas', gas_id: id, token: '' };
}
