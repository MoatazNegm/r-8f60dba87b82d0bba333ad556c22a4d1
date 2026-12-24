// An extract of a server's write handlers. Only the lines BETWEEN the region markers are taken back; everything else is a
// stand-in so the extract runs alone. Lines "[block n]" stand for code that is not shown: keep them as they are.
import { app, COLLECTIONS, hidden, getDb, writeDb, isAdminUser, GROUPS_ADMIN_ERROR, OrderStatus, canonicalOrderStatus, inventoryWriteRefusal, customerCreateRefusal, genericMoneyWriteGate, ORDER_CREATE_DENIED, ORDER_CREATE_LOCKED_REASON, ORDER_EDIT_LOCKED_REASON, ORDER_LINE_WRITE_DENIED, statusRuleWho, createRefusal, saveRefusal, statusRuleReply, systemMoneyRowRefusal, ledgerRoleRefusal, ledgerCreateRefusal, ledgerDateTextOk, orderCustomerNameAsStored, customerNameAsStored, wsPartyName, configWriteRefusal, prepareSettingsSave, settingsSecretsWrapJson, stripClientCipher, relayWrapJson, relaySaveCheck, orderFraction, staleRefusal, sameUserName, userRolesInput, firstFraction, partFractionBody, actionRoleDenied, sameJsonValue, hashPassword, oddPartsInRequest, partsRefusalBody } from './lib/helpers.js';

//==== region r01 ====
// A write request without a JSON body leaves req.body undefined. It gets an empty object, so the role and lock gates
// (also those further down) answer as they do for {}, and it is refused with 400 before anything is stored.
const NO_BODY = { error: 'Refused: the request has no JSON body, nothing was changed.', errorAr: 'مرفوض: الطلب لا يحتوي على بيانات JSON، لم يتم تغيير أي شيء.' };
const takeNoBody = (req) => {
    if (req.body && typeof req.body === 'object') return false;
    req.body = {};
    return true;
};
const addToCollection = (col) => (req, res) => {
    const noBody = col !== 'ledger' && takeNoBody(req); // a ledger entry answers its own 400 below
    if (col === 'ledger' && req.body && typeof req.body.type === 'string') req.body.type = req.body.type.trim().toUpperCase();
    if (col === 'inventory') { const iw = inventoryWriteRefusal(req, getDb(req)); if (iw) return res.status(403).json(iw); }
    if (col === 'customers') { const cc = customerCreateRefusal(req, getDb(req)); if (cc) return res.status(403).json(typeof cc === 'string' ? { error: cc } : cc); }
    { const gm = genericMoneyWriteGate(req, col, null, req.body); if (gm) return res.status(403).json({ error: gm }); }
    if (col === 'orders') { const cd = ORDER_CREATE_DENIED(req, getDb(req)); if (cd) return res.status(403).json({ error: cd }); }
    if (col === 'orders') { const cl = ORDER_CREATE_LOCKED_REASON(req); if (cl) return res.status(403).json({ error: cl }); }
    if (col === 'orders') { const sr = createRefusal(statusRuleWho(req, getDb(req)), req.body && req.body.status); if (sr) return statusRuleReply(res, sr); }
    { const sr = systemMoneyRowRefusal(col, null, req.body); if (sr) return res.status(400).json({ error: sr }); }
    if (col === 'ledger') {
        const dbL = getDb(req);
        const rr = ledgerRoleRefusal(req, dbL, null, req.body); if (rr) return res.status(403).json({ error: rr });
        const cr = ledgerCreateRefusal(dbL, req.body); if (cr) return res.status(400).json({ error: cr });
        req.body.amount = Number(req.body.amount);
        if (req.body.date === undefined || req.body.date === null || String(req.body.date).trim() === '') req.body.date = new Date().toISOString();
        else if (!ledgerDateTextOk(req.body.date)) return res.status(400).json({ error: `Refused: date "${String(req.body.date)}" is not a date (use YYYY-MM-DD or an ISO time).`, errorAr: `مرفوض: التاريخ "${String(req.body.date)}" ليس تاريخًا صالحًا (استخدم YYYY-MM-DD أو وقتًا بصيغة ISO).` });
    }
    const db = getDb(req);
    if (!db[col]) db[col] = [];
    if ((col === 'orders' || col === 'contracts') && req.body && typeof req.body.customerName === 'string') req.body.customerName = orderCustomerNameAsStored(db, req.body.customerName, null);
    if (col === 'customers' && req.body && typeof req.body.name === 'string' && wsPartyName(req.body.name)) req.body.name = customerNameAsStored(db, req.body.name);
    if (col === 'suppliers' && req.body && typeof req.body.name === 'string' && wsPartyName(req.body.name)) req.body.name = wsPartyName(req.body.name);
    if (col === 'settings' || col === 'modules') { const sw = configWriteRefusal(col, req, db, false); if (sw) return res.status(sw.status).json(sw.body); }
    if (col === 'settings') { req.body = prepareSettingsSave(req.body, null); settingsSecretsWrapJson(res); }
    if (col === 'settings') req.body = stripClientCipher(req.body, null).body;
    if (col === 'settings') { relayWrapJson(req, res); const rs = relaySaveCheck(req, null, req.body); if (rs.error) return res.status(rs.status).json({ error: rs.error, ...(rs.code ? { code: rs.code } : {}) }); req.body = rs.body; }
    if (col === 'orders') { const fq_ = orderFraction(req.body || {}); if (fq_ !== undefined) return res.status(400).json({ error: `Rejected: fraction ${fq_} is not allowed (whole units only).` }); }
    // [block 1] line checks of a new order: code not shown, keep this line
    let newItem = { id: `${col}_${Date.now()}`, ...req.body };
    // [block 2] server-owned fields of the new record: code not shown, keep this line
    const user = req.headers['x-user'] || 'System';
    // [block 3] audit line of a ledger entry: code not shown, keep this line
    if (!req.body.id) { let n_ = 0; const base_ = newItem.id; while (db[col].some(x => x.id === newItem.id)) newItem.id = `${base_}_${++n_}`; }
    if ((col === 'customers' || col === 'suppliers') && typeof req.body.name === 'string') {
        const normName = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
        const nn = normName(req.body.name);
        if (!nn) return res.status(400).json({ error: 'Refused: name is required' });
        if ((db[col] || []).some(x => normName(x.name) === nn)) {
            return res.status(400).json({ error: `Refused: duplicate name already exists ("${String(req.body.name).trim()}")` });
        }
    }
    if (col === 'orders') hidden(4, req); // [block 4] code not shown, keep this line
    if (col === 'users' && !isAdminUser(req)) {
        return res.status(403).json({ error: "Admin privileges are required to create users." });
    }
    if (col === 'users' && req.body && req.body.roles !== undefined) { const ur = userRolesInput(req.body.roles); if (ur.error) return res.status(400).json(ur); newItem.roles = ur.roles; }
    if (col === 'userGroups' && !isAdminUser(req)) {
        return res.status(403).json({ error: GROUPS_ADMIN_ERROR });
    }
    if (noBody) return res.status(400).json(NO_BODY);
//==== end r01 ====
    db[col].push(newItem); writeDb(db);
    return res.status(201).json(newItem);
};

//==== region r02 ====
const updateInCollection = (col) => (req, res) => {
    let poDroppedS = 0, lineCntS = 0; const rcvOutS = [];
    const noBody = takeNoBody(req);
    const db = getDb(req);
    if (col === 'inventory') { const iw = inventoryWriteRefusal(req, db); if (iw) return res.status(403).json(iw); }
    if (!db[col]) db[col] = [];
    let index = db[col].findIndex(it => it.id === req.params.id);
    let sentRev; if (col === 'orders') { sentRev = req.body?.recordRev; delete req.body?.recordRev; }
    if ((col === 'orders' || col === 'contracts') && index !== -1 && req.body && typeof req.body.customerName === 'string' && req.body.customerName !== db[col][index].customerName) req.body.customerName = orderCustomerNameAsStored(db, req.body.customerName, db[col][index]);
    if (col === 'settings' || col === 'modules') { const sw = configWriteRefusal(col, req, db, true); if (sw) return res.status(sw.status).json(sw.body); }
    if (col === 'settings') { req.body = prepareSettingsSave(req.body, index === -1 ? null : db[col][index]); settingsSecretsWrapJson(res); }
    if (col === 'settings') req.body = stripClientCipher(req.body, index === -1 ? null : db[col][index]).body;
    if (col === 'settings') { relayWrapJson(req, res); const rs = relaySaveCheck(req, index === -1 ? null : db[col][index], req.body); if (rs.error) return res.status(rs.status).json({ error: rs.error, ...(rs.code ? { code: rs.code } : {}) }); req.body = rs.body; }
    if (index === -1) {
        if (noBody) return res.status(404).json({ error: "Item not found" });
        // [block 5] creating a missing settings / modules record: code not shown, keep this line
        return res.status(404).json({ error: "Item not found" });
    }
    const user = req.headers['x-user'] || 'System';
    const oldItem = db[col][index];
    { const gm = genericMoneyWriteGate(req, col, oldItem, req.body); if (gm) return res.status(403).json({ error: gm }); }
    if (col === 'orders') { const sr = saveRefusal(statusRuleWho(req, db), oldItem.status, req.body.status); if (sr) return statusRuleReply(res, sr); }
    if (col === 'orders' && req.body.status !== undefined && canonicalOrderStatus(req.body.status) === OrderStatus.LOGGED && String(oldItem.status) !== OrderStatus.LOGGED) { const dL = actionRoleDenied(req, 'rollback-to-logged'); if (dL) return res.status(403).json({ error: dL }); }
    if (col === 'orders' && req.body.items !== undefined) {
        const lw = ORDER_LINE_WRITE_DENIED(req, db); if (lw) return res.status(403).json({ error: lw });
    }
    if (col === 'orders' && req.body.items !== undefined && ORDER_EDIT_LOCKED_REASON(req, oldItem)) {
        return res.status(403).json({ error: ORDER_EDIT_LOCKED_REASON(req, oldItem) });
    }
    if (col === 'orders') { const st = staleRefusal(oldItem, sentRev); if (st) return res.status(409).json(st); }
    if (col === 'ledger' && req.body && req.body.id !== undefined && String(req.body.id) !== String(oldItem.id)) {
        return res.status(400).json({ error: `Refused: the id of a ledger row cannot change (stored ${oldItem.id}); the generic ledger edit may send it only unchanged.` });
    }
    { const sr = systemMoneyRowRefusal(col, oldItem, req.body); if (sr) return res.status(400).json({ error: sr }); }
    // [block 6] gates of a ledger row: code not shown, keep this line
    let updated = { ...oldItem, ...req.body };
    // [block 7] server-owned fields are copied from the stored record: code not shown, keep this line
    if (col === 'orders') hidden(8, req); // [block 8] code not shown, keep this line
    if (col === 'customers' && typeof req.body.name === 'string') {
        const newNm = String(req.body.name).trim().replace(/\s+/g, ' ');
        if (newNm && newNm !== String(oldItem.name || '')) {
            // [block 9] money check of each order of a renamed customer: code not shown, keep this line
        }
    }
    if (col === 'orders' && req.body.items !== undefined && ORDER_EDIT_LOCKED_REASON(req, oldItem)) {
        return res.status(403).json({ error: ORDER_EDIT_LOCKED_REASON(req, oldItem) });
    }
    if (col === 'orders' && req.body.items !== undefined) hidden(10, req); // [block 10] code not shown, keep this line
    if (col === 'users' && !isAdminUser(req)) {
        const caller = String(req.headers['x-user'] || req.user || '').trim().toLowerCase();
        const isSelf = caller && sameUserName(oldItem.username, caller);
        const rolesChanged = req.body.roles !== undefined && JSON.stringify(req.body.roles) !== JSON.stringify(oldItem.roles);
        const sameIds = (a, b) => JSON.stringify([...(Array.isArray(a) ? a : [])].map(String).sort()) === JSON.stringify([...(Array.isArray(b) ? b : [])].map(String).sort());
        const groupsChanged = req.body.groupIds !== undefined && !sameIds(req.body.groupIds, oldItem.groupIds);
        if (!isSelf || rolesChanged || groupsChanged) {
            return res.status(403).json({ error: groupsChanged && isSelf && !rolesChanged ? "Admin privileges are required to change group memberships." : "Admin privileges are required to modify users or roles." });
        }
    }
    if (col === 'userGroups' && !isAdminUser(req)) {
        return res.status(403).json({ error: GROUPS_ADMIN_ERROR });
    }
    if (col === 'users' && req.body && req.body.roles !== undefined && !sameJsonValue(req.body.roles, oldItem.roles)) { const ur = userRolesInput(req.body.roles); if (ur.error) return res.status(400).json(ur); updated.roles = ur.roles; }
    if (col === 'users' && req.body.password) updated.password = hashPassword(req.body.password);
    if (noBody && ['orders', 'customers', 'users', 'settings'].includes(col)) return res.status(400).json(NO_BODY);
//==== end r02 ====
    if (col === 'settings') { const margin = req.body.minimumMarginPct; if (margin !== undefined) updated.minimumMarginPct = margin; }
    db[col][index] = updated; writeDb(db);
    return res.json(updated);
};

for (const col of COLLECTIONS) {
    app.post(`/api/v1/${col}`, addToCollection(col));
    app.put(`/api/v1/${col}/:id`, updateInCollection(col));
}

//==== region r03 ====
app.post('/api/v1/orders/:id/items', (req, res) => {
    const noBody = takeNoBody(req);
    const db = getDb(req);
    const user = req.headers['x-user'] || 'System';
    const order = (db.orders || []).find(o => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found" });
    { const lw = ORDER_LINE_WRITE_DENIED(req, db); if (lw) return res.status(403).json({ error: lw }); }
    { const lk = ORDER_EDIT_LOCKED_REASON(req, order); if (lk) return res.status(403).json({ error: lk }); }
    { const st = staleRefusal(order, req.body?.recordRev); if (st) return res.status(409).json(st); delete req.body?.recordRev; }
    // [block 11] check of a closed contract: code not shown, keep this line
    if (noBody) return res.status(400).json(NO_BODY);
    const item = req.body;
    if (firstFraction([item.quantity]) !== undefined) return res.status(400).json({ error: `Rejected: fraction ${item.quantity} is not allowed (whole units only).` });
    { const fpA = orderFraction({ items: [{ components: Array.isArray(item.components) ? item.components : [] }] }); if (fpA !== undefined) return res.status(400).json(partFractionBody(fpA)); }
//==== end r03 ====
    order.items = order.items || []; order.items.push({ id: 'new-line', ...item }); writeDb(db);
    return res.json(order);
});

//==== region r04 ====
app.put('/api/v1/orders/:id/items/:itemId', (req, res) => {
    const noBody = takeNoBody(req);
    const db = getDb(req);
    const user = req.headers['x-user'] || 'System';
    const order = (db.orders || []).find(o => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found" });
    { const lw = ORDER_LINE_WRITE_DENIED(req, db); if (lw) return res.status(403).json({ error: lw }); }
    { const lk = ORDER_EDIT_LOCKED_REASON(req, order); if (lk) return res.status(403).json({ error: lk }); }
    { const st = staleRefusal(order, req.body?.recordRev); if (st) return res.status(409).json(st); delete req.body?.recordRev; }
    order.items = order.items || [];
    const itemIdx = order.items.findIndex(it => it.id === req.params.itemId);
    if (itemIdx === -1) return res.status(404).json({ error: "Order item not found" });
    // [block 12] check of a closed contract: code not shown, keep this line
    if (noBody) return res.status(400).json(NO_BODY);
    const oldItem = order.items[itemIdx];
    { const why = oddPartsInRequest(req.body.components, oldItem && oldItem.components); if (why) return res.status(400).json(partsRefusalBody(itemIdx + 1, why)); }
//==== end r04 ====
    order.items[itemIdx] = { ...oldItem, ...req.body }; writeDb(db);
    return res.json(order);
});
