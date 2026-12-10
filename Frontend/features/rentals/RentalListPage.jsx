"use client";
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Rentals } from './RentalList';
import { useData } from '../../components/ui';
import { useWorkspace } from '../../components/WorkspaceContext';
export default function RentalListPage({ filters, customerId, create = false }) {
    const { revision, openBooking } = useWorkspace(), router = useRouter();
    const initial = useData(create && customerId ? `customers/${customerId}/` : null, revision);
    const opened = useRef(false);
    useEffect(() => {
        if (!create || opened.current || initial.loading) return;
        opened.current = true;
        openBooking(initial.data || null);
        const params = new URLSearchParams(filters);
        if (customerId) params.set('customer_id', customerId);
        router.replace('/rentals?' + params);
    }, [create, initial.loading, initial.data, customerId, filters, openBooking, router]);
    return <Rentals initialFilters={filters} customerFilter={customerId} clearCustomer={() => router.replace('/rentals?' + new URLSearchParams(filters))} revision={revision} onOpen={id => router.push(`/rentals/${id}`)} onBook={() => openBooking()}/>;
}
