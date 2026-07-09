import { describe, it, expect } from 'vitest';
import { PolicyEngine } from '../packages/policy/src/engine/PolicyEngine';
import { SystemLimitsRule } from '../packages/policy/src/rules/SystemLimitsRule';
import { TrustTierRule } from '../packages/policy/src/rules/TrustTierRule';

describe('SOVR Policy Engine', () => {
  it('Should deny transfers over catastrophic limits', async () => {
    const engine = new PolicyEngine();
    engine.registerRule(new SystemLimitsRule());
    
    const decision = await engine.evaluate({
      id: 'cmd-1',
      name: 'treasury.transfer.initiate',
      domain: 'treasury',
      actorId: 'admin',
      timestamp: new Date(),
      payload: { amount: 2000000000 } // 2 Billion
    }, { actorId: 'admin', trustTier: 5, capabilities: [] });
    
    expect(decision.status).toBe('DENY');
    expect(decision.reason).toContain('catastrophic');
  });

  it('Should allow transfers under catastrophic limits', async () => {
    const engine = new PolicyEngine();
    engine.registerRule(new SystemLimitsRule());
    
    const decision = await engine.evaluate({
      id: 'cmd-1',
      name: 'treasury.transfer.initiate',
      domain: 'treasury',
      actorId: 'admin',
      timestamp: new Date(),
      payload: { amount: 500 }
    }, { actorId: 'admin', trustTier: 5, capabilities: [] });
    
    expect(decision.status).toBe('ALLOW');
  });

  it('Should deny high risk operations for Tier 1 users', async () => {
    const engine = new PolicyEngine();
    engine.registerRule(new TrustTierRule());
    
    const decision = await engine.evaluate({
      id: 'cmd-2',
      name: 'vault.asset.lock',
      domain: 'vault',
      actorId: 'user',
      timestamp: new Date(),
      payload: {}
    }, { actorId: 'user', trustTier: 1, capabilities: [] });
    
    expect(decision.status).toBe('DENY');
    expect(decision.reason).toContain('Trust Tier 1 insufficient');
  });

  it('Should allow high risk operations for Tier 2 users', async () => {
    const engine = new PolicyEngine();
    engine.registerRule(new TrustTierRule());
    
    const decision = await engine.evaluate({
      id: 'cmd-2',
      name: 'vault.asset.lock',
      domain: 'vault',
      actorId: 'user',
      timestamp: new Date(),
      payload: {}
    }, { actorId: 'user', trustTier: 2, capabilities: [] });
    
    expect(decision.status).toBe('ALLOW');
  });
});
