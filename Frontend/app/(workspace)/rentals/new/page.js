import { redirect } from 'next/navigation';
export default async function Page({ searchParams }) {
    const p = await searchParams;
    const id = typeof p.customer_id === 'string' && /^\d+$/.test(p.customer_id) ? p.customer_id : '';
    redirect('/rentals?create=1' + (id ? '&customer_id=' + id : ''));
}
