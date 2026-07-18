import { createHmac, timingSafeEqual, randomBytes } from 'crypto';
import { promisify } from 'util';
import { scrypt } from 'crypto';
import { Pool } from 'pg';
import { getSigningSecret } from '../crypto/signature';

const scryptAsync = promisify(scrypt);

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

/**
 * Issues and verifies signed bearer tokens and stores identity secrets.
 *
 * Token format: `<base64url(json{actorId,exp})>.<hmac>`.
 * The HMAC is computed with SOVR_SIGNING_SECRET (same secret used to sign
 * events), binding authentication to the kernel's signing key.
 *
 * Secrets are stored hashed (scrypt) in `identity_secrets` and are never
 * returned after registration.
 */
export class AuthService {
  constructor(private pool: Pool) {}

  /** Generate a random API secret (caller is responsible for delivering it once). */
  generateSecret(): string {
    return randomBytes(24).toString('hex');
  }

  async registerSecret(actorId: string, secret: string): Promise<void> {
    const salt = randomBytes(16);
    const derived = (await scryptAsync(secret, salt, 64)) as Buffer;
    const hash = `${salt.toString('hex')}:${derived.toString('hex')}`;
    await this.pool.query(
      `INSERT INTO identity_secrets (identity_id, secret_hash)
       VALUES ($1, $2)
       ON CONFLICT (identity_id) DO UPDATE SET secret_hash = $2, created_at = CURRENT_TIMESTAMP`,
      [actorId, hash]
    );
  }

  private async verifySecret(actorId: string, secret: string): Promise<boolean> {
    const res = await this.pool.query(
      'SELECT secret_hash FROM identity_secrets WHERE identity_id = $1',
      [actorId]
    );
    if (res.rows.length === 0) return false;
    const [saltHex, hashHex] = res.rows[0].secret_hash.split(':');
    if (!saltHex || !hashHex) return false;
    const salt = Buffer.from(saltHex, 'hex');
    const derived = (await scryptAsync(secret, salt, 64)) as Buffer;
    const expected = Buffer.from(hashHex, 'hex');
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  }

  /** Exchange a verified secret for a signed token. */
  async issueToken(actorId: string, secret: string, ttlSeconds = 3600): Promise<string> {
    if (!(await this.verifySecret(actorId, secret))) {
      throw new AuthError('INVALID_CREDENTIALS');
    }
    return this.signToken(actorId, ttlSeconds);
  }

  private signToken(actorId: string, ttlSeconds: number): string {
    const secret = getSigningSecret();
    if (!secret) throw new AuthError('SIGNING_SECRET_NOT_CONFIGURED');
    const payload = b64url(JSON.stringify({ actorId, exp: Date.now() + ttlSeconds * 1000 }));
    const sig = createHmac('sha256', secret).update(payload).digest('hex');
    return `${payload}.${sig}`;
  }

  verifyToken(token: string): { actorId: string } {
    const secret = getSigningSecret();
    if (!secret) throw new AuthError('SIGNING_SECRET_NOT_CONFIGURED');
    const parts = token.split('.');
    if (parts.length !== 2) throw new AuthError('MALFORMED_TOKEN');
    const [payload, sig] = parts;
    const expected = createHmac('sha256', secret).update(payload).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(sig);
    if (!(a.length === b.length && timingSafeEqual(a, b))) {
      throw new AuthError('BAD_SIGNATURE');
    }
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < Date.now()) {
      throw new AuthError('TOKEN_EXPIRED');
    }
    return { actorId: data.actorId };
  }

  /** Extract and verify the actor from an Authorization: Bearer <token> header. */
  extractActorId(authHeader: string | undefined): string {
    if (!authHeader) throw new AuthError('MISSING_AUTHORIZATION');
    const [scheme, token] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !token) throw new AuthError('INVALID_AUTHORIZATION_SCHEME');
    return this.verifyToken(token).actorId;
  }
}
