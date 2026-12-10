'use client';
import { useState } from 'react';
import { Store, Plus, LogOut, RefreshCw, UserRound, KeyRound } from 'lucide-react';
import { api, refreshSession, unpack } from '../../lib/api';
import { Button, Field, ErrorBox, Empty, DataState, PageHead, Notice, Modal, useData } from '../../components/ui';
export default function ShopSettings({ shop, user, onReload, onLogout, notify }) { const owner = String(shop.role).toUpperCase() === 'OWNER'; const state = useData(owner ? 'shops/staff/' : null); const [assignOpen, setAssignOpen] = useState(false), [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [refreshing, setRefreshing] = useState(false), [sessionError, setSessionError] = useState(''); async function assign(e) { e.preventDefault(); setBusy(true); setError(''); try {
    await api('shops/staff/', { method: 'POST', body: { email: email.trim() } });
    setEmail('');
    setAssignOpen(false);
    state.reload();
    notify('Staff member assigned.');
}
catch (e) {
    setError(e.message);
}
finally {
    setBusy(false);
} } async function refresh() { setRefreshing(true); setSessionError(''); try {
    await refreshSession();
    await api('auth/me/');
    notify('Access token refreshed.');
}
catch (e) {
    setSessionError(e.message);
}
finally {
    setRefreshing(false);
} } return <><PageHead eyebrow="WORKSPACE SETTINGS" title="Shop & staff" description="Manage your shop membership and account session." action={owner && <Button onClick={() => { setError(''); setEmail(''); setAssignOpen(true); }}><Plus size={17}/> Assign staff</Button>}/><div className="grid grid-cols-[1.25fr_1fr] gap-4 max-[820px]:grid-cols-1 max-[820px]:gap-0"><section className="bg-white border border-line rounded-2xl shadow-panel overflow-hidden mb-5 min-w-0 p-5"><div className="detail-hero flex items-center mt-3 mx-0 mb-5 gap-[13px]"><span className="record-icon h-[35px] w-[35px] rounded-[9px] bg-wash text-brand grid place-items-center shrink-0 large"><Store size={25}/></span><div><h2>{shop.name}</h2><p>Shop #{shop.id}</p></div></div><div className="facts grid gap-2.5 my-[15px] mx-0"><div><small>Your role</small><strong>{shop.role}</strong></div><div><small>Account email</small><strong>{user.email}</strong></div><div><small>User ID</small><strong>#{user.id}</strong></div></div><div className="dialog-actions flex justify-end gap-[9px] flex-wrap mt-3.5"><Button variant="secondary" onClick={onReload}><RefreshCw size={16}/> Reload membership</Button></div></section><section className="bg-white border border-line rounded-2xl shadow-panel overflow-hidden mb-5 min-w-0 p-5"><h2>Session & access</h2><p className="muted text-muted small">Inspect the current JWT session without exposing credentials.</p><ErrorBox error={sessionError}/><div className="flex flex-col items-start gap-2.5 mt-[15px]"><Button variant="secondary" busy={refreshing} onClick={refresh}><KeyRound size={17}/> Refresh access token</Button><Button variant="secondary" onClick={onReload}><UserRound size={17}/> Fetch current account</Button><Button variant="secondary" onClick={onLogout}><LogOut size={17}/> Sign out</Button></div></section></div><section className="bg-white border border-line rounded-2xl shadow-panel overflow-hidden mb-5 min-w-0"><div className="panel-head flex items-center justify-between p-5 gap-3 border-b border-b-line max-[470px]:p-3.5"><div><h2>Team members</h2><p>{owner ? 'Assign an existing registered account to your shop.' : 'Only the owner can manage team membership.'}</p></div></div>{owner ? <><DataState state={state}>{unpack(state.data).results.length ? <div className="overflow-auto w-full"><table><thead><tr><th>Email</th><th>Membership ID</th><th>Role</th><th>Added</th></tr></thead><tbody>{unpack(state.data).results.map(m => <tr key={m.id}><td><strong>{m.email}</strong></td><td>#{m.id}</td><td>Staff</td><td>{new Date(m.added_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })}</td></tr>)}</tbody></table></div> : <Empty title="No staff assigned" text="Staff must register their account before you can assign them."/>}</DataState></> : <div className="p-5"><Notice>Staff can manage customers, bookings, dispatch, returns and payments, and start or finish maintenance, but cannot edit stock or rates, assign or release maintenance stock, or assign team members.</Notice></div>}</section>{assignOpen && owner && <Modal title="Assign staff" subtitle="The team member must already have a registered RentSnap account." onClose={() => setAssignOpen(false)} busy={busy}><form onSubmit={assign} className="form flex flex-col gap-4"><Field label="Registered staff email"><input type="email" required disabled={busy} value={email} onChange={e => setEmail(e.target.value)} placeholder="staff@example.com"/></Field><ErrorBox error={error}/><div className="dialog-actions flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => setAssignOpen(false)}>Cancel</Button><Button type="submit" busy={busy}><Plus size={17}/> Assign staff</Button></div></form></Modal>}</>; }

