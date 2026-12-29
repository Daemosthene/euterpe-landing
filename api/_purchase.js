// What counts as a purchase of Euterpe Pro. Shared by verify-session (shows the key),
// stripe-webhook (emails it) and resend-key (emails it again), so all three always agree.
// Files starting with "_" are not deployed as endpoints.

// The current price plus any earlier ones (comma-separated in STRIPE_LEGACY_PRICE_IDS), so people who
// bought before a price change can still verify their purchase and download.
export function acceptedPriceIds() {
  const legacy = (process.env.STRIPE_LEGACY_PRICE_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return new Set([process.env.STRIPE_PRICE_ID, ...legacy]);
}

export function redactSessionId(sessionId) {
  if (typeof sessionId !== 'string' || sessionId.length <= 8) {
    return sessionId;
  }

  return `${sessionId.slice(0, 4)}...${sessionId.slice(-4)}`;
}

export function isPaidSession(session) {
  return session.payment_status === 'paid' && session.status === 'complete';
}

// A fully refunded purchase no longer shows its key. (A key already copied keeps working: the app
// checks keys offline.)
// Asked separately, and any failure counts as "not refunded": someone who paid must get their key
// even if Stripe is slow or the API key may not read charges.
export async function isRefunded(stripe, sessionId) {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent.latest_charge']
    });
    const intent = session.payment_intent;
    const charge = intent && typeof intent === 'object' ? intent.latest_charge : null;
    return Boolean(charge && typeof charge === 'object' && charge.refunded);
  } catch (error) {
    console.error('checkout.session.refund_check.failed', {
      sessionId: redactSessionId(sessionId),
      message: error instanceof Error ? error.message : 'Unknown error.'
    });
    return false;
  }
}

// Checks a session Stripe gave us. Throws only if its line items cannot be read.
export async function checkPurchase(stripe, session) {
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 10 });
  const accepted = acceptedPriceIds();
  const matchesExpectedPrice = lineItems.data.some((item) => item.price && accepted.has(item.price.id));
  const isPaid = isPaidSession(session);
  const refunded = Boolean(isPaid && matchesExpectedPrice && (await isRefunded(stripe, session.id)));
  return {
    matchesExpectedPrice,
    isPaid,
    refunded,
    verified: Boolean(isPaid && matchesExpectedPrice && !refunded)
  };
}
