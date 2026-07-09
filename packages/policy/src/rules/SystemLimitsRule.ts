import { Command, AuthorizationContext, PolicyDecision } from '@sovr/protocol';
import { PolicyRule } from '../engine/PolicyEngine';

export class SystemLimitsRule implements PolicyRule {
  id = 'rule-sys-limits-01';
  name = 'System Wide Transfer Limits';
  description = 'Enforces absolute maximums on transfers to prevent catastrophic drain';

  async evaluate(command: Command, identity: AuthorizationContext): Promise<PolicyDecision> {
    if (command.name === 'treasury.transfer.initiate') {
      const amount = command.payload?.amount || 0;
      if (amount > 1000000000) { // 1 Billion limit
        return {
          decisionId: `pd-${Date.now()}`,
          status: 'DENY',
          reason: 'Transfer amount exceeds catastrophic system limit'
        };
      }
    }
    
    return { decisionId: `pd-${Date.now()}`, status: 'ALLOW' };
  }
}
