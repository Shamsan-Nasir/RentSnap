'use client';
import { useEffect, useRef, useState, useId } from 'react';
import { X, LoaderCircle, ChevronLeft, ChevronRight, Inbox, AlertCircle, RefreshCw } from 'lucide-react';
import { api, unpack } from '../lib/api';
export function useData(path, revision = 0) {
    const [state, setState] = useState({ key: null, data: null, error: null, loading: true });
    const [tick, setTick] = useState(0);
    const key = JSON.stringify([path, revision, tick]);
    useEffect(() => {
        if (!path) {
            setState({ key, data: null, error: null, loading: false });
            return;
        }
        const ctrl = new AbortController();
        setState({ key, data: null, error: null, loading: true });
        api(path, { signal: ctrl.signal }).then(data => { if (!ctrl.signal.aborted)
            setState({ key, data, error: null, loading: false }); }).catch(e => { if (!ctrl.signal.aborted)
            setState({ key, data: null, error: e.message, loading: false }); });
        return () => ctrl.abort();
    }, [path, key]);
    return { ...(state.key === key ? state : { data: null, error: null, loading: !!path }), reload: () => setTick(t => t + 1) };
}
export function Button({ children, variant = 'primary', busy = false, disabled = false, ...props }) { return <button {...props} type={props.type || 'button'} className={`btn ${variant} ${props.className || ''}`} disabled={busy || disabled}>{busy && <LoaderCircle className="spin" size={16}/>} {children}</button>; }
export function Field({ label, help, children }) { return <label className="field flex flex-col gap-[7px] min-w-0"><span>{label}</span>{children}{help && <small>{help}</small>}</label>; }
export function ErrorBox({ error }) { return error ? <div role="alert" className="alert error"><AlertCircle size={17}/><span>{error}</span></div> : null; }
export function Notice({ children }) { return <div className="alert info">{children}</div>; }
export function Empty({ title = 'Nothing here yet', text = 'Records will appear here once they are created.', action }) { return <div className="empty flex items-center justify-center gap-[9px] text-muted flex-col py-12 px-5 text-center min-h-52.5"><div className="rounded-[14px] bg-wash grid place-items-center w-13.5 h-13.5 text-brand mb-1"><Inbox size={26}/></div><h3>{title}</h3><p>{text}</p>{action}</div>; }
export function Loading() { return <div className="min-h-37.5 flex items-center justify-center gap-[9px] text-muted"><LoaderCircle className="spin" size={21}/> Loading from RentSnap…</div>; }
export function DataState({ state, children }) { if (state.loading)
    return <Loading />; if (state.error)
    return <div className="p-4.5"><ErrorBox error={state.error}/><Button variant="secondary" onClick={state.reload}><RefreshCw size={15}/> Retry</Button></div>; return children; }
export function Pager({ data, page, onPage }) { const d = unpack(data); return <div className="pager flex items-center justify-between py-[13px] px-4.5 border-t border-t-line gap-[9px] text-muted text-[12px] max-[470px]:py-[11px] max-[470px]:px-[9px] max-[470px]:flex-wrap"><span>{d.count} record{d.count === 1 ? '' : 's'} · Page {page}</span><div><Button variant="secondary" disabled={!d.previous} onClick={() => onPage(page - 1)}><ChevronLeft size={16}/> Previous</Button><Button variant="secondary" disabled={!d.next} onClick={() => onPage(page + 1)}>Next <ChevronRight size={16}/></Button></div></div>; }
export function Status({ value }) { return <span className={'status ' + String(value).toLowerCase()}><i />{String(value).replaceAll('_', ' ').toLowerCase()}</span>; }
export function Modal({ title, subtitle, onClose, children, wide = false, busy = false }) { const ref = useRef(null); const titleId = useId(); useEffect(() => { const el = ref.current; el.showModal(); return () => el.close(); }, []); return <dialog ref={ref} aria-labelledby={titleId} className={`modal ${wide ? 'wide' : ''}`} onCancel={e => { e.preventDefault(); if (!busy)
    onClose(); }} onClick={e => { if (e.target === e.currentTarget && !busy)
    onClose(); }}><div className="p-7 max-[470px]:p-4"><div className="modal-head flex justify-between gap-[13px] items-start border-b border-b-line pb-4 mb-[19px]"><div><h2 id={titleId}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-btn" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={21}/></button></div>{children}</div></dialog>; }
export function PageHead({ eyebrow, title, description, action }) { return <div className="page-heading flex items-center justify-between gap-4.5 mb-7 max-[820px]:items-start max-[470px]:flex-col max-[470px]:gap-[13px] max-[470px]:mb-[19px]"><div><div className="eyebrow text-[10px] tracking-[1.65px] font-semibold text-muted mb-2.5">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>; }
export function Search({ value, onChange, placeholder = 'Search…' }) { return <input aria-label={placeholder} className="search w-full" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}/>; }

