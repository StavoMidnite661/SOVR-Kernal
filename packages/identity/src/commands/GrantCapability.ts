import { Command } from '@sovr/kernel';

export interface GrantCapabilityCommand extends Command {
  name: 'identity.capability.grant';
  domain: 'identity';
  payload: {
    identityId: string;
    capability: string;
  };
}
