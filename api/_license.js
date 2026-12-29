// Euterpe Pro licence keys, made on the server after a verified purchase.
//
// Same format the app checks (pyside6_app/services/licensing.py in the app's repo):
//   version (1) | licence number (4, big-endian) | issue day since 2024-01-01 (2) |
//   name length (1) | name (UTF-8, at most 120 bytes) | Ed25519 signature of all that (64)
// written as base32 without padding, in groups of five, after "EUT1-".
//
// Signed with the private key in EUTERPE_LICENSE_PRIVATE_KEY (the PEM file made by the app's
// tools/license_tool.py). The key is derived from the Stripe session, so verifying the same
// purchase again shows the same key. Files starting with "_" are not deployed as endpoints.
import crypto from 'crypto';

const PREFIX = 'EUT1-';
const VERSION = 1;
const EPOCH_MS = Date.UTC(2024, 0, 1);
const MAX_NAME_BYTES = 120;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function privateKey() {
  const pem = (process.env.EUTERPE_LICENSE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (!pem) {
    return null;
  }
  return crypto.createPrivateKey(pem);
}

export function licenseConfigured() {
  return Boolean(process.env.EUTERPE_LICENSE_PRIVATE_KEY);
}

// The name as UTF-8, cut to 120 bytes without splitting a character.
function nameBytes(name) {
  let bytes = Buffer.from(String(name || '').trim(), 'utf8');
  if (bytes.length <= MAX_NAME_BYTES) {
    return bytes;
  }
  let end = MAX_NAME_BYTES;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) {
    end -= 1;
  }
  return bytes.subarray(0, end);
}

export function pack(licenceId, name, issuedMs) {
  const days = Math.floor((issuedMs - EPOCH_MS) / 86400000);
  if (days < 0 || days > 65535 || licenceId < 0 || licenceId > 0xffffffff) {
    throw new Error('Licence number or date out of range.');
  }
  const nameData = nameBytes(name);
  const head = Buffer.alloc(8);
  head.writeUInt8(VERSION, 0);
  head.writeUInt32BE(licenceId >>> 0, 1);
  head.writeUInt16BE(days, 5);
  head.writeUInt8(nameData.length, 7);
  return Buffer.concat([head, nameData]);
}

export function encode(data) {
  let bits = 0;
  let value = 0;
  let text = '';
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      text += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    text += BASE32[(value << (5 - bits)) & 31];
  }
  return PREFIX + text.match(/.{1,5}/g).join('-');
}

export function signLicense({ licenceId, name, issuedMs }, key = privateKey()) {
  if (!key) {
    return null;
  }
  const payload = pack(licenceId, name, issuedMs);
  const signature = crypto.sign(null, payload, key);
  return encode(Buffer.concat([payload, signature]));
}

// The address the buyer gave at checkout, or ''.
export function buyerEmail(session) {
  return (session.customer_details && session.customer_details.email) || session.customer_email || '';
}

// The licence for a paid Stripe Checkout session: stable for the session, named for the buyer.
export function licenseForSession(session) {
  const licenceId = crypto.createHash('sha256').update(session.id).digest().readUInt32BE(0);
  const name = buyerEmail(session);
  const issuedMs = (session.created || Math.floor(Date.now() / 1000)) * 1000;
  return signLicense({ licenceId, name, issuedMs });
}

// The text of Euterpe-Pro-key.txt, which the app reads when it lies next to Euterpe.exe.
// Windows line ends, no byte order mark. The key must stay on a line of its own, so nothing in the
// address may start a new line.
export const KEY_FILE_NAME = 'Euterpe-Pro-key.txt';

export function keyFileText(key, email) {
  const address = String(email || '').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').trim();
  return [
    'Euterpe Pro licence key',
    `Licensed to: ${address}`,
    '',
    key,
    '',
    'Keep this file in the same folder as Euterpe.exe and Pro turns on when you open it.',
    'You can also open Euterpe, choose Upgrade to Pro and paste the key.',
    'Keep it private: the key contains your email address.',
    ''
  ].join('\r\n');
}
