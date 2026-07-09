import { Command } from '@sovr/kernel';

export interface WithdrawAssetCommand extends Command {
  name: 'vault.asset.withdraw';
  domain: 'vault';
  payload: {
    withdrawalId: string;
    accountId: string;
    asset: string;
    amount: number;
    destinationAddress: string;
  };
}
