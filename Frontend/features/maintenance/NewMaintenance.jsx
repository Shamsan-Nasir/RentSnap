'use client';
import { useState, useRef } from 'react';
import { ArrowLeft, Wrench, Package, CheckCircle2, LockKeyhole, Search as SearchIcon, ArrowRight } from 'lucide-react';
import { useWorkspace } from '../../components/WorkspaceContext';
import { Button, DataState, Empty, ErrorBox, Field, Notice, Pager, Modal, Search, useData } from '../../components/ui';
import { api, query, unpack } from '../../lib/api';
import { assignmentPayload } from './workflow.mjs';
export default function NewMaintenance({ initialProduct = '', onClose, onCreated }) {
    const { owner, revision } = useWorkspace();
    const [selected, setSelected] = useState(initialProduct), [search, setSearch] = useState(''), [page, setPage] = useState(1), [quantity, setQuantity] = useState('1'), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const pending = useRef(false);
    const products = useData(owner && !selected ? query('products/', { search, page, ordering: 'name' }) : null, revision);
    const productState = useData(owner && selected ? `products/${selected}/` : null, revision);
    const product = productState.data, list = unpack(products.data);
    const valid = !!product && /^\d+$/.test(quantity) && Number(quantity) > 0 && Number(quantity) <= Math.min(product.total_quantity, 2147483647) && reason.trim().length > 0;
    function pick(id) { setSelected(String(id)); setQuantity('1'); setError(''); }
    async function submit(e) { e.preventDefault(); if (pending.current || !owner || !valid)
        return; pending.current = true; setBusy(true); setError(''); try {
        const r = await api('maintenance/', { method: 'POST', body: assignmentPayload(selected, quantity, reason) });
        onCreated(r);
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        pending.current = false;
        setBusy(false);
    } }
    return <Modal wide title="Assign maintenance" subtitle="Set aside equipment that needs servicing or repair." onClose={onClose} busy={busy}>
 {!owner ? <section className="record-page"><Notice>Only the shop owner can assign stock for maintenance.</Notice><Button variant="secondary" onClick={onClose}>Close</Button></section> : <form className="assignment-layout" onSubmit={submit}>
 <section className="record-page assignment-form"><fieldset disabled={busy}>
  <div className="form-step"><span>01</span><div><h2>Equipment</h2><p>Choose a product from your inventory.</p></div></div>
  {selected ? <><DataState state={productState}>{product && <div className="selected-equipment"><span className="record-icon"><Package size={20}/></span><div><strong>{product.name}</strong><small>#{product.id} · {product.total_quantity} owned units · {product.is_active ? 'Active' : 'Archived'}</small></div><Button variant="secondary" onClick={() => pick('')}>Change</Button></div>}</DataState>{productState.error && <Button variant="secondary" onClick={() => setSelected('')}>Choose another product</Button>}</> : <div className="product-picker"><div className="search-wrap relative"><SearchIcon size={17}/><Search value={search} placeholder="Find equipment by name" onChange={v => { setSearch(v); setPage(1); }}/></div><DataState state={products}>{list.results.length ? <div className="picker-list">{list.results.map(p => <button type="button" key={p.id} onClick={() => pick(p.id)}><span className="record-icon"><Package size={17}/></span><span><strong>{p.name}</strong><small>{p.total_quantity} owned · {p.is_active ? 'Active' : 'Archived'}</small></span><ArrowRight size={17}/></button>)}</div> : <Empty title="No products found" text="Change your search or add equipment in Inventory."/>}<Pager data={products.data} page={page} onPage={setPage}/></DataState></div>}
  <div className="form-step second"><span>02</span><div><h2>Repair details</h2><p>All assigned units will be blocked together.</p></div></div>
  <div className="assignment-fields"><Field label="Quantity to assign" help={product ? `${product.total_quantity} total owned; the backend checks actual available stock.` : 'Select a product first.'}><input required type="number" min="1" step="1" max={Math.max(1, Math.min(product?.total_quantity ?? 2147483647, 2147483647))} disabled={!product || busy} value={quantity} onChange={e => setQuantity(e.target.value)}/></Field><Field label="Reason for maintenance"><textarea rows={4} required value={reason} onChange={e => setReason(e.target.value)} placeholder="Describe the issue or service needed…"/></Field></div>
 </fieldset><ErrorBox error={error}/><div className="assignment-actions"><Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" busy={busy} disabled={!valid}><Wrench size={17}/> Assign maintenance</Button></div></section>
 <aside className="assignment-aside"><section className="record-page"><div className="flex items-center gap-2 text-brand"><LockKeyhole size={18}/><h2>Stock impact</h2></div><div className="assignment-amount"><strong>{valid ? Number(quantity) : '—'}</strong><span>units to block</span></div><p className="text-muted text-[13px]">Owned quantity remains unchanged. Assigned units are excluded from rentals until physically returned.</p><div className="aside-rule"><CheckCircle2 size={17}/><span>Existing confirmed bookings are protected, including dates beyond ten days.</span></div><div className="aside-rule"><CheckCircle2 size={17}/><span>Stock availability is validated again on submission under a database lock.</span></div></section><section className="record-page"><h2>Maintenance target</h2><div className="target-line"><span>Day 7</span><span>Attention after 7 days</span></div><div className="target-line"><span>Day 10</span><span>Overdue from day 10</span></div><p className="text-xs text-muted mt-3">Warnings appear in the workspace. Stock is never released automatically.</p></section></aside>
 </form>}</Modal>;
}

