import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { logs, mail, readLicense, resetAll } from './helpers.js';
import { emailHtml, emailText, isPlainAddress, sendLicenseEmail } from '../api/_email.js';
import { keyFileText, licenseForSession } from '../api/_license.js';

beforeEach(resetAll);
const send = (extra = {}) =>
  sendLicenseEmail({ key: 'EUT1-AAAAA', email: 'buyer@example.com', idempotencyKey: 'k1', ...extra });

test('the key file has exactly the agreed text', () => {
  assert.equal(
    keyFileText('EUT1-AAAAA-BBBBB', 'buyer@example.com'),
    'Euterpe Pro licence key\r\n' +
      'Licensed to: buyer@example.com\r\n' +
      '\r\n' +
      'EUT1-AAAAA-BBBBB\r\n' +
      '\r\n' +
      'Keep this file in the same folder as Euterpe.exe and Pro turns on when you open it.\r\n' +
      'You can also open Euterpe, choose Upgrade to Pro and paste the key.\r\n' +
      'Keep it private: the key contains your email address.\r\n'
  );
});

test('an address cannot add lines to the key file', () => {
  const lines = keyFileText('EUT1-REAL', 'a@b.co\r\nEUT1-FAKE\u2028x\u0085y').split('\r\n');
  assert.equal(lines.length, 9);
  assert.equal(lines[1], 'Licensed to: a@b.co EUT1-FAKE x y');
  assert.equal(lines[3], 'EUT1-REAL');
});

test('the key is signed and names the buyer, even with a very long address', () => {
  const email = `${'é'.repeat(100)}@example.com`;
  const licence = readLicense(licenseForSession({ id: 'cs_1', created: 1790000000, customer_details: { email } }));
  assert.equal(licence.valid, true);
  assert.equal(licence.name, 'é'.repeat(60));
});

test('the request to Resend is right', async () => {
  assert.equal(await send(), 'sent');
  const { url, options, body } = mail.requests[0];
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.Authorization, 'Bearer re_made_up');
  assert.equal(options.headers['Idempotency-Key'], 'k1');
  assert.ok(options.headers['User-Agent']);
  assert.ok(options.signal instanceof AbortSignal);
  assert.deepEqual(body.to, ['buyer@example.com']);
  assert.equal(body.from, 'Euterpe <keys@example.com>');
  assert.equal(body.reply_to, 'support@euterpeapp.com');
  assert.equal(body.subject, 'Your Euterpe Pro licence key');
  assert.equal(body.attachments.length, 1);
  assert.equal(body.attachments[0].filename, 'Euterpe-Pro-key.txt');
  assert.equal(
    Buffer.from(body.attachments[0].content, 'base64').toString('utf8'),
    keyFileText('EUT1-AAAAA', 'buyer@example.com')
  );
  for (const part of [body.text, body.html]) {
    for (const needed of ['EUT1-AAAAA', 'Euterpe-Pro-key.txt', 'same folder as Euterpe.exe', 'Upgrade to Pro',
      'https://www.euterpeapp.com/', 'support@euterpeapp.com', 'Keep this email']) {
      assert.ok(part.includes(needed), needed);
    }
  }
  assert.ok(!/<img|<script|utm_/i.test(body.html));
});

test('HTML is escaped', () => {
  const html = emailHtml('<b>&"\'', '"><script>alert(1)</script>@example.com');
  assert.ok(!html.includes('<script'));
  assert.ok(html.includes('&lt;b&gt;&amp;&quot;&#39;'));
  assert.ok(html.includes('&quot;&gt;&lt;script&gt;'));
  assert.ok(emailText('KEY', 'a@b.co').includes('Licensed to: a@b.co'));
});

test('hostile addresses are never sent to', async () => {
  const hostile = [
    'a@b.co\r\nBcc: victim@example.com', 'a@b.co\n', 'a@b.co,victim@example.com', 'a@b.co;c@d.co',
    'Name <a@b.co>', '<a@b.co>', '"a b"@b.co', 'a@b', 'a@@b.co', '', ' a@b.co', 'a\u0000@b.co', 'a\u202e@b.co',
    null, undefined, ['a@b.co'], { email: 'a@b.co' }, `${'a'.repeat(250)}@b.co`
  ];
  for (const email of hostile) {
    assert.equal(isPlainAddress(email), false, JSON.stringify(email));
    assert.equal(await send({ email }), 'skipped');
  }
  assert.equal(mail.requests.length, 0);
  for (const email of ["o'brien+x@mail.example.co.uk", 'jörg@exämple.de', 'a_b-c@d.io']) {
    assert.equal(isPlainAddress(email), true, email);
  }
});

test('without settings nothing is sent and a warning is logged', async () => {
  for (const name of ['RESEND_API_KEY', 'LICENSE_EMAIL_FROM']) {
    resetAll();
    delete process.env[name];
    assert.equal(await send(), 'skipped');
    assert.equal(mail.requests.length, 0);
    assert.match(logs.join(), /^warn/);
  }
});

test('failures throw, without the address, the key or the message from Resend', async () => {
  const answers = [
    { status: 500 },
    { status: 429, body: { name: 'rate_limit_exceeded' } },
    { status: 403, body: { name: 'validation_error', message: 'buyer@example.com is not allowed' } },
    { status: 409, body: { name: 'concurrent_idempotent_requests' } },
    new TypeError('connect failed for buyer@example.com')
  ];
  for (const answer of answers) {
    mail.next.push(answer);
    await assert.rejects(send(), (error) => !/buyer@|EUT1/.test(error.message));
  }
  assert.ok(!/buyer@|EUT1/.test(logs.join()));
});

test('the same idempotency key with changed wording counts as already sent', async () => {
  await send();
  assert.equal(await send({ key: 'EUT1-OTHER' }), 'sent');
  assert.equal(mail.delivered.length, 1);
});
