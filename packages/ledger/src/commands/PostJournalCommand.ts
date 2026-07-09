import { Command } from '@sovr/protocol';

export interface PostJournalCommand extends Command {
  name: 'ledger.journal.post';
  domain: 'ledger';
  payload: {
    journalId: string;
    postings: {
      accountId: string;
      amount: number;
      direction: 'DEBIT' | 'CREDIT';
    }[];
    currency: string;
  };
}
