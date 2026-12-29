import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { addSession, call, db, logs, mail, resetAll } from './helpers.js';
import handler from '../api/resend-key.js';

// The handler waits before answering; note how long and go on at once.
const waits = [];
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (run, ms, ...args) => {
  waits.push(ms);
  return realSetTimeout(run, 0, ...args);
};
after(() => { globalThis.setTimeout = realSetTimeout; });

let ip = 0;
beforeEach(() => {
  resetAll();
  waits.length = 0;
});
function ask(email, headers = { 'x-real-ip': `192.0.2.${(ip += 1)}` }) {
  return call(handler, { method: 'POST', headers, body: { email } });
}
const OK = { ok: true };

test('a buyer gets the key again, at the address on the purchase', async () => {
  addSession('cs_test_again001', { email: 'Buyer@example.com' });
  for (const typed of ['buyer@example.com', ' BUYER@EXAMPLE.COM ']) {
    const { status, body, headers } = await ask(typed);
    assert.deepEqual([status, body, headers['cache-control']], [200, OK, 'no-store']);
  }
  // Two requests, one email: at most one an hour for each purchase.
  assert.equal(mail.requests.length, 2);
  assert.equal(mail.delivered.length, 1);
  assert.deepEqual(mail.delivered[0].to, ['Buyer@example.com']);
  assert.match(mail.delivered[0].key, /^licence-resend\/cs_test_again001\/\d+$/);
  assert.ok(!/buyer|EUT1-/i.test(logs.join()), 'no address or key in the logs');
});

test('unknown addresses and failures get the same answer after the same wait', async () => {
  addSession('cs_test_known001');
  const answers = [await ask('buyer@example.com'), await ask('nobody@example.com')];
  mail.next.push({ status: 500 });
  answers.push(await ask('buyer@example.com'));
  db.fail.lineItems = true;
  answers.push(await ask('buyer@example.com'));
  db.fail = { list: true };
  answers.push(await ask('buyer@example.com'));
  delete process.env.RESEND_API_KEY;
  answers.push(await ask('buyer@example.com'));
  for (const answer of answers) {
    assert.deepEqual(answer, answers[0]);
  }
  assert.deepEqual(answers[0].body, OK);
  assert.equal(mail.delivered.length, 1);
  assert.equal(waits.length, answers.length);
  assert.ok(waits.every((ms) => ms > 2000 && ms <= 3000), waits.join());
  assert.ok(!/buyer@|nobody@/.test(logs.join()), 'no address in the logs');
});

test('only real purchases are sent, and at most three', async () => {
  addSession('cs_test_no000001', { payment_status: 'unpaid' });
  addSession('cs_test_no000002', { price: 'price_other' });
  addSession('cs_test_no000003', { refunded: true });
  await ask('buyer@example.com');
  assert.equal(mail.requests.length, 0);
  for (let i = 0; i < 5; i += 1) {
    addSession(`cs_test_many000${i}`, { created: 1790000000 + i });
  }
  await ask('buyer@example.com');
  assert.deepEqual(mail.delivered.map((m) => m.key.split('/')[1]).sort(),
    ['cs_test_many0002', 'cs_test_many0003', 'cs_test_many0004']);
});

test('malformed input is 400 and other methods 405', async () => {
  for (const email of ['', 'nope', 'a@b.co\r\nBcc: x@y.co', 'a@b.co,x@y.co', 'A <a@b.co>', ['a@b.co'], null, 7]) {
    assert.equal((await ask(email)).status, 400, JSON.stringify(email));
  }
  assert.equal((await call(handler, { method: 'POST', body: undefined })).status, 400);
  assert.equal((await call(handler, { method: 'POST', body: '{broken' })).status, 400);
  const brokenJson = { method: 'POST', get body() { throw new Error('Invalid JSON'); } };
  assert.equal((await call(async (req, res) => handler(Object.defineProperty(req, 'body',
    Object.getOwnPropertyDescriptor(brokenJson, 'body')), res), { method: 'POST' })).status, 400);
  const get = await call(handler, { method: 'GET' });
  assert.deepEqual([get.status, get.headers.allow, get.headers['cache-control']], [405, 'POST', 'no-store']);
  assert.equal(db.calls.length, 0);
});

test('the sixth request in ten minutes from one IP is refused, whoever it asks for', async () => {
  const headers = { 'x-real-ip': '198.51.100.7' };
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await ask(`n${i}@example.com`, headers)).status, 200);
  }
  const sixth = await ask('n9@example.com', headers);
  assert.equal(sixth.status, 429);
  assert.equal(sixth.headers['retry-after'], '600');
  assert.equal((await ask('n9@example.com')).status, 200, 'another IP is not affected');
});

test('missing Stripe settings answer 500, as elsewhere', async () => {
  delete process.env.STRIPE_SECRET_KEY;
  assert.equal((await ask('buyer@example.com')).status, 500);
});
