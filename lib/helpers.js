// Stand-ins so the extract runs alone. Roles: a caller with role 'admin' passes every gate; role 'other' is refused by the role
// gates; role 'sales' is refused on a record whose status is 'LOCKED'. Not merged back.
export const routes = [];
export const app = { post: (path, fn) => routes.push({ method: 'POST', path, fn }), put: (path, fn) => routes.push({ method: 'PUT', path, fn }) };
export const COLLECTIONS = ['customers', 'orders', 'inventory', 'suppliers', 'procurement', 'userGroups', 'users', 'notifications', 'settings', 'modules', 'ledger', 'contracts'];

export const state = { db: null, writes: 0 };
export const freshDb = () => ({
    orders: [
        { id: 'o1', status: 'NEW', customerName: 'Acme', items: [{ id: 'l1', quantity: 2, components: [] }] },
        { id: 'o2', status: 'LOCKED', customerName: 'Acme', items: [{ id: 'l2', quantity: 2, components: [] }] },
    ],
    customers: [{ id: 'c1', name: 'Acme' }],
    users: [{ id: 'u1', username: 'ann', roles: ['admin'] }, { id: 'u2', username: 'bob', roles: ['other'] }],
    settings: [{ id: 's1', minimumMarginPct: 15 }],
    suppliers: [{ id: 'sp1', name: 'Sup' }], inventory: [{ id: 'i1' }], procurement: [{ id: 'pr1' }], userGroups: [{ id: 'g1' }],
    notifications: [{ id: 'n1' }], modules: [{ id: 'm1' }], ledger: [{ id: 'lg1', type: 'COST' }], contracts: [{ id: 'ct1' }],
});
export const getDb = () => state.db;
export const writeDb = () => { state.writes += 1; return true; };

// Stands for code that is not shown. That code reads fields of req.body directly, so it fails when the request has no body object.
export const hidden = (n, req) => { if (!req.body || typeof req.body !== 'object') throw new TypeError(`block ${n}: Cannot read properties of ${req.body}`); };

const has = (req, r) => (req.roles || []).includes(r);
const roleRefused = (req) => has(req, 'other') ? 'Refused: your role may not do this.' : null;
export const isAdminUser = (req) => has(req, 'admin');
export const GROUPS_ADMIN_ERROR = 'Admin privileges are required to create, change or delete user groups.';
export const OrderStatus = { LOGGED: 'LOGGED' };
export const canonicalOrderStatus = (s) => String(s).toUpperCase();
export const inventoryWriteRefusal = (req) => has(req, 'other') ? { error: roleRefused(req) } : null;
export const customerCreateRefusal = (req) => roleRefused(req);
export const genericMoneyWriteGate = () => null;
export const ORDER_CREATE_DENIED = (req) => roleRefused(req);
export const ORDER_CREATE_LOCKED_REASON = () => null;
export const ORDER_LINE_WRITE_DENIED = (req) => roleRefused(req);
export const ORDER_EDIT_LOCKED_REASON = (req, order) => (has(req, 'sales') && order && order.status === 'LOCKED') ? 'This order is locked.' : null;
export const statusRuleWho = () => null;
export const createRefusal = () => null;
export const saveRefusal = () => null;
export const statusRuleReply = (res, sr) => res.status(403).json(sr);
export const actionRoleDenied = () => null;
export const systemMoneyRowRefusal = () => null;
export const ledgerRoleRefusal = (req) => roleRefused(req);
export const ledgerCreateRefusal = (db, body) => (!body || !body.type) ? 'Refused: a ledger entry needs a type.' : null;
export const ledgerDateTextOk = () => true;
export const orderCustomerNameAsStored = (db, name) => name;
export const customerNameAsStored = (db, name) => name;
export const wsPartyName = (name) => String(name).trim();
export const configWriteRefusal = (col, req) => isAdminUser(req) ? null : { status: 403, body: { error: 'Admin privileges are required.' } };
export const prepareSettingsSave = (body) => body;
export const settingsSecretsWrapJson = () => {};
export const stripClientCipher = (body) => ({ body });
export const relayWrapJson = () => {};
export const relaySaveCheck = (req, old, body) => ({ body });
export const orderFraction = () => undefined;
export const firstFraction = () => undefined;
export const partFractionBody = () => ({ error: 'fraction' });
export const staleRefusal = (rec, rev) => rev ? { error: 'stale' } : null;
export const sameUserName = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
export const sameJsonValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const userRolesInput = (roles) => ({ roles });
export const hashPassword = (p) => `hashed:${p}`;
export const oddPartsInRequest = () => null;
export const partsRefusalBody = () => ({ error: 'parts' });
