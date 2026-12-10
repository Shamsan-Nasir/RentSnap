// Session tokens stay in this browser tab for the local MVP verification UI.
const KEY = 'rentsnap.session.v1';
let refreshPromise;
const listeners = new Set();
let history = [];
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getHistory() { return history; }
export function clearHistory() { history = []; listeners.forEach(fn => fn(history)); }
export function getTokens() { try {
    return JSON.parse(sessionStorage.getItem(KEY) || 'null');
}
catch {
    return null;
} }
export function saveTokens(tokens) { if (tokens)
    sessionStorage.setItem(KEY, JSON.stringify(tokens));
else
    sessionStorage.removeItem(KEY); }
function log(entry) { history = [entry, ...history].slice(0, 40); listeners.forEach(fn => fn(history)); }
export class ApiError extends Error {
    constructor(status, data) { super(formatError(data)); this.status = status; this.data = data; }
}
function formatError(data) { if (typeof data === 'string')
    return data; if (!data)
    return 'Request failed.'; if (Array.isArray(data))
    return data.map(formatError).join('; '); if (typeof data === 'object')
    return Object.entries(data).map(([k, v]) => `${k === 'detail' ? '' : k + ': '}${formatError(v)}`).join(' · '); return String(data); }
export async function raw(path, { method = 'GET', body, auth = true, signal } = {}) {
    const started = Date.now(), headers = { Accept: 'application/json' };
    if (body !== undefined)
        headers['Content-Type'] = 'application/json';
    if (auth && getTokens()?.access)
        headers.Authorization = `Bearer ${getTokens().access}`;
    const sensitive = /^auth\/(login|register|refresh)\/?$/.test(path);
    let response, data;
    try {
        response = await fetch('/api/backend/' + path.replace(/^\//, '').replace(/\/(?=\?|$)/, ''), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal });
        data = await response.json();
    }
    catch (e) {
        if (e.name === 'AbortError')
            throw e;
        log({ id: crypto.randomUUID?.() || String(Math.random()), method, path, status: 0, ms: Date.now() - started, data: 'Network error' });
        throw new ApiError(0, { detail: 'Network error. For a write, check the record before retrying.' });
    }
    log({ id: crypto.randomUUID?.() || String(Math.random()), method, path, status: response.status, ms: Date.now() - started, data: sensitive ? 'Authentication payload hidden' : data });
    if (!response.ok)
        throw new ApiError(response.status, data);
    return data;
}
export function refreshSession() {
    if (!refreshPromise) {
        const current = getTokens();
        if (!current?.refresh)
            return Promise.reject(new ApiError(401, { detail: 'Sign in again to refresh your session.' }));
        refreshPromise = raw('auth/refresh/', { method: 'POST', body: { refresh: current.refresh }, auth: false }).then(data => { if (getTokens()?.refresh === current.refresh)
            saveTokens({ ...current, ...data }); return data; }).finally(() => { refreshPromise = null; });
    }
    return refreshPromise;
}
export async function api(path, options = {}) {
    try {
        return await raw(path, options);
    }
    catch (e) {
        if (e.status !== 401 || options.auth === false || !getTokens()?.refresh)
            throw e;
        // Never replay a write automatically, including a payment or booking.
        await refreshSession();
        if ((options.method || 'GET') !== 'GET')
            throw new ApiError(401, { detail: 'Session refreshed. The write was not retried. Verify the current record, then submit again if needed.' });
        return raw(path, options);
    }
}
export function query(path, params = {}) { const qs = new URLSearchParams(); Object.entries(params).forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null)
    qs.set(k, String(v)); }); return path + (qs.size ? '?' + qs.toString() : ''); }
export function unpack(data) { return Array.isArray(data) ? { results: data, count: data.length, next: null, previous: null } : data || { results: [], count: 0, next: null, previous: null }; }
export function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).reduce((a, p) => ({ ...a, [p.type]: p.value }), {}); }
export function todayISO() { const d = today(); return `${d.year}-${d.month}-${d.day}`; }
export function days(start, end) { return Math.round((Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000) + 1; }
export function money(value) { if (value === null || value === undefined)
    return '—'; const s = String(value), [whole, fraction = ''] = s.split('.'); return '৳' + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + fraction.padEnd(2, '0'); }
export function cents(value) { const s = String(value); if (!/^\d+(\.\d{1,2})?$/.test(s))
    return null; const [a, b = ''] = s.split('.'); return BigInt(a) * 100n + BigInt(b.padEnd(2, '0')); }
export function decimal(n) { return `${n / 100n}.${String(n % 100n).padStart(2, '0')}`; }
export function dateLabel(s) { if (!s)
    return '—'; return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(new Date(s.length === 10 ? s + 'T12:00:00+06:00' : s)); }

