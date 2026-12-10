'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Wrench, ArrowUpRight, Search as SearchIcon, RefreshCw, Clock3, X } from 'lucide-react';
import { useWorkspace } from '../../components/WorkspaceContext';
import { Button, DataState, Empty, Pager, PageHead, Search, useData } from '../../components/ui';
import { query, unpack, dateLabel } from '../../lib/api';
import { stages, warningLabel } from './workflow.mjs';
import { MaintenanceStatus, Warning } from './StatusIndicators';
export default function MaintenanceList({ initialProduct = '', initialStatus = '', create = false }) {
    const { owner, revision, openMaintenance } = useWorkspace();
    const [filter, setFilter] = useState(initialStatus), [product, setProduct] = useState(initialProduct), [search, setSearch] = useState(''), [ordering, setOrdering] = useState('-assigned_at'), [page, setPage] = useState(1);
    const router = useRouter(), opened = useRef(false);
    useEffect(() => {
        if (!create || opened.current) return;
        opened.current = true;
        if (owner) openMaintenance(initialProduct);
        const params = new URLSearchParams();
        if (initialProduct) params.set('product', initialProduct);
        if (initialStatus) params.set('status', initialStatus);
        router.replace('/maintenance?' + params);
    }, [create, owner, initialProduct, initialStatus, openMaintenance, router]);
    const assigned = useData('maintenance/?status=ASSIGNED&page=1', revision);
    const progress = useData('maintenance/?status=IN_PROGRESS&page=1', revision);
    const finished = useData('maintenance/?status=FINISHED&page=1', revision);
    const states = [assigned, progress, finished];
    const data = useData(query('maintenance/', { status: filter, product, search, ordering, page }), revision);
    const selectedProduct = useData(product ? `products/${product}/` : null, revision);
    const records = unpack(data.data);
    function tab(s) { setFilter(s); setPage(1); }
    function reload() { states.forEach(s => s.reload()); data.reload(); selectedProduct.reload(); }
    const queue = states.every(s => !s.loading && !s.error) ? states.reduce((sum, s) => sum + unpack(s.data).count, 0) : null;
    return <>
    <PageHead eyebrow="INVENTORY / CARE" title="Maintenance" description="Keep repairs moving and return equipment safely to rentable stock." action={owner && <Button onClick={() => openMaintenance(product)}><Plus size={18}/> Assign maintenance</Button>}/>
    <div className="maintenance-summary">
      <div className="maintenance-lead"><div className="maintenance-lead-icon"><Wrench size={22}/></div><div><small>Open maintenance records</small><strong>{queue ?? '—'}</strong><span>Stock stays blocked until returned.</span></div></div>
      {stages.slice(0, 3).map(([key, label], i) => <button key={key} className="maintenance-count" onClick={() => tab(key)} aria-pressed={filter === key}><span>{label}</span><strong>{states[i].loading ? '…' : states[i].error ? '—' : unpack(states[i].data).count}</strong><small>{['Waiting to start', 'Being repaired', 'Ready for collection'][i]}</small></button>)}
    </div>
    <section className="record-panel">
      <div className="tabs flex gap-5 overflow-auto px-5 border-b border-line" aria-label="Filter maintenance by status">{[['', 'All records'], ...stages].map(([key, label]) => <button key={key} className={filter === key ? 'selected' : ''} aria-pressed={filter === key} onClick={() => tab(key)}>{label}</button>)}</div>
      <div className="maintenance-toolbar">
        <div className="search-wrap relative flex-1 min-w-[160px]"><SearchIcon size={17}/><Search value={search} placeholder="Search product or reason" onChange={v => { setSearch(v); setPage(1); }}/></div>
        <label className="filter-product"><span>Product ID</span><input type="number" min="1" step="1" aria-label="Filter by product ID" placeholder="All" value={product} onChange={e => { setProduct(e.target.value); setPage(1); }}/></label>
        <select aria-label="Order maintenance records" value={ordering} onChange={e => { setOrdering(e.target.value); setPage(1); }}><option value="-assigned_at">Newest first</option><option value="assigned_at">Oldest first</option><option value="-quantity">Largest quantity</option><option value="-returned_at">Recently returned</option></select>
        <Button variant="secondary" onClick={reload} aria-label="Refresh maintenance"><RefreshCw size={16}/></Button>
      </div>
      {product && <div className="filter-banner"><span>Product: {selectedProduct.data?.name || `#${product}`}</span><button onClick={() => { setProduct(''); setPage(1); }}><X size={15}/> Clear</button></div>}
      <DataState state={data}>
        {records.results.length ? <><div className="maintenance-table"><table><thead><tr><th>Product / assignment</th><th>Units</th><th>Stage</th><th>Assigned</th><th>Attention</th><th><span className="sr-only">Open record</span></th></tr></thead><tbody>{records.results.map(r => <tr key={r.id}><td data-label="Product"><Link className="maintenance-record" href={`/maintenance/${r.id}`}><span className="record-icon"><Wrench size={17}/></span><span><strong>{r.product_name || `Product #${r.product_id}`}</strong><small>#{r.id} · {r.reason}</small></span></Link></td><td data-label="Units"><strong>{r.quantity}</strong><small>{r.blocks_stock ? 'Blocked' : 'Released'}</small></td><td data-label="Stage"><MaintenanceStatus value={r.status}/>{r.outcome && <small className="outcome-label">{r.outcome.toLowerCase()}</small>}</td><td data-label="Assigned">{dateLabel(r.assigned_at)}</td><td data-label="Attention"><Warning value={r.warning}/>{!warningLabel(r.warning) && <span className="text-muted">—</span>}</td><td><Link className="icon-btn" aria-label={`View maintenance ${r.id}`} href={`/maintenance/${r.id}`}><ArrowUpRight size={18}/></Link></td></tr>)}</tbody></table></div><Pager data={data.data} page={page} onPage={setPage}/></> : <><Empty title="No maintenance records" text={filter || product || search ? 'Try a different filter or search.' : 'Assign equipment for repairs to start tracking its progress.'} action={owner && !filter && !product && !search && <Button variant="secondary" onClick={() => openMaintenance(product)}><Plus size={16}/> Assign maintenance</Button>}/>{page > 1 && <Pager data={data.data} page={page} onPage={setPage}/>}</>}
      </DataState>
    </section>
    <div className="maintenance-foot"><Clock3 size={16}/><span>Attention after 7 days; overdue at 10 days. Warnings do not release stock.</span><Link href="/inventory">View inventory <ArrowUpRight size={14}/></Link></div>
  </>;
}

