import { Btn } from '../components/ui'

export function WelcomeScreen(props: { onDemo: () => void, gasParam: string })
{
    return (
        <div className="flex min-h-dvh flex-col">
            <div className="rings mt-3" />
            <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16">
                <h1 className="mb-2 text-center font-crayon text-4xl"><span className="crayon-line">かしかりメモ</span></h1>
                <p className="mb-10 text-center text-pencil">家族の「あれ、どうなったっけ？」を<br />ちゃんと覚えておくメモ</p>

                <div className="card doodle mb-6">
                    <span className="tape" />
                    <ul className="space-y-2 text-sm">
                        <li>🎁 プレゼントをもらう権利（後回し・まとめ・前借り）</li>
                        <li>💴 お金の貸し借り（差額でまとめて精算）</li>
                    </ul>
                </div>

                {props.gasParam!='' && (
                    <p className="mb-4 text-center text-sm text-kred">GASへの接続はまだじゅんび中だよ（Phase 3）</p>
                )}

                <div className="flex flex-col items-center gap-4">
                    <Btn color="yellow" onClick={props.onDemo}>デモモードで試す</Btn>
                    <Btn disabled>自分のGASに接続する（じゅんび中）</Btn>
                </div>
                <p className="mt-6 text-center text-xs text-pencil">デモのデータはこのブラウザの中だけに保存されるよ</p>
            </div>
        </div>
    );
}
