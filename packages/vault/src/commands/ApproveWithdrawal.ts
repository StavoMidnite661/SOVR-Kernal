import { Command } from '@sovr/kernel';

export interface ApproveWithdrawalCommand extends Command {
  name: 'vault.withdrawal.approve';
  domain: 'vault';
  payload: {
    withdrawalId: string;
  };
}
