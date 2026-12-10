import MaintenanceList from '../../../features/maintenance/MaintenanceList';
import { stages } from '../../../features/maintenance/workflow.mjs';
export default async function Page({ searchParams }) { const p = await searchParams; const product = typeof p.product === 'string' && /^\d+$/.test(p.product) ? p.product : ''; const status = stages.some(([key]) => key === p.status) ? p.status : ''; return <MaintenanceList key={`${product}:${status}`} initialProduct={product} initialStatus={status} create={p.create === '1'}/>; }

