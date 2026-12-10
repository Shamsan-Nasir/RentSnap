'use client';
import { useRouter } from 'next/navigation';
import { Catalog } from '../../../features/catalog/Catalog';
import { useWorkspace } from '../../../components/WorkspaceContext';
export default function Page() { const { owner, revision, changed, openBooking } = useWorkspace(), router = useRouter(); return <Catalog type="customers" owner={owner} revision={revision} onChange={changed} openRentals={id => router.push(`/rentals?customer_id=${id}`)} onBook={openBooking}/>; }

