import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'node:crypto';

function encryptionKey(secret: string): Buffer {
  return createHmac('sha256', secret)
    .update('teamflow:reset-email-recipient:v1')
    .digest();
}

export function sealRecipient(
  email: string,
  resetId: string,
  secret: string,
): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(secret), nonce);
  cipher.setAAD(Buffer.from(resetId));
  const encrypted = Buffer.concat([
    cipher.update(email, 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString(
    'base64url',
  );
}

export function openRecipient(
  recipient: string,
  resetId: string,
  secret: string,
): string {
  const bytes = Buffer.from(recipient, 'base64url');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(secret),
    bytes.subarray(0, 12),
  );
  decipher.setAAD(Buffer.from(resetId));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([
    decipher.update(bytes.subarray(28)),
    decipher.final(),
  ]).toString('utf8');
}
