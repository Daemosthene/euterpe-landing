import Stripe from 'stripe';
import crypto from 'crypto';
import { licenseConfigured, licenseForSession } from './_license.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'not-configured');

// The current price plus any earlier ones (comma-separated in STRIPE_LEGACY_PRICE_IDS), so people who
// bought before a price change can still verify their purchase and download.
function acceptedPriceIds() {
  const legacy = (process.env.STRIPE_LEGACY_PRICE_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return new Set([process.env.STRIPE_PRICE_ID, ...legacy]);
}

function redactSessionId(sessionId) {
  if (typeof sessionId !== 'string' || sessionId.length <= 8) {
    return sessionId;
  }

  return `${sessionId.slice(0, 4)}...${sessionId.slice(-4)}`;
}

function createDownloadToken(sessionId) {
  const expiresAt = Math.floor(Date.now() / 1000) + 300;
  const payload = Buffer.from(JSON.stringify({ sessionId, exp: expiresAt })).toString('base64url');
  const signature = crypto
    .createHmac('sha256', process.env.DOWNLOAD_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');

  return {
    token: `${payload}.${signature}`,
    expiresAt
  };
}

// A fully refunded purchase no longer shows its key. (A key already copied keeps working: the app
// checks keys offline.)
// Asked separately, and any failure counts as "not refunded": someone who paid must get their key
// even if Stripe is slow or the API key may not read charges.
async function isRefunded(sessionId) {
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

export default async function handler(req, res) {
  // The answer can hold a licence key: no browser or proxy may keep a copy.
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_PRICE_ID || !process.env.DOWNLOAD_SIGNING_SECRET) {
    return res.status(500).json({ error: 'Missing Stripe configuration.' });
  }

  const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id : '';
  if (!sessionId) {
    return res.status(400).json({ verified: false, message: 'Missing checkout session id.' });
  }

  try {
    console.info('checkout.session.verify.request', { sessionId: redactSessionId(sessionId) });
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const lineItems = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 10 });

    const matchesExpectedPrice = lineItems.data.some((item) => item.price && acceptedPriceIds().has(item.price.id));
    const isPaid = session.payment_status === 'paid' && session.status === 'complete';
    const refunded = Boolean(isPaid && matchesExpectedPrice && (await isRefunded(session.id)));
    const verified = Boolean(isPaid && matchesExpectedPrice && !refunded);
    const tokenBundle = verified ? createDownloadToken(session.id) : null;
    let licenseKey = null;
    if (verified && licenseConfigured()) {
      try {
        licenseKey = licenseForSession(session);
      } catch (error) {
        console.error('license.sign.failed', {
          sessionId: redactSessionId(session.id),
          message: error instanceof Error ? error.message : 'Unknown licence error.'
        });
      }
    }

    if (!verified) {
      console.warn('checkout.session.verify.unverified', {
        sessionId: redactSessionId(session.id),
        paymentStatus: session.payment_status,
        sessionStatus: session.status,
        matchesExpectedPrice,
        refunded
      });
    }

    return res.status(200).json({
      verified,
      sessionId: session.id,
      paymentStatus: session.payment_status,
      downloadToken: tokenBundle ? tokenBundle.token : null,
      downloadTokenExpiresAt: tokenBundle ? tokenBundle.expiresAt : null,
      licenseKey,
      message: verified
        ? 'Payment verified.'
        : refunded
          ? 'This purchase was refunded, so its licence key is no longer shown.'
          : 'Payment is not completed for this checkout session.'
    });
  } catch (error) {
    console.error('checkout.session.verify.failed', {
      sessionId: redactSessionId(sessionId),
      message: error instanceof Error ? error.message : 'Unknown verification error.'
    });

    if (error && error.code === 'resource_missing') {
      return res.status(404).json({
        verified: false,
        message: 'We could not find that purchase. Check that you opened the whole link.'
      });
    }

    return res.status(500).json({
      verified: false,
      message: 'Unable to verify payment right now. Please retry in a moment.'
    });
  }
}
