import { Command } from '@sovr/kernel';

export interface LockAssetCommand extends Command {
  name: 'vault.asset.lock';
  domain: 'vault';
  payload: {
    lockId: string;
    accountId: string;
    asset: string;
    amount: number;
    reason: string;
  };
}
