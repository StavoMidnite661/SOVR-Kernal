import { Command } from '@sovr/kernel';

export interface ReleaseAssetCommand extends Command {
  name: 'vault.asset.release';
  domain: 'vault';
  payload: {
    accountId: string;
    lockId: string;
  };
}
