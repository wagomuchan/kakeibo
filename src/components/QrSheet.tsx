import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { Btn, Sheet } from './ui'

export function makeQrUrl(gas_id: string): string
{
    //#とかはつけない
    return location.origin+location.pathname+'?gas='+encodeURIComponent(gas_id);
}

export function QrSheet(props: { gas_id: string, onClose: () => void })
{
    const url=makeQrUrl(props.gas_id);
    const [svg, setSvg]=useState('');
    const [copied, setCopied]=useState(false);

    useEffect(() => {
        QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#3a3330', light: '#ffffff' } })
            .then(setSvg)
            .catch(() => setSvg(''));
    }, [url]);

    async function copy()
    {
        try{
            await navigator.clipboard.writeText(url);
            setCopied(true);
        }catch{
            setCopied(false); //コピーできない端末もある
        }
    }

    return (
        <Sheet title="冷蔵庫に貼るQR" onClose={props.onClose}>
            <div className="qr-print relative mx-auto w-60 rotate-[-1deg] border border-pencil/25 bg-white p-3">
                <span className="tape" />
                {svg!='' ? <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="py-16 text-center text-pencil">…</p>}
                <p className="mt-1 text-center font-crayon">かしかりメモ</p>
            </div>
            <p className="mt-4 text-center text-xs text-pencil">合言葉はQRに入ってないよ。合言葉は別のメモでね</p>
            <p className="mt-3 break-all text-xs text-pencil">{url}</p>
            <div className="mt-4 flex justify-center gap-3">
                <Btn small onClick={copy}>{copied ? 'コピーした！' : 'URLをコピー'}</Btn>
                <Btn small color="yellow" onClick={() => window.print()} disabled={svg==''}>印刷する</Btn>
            </div>
            {/* 印刷用 */}
            {svg!='' && createPortal(
                <div className="qr-print-page">
                    <p className="mb-6 font-crayon text-3xl">かしかりメモ</p>
                    <div dangerouslySetInnerHTML={{ __html: svg }} />
                    <p className="mt-6 text-base">スマホのカメラで読んでね</p>
                    <p className="mt-1 text-sm">合言葉は家族のメモを見てね</p>
                </div>,
                document.body,
            )}
        </Sheet>
    );
}
