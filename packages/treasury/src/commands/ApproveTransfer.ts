import { Command } from '@sovr/kernel';

export interface ApproveTransferCommand extends Command {
  name: 'treasury.transfer.approve';
  domain: 'treasury';
  payload: {
    transferId: string;
  };
}
