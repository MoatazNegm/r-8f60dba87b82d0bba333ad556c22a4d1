import test from 'node:test';
import assert from 'node:assert/strict';
import { send } from '../harness/load.js';

test('a normal save with a JSON body is stored', () => {
    const r = send('PUT', '/api/v1/orders/o1', { body: { note: 'x' } });
    assert.equal(r.status, 200);
    assert.equal(r.stored, true);
});

test('a role that may not add a line is refused', () => {
    const r = send('POST', '/api/v1/orders/o1/items', { body: {}, roles: ['other'] });
    assert.equal(r.status, 403);
    assert.equal(r.stored, false);
});
