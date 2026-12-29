// Emails a Euterpe Pro licence key to its buyer, through Resend's HTTP API.
// https://resend.com/docs/api-reference/emails/send-email
//
// Needs RESEND_API_KEY and LICENSE_EMAIL_FROM (for example "Euterpe <keys@euterpeapp.com>"). Without
// them nothing is sent and nothing else breaks. Addresses and keys are never logged, and neither are
// Resend's error messages, because those can repeat the address.
// Files starting with "_" are not deployed as endpoints.
import { KEY_FILE_NAME, keyFileText } from './_license.js';

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 6000;
const SITE_URL = 'https://www.euterpeapp.com/';
const SUPPORT = 'support@euterpeapp.com';
const SUBJECT = 'Your Euterpe Pro licence key';

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.LICENSE_EMAIL_FROM);
}

// One plain address and nothing else: no display name, second recipient or line break.
export function isPlainAddress(email) {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@<>()[\]\\,;:"\p{C}]+@[^\s@<>()[\]\\,;:"\p{C}]+\.[^\s@<>()[\]\\,;:"\p{C}]+$/u.test(email)
  );
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function emailText(key, email) {
  return `Thank you for buying Euterpe Pro.

Your licence key:

${key}

Licensed to: ${email}

HOW TO UNLOCK PRO

Copy the key above, open Euterpe, click Upgrade to Pro, paste the key and choose Activate. Then restart Euterpe when it asks.

Or: save the attached file, ${KEY_FILE_NAME}, in the same folder as Euterpe.exe, then open Euterpe (version 1.1.3 or newer).

Need the app? Download it from ${SITE_URL}

Keep this email, so you can unlock Euterpe again on a new PC. Keep the key private: it contains your email address.

Any trouble? Reply to this email or write to ${SUPPORT}.
`;
}

// Inline styles for mail apps that drop <style>; the dark colours are for those that keep it. The
// others either leave the light version alone or invert it themselves.
export function emailHtml(key, email) {
  const p = 'margin:0 0 16px;';
  const h2 = 'margin:28px 0 12px;font-size:17px;line-height:1.4;';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(SUBJECT)}</title>
<style>
:root { color-scheme: light dark; }
@media (prefers-color-scheme: dark) {
  .page { background-color: #16161a !important; color: #ededf0 !important; }
  .key { background-color: #24242b !important; color: #ffffff !important; border-color: #4a4a55 !important; }
  .quiet { color: #b4b4be !important; }
  .link { color: #9cc2ff !important; }
}
</style>
</head>
<body class="page" style="margin:0;padding:0;background-color:#ffffff;color:#1c1c21;">
<div class="page" style="max-width:560px;margin:0 auto;padding:32px 20px;background-color:#ffffff;color:#1c1c21;font-family:'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">Thank you for buying Euterpe Pro</h1>
<p style="${p}">Your licence key:</p>
<p class="key" style="margin:0 0 8px;padding:14px 16px;border:1px solid #c9c9d1;border-radius:6px;background-color:#f4f4f6;color:#1c1c21;font-family:Consolas,Menlo,monospace;font-size:14px;line-height:1.6;word-break:break-all;">${escapeHtml(key)}</p>
<p class="quiet" style="margin:0 0 16px;font-size:14px;color:#5a5a65;word-break:break-word;">Licensed to: ${escapeHtml(email)}</p>
<h2 style="${h2}">How to unlock Pro</h2>
<p style="${p}">Copy the key above, open Euterpe, click <strong>Upgrade to Pro</strong>, paste the key and choose <strong>Activate</strong>. Then restart Euterpe when it asks.</p>
<p style="${p}"><strong>Or:</strong> save the attached file, ${escapeHtml(KEY_FILE_NAME)}, in the same folder as Euterpe.exe, then open Euterpe (version 1.1.3 or newer).</p>
<p style="${p}">Need the app? Download it from <a class="link" href="${SITE_URL}" style="color:#1a56c4;">${SITE_URL}</a></p>
<p style="${p}"><strong>Keep this email</strong>, so you can unlock Euterpe again on a new PC. Keep the key private: it contains your email address.</p>
<p class="quiet" style="margin:28px 0 0;font-size:14px;color:#5a5a65;">Any trouble? Reply to this email or write to <a class="link" href="mailto:${SUPPORT}" style="color:#1a56c4;">${SUPPORT}</a>.</p>
</div>
</body>
</html>
`;
}

// Sends one licence email. Resend remembers idempotencyKey for 24 hours: the same key again sends
// nothing new. Returns 'sent', or 'skipped' when it can never work (email not set up, unusable
// address). Throws when trying again later may help.
export async function sendLicenseEmail({ key, email, idempotencyKey }) {
  if (!emailConfigured()) {
    console.warn('license.email.skipped', { reason: 'RESEND_API_KEY or LICENSE_EMAIL_FROM not set' });
    return 'skipped';
  }
  if (!isPlainAddress(email)) {
    console.error('license.email.skipped', { reason: 'no usable address on the purchase' });
    return 'skipped';
  }

  let response;
  let errorName = '';
  try {
    response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
        // Resend refuses requests without one.
        'User-Agent': 'euterpe-landing/1.0',
        'Idempotency-Key': idempotencyKey
      },
      body: JSON.stringify({
        from: process.env.LICENSE_EMAIL_FROM.trim(),
        to: [email],
        reply_to: SUPPORT,
        subject: SUBJECT,
        text: emailText(key, email),
        html: emailHtml(key, email),
        attachments: [
          {
            filename: KEY_FILE_NAME,
            content: Buffer.from(keyFileText(key, email), 'utf8').toString('base64'),
            content_type: 'text/plain; charset=utf-8'
          }
        ]
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      errorName = String((body && body.name) || '').replace(/[^a-z_]/g, '').slice(0, 60);
    }
  } catch (error) {
    throw new Error(`Email request failed (${error instanceof Error ? error.name : 'unknown'}).`);
  }

  if (response.ok) {
    return 'sent';
  }
  // This email already went out within 24 hours, with other wording (the site was updated between
  // two tries). Trying again can only repeat this answer.
  if (response.status === 409 && errorName === 'invalid_idempotent_request') {
    console.warn('license.email.already_sent');
    return 'sent';
  }
  throw new Error(`Email service answered ${response.status} ${errorName}`.trim());
}
