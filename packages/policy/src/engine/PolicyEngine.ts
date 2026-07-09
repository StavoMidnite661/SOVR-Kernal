import { Command, AuthorizationContext, PolicyDecision } from '@sovr/protocol';

export interface PolicyRule {
  id: string;
  name: string;
  description: string;
  evaluate(command: Command, identity: AuthorizationContext): Promise<PolicyDecision>;
}

export class PolicyEngine {
  private rules: PolicyRule[] = [];

  registerRule(rule: PolicyRule) {
    this.rules.push(rule);
  }

  async evaluate(command: Command, identity: AuthorizationContext): Promise<PolicyDecision> {
    for (const rule of this.rules) {
      const decision = await rule.evaluate(command, identity);
      if (decision.status === 'DENY') {
        return decision;
      }
    }
    
    return {
      decisionId: `pd-allow-${Date.now()}`,
      status: 'ALLOW',
      reason: 'All policies passed'
    };
  }
}
