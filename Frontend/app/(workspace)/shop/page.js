'use client';
import ShopSettings from '../../../features/shop/ShopSettings';
import { useWorkspace } from '../../../components/WorkspaceContext';
export default function Page() { const { shop, user, loadSession, signOut, notify } = useWorkspace(); return <ShopSettings shop={shop} user={user} onReload={loadSession} onLogout={signOut} notify={notify}/>; }

