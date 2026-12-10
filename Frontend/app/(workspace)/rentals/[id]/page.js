import { notFound } from 'next/navigation';
import RentalDetailPage from '../../../../features/rentals/RentalDetailPage';
export default async function Page({ params }) { const { id } = await params; if (!/^\d+$/.test(id))
    notFound(); return <RentalDetailPage key={id} id={id}/>; }

