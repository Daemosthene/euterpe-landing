// Sends one licence email with the site's own code, to try out Resend before the site is published.
//   node tools/send-test-email.mjs
// Asks for the address and the Resend API key. The key is not shown, saved or logged. The licence in
// the email is made with a throwaway signing key, so it does not unlock Euterpe.
import crypto from 'node:crypto';
import readline from 'node:readline';
import { Writable } from 'node:stream';

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  }
});
const lines = readline.createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
const ask = (question) =>
  new Promise((resolve) => {
    hidden = false;
    lines.question(question, (answer) => resolve(answer.trim()));
  });

const email = await ask('Send the test to (email address): ');
const pending = ask('Resend API key (paste it, nothing will show, then press Enter): ');
hidden = true;
process.env.RESEND_API_KEY = await pending;
hidden = false;
lines.close();
console.log();
process.env.LICENSE_EMAIL_FROM = 'Euterpe <keys@euterpeapp.com>';

const { signLicense } = await import('../api/_license.js');
const { isPlainAddress, sendLicenseEmail } = await import('../api/_email.js');

if (!isPlainAddress(email) || !/^re_\w+$/.test(process.env.RESEND_API_KEY)) {
  console.log('Not sent: that is not an email address, or not a Resend key (they start with re_).');
  process.exit(1);
}
const { privateKey } = crypto.generateKeyPairSync('ed25519');
const key = signLicense({ licenceId: 1, name: email, issuedMs: Date.now() }, privateKey);
try {
  await sendLicenseEmail({ key, email, idempotencyKey: `licence-test/${crypto.randomUUID()}` });
  console.log('Resend accepted the test email. Look in your inbox, and in spam.');
} catch (error) {
  console.log(`Not sent. ${error.message}`);
  process.exit(1);
}
