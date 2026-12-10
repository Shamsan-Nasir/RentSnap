'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Package, Users, Archive, RotateCcw } from 'lucide-react';
import { api, money, dateLabel } from '../../lib/api';
import { Button, ErrorBox, DataState, Modal, Status, useData } from '../../components/ui';
import { RecordForm } from './RecordForm';
import { AvailabilityCheck } from './AvailabilityCheck';
import { useWorkspace } from '../../components/WorkspaceContext';
export function CatalogDialog({ type, id, canEdit, close, changed, openRentals, onBook }) {
    const { openMaintenance } = useWorkspace();
    const product = type === 'products';
    const noun = product ? 'product' : 'customer';
    const state = useData(id ? `${type}/${id}/` : null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [edit, setEdit] = useState(!id);
    async function archive(r) { if (!window.confirm(r.is_active ? 'Archive this product? Existing rentals will remain valid.' : 'Reactivate this product?'))
        return; setBusy(true); setError(''); try {
        await api(`products/${id}/status/`, { method: 'PATCH', body: { is_active: !r.is_active } });
        changed();
        state.reload();
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    return <Modal title={id ? ` ${product ? 'Product' : 'Customer'} #${id}` : `Add ${noun}`} subtitle={id ? 'View the current record from the backend.' : 'Create a record in your current shop.'} onClose={close} busy={busy}>{id ? <DataState state={state}>{state.data && (edit ? <RecordForm key={state.data.id} type={type} record={state.data} setBusy={setBusy} onDone={() => { changed(); setEdit(false); state.reload(); }} onCancel={() => setEdit(false)}/> : <><div className="detail-hero flex items-center mt-3 mx-0 mb-5 gap-[13px]"><span className="record-icon h-[35px] w-[35px] rounded-[9px] bg-wash text-brand grid place-items-center shrink-0 large">{product ? <Package size={26}/> : <Users size={26}/>}</span><div><h2>{state.data.name}</h2><p>{product ? 'Inventory product' : state.data.phone}</p></div>{product && <Status value={state.data.is_active ? 'active' : 'archived'}/>}</div><div className="facts grid gap-2.5 my-[15px] mx-0">{(product ? [['Owned quantity', `${state.data.total_quantity} units`], ['Daily rate', money(state.data.daily_rate)], ['Added', dateLabel(state.data.created_at)]] : [['Phone', state.data.phone], ['Notes', state.data.notes || '—'], ['Added', dateLabel(state.data.created_at)]]).map(([a, b]) => <div key={a}><small>{a}</small><strong>{b}</strong></div>)}</div>{product && <div className="inventory-maintenance-links"><Link className="btn secondary" href={`/maintenance?product=${id}`}>Maintenance history</Link>{canEdit && <Button variant="secondary" onClick={() => { close(); openMaintenance(id); }}>Assign maintenance</Button>}</div>}{product && state.data.is_active && <AvailabilityCheck product={state.data}/>}<ErrorBox error={error}/><div className="dialog-actions flex justify-end gap-[9px] flex-wrap mt-3.5">{canEdit && <Button variant="secondary" onClick={() => setEdit(true)}>Edit {noun}</Button>}{product && canEdit && <Button variant="secondary" busy={busy} onClick={() => archive(state.data)}>{state.data.is_active ? <Archive size={16}/> : <RotateCcw size={16}/>} {state.data.is_active ? 'Archive' : 'Reactivate'}</Button>}{!product && <><Button variant="secondary" onClick={() => { close(); openRentals(state.data.id); }}>Rental history</Button><Button onClick={() => { close(); onBook(state.data); }}>New booking</Button></>}</div></>)}</DataState> : <RecordForm type={type} setBusy={setBusy} onDone={() => { changed(); close(); }} onCancel={close}/>}</Modal>;
}

