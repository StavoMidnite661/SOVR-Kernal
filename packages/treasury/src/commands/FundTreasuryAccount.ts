import { Command } from '@sovr/kernel';

export interface FundTreasuryAccountCommand extends Command {
  name: 'treasury.account.fund';
  domain: 'treasury';
  payload: {
    accountId: string;
    amount: number;
    currency: string;
    reference?: string;
  };
}
