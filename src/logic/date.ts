//toISOStringはUTCになるのでだめ
export function toDateStr(d: Date): string
{
    const y=d.getFullYear();
    const m=String(d.getMonth()+1).padStart(2,'0');
    const day=String(d.getDate()).padStart(2,'0');
    return y+'-'+m+'-'+day;
}

export function todayStr(): string
{
    return toDateStr(new Date());
}

export function isDateStr(s: string): boolean
{
    if(/^\d{4}-\d{2}-\d{2}$/.test(s)==false){
        return false;
    }
    const d=new Date(s+'T00:00:00');
    if(Number.isNaN(d.getTime())){
        return false;
    }
    return toDateStr(d)==s; //2/30とかはじく
}//finished

export function formatDate(s: string): string
{
    if(isDateStr(s)==false){
        return s;
    }
    const [y, m, d]=s.split('-');
    return y+'/'+Number(m)+'/'+Number(d);
}
