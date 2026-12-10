'use client';
import { useState } from 'react';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { api, query, money, cents, decimal, days, todayISO } from '../../lib/api';
import { Button, Field, ErrorBox, Modal } from '../../components/ui';
import { Picker } from './RecordPicker';
import { PageFrame } from './PageFrame';
export function BookingForm({ initialCustomer, onClose, onCreated, embedded = false }) {
    const [customer, setCustomer] = useState(initialCustomer || null), [start, setStart] = useState(todayISO), [end, setEnd] = useState(todayISO), [lines, setLines] = useState([]), [availability, setAvailability] = useState({}), [checking, setChecking] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const duration = days(start, end), validDate = !!start && !!end && start >= todayISO() && duration >= 1 && duration <= 30;
    const validLines = lines.length > 0 && lines.every(l => /^\d+$/.test(l.quantity) && Number(l.quantity) > 0 && Number(l.quantity) <= 2147483647);
    const total = validDate && validLines ? lines.reduce((sum, l) => sum + (cents(l.product.daily_rate) || 0n) * BigInt(l.quantity) * BigInt(duration), 0n) : null;
    function resetCheck() { setAvailability({}); }
    function add(p) { setLines(l => l.some(x => x.product.id === p.id) ? l : [...l, { product: p, quantity: '1' }]); resetCheck(); }
    const key = `${start}|${end}|${lines.map(l => l.product.id + ':' + l.quantity).join(',')}`;
    async function check() { setChecking(true); setError(''); try {
        const results = await Promise.all(lines.map(async (l) => [l.product.id, await api(query('rentals/availability/', { product_id: l.product.id, start_date: start, end_date: end }))]));
        setAvailability({ key, results: Object.fromEntries(results) });
    }
    catch (e) {
        setError(e.message);
        setAvailability({});
    }
    finally {
        setChecking(false);
    } }
    const checked = availability.key === key;
    const shortage = checked && lines.some(l => Number(l.quantity) > availability.results[l.product.id]?.available_quantity);
    async function submit(e) { e.preventDefault(); if (busy || checking || shortage || !customer || !validDate || !validLines)
        return; setBusy(true); setError(''); try {
        const r = await api('rentals/', { method: 'POST', body: { customer_id: customer.id, start_date: start, end_date: end, items: lines.map(l => ({ product_id: l.product.id, quantity: Number(l.quantity) })) } });
        onCreated(r);
    }
    catch (e) {
        setError(e.message);
        resetCheck();
    }
    finally {
        setBusy(false);
    } }
    const Frame = embedded ? PageFrame : Modal;
    return <Frame wide title="New rental" subtitle="Reserve products for a customer and confirm the rental period." onClose={onClose} busy={busy || checking}><form onSubmit={submit} className="form flex flex-col gap-[15px]"><fieldset disabled={busy || checking} className="booking-fields"><div className="min-w-0 flex flex-col gap-2.5"><div className="section-label font-[750] text-[14px] flex items-center gap-2 mt-[17px] mx-0 mb-[9px] justify-start"><span>01</span> Customer</div>{customer ? <div className="selected-record flex items-center justify-between gap-2 bg-white border border-line rounded-[8px] p-2.5 text-left"><div><strong>{customer.name}</strong><small>{customer.phone}</small></div><Button variant="ghost" onClick={() => setCustomer(null)}>Change</Button></div> : <Picker type="customers" label="Select an existing customer" onPick={setCustomer}/>}<div className="section-label font-[750] text-[14px] flex items-center gap-2 mt-[17px] mx-0 mb-[9px] justify-start"><span>02</span> Rental dates</div><div className="grid grid-cols-2 gap-3 max-[470px]:grid-cols-1"><Field label="Start date"><input required type="date" min={todayISO()} value={start} onChange={e => { setStart(e.target.value); if (e.target.value > end)
        setEnd(e.target.value); resetCheck(); }}/></Field><Field label="End date"><input required type="date" min={start} value={end} onChange={e => { setEnd(e.target.value); resetCheck(); }}/></Field></div><div className="muted text-muted small">{validDate ? `${duration} chargeable day${duration === 1 ? '' : 's'} · inclusive dates` : 'Choose 1–30 days starting today or later.'}</div></div><div className="min-w-0 flex flex-col gap-2.5"><div className="section-label font-[750] text-[14px] flex items-center gap-2 mt-[17px] mx-0 mb-[9px] justify-start"><span>03</span> Products & quantities</div>{lines.map(l => <div key={l.product.id} className="booking-line grid grid-cols-[minmax(0,1fr)_68px_30px] items-center gap-[9px] p-2.5 border border-line rounded-[9px]"><div><strong>{l.product.name}</strong><small>{money(l.product.daily_rate)}/day · {l.product.total_quantity} owned</small>{checked && <small className={Number(l.quantity) > availability.results[l.product.id]?.available_quantity ? 'due' : 'good'}>{availability.results[l.product.id]?.available_quantity} available for dates</small>}</div><Field label="Qty"><input required type="number" min="1" max="2147483647" step="1" value={l.quantity} onChange={e => { setLines(ls => ls.map(x => x.product.id === l.product.id ? { ...x, quantity: e.target.value } : x)); resetCheck(); }}/></Field><button type="button" className="icon-btn" aria-label={`Remove ${l.product.name}`} onClick={() => { setLines(ls => ls.filter(x => x.product.id !== l.product.id)); resetCheck(); }}><Trash2 size={17}/></button></div>)}<Picker type="products" label="Add a product" exclude={lines.map(l => l.product.id)} onPick={add}/><Button variant="secondary" disabled={!validDate || !validLines} busy={checking} onClick={check}><CheckCircle2 size={17}/> Check availability</Button>{checked && <div className={`alert ${shortage ? 'error' : 'info'}`}>{shortage ? 'Stock shortage: adjust quantities or dates.' : 'All requested quantities were available at the time of the check.'}</div>}</div></fieldset><div className="price-summary flex items-center justify-between gap-[13px] border border-[#c7e3d8] rounded-[10px] bg-[#e9f5ef] p-3.5 max-[470px]:flex-col max-[470px]:items-start"><div><small>Estimated rental charge</small><strong>{total === null ? '—' : money(decimal(total))}</strong></div><span>Backend confirms availability and freezes actual rates on booking.</span></div><ErrorBox error={error}/><div className="dialog-actions flex justify-end gap-[9px] flex-wrap mt-3.5"><Button variant="secondary" disabled={busy || checking} onClick={onClose}>Cancel</Button><Button type="submit" busy={busy} disabled={!customer || !validDate || !validLines || checking || shortage}>Confirm booking</Button></div></form></Frame>;
}

