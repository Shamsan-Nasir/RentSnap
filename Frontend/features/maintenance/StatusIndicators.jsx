'use client';
import { AlertTriangle } from 'lucide-react';
import { statusLabel, warningLabel } from './workflow.mjs';
export function MaintenanceStatus({ value }) { return <span className={'status ' + String(value).toLowerCase()}><i />{statusLabel(value)}</span>; }
export function Warning({ value }) { const label = warningLabel(value); return label ? <span className={`maintenance-warning ${value === 'HARD' ? 'hard' : 'soft'}`}><AlertTriangle size={13}/>{label}</span> : null; }

