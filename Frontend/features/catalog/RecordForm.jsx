'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Button, Field, ErrorBox, Notice } from '../../components/ui';
export function RecordForm({ type, record, setBusy, onDone, onCancel }) {
    const product = type === 'products';
    const [form, setForm] = useState(record ? { name: record.name, ...(product ? { total_quantity: String(record.total_quantity), daily_rate: record.daily_rate } : { phone: record.phone, notes: record.notes || '' }) } : { name: '', ...(product ? { total_quantity: '0', daily_rate: '' } : { phone: '', notes: '' }) });
    const [busy, setLocalBusy] = useState(false), [error, setError] = useState('');
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
    async function submit(e) { e.preventDefault(); if (busy)
        return; setLocalBusy(true); setBusy(true); setError(''); try {
        await api(record ? `${type}/${record.id}/` : `${type}/`, { method: record ? 'PATCH' : 'POST', body: { ...form, name: form.name.trim(), ...(product ? { total_quantity: Number(form.total_quantity) } : { phone: form.phone.trim() }) } });
        onDone();
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setLocalBusy(false);
        setBusy(false);
    } }
    return <form onSubmit={submit} className="form flex flex-col gap-[15px]"><Field label={product ? 'Product name' : 'Customer name'}><input required maxLength={150} value={form.name} onChange={e => set('name', e.target.value)} placeholder={product ? 'e.g. Plastic Chair' : 'e.g. Rahim Uddin'}/></Field>{product ? <><div className="grid grid-cols-2 gap-3 max-[470px]:grid-cols-1"><Field label="Total owned quantity"><input required type="number" min="0" max="2147483647" step="1" value={form.total_quantity} onChange={e => set('total_quantity', e.target.value)}/></Field><Field label="Daily rental rate (BDT)"><input required type="number" min="0.01" max="9999999999.99" step="0.01" value={form.daily_rate} onChange={e => set('daily_rate', e.target.value)} placeholder="20.00"/></Field></div>{record && <Notice>Existing bookings protect committed stock. Price changes only affect new bookings.</Notice>}</> : <><Field label="Phone number"><input required maxLength={30} type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="01712345678"/></Field><Field label="Contact notes (optional)"><textarea rows={3} value={form.notes} onChange={e => set('notes', e.target.value)}/></Field></>}<ErrorBox error={error}/><div className="dialog-actions flex justify-end gap-[9px] flex-wrap mt-3.5"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" busy={busy}>{record ? 'Save changes' : 'Create record'}</Button></div></form>;
}

