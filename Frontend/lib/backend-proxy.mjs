// Only forward the known RentSnap API routes, not arbitrary URLs or admin.
const rules = [
    [/^health$/, ['GET']], [/^auth\/(register|login|refresh)$/, ['POST']], [/^auth\/me$/, ['GET']],
    [/^shops$/, ['POST']], [/^shops\/me$/, ['GET']], [/^shops\/staff$/, ['GET', 'POST']],
    [/^(products|customers|rentals)$/, ['GET', 'POST']], [/^(products|customers)\/\d+$/, ['GET', 'PATCH']],
    [/^products\/\d+\/status$/, ['PATCH']], [/^rentals\/availability$/, ['GET']],
    [/^rentals\/\d+$/, ['GET']], [/^rentals\/\d+\/(dispatch|return|payments|cancel|complete)$/, ['POST']],
    [/^dashboard$/, ['GET']],
    [/^maintenance$/, ['GET', 'POST']], [/^maintenance\/\d+$/, ['GET']],
    [/^maintenance\/\d+\/(start|finish|return)$/, ['POST']],
];
export async function forward(request, { params }) {
    const { path } = await params;
    const route = path.join('/');
    if (!rules.some(([re, methods]) => re.test(route) && methods.includes(request.method))) {
        return Response.json({ detail: 'Unknown RentSnap endpoint or method.' }, { status: 404 });
    }
    try {
        const base = (process.env.DJANGO_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
        const target = new URL(`${base}/api/${route}/`);
        target.search = new URL(request.url).search;
        const headers = { Accept: 'application/json' };
        // Only the deployment-controlled internal proxy may assert HTTPS.
        if (process.env.DJANGO_PROXY_HTTPS === 'true') headers['X-Forwarded-Proto'] = 'https';
        const auth = request.headers.get('authorization');
        if (auth)
            headers.Authorization = auth;
        const hasBody = request.method !== 'GET';
        const body = hasBody ? await request.text() : undefined;
        if (hasBody)
            headers['Content-Type'] = 'application/json';
        const result = await fetch(target, { method: request.method, headers, body, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(20000) });
        if (result.status >= 300 && result.status < 400)
            return Response.json({ detail: 'Django redirected the request. Check DJANGO_API_URL, HTTPS and Django settings.' }, { status: 502 });
        const type = result.headers.get('content-type') || '';
        if (!type.includes('json'))
            return Response.json({ detail: `Django returned HTTP ${result.status} with a non-JSON response. Inspect the Django terminal.` }, { status: result.ok ? 502 : result.status });
        return new Response(await result.text(), { status: result.status, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
    }
    catch (e) {
        return Response.json({ detail: 'Cannot reach Django. Check that the backend is running and DJANGO_API_URL is correct. If this was a write, verify its outcome before retrying.' }, { status: 502 });
    }
}
