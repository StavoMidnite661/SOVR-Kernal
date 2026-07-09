import { DomainEvent } from '@sovr/protocol';

export interface AccountCreatedEvent extends DomainEvent {
  eventType: 'ledger.account.created';
  payload: {
    accountId: string;
    accountType: string;
    currency: string;
  };
}

export interface JournalPostedEvent extends DomainEvent {
  eventType: 'ledger.journal.posted';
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
