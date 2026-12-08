import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Btn } from './ui'

type Ask = { text: string, ok: string, resolve: (v: boolean) => void }

const ConfirmCtx=createContext<(text: string, ok?: string) => Promise<boolean>>(async () => false);

export function useConfirm()
{
    return useContext(ConfirmCtx);
}

export function ConfirmProvider(props: { children: ReactNode })
{
    const [ask, setAsk]=useState<Ask | null>(null);

    const confirm=useCallback((text: string, ok='うん') => {
        return new Promise<boolean>(resolve => setAsk({ text, ok, resolve }));
    }, []);

    function answer(v: boolean)
    {
        ask?.resolve(v);
        setAsk(null);
    }

    return (
        <ConfirmCtx.Provider value={confirm}>
            {props.children}
            {ask && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 px-6" onClick={() => answer(false)}>
                    <div className="paper doodle w-full max-w-xs -rotate-1 px-5 pb-5 pt-6" onClick={e => e.stopPropagation()} role="alertdialog">
                        <span className="tape pink" />
                        <p className="mb-5 whitespace-pre-line text-center leading-relaxed">{ask.text}</p>
                        <div className="flex justify-center gap-3">
                            <Btn onClick={() => answer(false)}>やめる</Btn>
                            <Btn color="red" onClick={() => answer(true)}>{ask.ok}</Btn>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmCtx.Provider>
    );
}
