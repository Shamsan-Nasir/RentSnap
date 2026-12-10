'use client';
import { Button, PageHead } from '../../components/ui';
export function PageFrame({ title, subtitle, onClose, children, busy }) { return <><PageHead eyebrow="RENTALS / RECORD" title={title} description={subtitle} action={<Button variant="secondary" disabled={busy} onClick={onClose}>Back to rentals</Button>}/><section className="record-page">{children}</section></>; }

