import { DomainEvent } from '@sovr/kernel';

export interface TreasuryAccountCreatedEvent extends DomainEvent {
  eventType: 'treasury.account.created';
  payload: {
    accountId: string;
    ownerId: string;
    currency: string;
  };
}

export interface TreasuryAccountFundedEvent extends DomainEvent {
  eventType: 'treasury.account.funded';
  payload: {
    accountId: string;
    amount: number;
    currency: string;
    reference?: string;
  };
}

export interface TransferInitiatedEvent extends DomainEvent {
  eventType: 'treasury.transfer.initiated';
  payload: {
    transferId: string;
    sourceAccountId: string;
    destinationAccountId: string;
    amount: number;
    currency: string;
    createdBy: string;
  };
}

export interface TransferApprovedEvent extends DomainEvent {
  eventType: 'treasury.transfer.approved';
  payload: {
    transferId: string;
  };
}

export interface TransferSettledEvent extends DomainEvent {
  eventType: 'treasury.transfer.settled';
  payload: {
    transferId: string;
    settlementType: string;
    sourceAccountId: string;
    destinationAccountId: string;
    amount: number;
    currency: string;
  };
}

export interface TransferCancelledEvent extends DomainEvent {
  eventType: 'treasury.transfer.cancelled';
  payload: {
    transferId: string;
    reason: string;
  };
}

export type TreasuryEvent = 
  | TreasuryAccountCreatedEvent 
  | TreasuryAccountFundedEvent
  | TransferInitiatedEvent 
  | TransferApprovedEvent 
  | TransferSettledEvent 
  | TransferCancelledEvent;
