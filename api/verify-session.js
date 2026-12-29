import Stripe from 'stripe';
import crypto from 'crypto';
import { buyerEmail, keyFileText, licenseConfigured, licenseForSession } from './_license.js';
import { checkPurchase, redactSessionId } from './_purchase.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'not-configured');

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
    const { verified, refunded, matchesExpectedPrice } = await checkPurchase(stripe, session);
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
      // The same text as the file attached to the email, for the "save key file" button.
      keyFile: licenseKey ? keyFileText(licenseKey, buyerEmail(session)) : null,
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
