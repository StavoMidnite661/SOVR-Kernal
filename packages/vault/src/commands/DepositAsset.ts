import { Command } from '@sovr/kernel';

export interface DepositAssetCommand extends Command {
  name: 'vault.asset.deposit';
  domain: 'vault';
  payload: {
    accountId: string;
    asset: string;
    amount: number;
    reference: string;
  };
}
