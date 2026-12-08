//セル上限50000 よゆうみて45000
export const PHOTO_LIMIT=45000;
export const SIZE_STEPS=[600, 480, 400, 320, 240, 180];
export const QUALITY_STEPS=[0.72, 0.6, 0.48, 0.36, 0.25];

//大きい順に試して 入ったらそれ
//encodeは(長辺, 画質)→dataURL
export function findSmallEnough(encode: (side: number, q: number) => string, limit=PHOTO_LIMIT): string | null
{
    for(let i=0;i<SIZE_STEPS.length;i++){
        for(let k=0;k<QUALITY_STEPS.length;k++){
            const s=encode(SIZE_STEPS[i], QUALITY_STEPS[k]);
            //console.log(SIZE_STEPS[i], QUALITY_STEPS[k], s.length)
            if(s.length<=limit){
                return s;
            }
        }
    }
    return null;
}//finished

export function fitSize(w: number, h: number, side: number): [number, number]
{
    const big=Math.max(w, h);
    if(big<=side){
        return [w, h]; //大きくはしない
    }
    const r=side/big;
    return [Math.max(1, Math.round(w*r)), Math.max(1, Math.round(h*r))];
}

export function isPhotoData(s: string): boolean
{
    if(s.length>PHOTO_LIMIT){
        return false;
    }
    return /^data:image\/(webp|jpeg|png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(s);
}

export function approxKB(s: string): number
{
    return Math.round(s.length/1024);
}

function loadImage(file: File): Promise<HTMLImageElement>
{
    return new Promise((resolve, reject) => {
        const url=URL.createObjectURL(file);
        const img=new Image();
        img.onload=() => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror=() => { URL.revokeObjectURL(url); reject(new Error('画像がひらけなかった…')); };
        img.src=url;
    });
}

//ここからブラウザだけ
export async function compressImage(file: File): Promise<string>
{
    if(file.type!='' && file.type.startsWith('image/')==false){
        throw new Error('画像じゃないみたい');
    }
    const img=await loadImage(file);
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(ctx==null){
        throw new Error('このブラウザだと写真をちぢめられない…');
    }

    //webpだめな端末はjpeg
    canvas.width=1;
    canvas.height=1;
    const type=canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';

    const encode=(side: number, q: number) => {
        const [w, h]=fitSize(img.naturalWidth, img.naturalHeight, side);
        canvas.width=w;
        canvas.height=h;
        ctx.fillStyle='#fff'; //透明が黒くなる対策
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return canvas.toDataURL(type, q);
    };

    const s=findSmallEnough(encode);
    if(s==null){
        throw new Error('どうしても小さくならなかった…');
    }
    return s;
}
