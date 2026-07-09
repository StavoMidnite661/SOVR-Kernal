import { Command } from '@sovr/kernel';

export interface CreateVaultAccountCommand extends Command {
  name: 'vault.account.create';
  domain: 'vault';
  payload: {
    accountId: string;
    ownerId: string;
  };
}
