'use client';
import { CalendarDays, Package, Plus, RefreshCw, ArrowUpRight, Truck, Wallet, ChevronRight, CalendarClock, AlertCircle } from 'lucide-react';
import { unpack, query, money, todayISO } from '../../lib/api';
import { Button, Empty, DataState, PageHead, useData } from '../../components/ui';
import { RentalTable } from '../rentals/RentalTable';
export default function Dashboard({ revision, onBook, onOpen, onRentals, onMaintenance }) {
    const summary = useData('dashboard/', revision);
    const recent = useData('rentals/?ordering=-created_at&page=1', revision);
    const today = todayISO();
    const previous = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
    const dueToday = useData(query('rentals/', { status: 'ACTIVE', due_from: today, due_to: today, page: 1 }), revision);
    const pastDue = useData(query('rentals/', { status: 'ACTIVE', due_to: previous, page: 1 }), revision);
    const assigned = useData('maintenance/?status=ASSIGNED&page=1', revision);
    const progress = useData('maintenance/?status=IN_PROGRESS&page=1', revision);
    const finished = useData('maintenance/?status=FINISHED&page=1', revision);
    const maintenanceStates = [assigned, progress, finished];
    const maintenanceCount = maintenanceStates.some(s => s.loading || s.error) ? null : maintenanceStates.reduce((n, s) => n + unpack(s.data).count, 0);
    const d = summary.data;
    const metrics = d ? [
        [Package, 'Catalog products', d.total_products, 'Includes archived products', 'teal'],
        [CalendarDays, 'Active rentals', d.active_rentals, 'Dispatched · not yet completed', 'blue'],
        [Truck, 'Units with customers', d.physically_outstanding_units, 'Dispatched and not yet returned', 'amber'],
    ] : [];
    function refresh() { summary.reload(); recent.reload(); dueToday.reload(); pastDue.reload(); maintenanceStates.forEach(s => s.reload()); }
    return <>
    <PageHead eyebrow="WORKSPACE / OVERVIEW" title="Business overview" description="Your stock, bookings and collections, together in one workspace." action={<div className="flex items-center gap-2 max-[470px]:w-full"><Button variant="secondary" onClick={refresh}><RefreshCw size={16}/><span className="max-[470px]:hidden">Refresh</span></Button><Button onClick={() => onBook()}><Plus size={18}/> New booking</Button></div>}/>
    <div className="flex items-center justify-between mb-3"><h2 className="text-[17px]">Business at a glance</h2><span className="text-muted text-[12px]">BDT · Live shop data</span></div>
    <DataState state={summary}><div className="overview-metrics"><section className="receivables-hero"><div className="hero-caption"><Wallet size={17}/> Outstanding receivables</div><strong>{money(d?.outstanding_receivables)}</strong><p>Balance across booked and active rentals</p><button onClick={() => onRentals()}>Review rentals <ArrowUpRight size={15}/></button><div className="hero-decoration" aria-hidden="true"/></section><div className="overview-stat-grid">{metrics.map(([Icon, label, value, sub, color]) => <div key={label} className="metric bg-white border border-line rounded-2xl p-5 shadow-panel min-w-0 max-[470px]:p-3.5"><div className="flex items-start justify-between gap-2 mb-4"><span className={`metric-icon ${color}`}><Icon size={19} strokeWidth={1.8}/></span></div><p>{label}</p><strong className="tabular-nums">{value}</strong><small>{sub}</small></div>)}</div></div></DataState>
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(235px,285px)] gap-4 items-start max-[1100px]:grid-cols-1">
      <section className="bg-white border border-line rounded-2xl shadow-panel overflow-hidden min-w-0"><div className="panel-head flex items-center justify-between p-5 gap-3 border-b border-line"><div><h2>Recent rentals</h2><p>Latest bookings and settlement status</p></div><Button variant="secondary" onClick={() => onRentals()}>View all <ArrowUpRight size={15}/></Button></div><DataState state={recent}>{unpack(recent.data).results.length ? <RentalTable compact records={unpack(recent.data).results.slice(0, 6)} onOpen={onOpen}/> : <Empty title="No rentals yet" text="Add customers and products, then create your first booking." action={<Button variant="secondary" onClick={() => onBook()}>Create booking</Button>}/>}</DataState></section>
      <section className="attention-panel bg-white border border-line rounded-2xl shadow-panel p-5 min-w-0"><div className="flex items-center justify-between mb-1"><h2>Needs attention</h2><CalendarClock size={19} className="text-muted"/></div><p className="text-muted text-xs mb-4">Scheduled due dates · {today}</p><div className="flex flex-col gap-3">{[[dueToday, 'Due today', 'Active rentals ending today', { status: 'ACTIVE', due_from: today, due_to: today }, CalendarDays, 'bg-wash text-brand'], [pastDue, 'Past due', 'Active rentals past their end date', { status: 'ACTIVE', due_to: previous }, AlertCircle, 'bg-amber-50 text-amber-700']].map(([state, label, description, filters, Icon, tone]) => <button key={label} onClick={() => onRentals(filters)} className="w-full text-left border border-line rounded-xl p-3 hover:border-brand/40 hover:bg-canvas transition-colors"><div className="flex items-center gap-2.5"><span className={`w-9 h-9 grid place-items-center rounded-lg shrink-0 ${tone}`}><Icon size={18}/></span><div className="flex-1 min-w-0"><div className="font-semibold text-[13px]">{label}</div><div className="text-muted text-[11px]">{description}</div></div><span className="font-semibold text-xl tabular-nums">{state.loading ? '…' : state.error ? '—' : unpack(state.data).count}</span></div>{state.error && <span className="text-[11px] text-amber-700">Could not load; open rentals to retry.</span>}</button>)}</div><button className="attention-maintenance" onClick={onMaintenance}><span><strong>Maintenance queue</strong><small>{maintenanceStates.some(s => s.error) ? 'Unable to load queue' : 'Open assignments, including finished items awaiting return'}</small></span><strong>{maintenanceCount ?? '—'}</strong><ChevronRight size={16}/></button><div className="mt-3 pt-3 border-t border-line text-muted text-xs leading-relaxed">Past-due rentals may include returned items awaiting final payment.</div></section>
    </div>
  </>;
}

