import { Command } from '@sovr/kernel';

export interface InitiateTransferCommand extends Command {
  name: 'treasury.transfer.initiate';
  domain: 'treasury';
  payload: {
    transferId: string;
    sourceAccountId: string;
    destinationAccountId: string;
    amount: number;
    currency: string;
  };
}
