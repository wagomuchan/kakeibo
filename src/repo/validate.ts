//デモ用のチェック gas/Code.gs と同じルールにしとく
import type { AllData, Photo } from '../types'
import { isDateStr } from '../logic/date'
import { isValidAmount } from '../logic/loan'
import { isPhotoData } from '../logic/photo'

export function isId(s: unknown): boolean
{
    return typeof s=='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

export function needId(s: string, what: string): string
{
    if(isId(s)==false){
        throw new Error(what+' のidがへん');
    }
    return s;
}

export function needDate(s: string, what: string): string
{
    if(isDateStr(s)==false){
        throw new Error(what+' の日付がへん');
    }
    return s;
}

export function needStr(v: unknown, max: number, what: string, required: boolean): string
{
    if(v==null){
        v='';
    }
    if(typeof v!='string'){
        throw new Error(what+' がへん');
    }
    const s=v.trim();
    if(required && s==''){
        throw new Error(what+' がからっぽ');
    }
    if(s.length>max){
        throw new Error(what+' が長すぎ');
    }
    return s;
}

export function needAmount(v: number): number
{
    if(typeof v!='number' || isValidAmount(v)==false){
        throw new Error('金額は1円以上の整数でね');
    }
    return v;
}

export function needMember(data: AllData, id: string, what: string): string
{
    needId(id, what);
    if(data.members.some(m => m.id==id)==false){
        throw new Error(what+' が見つからない');
    }
    return id;
}

//今ついてる写真か 新しく送った写真じゃないとだめ
export function checkPhotoRef(photo_id: string, old_photo_id: string, photo?: Photo)
{
    if(photo){
        needId(photo.id, '写真');
        if(photo.id!=photo_id){
            throw new Error('写真のidがずれてる');
        }
        if(isPhotoData(photo.base64_data)==false){
            throw new Error('写真のデータがへん');
        }
        return;
    }
    if(photo_id!='' && photo_id!=old_photo_id){
        throw new Error('写真が送られてきてない');
    }
}
