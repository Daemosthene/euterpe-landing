// Shared set-up for the API tests: a throwaway signing key, made-up settings, a fake Stripe and a fake
// Resend. Nothing here touches the network, a real key or a real address.
import crypto from 'node:crypto';
import Stripe from 'stripe';

const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
export const SIGNING_PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
export const WEBHOOK_SECRET = 'whsec_made_up_for_tests';

export function resetEnv() {
  Object.assign(process.env, {
    STRIPE_SECRET_KEY: 'sk_test_made_up',
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    STRIPE_PRICE_ID: 'price_now',
    STRIPE_LEGACY_PRICE_IDS: 'price_old, price_older',
    DOWNLOAD_SIGNING_SECRET: 'made-up',
    EUTERPE_LICENSE_PRIVATE_KEY: SIGNING_PEM,
    RESEND_API_KEY: 're_made_up',
    LICENSE_EMAIL_FROM: 'Euterpe <keys@example.com>'
  });
}

// Reads a licence key the way the app does, and checks its signature.
export function readLicense(key) {
  const text = key.replace(/^EUT1-/, '').replace(/-/g, '');
  let bits = '';
  for (const char of text) {
    bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char).toString(2).padStart(5, '0');
  }
  const data = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const end = 8 + data[7];
  return {
    name: data.subarray(8, end).toString('utf8'),
    valid: crypto.verify(null, data.subarray(0, end), publicKey, data.subarray(end, end + 64))
  };
}

export const db = { sessions: new Map(), calls: [], fail: {} };

export function addSession(id, fields = {}) {
  const { price = 'price_now', refunded = false, email = 'buyer@example.com', ...rest } = fields;
  const session = {
    id,
    object: 'checkout.session',
    created: 1790000000,
    status: 'complete',
    payment_status: 'paid',
    customer_email: null,
    customer_details: { email },
    ...rest
  };
  db.sessions.set(id, { session, price, refunded });
  return session;
}

// Every Stripe client shares these prototypes, so the handlers' own clients use the fakes too.
const sessions = Object.getPrototypeOf(new Stripe('sk_test_made_up').checkout.sessions);
function find(id) {
  const found = db.sessions.get(id);
  if (!found) {
    throw Object.assign(new Error('No such checkout.session'), { code: 'resource_missing' });
  }
  return found;
}
sessions.retrieve = async (id, params) => {
  db.calls.push(['retrieve', id, params]);
  if (params?.expand) {
    if (db.fail.refund) throw new Error('refund lookup down');
    return { ...find(id).session, payment_intent: { latest_charge: { refunded: find(id).refunded } } };
  }
  return find(id).session;
};
sessions.listLineItems = async (id) => {
  db.calls.push(['listLineItems', id]);
  if (db.fail.lineItems) throw new Error('line items down');
  return { data: [{ price: { id: find(id).price } }] };
};
// Case-sensitive, the strictest way Stripe may behave.
sessions.list = async (params) => {
  db.calls.push(['list', params]);
  if (db.fail.list) throw Object.assign(new Error(`bad ${params.customer_details.email}`), { type: 'StripeAPIError' });
  return {
    data: [...db.sessions.values()]
      .map((entry) => entry.session)
      .filter((s) => s.customer_details?.email === params.customer_details.email && s.status === params.status)
  };
};

// Resend, with its idempotency rule: the same key again answers the same without sending.
export const mail = { requests: [], delivered: [], next: [], keys: new Map() };
globalThis.fetch = async (url, options) => {
  const body = JSON.parse(options.body);
  const key = options.headers['Idempotency-Key'];
  mail.requests.push({ url, options, body, key });
  const answer = mail.next.shift();
  if (answer instanceof Error) throw answer;
  if (answer) return Response.json(answer.body ?? {}, { status: answer.status });
  if (mail.keys.has(key)) {
    return mail.keys.get(key) === options.body
      ? Response.json({ id: 'same' })
      : Response.json({ name: 'invalid_idempotent_request' }, { status: 409 });
  }
  mail.keys.set(key, options.body);
  mail.delivered.push({ ...body, key });
  return Response.json({ id: 'new' });
};

export const logs = [];
for (const level of ['log', 'info', 'warn', 'error']) {
  console[level] = (...args) => logs.push(`${level} ${JSON.stringify(args)}`);
}

export function resetAll() {
  resetEnv();
  db.sessions.clear();
  db.calls.length = 0;
  db.fail = {};
  mail.requests.length = 0;
  mail.delivered.length = 0;
  mail.next.length = 0;
  mail.keys.clear();
  logs.length = 0;
}

// A (req, res) handler, called the way Vercel calls it.
export async function call(handler, req) {
  const out = { status: 200, headers: {}, body: undefined };
  const res = {
    setHeader: (name, value) => { out.headers[name.toLowerCase()] = value; },
    status(code) { out.status = code; return this; },
    json(body) { out.body = body; return this; }
  };
  await handler({ headers: {}, query: {}, ...req }, res);
  return out;
}
