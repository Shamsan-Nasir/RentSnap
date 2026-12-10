'use client';
import { useRouter } from 'next/navigation';
import { BookingForm } from './BookingForm';
import { DataState, useData } from '../../components/ui';
import { useWorkspace } from '../../components/WorkspaceShell';
export default function NewRentalPage({ customerId }) { const router = useRouter(), { changed, notify } = useWorkspace(); const state = useData(customerId ? `customers/${customerId}/` : null); const form = <BookingForm embedded initialCustomer={state.data} onClose={() => router.push('/rentals')} onCreated={r => { changed(); notify(`Rental #${r.id} created.`); router.replace(`/rentals/${r.id}`); }}/>; return customerId ? <DataState state={state}>{form}</DataState> : form; }

