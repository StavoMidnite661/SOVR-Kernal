import { Command, AuthorizationContext, PolicyDecision } from '@sovr/protocol';
import { PolicyRule } from '../engine/PolicyEngine';

export class TrustTierRule implements PolicyRule {
  id = 'rule-trust-tier-01';
  name = 'Trust Tier Operations Limits';
  description = 'Validates user trust tier against operation risk';

  async evaluate(command: Command, identity: AuthorizationContext): Promise<PolicyDecision> {
    // Operations that require Tier 2+
    const highRiskOps = [
      'vault.asset.lock',
      'vault.asset.release',
      'treasury.transfer.approve'
    ];

    if (highRiskOps.includes(command.name)) {
      if (identity.trustTier < 2) {
        return {
          decisionId: `pd-${Date.now()}`,
          status: 'DENY',
          reason: `Trust Tier ${identity.trustTier} insufficient for high-risk operation ${command.name}`
        };
      }
    }

    return { decisionId: `pd-${Date.now()}`, status: 'ALLOW' };
  }
}
