import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createHash } from 'crypto';
import {
  EventStore,
  CommandBus,
  ValidatorPipeline,
  AuthService,
  verifyEventSignature
} from '@sovr/kernel';
import { CreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';
import { getPool, runMigrations, truncateAll, dbAvailable } from './helpers/db';

const SECRET = 'test-signing-secret';
const pool = getPool();
const DB_AVAILABLE = await dbAvailable(pool).catch(() => false);

describe.skipIf(!DB_AVAILABLE)('SOVR event signatures & auth', () => {
  let eventStore: EventStore;
  let commandBus: CommandBus;
  let auth: AuthService;

  beforeEach(() => {
    process.env.SOVR_SIGNING_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SOVR_SIGNING_SECRET;
  });

  beforeAll(async () => {
    await runMigrations(pool);
    eventStore = new EventStore(pool);
    const validator = new ValidatorPipeline();
    commandBus = new CommandBus(validator, eventStore, pool);
    commandBus.registerHandler('ledger.account.create', new CreateAccountHandler());
    commandBus.registerHandler('ledger.journal.post', new PostJournalHandler());
    auth = new AuthService(pool);
  });

  beforeEach(async () => {
    await truncateAll(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('signs stored events with HMAC and rejects tampered signatures', async () => {
    const res = await commandBus.execute({
      id: 'c1',
      name: 'ledger.account.create',
      domain: 'ledger',
      actorId: 'admin',
      timestamp: new Date(),
      payload: { accountId: 'a1', accountType: 'ASSET', currency: 'USD' }
    });
    expect(res.success).toBe(true);

    const stream = await eventStore.readStream('a1');
    expect(stream[0].signature).not.toBe('');
    expect(stream[0].signature).not.toBe('sig');
    expect(verifyEventSignature(stream[0].payloadHash, stream[0].signature)).toBe(true);

    const payloadHash = createHash('sha256').update('GENESIS' + JSON.stringify({})).digest('hex');
    const bad = {
      eventId: 'evt-bad',
      eventType: 'ledger.account.created',
      aggregateId: 'a2',
      aggregateType: 'account',
      domain: 'ledger',
      partitionKey: 'a2',
      globalSequence: 0,
      aggregateSequence: 1,
      causationId: 'c',
      correlationId: 'c',
      actorId: 'admin',
      actorTrustTier: 1,
      capability: 'create',
      scope: '*',
      policyDecision: 'pd',
      previousHash: 'GENESIS',
      payloadHash,
      payload: {},
      createdAt: new Date(),
      signature: 'deadbeef'
    };
    await expect(eventStore.appendEvent(bad)).rejects.toThrow(/SIGNATURE_MISMATCH/);
  });

  it('AuthService issues/verifies tokens and rejects bad secrets, expiry, tampering', async () => {
    await auth.registerSecret('alice', 's3cr3t');
    const token = await auth.issueToken('alice', 's3cr3t');
    expect(auth.verifyToken(token).actorId).toBe('alice');

    await expect(auth.issueToken('alice', 'wrong')).rejects.toThrow(/INVALID_CREDENTIALS/);
    await expect(auth.issueToken('bob', 'x')).rejects.toThrow(/INVALID_CREDENTIALS/);

    const expired = await auth.issueToken('alice', 's3cr3t', -10);
    expect(() => auth.verifyToken(expired)).toThrow(/TOKEN_EXPIRED/);

    const [payload, sig] = token.split('.');
    expect(() => auth.verifyToken(`${payload}.tampered`)).toThrow(/BAD_SIGNATURE/);
    expect(() => auth.extractActorId('Basic abc')).toThrow(/INVALID_AUTHORIZATION_SCHEME/);
  });
});
