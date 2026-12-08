import { useCallback, useEffect, useMemo, useState } from 'react'
import { LocalStorageRepository } from './repo/LocalStorageRepository'
import { GasApiRepository } from './repo/GasApiRepository'
import type { Repository } from './repo/Repository'
import { applyGasParam, readConn, saveConn, type Conn } from './connection'
import { LoginScreen } from './screens/LoginScreen'
import { useStore } from './useStore'
import { DoodleDefs, TabIcon } from './components/ui'
import { ConfirmProvider } from './components/Confirm'
import { HomeScreen } from './screens/HomeScreen'
import { GiftScreen } from './screens/GiftScreen'
import { MoneyScreen } from './screens/MoneyScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { WelcomeScreen } from './screens/WelcomeScreen'

const TABS=[
    { id: 'home', label: 'ホーム' },
    { id: 'gift', label: 'プレゼント' },
    { id: 'money', label: 'お金' },
    { id: 'settings', label: '設定' },
] as const;

type TabId = typeof TABS[number]['id']

function readTab(): TabId
{
    const h=location.hash.replace('#', '');
    const t=TABS.find(a => a.id==h);
    if(t){
        return t.id;
    }
    return 'home';
}

function Main(props: { conn: Conn, onLeave: () => void, onLogout: () => void, onAuthError: () => void })
{
    const { conn, onAuthError }=props;
    const repo: Repository=useMemo(() => {
        if(conn.mode=='gas'){
            return new GasApiRepository(conn.gas_id, conn.token, onAuthError);
        }
        return new LocalStorageRepository();
    }, [conn.mode, conn.gas_id, conn.token, onAuthError]);
    const store=useStore(repo);
    const mode=conn.mode;
    const [tab, setTab]=useState<TabId>(readTab());

    useEffect(() => {
        const f=() => setTab(readTab());
        window.addEventListener('hashchange', f);
        return () => window.removeEventListener('hashchange', f);
    }, []);

    function goTab(t: string)
    {
        location.hash=t;
        window.scrollTo(0, 0);
    }

    function resetDemo()
    {
        if(repo instanceof LocalStorageRepository){
            repo.reset();
            store.reload();
        }
    }

    //メッセージは少したったら消す
    useEffect(() => {
        if(store.message==''){
            return;
        }
        const t=setTimeout(store.clearMessage, 2600);
        return () => clearTimeout(t);
    }, [store.message, store.clearMessage]);

    const title=TABS.find(a => a.id==tab)?.label ?? '';

    return (
        <div className="mx-auto min-h-dvh max-w-md">
            <header className="paper sticky top-0 z-10 pt-[env(safe-area-inset-top)]">
                <div className="rings pt-2" />
                <div className="flex items-baseline justify-between px-5 pb-2 pt-1">
                    <h1 className="font-crayon text-2xl"><span className="crayon-line">{tab=='home' ? 'かしかりメモ' : title}</span></h1>
                    {mode=='demo' && <span className="-rotate-3 border-2 border-dashed border-kblue px-1.5 text-xs text-kblue">デモ</span>}
                </div>
            </header>

            <main className="paper min-h-[calc(100dvh-4rem)] px-4 pb-40 pt-2">
                {store.loading ? (
                    <p className="py-20 text-center font-crayon text-pencil"><span className="scribbling">✎</span> よみこみ中…</p>
                ) : (
                    <>
                        {tab=='home' && <HomeScreen store={store} goTab={goTab} />}
                        {tab=='gift' && <GiftScreen store={store} />}
                        {tab=='money' && <MoneyScreen store={store} />}
                        {tab=='settings' && <SettingsScreen store={store} conn={conn} onResetDemo={resetDemo} onLeave={props.onLeave} onLogout={props.onLogout} />}
                    </>
                )}
            </main>

            {store.message!='' && (
                <div className="pointer-events-none fixed inset-x-0 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-6" role="status">
                    <p className="toast-in paper doodle px-4 py-2 font-crayon">{store.message}</p>
                </div>
            )}

            <nav className="tabbar paper fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md pb-[env(safe-area-inset-bottom)]">
                <ul className="grid grid-cols-4">
                    {TABS.map(t => (
                        <li key={t.id}>
                            <button className={'flex h-16 w-full flex-col items-center justify-center gap-0.5 '+(tab==t.id ? 'tab-on text-ink' : 'text-pencil')} onClick={() => goTab(t.id)} aria-current={tab==t.id ? 'page' : undefined}>
                                <TabIcon name={t.id} />
                                <span className="font-crayon text-xs">{t.label}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </nav>
        </div>
    );
}

export default function App()
{
    //?gas=はさいしょに1回だけ見る
    const [conn, setConn]=useState<Conn>(() => {
        const c=applyGasParam(readConn(), location.search);
        saveConn(c);
        return c;
    });
    const [notice, setNotice]=useState('');

    function update(c: Conn)
    {
        saveConn(c);
        setConn(c);
    }

    function startDemo()
    {
        update({ mode: 'demo', gas_id: '', token: '' });
    }

    function connect(gas_id: string)
    {
        setNotice('');
        update({ mode: 'gas', gas_id, token: '' });
    }

    function leave()
    {
        //?gas=がのこってるとまた戻っちゃうので消す
        history.replaceState(null, '', location.pathname);
        update({ mode: '', gas_id: '', token: '' });
        location.hash='';
    }

    function logout()
    {
        update({ ...conn, token: '' });
    }

    const onAuthError=useCallback(() => {
        setNotice('もう一回合言葉を入れてね');
        setConn(c => {
            const x={ ...c, token: '' };
            saveConn(x);
            return x;
        });
    }, []);

    let body;
    if(conn.mode=='demo' || (conn.mode=='gas' && conn.token!='')){
        body=<Main conn={conn} onLeave={leave} onLogout={logout} onAuthError={onAuthError} />;
    }else if(conn.mode=='gas'){
        body=<LoginScreen gas_id={conn.gas_id} notice={notice} onLogin={token => { setNotice(''); update({ ...conn, token }); }} onBack={leave} />;
    }else{
        body=<WelcomeScreen onDemo={startDemo} onConnect={connect} />;
    }

    return (
        <ConfirmProvider>
            <DoodleDefs />
            {body}
        </ConfirmProvider>
    );
}
