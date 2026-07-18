import { Command } from '@sovr/kernel';

export interface UpgradeTrustTierCommand extends Command {
  name: 'identity.trust_tier.upgrade';
  domain: 'identity';
  payload: {
    identityId: string;
    newTier: number;
    reason: string;
  };
}
