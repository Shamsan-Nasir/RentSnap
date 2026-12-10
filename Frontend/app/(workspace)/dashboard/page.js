'use client';
import { useRouter } from 'next/navigation';
import Dashboard from '../../../features/dashboard/Dashboard';
import { useWorkspace } from '../../../components/WorkspaceContext';
export default function Page() { const { revision, openBooking } = useWorkspace(), router = useRouter(); return <Dashboard revision={revision} onBook={() => openBooking()} onOpen={id => router.push(`/rentals/${id}`)} onRentals={(filters = {}) => router.push('/rentals?' + new URLSearchParams(filters))} onMaintenance={() => router.push('/maintenance')}/>; }

