import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { addSession, call, db, readLicense, resetAll } from './helpers.js';
import handler from '../api/verify-session.js';
import { keyFileText } from '../api/_license.js';

beforeEach(resetAll);
const verify = (id) => call(handler, { method: 'GET', query: { session_id: id } });

test('a paid purchase gets its key and the key file', async () => {
  addSession('cs_test_paid0001');
  const { status, body, headers } = await verify('cs_test_paid0001');
  assert.equal(status, 200);
  assert.equal(headers['cache-control'], 'no-store');
  assert.equal(body.verified, true);
  assert.equal(body.message, 'Payment verified.');
  assert.deepEqual(readLicense(body.licenseKey), { name: 'buyer@example.com', valid: true });
  assert.equal(body.keyFile, keyFileText(body.licenseKey, 'buyer@example.com'));
  assert.ok(body.downloadToken);
});

test('an earlier price still counts', async () => {
  addSession('cs_test_old00001', { price: 'price_older' });
  assert.equal((await verify('cs_test_old00001')).body.verified, true);
});

test('unpaid, wrong price and refunded get nothing', async () => {
  addSession('cs_test_unpaid01', { payment_status: 'unpaid' });
  addSession('cs_test_open0001', { status: 'open' });
  addSession('cs_test_other001', { price: 'price_other' });
  addSession('cs_test_refund01', { refunded: true });
  for (const id of db.sessions.keys()) {
    const { status, body } = await verify(id);
    assert.equal(status, 200);
    assert.deepEqual(
      [body.verified, body.licenseKey, body.keyFile, body.downloadToken], [false, null, null, null], id);
    assert.match(body.message, id.includes('refund') ? /refunded/ : /not completed/);
  }
});

test('a failed refund check still gives the key', async () => {
  addSession('cs_test_paid0002');
  db.fail.refund = true;
  assert.equal((await verify('cs_test_paid0002')).body.verified, true);
});

test('missing signing key or settings, unknown purchase, wrong method', async () => {
  addSession('cs_test_paid0003');
  delete process.env.EUTERPE_LICENSE_PRIVATE_KEY;
  const { body } = await verify('cs_test_paid0003');
  assert.deepEqual([body.verified, body.licenseKey, body.keyFile], [true, null, null]);
  assert.equal((await verify('cs_test_nothing1')).status, 404);
  assert.equal((await call(handler, { method: 'POST' })).status, 405);
  delete process.env.STRIPE_SECRET_KEY;
  assert.equal((await verify('cs_test_paid0003')).status, 500);
});
