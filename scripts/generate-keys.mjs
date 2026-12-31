import { randomBytes } from 'node:crypto';

if (!globalThis.crypto?.subtle) {
  console.error('Node.js 22+ is required.');
  process.exit(1);
}

const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const privateKey = await crypto.subtle.exportKey('jwk', pair.privateKey);
const publicKey = await crypto.subtle.exportKey('jwk', pair.publicKey);

console.log(
  JSON.stringify(
    {
      PUBLIC_KEY_JWK: JSON.stringify(publicKey),
      SIGNING_KEY_JWK: JSON.stringify(privateKey),
      WEBHOOK_TOKEN: randomBytes(32).toString('hex'),
      ADMIN_TOKEN: randomBytes(32).toString('hex'),
    },
    null,
    2,
  ),
);

console.error('\nKeep SIGNING_KEY_JWK, WEBHOOK_TOKEN and ADMIN_TOKEN private.');
console.error('PUBLIC_KEY_JWK is safe to publish.');
