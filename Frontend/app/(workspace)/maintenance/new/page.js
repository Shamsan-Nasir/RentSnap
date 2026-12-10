import { redirect } from 'next/navigation';
export default async function Page({ searchParams }) {
    const p = await searchParams;
    const id = typeof p.product === 'string' && /^\d+$/.test(p.product) ? p.product : '';
    redirect('/maintenance?create=1' + (id ? '&product=' + id : ''));
}
