'use client';
import { useState } from 'react';
import { CalendarDays, Package, Store, RefreshCw, ArrowUpRight, Wallet, CheckCircle2, Box } from 'lucide-react';
import { api, raw, saveTokens } from '../../lib/api';
import { Button, Field, ErrorBox, Notice } from '../../components/ui';
export function Brand() { return <div className="brand flex items-center gap-2.5 text-[26px] tracking-[-1.8px] font-[790] leading-[1.05]"><span className="brand-mark bg-brand text-white rounded-[12px] h-10.5 w-10.5 grid place-items-center shrink-0"><Box size={25} strokeWidth={2.3}/></span><span>rent<span className="brand-accent text-brand">snap.</span><small>RENTAL MANAGEMENT</small></span></div>; }
export function Health({ state, onCheck }) { return <button className="health" onClick={onCheck} title="Check Django health endpoint"><i className={state === 'Online' ? 'online' : state === 'Checking…' ? 'checking' : 'offline'}/>{state}</button>; }
export function Auth({ onSuccess, health, checkHealth, sessionError }) {
    const [register, setRegister] = useState(false), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
    async function submit(e) { e.preventDefault(); setBusy(true); setError(''); setNotice(''); try {
        if (register) {
            await raw('auth/register/', { method: 'POST', auth: false, body: { email, password } });
            setRegister(false);
            setPassword('');
            setNotice('Account created. Sign in to create a shop or ask an owner to assign you.');
        }
        else {
            const tokens = await raw('auth/login/', { method: 'POST', auth: false, body: { email, password } });
            saveTokens(tokens);
            await onSuccess();
        }
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    return <div className="min-h-dvh grid grid-cols-[minmax(350px,_.9fr)_minmax(400px,1fr)] bg-white max-[820px]:block"><div className="auth-art bg-[radial-gradient(ellipse_at_100%_30%,#29694c_0%,#123e30_55%,#0d3026_100%)] text-white py-10.5 px-[45px] flex flex-col justify-between gap-10 relative overflow-hidden max-[820px]:hidden"><Brand /><div className="auth-copy max-w-122.5 relative z-[1]"><div className="auth-kicker flex items-center gap-2 text-[10px] font-[750] tracking-[1.7px] text-[#b0d9ca]"><span /> BUILT FOR RENTAL BUSINESSES</div><h1>Every rental.<br />Every return.<br /><em>In one place.</em></h1><p>From the first booking to the final collection, keep your rental business organized.</p><div className="auth-feature flex items-center gap-2.5 max-w-95 border border-[#ffffff24] rounded-[11px] py-[13px] px-3.5 mb-[9px] bg-[#ffffff09] text-[13px]"><CalendarDays /> Date-based reservations <CheckCircle2 /></div><div className="auth-feature flex items-center gap-2.5 max-w-95 border border-[#ffffff24] rounded-[11px] py-[13px] px-3.5 mb-[9px] bg-[#ffffff09] text-[13px]"><Package /> Real inventory visibility <CheckCircle2 /></div><div className="auth-feature flex items-center gap-2.5 max-w-95 border border-[#ffffff24] rounded-[11px] py-[13px] px-3.5 mb-[9px] bg-[#ffffff09] text-[13px]"><Wallet /> Clear outstanding balances <CheckCircle2 /></div></div><div className="text-[#b2d1c7] text-[11px] tracking-[.5px]">RentSnap / Rental operations, simplified.</div></div><div className="flex flex-col justify-center items-center p-10 relative min-h-dvh max-[820px]:pt-16 max-[820px]:px-[25px] max-[820px]:pb-10"><div className="absolute right-6.5 top-6 max-[470px]:top-4 max-[470px]:right-3.5"><Health state={health} onCheck={checkHealth}/></div><div className="auth-form w-[min(100%,410px)] m-auto"><Brand /><div className="eyebrow text-[10px] tracking-[1.65px] font-extrabold text-brand mb-2.5">{register ? 'GET STARTED' : 'WELCOME BACK'}</div><h2>{register ? 'Create your account' : 'Sign in to RentSnap'}</h2><p>{register ? 'Register as an owner or a future staff member.' : 'Enter your account details to open your workspace.'}</p><form onSubmit={submit} className="form flex flex-col gap-[15px]"><Field label="Email address"><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></Field><Field label="Password"><input required type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password"/></Field><ErrorBox error={error || sessionError}/>{notice && <Notice>{notice}</Notice>}<Button type="submit" busy={busy}>{register ? 'Create account' : 'Sign in'} <ArrowUpRight size={17}/></Button></form><p className="auth-switch mt-5 text-center">{register ? 'Already registered?' : 'New to RentSnap?'} <button onClick={() => { setRegister(!register); setError(''); setNotice(''); }}>{register ? 'Sign in' : 'Create an account'}</button></p></div><div className="text-muted text-[11px] mt-7.5">Private shop data · JWT authentication</div></div></div>;
}
export function Onboard({ user, onReady, onLogout, onInspector }) { const [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''); async function create(e) { e.preventDefault(); setBusy(true); setError(''); try {
    await api('shops/', { method: 'POST', body: { name: name.trim() } });
    await onReady();
}
catch (e) {
    setError(e.message);
}
finally {
    setBusy(false);
} } return <div className="min-h-dvh flex flex-col justify-center items-center gap-[17px] p-6"><Brand /><div className="onboard-card w-[min(100%,480px)] p-7 bg-white border border-line rounded-2xl shadow-panel overflow-hidden mb-5 min-w-0"><span className="record-icon h-[35px] w-[35px] rounded-[9px] bg-wash text-brand grid place-items-center shrink-0 large"><Store size={28}/></span><div className="eyebrow text-[10px] tracking-[1.65px] font-extrabold text-brand mb-2.5">WORKSPACE SETUP</div><h1>Set up your rental shop</h1><p>Signed in as {user.email}. Your account does not belong to a shop yet.</p><form onSubmit={create} className="form flex flex-col gap-[15px]"><Field label="Shop name"><input required maxLength={150} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. City Event Rentals"/></Field><ErrorBox error={error}/><Button type="submit" busy={busy}>Create my shop <ArrowUpRight size={17}/></Button></form><div className="pt-[19px] border-t border-t-line mt-[25px] font-[750]">Joining an existing shop?</div><p>Ask its owner to assign your registered email as staff. Do not create a separate shop.</p><Button variant="secondary" onClick={onReady}><RefreshCw size={16}/> Check membership</Button></div><div className="dialog-actions flex justify-end gap-[9px] flex-wrap mt-3.5"><Button variant="ghost" onClick={onInspector}>API activity</Button><Button variant="ghost" onClick={onLogout}>Sign out</Button></div></div>; }

