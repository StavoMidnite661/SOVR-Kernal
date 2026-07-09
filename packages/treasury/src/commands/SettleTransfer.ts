import { Command } from '@sovr/kernel';

export interface SettleTransferCommand extends Command {
  name: 'treasury.transfer.settle';
  domain: 'treasury';
  payload: {
    transferId: string;
    settlementType: string;
  };
}
