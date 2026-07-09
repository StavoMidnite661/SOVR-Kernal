import { DomainEvent } from '@sovr/kernel';

export interface VaultAccountCreatedEvent extends DomainEvent {
  eventType: 'vault.account.created';
  payload: {
    accountId: string;
    ownerId: string;
  };
}

export interface VaultAssetDepositedEvent extends DomainEvent {
  eventType: 'vault.asset.deposited';
  payload: {
    accountId: string;
    asset: string;
    amount: number;
    reference: string;
  };
}

export interface VaultAssetLockedEvent extends DomainEvent {
  eventType: 'vault.asset.locked';
  payload: {
    lockId: string;
    accountId: string;
    asset: string;
    amount: number;
    reason: string;
  };
}

export interface VaultAssetReleasedEvent extends DomainEvent {
  eventType: 'vault.asset.released';
  payload: {
    lockId: string;
    accountId: string;
    asset: string;
    amount: number;
  };
}

export interface VaultWithdrawalRequestedEvent extends DomainEvent {
  eventType: 'vault.withdrawal.requested';
  payload: {
    withdrawalId: string;
    accountId: string;
    asset: string;
    amount: number;
    destinationAddress: string;
    createdBy: string;
  };
}

export interface VaultWithdrawalApprovedEvent extends DomainEvent {
  eventType: 'vault.withdrawal.approved';
  payload: {
    withdrawalId: string;
    accountId: string;
    asset: string;
    amount: number;
  };
}

export interface VaultWithdrawalCompletedEvent extends DomainEvent {
  eventType: 'vault.withdrawal.completed';
  payload: {
    withdrawalId: string;
    accountId: string;
    asset: string;
    amount: number;
  };
}

export type VaultEvent = 
  | VaultAccountCreatedEvent 
  | VaultAssetDepositedEvent 
  | VaultAssetLockedEvent 
  | VaultAssetReleasedEvent 
  | VaultWithdrawalRequestedEvent
  | VaultWithdrawalApprovedEvent
  | VaultWithdrawalCompletedEvent;
