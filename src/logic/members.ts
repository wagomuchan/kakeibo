import type { Member } from '../types'

export function getName(ms: Member[], id: string): string
{
    if(id==''){
        return '';
    }
    const m=ms.find(a => a.id==id);
    if(m==undefined){
        return '（だれ？）';
    }
    return m.name;
}

export function getActiveMembers(ms: Member[]): Member[]
{
    return ms.filter(m => m.is_archived==false);
}
