import { notFound } from 'next/navigation';
import MaintenanceDetail from '../../../../features/maintenance/MaintenanceDetail';
export default async function Page({ params }) { const { id } = await params; if (!/^\d+$/.test(id))
    notFound(); return <MaintenanceDetail key={id} id={id}/>; }

