import { Command } from '@sovr/kernel';

export interface CancelTransferCommand extends Command {
  name: 'treasury.transfer.cancel';
  domain: 'treasury';
  payload: {
    transferId: string;
    reason: string;
  };
}
