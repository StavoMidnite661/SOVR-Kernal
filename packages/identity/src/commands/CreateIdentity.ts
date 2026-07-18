import { Command } from '@sovr/kernel';

export interface CreateIdentityCommand extends Command {
  name: 'identity.account.create';
  domain: 'identity';
  payload: {
    identityId: string;
    alias: string;
  };
}
