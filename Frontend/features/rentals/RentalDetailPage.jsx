'use client';
import { useRouter } from 'next/navigation';
import { RentalDetail } from './RentalDetail';
import { useWorkspace } from '../../components/WorkspaceContext';
export default function RentalDetailPage({ id }) { const router = useRouter(), { changed, notify } = useWorkspace(); return <RentalDetail embedded id={id} onClose={() => router.push('/rentals')} onChange={() => { changed(); notify('Rental updated.'); }}/>; }

