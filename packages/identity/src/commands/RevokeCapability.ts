import { Command } from '@sovr/kernel';

export interface RevokeCapabilityCommand extends Command {
  name: 'identity.capability.revoke';
  domain: 'identity';
  payload: {
    identityId: string;
    capability: string;
  };
}
