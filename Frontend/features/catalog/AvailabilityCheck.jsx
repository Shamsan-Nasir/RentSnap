'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { api, query, todayISO, days } from '../../lib/api';
import { Button, Field, ErrorBox } from '../../components/ui';
export function AvailabilityCheck({ product }) {
    const [start, setStart] = useState(todayISO), [end, setEnd] = useState(todayISO), [result, setResult] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const valid = start && end && start >= todayISO() && days(start, end) >= 1 && days(start, end) <= 30;
    async function check(e) { e.preventDefault(); if (busy || !valid)
        return; setBusy(true); setResult(null); setError(''); try {
        setResult(await api(query('rentals/availability/', { product_id: product.id, start_date: start, end_date: end })));
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    return <form className="border border-line rounded-xl p-4 mt-4 bg-canvas flex flex-col gap-3" onSubmit={check}><div className="flex items-center gap-2"><CalendarDays size={18} className="text-brand"/><h3>Availability by date</h3></div><p className="text-xs text-muted">Check reservable stock for a rental period. This does not create a reservation.</p><div className="grid grid-cols-2 gap-3 max-[470px]:grid-cols-1"><Field label="Start date"><input disabled={busy} required type="date" min={todayISO()} value={start} onChange={e => { setStart(e.target.value); if (e.target.value > end)
        setEnd(e.target.value); setResult(null); }}/></Field><Field label="End date"><input disabled={busy} required type="date" min={start} value={end} onChange={e => { setEnd(e.target.value); setResult(null); }}/></Field></div><Button variant="secondary" type="submit" busy={busy} disabled={!valid}>Check availability</Button><ErrorBox error={error}/>{result && <div className="rounded-lg bg-white border border-line p-3 flex justify-between items-center"><div><small>Available for selected dates</small><strong className="text-brand text-2xl tabular-nums">{result.available_quantity}</strong></div><small>{result.total_quantity} owned units</small></div>}</form>;
}

