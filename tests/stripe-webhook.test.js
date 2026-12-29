import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { WEBHOOK_SECRET, addSession, db, logs, mail, readLicense, resetAll } from './helpers.js';
import webhook from '../api/stripe-webhook.js';

beforeEach(resetAll);
const stripe = new Stripe('sk_test_made_up');
let nextEvent = 0;

function eventFor(session, type = 'checkout.session.completed') {
  nextEvent += 1;
  return { id: `evt_${nextEvent}`, object: 'event', type, data: { object: session } };
}

// Spacing and non-ASCII letters that would not survive being parsed and written again.
function post(event, { secret = WEBHOOK_SECRET, change = (text) => text, headers } = {}) {
  const payload = `${JSON.stringify({ ...event, note: 'é — 音' }, null, 3)}\n`;
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const { fetch } = webhook; // Vercel calls it without "this"
  return fetch(new Request('https://example.com/api/stripe-webhook', {
    method: 'POST',
    headers: headers ?? { 'stripe-signature': signature, 'content-type': 'application/json; charset=utf-8' },
    body: change(payload)
  }));
}

test('a paid purchase is emailed once, to the buyer', async () => {
  const event = eventFor(addSession('cs_test_hook0001'));
  const first = await post(event);
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { received: true });
  assert.equal(mail.delivered.length, 1);
  assert.deepEqual(mail.delivered[0].to, ['buyer@example.com']);
  assert.equal(mail.delivered[0].key, 'licence-email/cs_test_hook0001');
  const key = mail.delivered[0].text.match(/EUT1-[A-Z2-7-]+/)[0];
  assert.equal(readLicense(key).valid, true);

  assert.deepEqual(await (await post(event)).json(), { received: true, duplicate: true });
  assert.equal(mail.requests.length, 1);
  // Another event for the same purchase, or another copy of the function: Resend drops it.
  await post(eventFor(db.sessions.get('cs_test_hook0001').session));
  assert.equal(mail.requests.length, 2);
  assert.equal(mail.delivered.length, 1);
  assert.ok(!/buyer@|EUT1-/.test(logs.join()), 'no address or key in the logs');
});

test('a late payment is emailed when the money is in', async () => {
  const session = addSession('cs_test_late0001', { payment_status: 'unpaid' });
  assert.equal((await post(eventFor(session))).status, 200);
  assert.equal(mail.requests.length, 0);
  session.payment_status = 'paid';
  assert.equal((await post(eventFor(session, 'checkout.session.async_payment_succeeded'))).status, 200);
  assert.equal(mail.delivered.length, 1);
});

test('other products, refunds and other events are answered 200 and ignored', async () => {
  const events = [
    eventFor(addSession('cs_test_other002', { price: 'price_other' })),
    eventFor(addSession('cs_test_refund02', { refunded: true })),
    eventFor({ id: 'pi_1' }, 'payment_intent.succeeded')
  ];
  for (const event of events) {
    assert.equal((await post(event)).status, 200);
  }
  assert.equal(mail.requests.length, 0);
});

test('a failure answers 500 and the next try sends', async () => {
  const event = eventFor(addSession('cs_test_fail0001'));
  mail.next.push({ status: 503 }, new TypeError('network'));
  assert.equal((await post(event)).status, 500);
  assert.equal((await post(event)).status, 500);
  db.fail.lineItems = true;
  assert.equal((await post(event)).status, 500);
  db.fail = {};
  assert.equal(mail.delivered.length, 0);
  assert.equal((await post(event)).status, 200);
  assert.equal(mail.delivered.length, 1);
  assert.equal(new Set(mail.requests.map((request) => request.key)).size, 1);
});

test('without email settings or the signing key: 200, and the event can be sent again later', async () => {
  for (const name of ['RESEND_API_KEY', 'EUTERPE_LICENSE_PRIVATE_KEY']) {
    resetAll();
    delete process.env[name];
    const event = eventFor(addSession(`cs_test_${name}`));
    assert.equal((await post(event)).status, 200);
    assert.equal(mail.requests.length, 0);
    resetAll();
    addSession(`cs_test_${name}`);
    await post(event);
    assert.equal(mail.delivered.length, 1);
  }
});

test('a broken signing key is a failure, not a silent skip', async () => {
  process.env.EUTERPE_LICENSE_PRIVATE_KEY = 'not a key';
  assert.equal((await post(eventFor(addSession('cs_test_badpem01')))).status, 500);
});

test('an unusable address on the purchase is not sent to and not retried', async () => {
  const session = addSession('cs_test_evil0001', { email: 'a@b.co\r\nBcc: victim@example.com' });
  assert.equal((await post(eventFor(session))).status, 200);
  assert.equal(mail.requests.length, 0);
});

test('only an exact body with a real signature is accepted', async () => {
  const event = eventFor(addSession('cs_test_sig00001'));
  assert.equal((await post(event, { secret: 'whsec_other' })).status, 400);
  assert.equal((await post(event, { change: (text) => JSON.stringify(JSON.parse(text)) })).status, 400);
  assert.equal((await post(event, { headers: {} })).status, 400);
  assert.equal(mail.requests.length, 0);
  assert.equal((await post(event)).status, 200);
});

test('wrong method and missing settings', async () => {
  const get = await webhook.fetch(new Request('https://example.com/api/stripe-webhook'));
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  delete process.env.STRIPE_WEBHOOK_SECRET;
  assert.equal((await post(eventFor({}))).status, 500);
});
