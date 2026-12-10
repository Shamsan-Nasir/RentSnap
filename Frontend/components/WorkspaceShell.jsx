"use client";
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, CalendarDays, Package, Users, Store, Wrench, LogOut, Menu, Activity, Code2, CheckCircle2, ChevronRight, ExternalLink } from 'lucide-react';
import { api, raw, getTokens, saveTokens, clearHistory } from '../lib/api';
import { Button, ErrorBox } from './ui';
import { Auth, Onboard, Brand, Health } from '../features/auth/AuthScreens';
import Inspector from '../features/diagnostics/Inspector';
import { WorkspaceContext } from './WorkspaceContext';
import { BookingForm } from '../features/rentals/BookingForm';
import NewMaintenance from '../features/maintenance/NewMaintenance';
const NAV = [['dashboard', 'Overview', LayoutDashboard], ['rentals', 'Rentals', CalendarDays], ['inventory', 'Inventory', Package], ['maintenance', 'Maintenance', Wrench], ['customers', 'Customers', Users], ['shop', 'Shop & staff', Store]];

export default function WorkspaceShell({ children }) {
    const pathname = usePathname(), router = useRouter(), page = pathname.split('/')[1] || 'dashboard';
    const [boot, setBoot] = useState(true), [user, setUser] = useState(null), [shop, setShop] = useState(null), [sessionError, setSessionError] = useState(''), [health, setHealth] = useState('Checking…'), [revision, setRevision] = useState(0), [inspector, setInspector] = useState(false), [menu, setMenu] = useState(false), [flash, setFlash] = useState(''), [operation, setOperation] = useState(null);
    const openBooking = useCallback(customer => setOperation({ type: 'booking', customer: customer || null }), []);
    const openMaintenance = useCallback(product => setOperation({ type: 'maintenance', product: product ? String(product) : '' }), []);
    const closeOperation = () => setOperation(null);
    function created(record, type) { changed(); closeOperation(); setFlash({ text: `${type === 'booking' ? 'Rental' : 'Maintenance'} #${record.id} created.`, href: `/${type === 'booking' ? 'rentals' : 'maintenance'}/${record.id}` }); }
    const changed = () => setRevision(n => n + 1);
    const checkHealth = useCallback(async () => { setHealth('Checking…'); try {
        await raw('health/', { auth: false });
        setHealth('Online');
    }
    catch {
        setHealth('Offline');
    } }, []);
    const loadSession = useCallback(async () => { setBoot(true); setSessionError(''); try {
        if (!getTokens()) {
            setUser(null);
            setShop(null);
            return;
        }
        const me = await api('auth/me/');
        setUser(me);
        try {
            setShop(await api('shops/me/'));
        }
        catch (e) {
            if (e.status === 404)
                setShop(null);
            else
                throw e;
        }
    }
    catch (e) {
        setSessionError(e.message);
        if (e.status === 401) {
            saveTokens(null);
            clearHistory();
            setUser(null);
            setShop(null);
        }
    }
    finally {
        setBoot(false);
    } }, []);
    useEffect(() => { loadSession(); checkHealth(); }, [loadSession, checkHealth]);
    useEffect(() => { setMenu(false); }, [pathname]);
    useEffect(() => { if (!flash)
        return; const t = setTimeout(() => setFlash(''), flash.href ? 10000 : 4500); return () => clearTimeout(t); }, [flash]);
    function signOut() { if (!window.confirm('Sign out of this tab?'))
        return; saveTokens(null); clearHistory(); setUser(null); setShop(null); setInspector(false); closeOperation(); setFlash(''); setSessionError(''); router.replace('/dashboard'); }
    if (boot)
        return <div className="min-h-dvh grid place-content-center gap-4 p-6"><Brand /><span className="text-muted">Connecting to your workspace…</span></div>;
    if (!user)
        return <><Auth onSuccess={loadSession} health={health} checkHealth={checkHealth} sessionError={sessionError}/><button className="fixed bottom-4 right-4 btn secondary" onClick={() => setInspector(true)}><Code2 size={18}/> API activity</button>{inspector && <Inspector close={() => setInspector(false)}/>}</>;
    if (sessionError)
        return <div className="min-h-dvh grid place-content-center gap-4 p-6"><Brand /><ErrorBox error={sessionError}/><Button onClick={loadSession}>Retry connection</Button><Button variant="secondary" onClick={signOut}>Sign out</Button></div>;
    if (!shop)
        return <><Onboard user={user} onReady={loadSession} onLogout={signOut} onInspector={() => setInspector(true)}/>{inspector && <Inspector close={() => setInspector(false)}/>}</>;
    const owner = String(shop.role).toUpperCase() === 'OWNER';
    return <WorkspaceContext.Provider value={{ user, shop, owner, revision, changed, notify: text => setFlash({ text }), loadSession, signOut, openBooking, openMaintenance }}><div className="min-h-screen grid grid-cols-[230px_minmax(0,1fr)] max-[1200px]:grid-cols-[210px_minmax(0,1fr)] max-[820px]:block"><aside className={`sidebar ${menu ? 'show' : ''}`}><Brand /><div className="workspace-switch mt-4 flex items-center gap-3 p-3 border border-line rounded-xl bg-white min-w-0"><span className="grid place-items-center w-9 h-9 rounded-[10px] bg-wash text-brand font-[750] shrink-0">{shop.name?.slice(0, 2).toUpperCase()}</span><div><strong>{shop.name}</strong><small>{owner ? 'Owner workspace' : 'Staff workspace'}</small></div><Store size={17}/></div><div className="nav-label text-[10px] tracking-[1.3px] text-[#849491] font-[750] py-0 px-[11px]">WORKSPACE</div><nav>{NAV.map(([id, label, Icon]) => <Link key={id} className={page === id ? 'nav active' : 'nav'} aria-current={page === id ? 'page' : undefined} onClick={() => setMenu(false)} href={id === 'dashboard' ? '/dashboard' : '/' + id}><Icon size={19}/>{label}{page === id && <span className="ml-auto w-[7px] h-[7px] rounded-full bg-brand"/>}</Link>)}</nav><div className="sidebar-bottom flex flex-col gap-1 mt-auto"><div className="nav-label text-[10px] tracking-[1.3px] text-[#849491] font-[750] py-0 px-[11px]">TOOLS</div><button className="nav" onClick={() => setInspector(true)}><Code2 size={19}/> API activity</button><a className="nav" href={process.env.NEXT_PUBLIC_SWAGGER_URL || "http://127.0.0.1:8000/api/schema/swagger-ui/"} target="_blank" rel="noreferrer"><ExternalLink size={18}/> API documentation</a><button className="nav logout" onClick={signOut}><LogOut size={19}/> Sign out</button></div></aside>{menu && <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setMenu(false)}/>}
 <main className="min-w-0 flex flex-col"><header className="h-17.5 flex items-center justify-between bg-white/90 backdrop-blur-md border-b border-b-line py-0 px-8 sticky top-0 z-[5] gap-3 max-[1200px]:py-0 max-[1200px]:px-5.5 max-[820px]:h-15.5 max-[820px]:py-0 max-[820px]:px-[15px]"><div className="breadcrumbs flex items-center gap-2.5 text-muted text-[13px]"><button className="icon-btn menu-toggle" onClick={() => setMenu(!menu)} aria-label="Open menu"><Menu size={23}/></button><span>Workspace</span><ChevronRight size={15}/><strong>{NAV.find(n => n[0] === page)?.[1]}</strong></div><div className="top-actions flex items-center gap-4 max-[1200px]:gap-2"><Health state={health} onCheck={checkHealth}/><button className="icon-btn" title="API activity" aria-label="API activity" onClick={() => setInspector(true)}><Activity size={20}/></button><div className="user-pill flex items-center gap-2.5 border-l border-l-line pl-4 max-w-[245px] max-[820px]:pl-2"><span className="grid place-items-center w-9 h-9 bg-wash text-brand font-[750] shrink-0 rounded-full">{user.email?.slice(0, 1).toUpperCase()}</span><div><strong>{user.email}</strong><small>{shop.role}</small></div></div></div></header><div className="w-full max-w-400 my-0 mx-auto pt-6 px-7 pb-8 flex-1 max-[1200px]:py-6.5 max-[1200px]:px-5.5 max-[820px]:pt-5.5 max-[820px]:px-[15px] max-[820px]:pb-8">
    {children} </div><footer className="mt-auto flex justify-between py-[15px] px-7.5 text-[#80938b] border-t border-t-line text-[11px] max-[820px]:py-3.5 max-[820px]:px-[15px] max-[470px]:flex-wrap max-[470px]:gap-[5px]"><span>RentSnap · Rental management</span><span>BDT · Asia/Dhaka</span></footer></main>
    {operation?.type === 'booking' && <BookingForm initialCustomer={operation.customer} onClose={closeOperation} onCreated={record => created(record, 'booking')}/>}
    {operation?.type === 'maintenance' && owner && <NewMaintenance initialProduct={operation.product} onClose={closeOperation} onCreated={record => created(record, 'maintenance')}/>}
    {inspector && <Inspector close={() => setInspector(false)}/>} {flash && <div role="status" className="fixed bottom-6 right-6 z-[20] flex items-center gap-2.5 bg-brand-deep text-white py-3.5 px-4.5 rounded-[10px] shadow-panel"><CheckCircle2 size={20}/><span>{flash.text}</span>{flash.href && <Link className="toast-link" href={flash.href} onClick={() => setFlash('')}>View record <ChevronRight size={15}/></Link>}</div>}</div></WorkspaceContext.Provider>;
}

