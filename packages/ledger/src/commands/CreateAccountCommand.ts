import { Command } from '@sovr/protocol';

export interface CreateAccountCommand extends Command {
  name: 'ledger.account.create';
  domain: 'ledger';
  payload: {
    accountId: string;
    accountType: string;
    currency: string;
  };
}
