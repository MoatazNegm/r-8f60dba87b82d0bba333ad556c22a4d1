// Sends a request to the extract's routes, the way the server does. body undefined = a request without a JSON body.
import '../server.js';
import { routes, state, freshDb } from '../lib/helpers.js';

export { state, freshDb };

export function send(method, url, { body, roles = ['admin'], user = 'ann', db } = {}) {
    state.db = db || freshDb();
    state.writes = 0;
    const before = JSON.stringify(state.db);
    let route, params = {};
    for (const r of routes) {
        if (r.method !== method) continue;
        const names = [];
        const m = url.match(new RegExp('^' + r.path.replace(/:(\w+)/g, (x, n) => { names.push(n); return '([^/]+)'; }) + '$'));
        if (m) { route = r; names.forEach((n, i) => { params[n] = m[i + 1]; }); break; }
    }
    if (!route) throw new Error(`no route for ${method} ${url}`);
    const out = { status: 200, json: undefined };
    const res = { status(c) { out.status = c; return res; }, json(b) { out.json = b; return res; } };
    const req = { method, params, headers: { 'x-user': user }, roles, body: body === undefined ? undefined : structuredClone(body) };
    try { route.fn(req, res); } catch (e) { out.status = 500; out.json = undefined; out.thrown = e.message; }
    out.stored = state.writes > 0 || JSON.stringify(state.db) !== before;
    return out;
}
