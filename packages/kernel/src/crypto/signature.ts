import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Event signatures.
 *
 * Every stored event carries a `signature` derived from its `payloadHash`
 * using HMAC-SHA256 with `SOVR_SIGNING_SECRET`. This makes the "signature"
 * field in the event store a real, verifiable integrity control instead of a
 * placeholder.
 *
 * When `SOVR_SIGNING_SECRET` is not configured, signing/verification are
 * disabled (signature is stored empty and verification passes). This keeps the
 * system usable in local/dev environments and in tests that do not set the
 * secret, while still enforcing the hash chain.
 */

const ENV_VAR = 'SOVR_SIGNING_SECRET';

export function getSigningSecret(): string | undefined {
  const s = process.env[ENV_VAR];
  return s && s.length > 0 ? s : undefined;
}

export function signEvent(payloadHash: string): string {
  const secret = getSigningSecret();
  if (!secret) return '';
  return createHmac('sha256', secret).update(payloadHash).digest('hex');
}

export function verifyEventSignature(payloadHash: string, signature: string): boolean {
  const secret = getSigningSecret();
  if (!secret) return true; // verification disabled when no secret configured
  if (!signature) return false;
  const expected = createHmac('sha256', secret).update(payloadHash).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
