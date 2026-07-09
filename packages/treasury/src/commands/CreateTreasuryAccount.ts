import { Command } from '@sovr/kernel';

export interface CreateTreasuryAccountCommand extends Command {
  name: 'treasury.account.create';
  domain: 'treasury';
  payload: {
    accountId: string;
    ownerId: string;
    currency: string;
  };
}
