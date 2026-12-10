import RentalListPage from '../../../features/rentals/RentalListPage';
export default async function Page({ searchParams }) { const p = await searchParams; const filters = {}; for (const k of ['search', 'status', 'due_from', 'due_to', 'ordering'])
    if (typeof p[k] === 'string')
        filters[k] = p[k]; return <RentalListPage key={JSON.stringify(p)} filters={filters} create={p.create === '1'} customerId={typeof p.customer_id === 'string' && /^\d+$/.test(p.customer_id) ? p.customer_id : null}/>; }

