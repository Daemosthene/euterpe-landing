import Stripe from 'stripe';
import { sendLicenseEmail } from './_email.js';
import { buyerEmail, licenseConfigured, licenseForSession } from './_license.js';
import { checkPurchase, isPaidSession, redactSessionId } from './_purchase.js';

// Stripe calls this after a purchase, and the buyer is emailed their licence key.
//
// This uses the web-standard signature (Request in, Response out) on purpose: the signature check
// needs the exact bytes Stripe sent, and for functions outside Next.js that is the documented way to
// get them. With (req, res), Vercel's helpers read the body first.

// Short timeouts, so that this always answers itself before the 30 seconds in vercel.json are up.
// No retries here: Stripe sends the event again.
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'not-configured', {
  timeout: 6000,
  maxNetworkRetries: 0
});

// "completed" can arrive unpaid (bank debits and the like); "async_payment_succeeded" follows when the
// money is in.
const PAID_EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded']);

// Events handled by this running copy of the function. Other copies have their own list; Resend's
// idempotency key is what really prevents a second email.
const seenEvents = new Set();

function remember(eventId) {
  if (seenEvents.size >= 2000) {
    seenEvents.clear();
  }
  seenEvents.add(eventId);
}

// Throws when it should be tried again.
async function emailKey(session) {
  const log = { sessionId: redactSessionId(session.id) };
  if (!isPaidSession(session)) {
    console.info('license.email.not_paid_yet', log);
    return 'ignored';
  }
  const { verified, refunded } = await checkPurchase(stripe, session);
  if (!verified) {
    console.info('license.email.ignored', { ...log, reason: refunded ? 'refunded' : 'other product' });
    return 'ignored';
  }
  if (!licenseConfigured()) {
    console.warn('license.email.skipped', { ...log, reason: 'EUTERPE_LICENSE_PRIVATE_KEY not set' });
    return 'skipped';
  }
  const result = await sendLicenseEmail({
    key: licenseForSession(session),
    email: buyerEmail(session),
    idempotencyKey: `licence-email/${session.id}`
  });
  console.info('license.email.done', { ...log, result });
  return result;
}

async function handle(request) {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'POST' } });
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: 'Missing Stripe webhook configuration.' }, { status: 500 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return Response.json({ error: 'Missing stripe-signature header.' }, { status: 400 });
  }

  let event;
  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Webhook verification failed.' },
      { status: 400 }
    );
  }

  if (!PAID_EVENTS.has(event.type)) {
    return Response.json({ received: true });
  }
  if (seenEvents.has(event.id)) {
    return Response.json({ received: true, duplicate: true });
  }

  try {
    const result = await emailKey(event.data.object);
    // Only now: an event that failed must be handled when Stripe sends it again. One that was skipped
    // because email is not set up yet can be re-sent by hand from the Stripe dashboard.
    if (result !== 'skipped') {
      remember(event.id);
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error('license.email.failed', {
      eventId: event.id,
      type: event.type,
      message: error instanceof Error ? error.message : 'Unknown error.'
    });
    // Any 5xx makes Stripe send the event again, for up to three days.
    return Response.json({ error: 'Unable to email the licence key right now.' }, { status: 500 });
  }
}

export default { fetch: handle };
