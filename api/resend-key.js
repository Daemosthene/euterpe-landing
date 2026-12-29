import Stripe from 'stripe';
import { emailConfigured, isPlainAddress, sendLicenseEmail } from './_email.js';
import { buyerEmail, licenseConfigured, licenseForSession } from './_license.js';
import { checkPurchase, isPaidSession, redactSessionId } from './_purchase.js';

// "Email me my key again." The answer never tells whether an address has bought Euterpe Pro, and the
// key only ever goes to the address on the purchase.

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'not-configured', {
  timeout: 6000,
  maxNetworkRetries: 0
});

const MAX_SESSIONS = 10; // purchases looked at per request
const MAX_EMAILS = 3; // emails sent per request
const ANSWER_STEP_MS = 3000;

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 5;
// Requests per IP in this running copy of the function only: other copies count separately and a
// restart forgets everything. It slows down one careless client, no more. A real limit belongs in
// Vercel's firewall.
const requestsByIp = new Map();

function clientIp(req) {
  // Vercel sets these itself and does not pass on what the client claims.
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return String(req.headers['x-real-ip'] || forwarded || 'unknown');
}

function isRateLimited(ip, now = Date.now()) {
  if (requestsByIp.size > 5000) {
    for (const [key, entry] of requestsByIp) {
      if (now - entry.start >= RATE_WINDOW_MS) {
        requestsByIp.delete(key);
      }
    }
    if (requestsByIp.size > 5000) {
      requestsByIp.clear();
    }
  }
  const entry = requestsByIp.get(ip);
  if (!entry || now - entry.start >= RATE_WINDOW_MS) {
    requestsByIp.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

function readEmail(req) {
  try {
    // Reading req.body throws on broken JSON.
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    return body && typeof body.email === 'string' ? body.email.trim() : '';
  } catch {
    return '';
  }
}

// Stripe does not say how this filter treats capitals; its filter on customers is case-sensitive, so
// ask for the usual spellings: as typed now, all small, and with the capital phones put first.
async function findSessions(email) {
  const small = email.toLowerCase();
  const spellings = new Set([email, small, small.charAt(0).toUpperCase() + small.slice(1)]);
  const lists = await Promise.all(
    [...spellings].map((spelling) =>
      stripe.checkout.sessions.list({
        customer_details: { email: spelling },
        status: 'complete',
        limit: 100
      })
    )
  );
  const byId = new Map();
  for (const session of lists.flatMap((list) => list.data)) {
    if (isPaidSession(session) && buyerEmail(session).toLowerCase() === small) {
      byId.set(session.id, session);
    }
  }
  return [...byId.values()].sort((a, b) => b.created - a.created).slice(0, MAX_SESSIONS);
}

// Error messages from Stripe can repeat the address, so only the kind of error is logged.
function logFailure(event, error, details = {}) {
  console.error(event, {
    ...details,
    type: (error && error.type) || (error && error.name) || 'unknown',
    code: (error && error.code) || null
  });
}

async function resendKeys(email) {
  if (!emailConfigured() || !licenseConfigured()) {
    console.warn('license.resend.skipped', { reason: 'email or licence signing is not set up' });
    return;
  }

  const sessions = await findSessions(email);
  const checks = await Promise.all(
    sessions.map(async (session) => {
      try {
        return (await checkPurchase(stripe, session)).verified;
      } catch (error) {
        logFailure('license.resend.check_failed', error, { sessionId: redactSessionId(session.id) });
        return false;
      }
    })
  );

  // The hour in the idempotency key means at most one email per purchase in each clock hour, however
  // many copies of this function are running.
  const hour = Math.floor(Date.now() / 3600000);
  await Promise.all(
    sessions
      .filter((_, index) => checks[index])
      .slice(0, MAX_EMAILS)
      .map(async (session) => {
        const log = { sessionId: redactSessionId(session.id) };
        try {
          const result = await sendLicenseEmail({
            key: licenseForSession(session),
            email: buyerEmail(session),
            idempotencyKey: `licence-resend/${session.id}/${hour}`
          });
          console.info('license.resend.done', { ...log, result });
        } catch (error) {
          // From _email.js or the signing code; neither puts the address or the key in it.
          console.error('license.resend.failed', {
            ...log,
            message: error instanceof Error ? error.message : 'Unknown error.'
          });
        }
      })
  );
}

// Answers after 3 seconds, or 6, 9... if the work took longer, so that the time taken does not show
// whether anything was found.
function waitForNextStep(startedAt) {
  const elapsed = Date.now() - startedAt;
  const wait = Math.max(1, Math.ceil(elapsed / ANSWER_STEP_MS)) * ANSWER_STEP_MS - elapsed;
  return new Promise((resolve) => setTimeout(resolve, wait));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_PRICE_ID) {
    return res.status(500).json({ error: 'Missing Stripe configuration.' });
  }

  const email = readEmail(req);
  if (!isPlainAddress(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  if (isRateLimited(clientIp(req))) {
    res.setHeader('Retry-After', String(RATE_WINDOW_MS / 1000));
    return res.status(429).json({ error: 'Too many requests. Please try again in a few minutes.' });
  }

  const startedAt = Date.now();
  try {
    await resendKeys(email);
  } catch (error) {
    // Still the same answer: a different one could give away that there was something to find.
    logFailure('license.resend.lookup_failed', error);
  }
  await waitForNextStep(startedAt);
  return res.status(200).json({ ok: true });
}
