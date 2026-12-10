export const stages = [
    ['ASSIGNED', 'Assigned'],
    ['IN_PROGRESS', 'In progress'],
    ['FINISHED', 'Awaiting return'],
    ['RETURNED_TO_STOCK', 'Returned'],
];
export const statusLabel = value => stages.find(([key]) => key === value)?.[1] ?? value;
export function actionsFor(status, owner) {
    const actions = [];
    if (status === 'ASSIGNED')
        actions.push({ key: 'start', label: 'Start maintenance', description: 'Record the actual start time. The assigned units remain blocked.' });
    if (status === 'IN_PROGRESS')
        actions.push({ key: 'finish', label: 'Finish maintenance', description: 'Record completion. Stock remains blocked until physically returned.' });
    if (owner && ['ASSIGNED', 'IN_PROGRESS', 'FINISHED'].includes(status))
        actions.push({ key: 'return', label: status === 'ASSIGNED' ? 'Cancel assignment & return' : status === 'IN_PROGRESS' ? 'Interrupt & return' : 'Return to stock', description: 'Confirm that all assigned units are physically back and safe to rent. Owned stock does not change.' });
    return actions;
}
export function warningLabel(warning) { return warning === 'HARD' ? '10+ days · overdue' : warning === 'SOFT' ? 'Over 7 days · attention' : null; }
export function assignmentPayload(productId, quantity, reason) {
    const p = Number(productId), q = Number(quantity), r = String(reason ?? '').trim();
    if (!Number.isSafeInteger(p) || p < 1 || !Number.isInteger(q) || q < 1 || q > 2147483647 || !r)
        throw Error('Select a product, enter a positive whole quantity and provide a reason.');
    return { product_id: p, quantity: q, reason: r };
}

