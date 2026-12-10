'use client';
import { useState, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Wrench, Check, Clock3, PackageCheck, RefreshCw, ArrowUpRight } from 'lucide-react';
import { useWorkspace } from '../../components/WorkspaceContext';
import { Button, DataState, ErrorBox, Notice, Modal, PageHead, useData } from '../../components/ui';
import { api } from '../../lib/api';
import { actionsFor } from './workflow.mjs';
import { MaintenanceStatus, Warning } from './StatusIndicators';
function timestamp(value) { return value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(value)) : 'Not recorded'; }
export default function MaintenanceDetail({ id }) {
    const { owner, revision, changed, notify } = useWorkspace();
    const state = useData(`maintenance/${id}/`, revision), r = state.data;
    const [action, setAction] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const pending = useRef(false);
    const actions = r ? actionsFor(r.status, owner) : [];
    const chosen = actions.find(a => a.key === action);
    async function execute() { if (!chosen || pending.current)
        return; pending.current = true; setBusy(true); setError(''); try {
        await api(`maintenance/${id}/${chosen.key}/`, { method: 'POST' });
        setAction(null);
        changed();
        notify(chosen.key === 'return' ? 'Stock returned successfully.' : 'Maintenance status updated.');
    }
    catch (e) {
        setError(e.message);
        setAction(null);
        state.reload();
    }
    finally {
        pending.current = false;
        setBusy(false);
    } }
    return <><PageHead eyebrow="MAINTENANCE / RECORD" title={`Maintenance #${id}`} description="Track repair progress, stock impact and the final outcome." action={<Link className="btn secondary" href="/maintenance"><ArrowLeft size={16}/> All maintenance</Link>}/><ErrorBox error={error}/><DataState state={state}>{r && <>
 <section className="record-page maintenance-detail-hero"><div className="detail-title"><span className="record-icon large"><Wrench size={25}/></span><div><small>PRODUCT #{r.product_id}</small><h2>{r.product_name}</h2><div className="flex items-center gap-2 flex-wrap"><MaintenanceStatus value={r.status}/><Warning value={r.warning}/></div></div></div><div className="impact-value"><small>Assigned quantity</small><strong>{r.quantity} <span>units</span></strong><span className={r.blocks_stock ? 'stock-blocked' : 'stock-released'}>{r.blocks_stock ? 'Blocked from rentals' : 'Released to stock'}</span></div></section>
 <div className="detail-layout"><section className="record-page"><div className="section-top"><div><h2>Maintenance lifecycle</h2><p>Actual event timestamps · Asia/Dhaka</p></div><Button variant="secondary" disabled={busy} onClick={() => { setError(''); setAction(null); state.reload(); }} aria-label="Refresh maintenance record"><RefreshCw size={16}/></Button></div><div className="lifecycle">{[['Assigned', r.assigned_at], ['Started', r.started_at], ['Finished', r.finished_at], ['Returned to stock', r.returned_at]].map(([label, value], i) => <div key={label} className={`lifecycle-step ${value ? 'done' : ''}`}><span className="lifecycle-dot">{value ? <Check size={15}/> : <Clock3 size={14}/>}</span><div><strong>{label}</strong><small>{value ? timestamp(value) : r.status === 'RETURNED_TO_STOCK' ? 'Not performed' : 'Pending'}</small></div></div>)}</div>{r.outcome && <div className="result-strip"><PackageCheck size={19}/><div><strong>{r.outcome === 'COMPLETED' ? 'Maintenance completed' : r.outcome === 'INTERRUPTED' ? 'Maintenance interrupted' : 'Assignment cancelled'}</strong><small>Stock released; record retained in history.</small></div></div>}<div className="reason-section"><h2>Reason</h2><p>{r.reason}</p><small>Assigned by {r.initiated_by_email || 'Unavailable account'}</small></div></section>
 <aside className="detail-aside"><section className="record-page"><h2>{r.status === 'RETURNED_TO_STOCK' ? 'Stock returned' : 'Next action'}</h2>{r.status === 'RETURNED_TO_STOCK' ? <p className="text-muted mt-2">This record is closed and cannot be edited or restarted.</p> : <><p className="text-muted mt-2 text-[13px]">{r.status === 'FINISHED' ? 'Repairs are complete. Stock remains blocked until the owner confirms the physical return.' : r.status === 'ASSIGNED' ? 'Start maintenance when the repair work begins.' : 'Finish maintenance when repairs are complete.'}</p>{actions.length ? <div className="action-stack">{actions.map((a, i) => <Button key={a.key} variant={i === 0 ? 'primary' : 'secondary'} disabled={busy} onClick={() => { setAction(a.key); setError(''); }}>{a.label}</Button>)}</div> : <Notice>The shop owner must release stock.</Notice>}</>} </section><section className="record-page"><h2>Inventory</h2><p className="text-muted text-[13px] mt-2">{r.blocks_stock ? `${r.quantity} units remain unavailable for bookings and dispatch.` : 'This record no longer reduces availability.'} Owned quantity is unchanged.</p><Link className="btn secondary mt-4" href={`/maintenance?product=${r.product_id}`}>Product maintenance history <ArrowUpRight size={15}/></Link><Link className="text-brand text-xs font-semibold block mt-3" href="/inventory">Open inventory</Link></section></aside></div>
 {chosen && <Modal title={chosen.label} subtitle={`Maintenance #${id}`} onClose={() => setAction(null)} busy={busy}><p className="text-muted">{chosen.description}</p><div className="dialog-actions flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => setAction(null)}>Cancel</Button><Button busy={busy} onClick={execute}>Confirm</Button></div></Modal>}
 </>}</DataState></>;
}

