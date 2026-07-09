import { DomainEvent } from '@sovr/kernel';

export interface IdentityCreatedEvent extends DomainEvent {
  eventType: 'identity.created';
  payload: {
    identityId: string;
    alias: string;
  };
}

export interface TrustTierUpgradedEvent extends DomainEvent {
  eventType: 'identity.trust_tier.upgraded';
  payload: {
    identityId: string;
    newTier: number;
    reason: string;
  };
}

export interface CapabilityGrantedEvent extends DomainEvent {
  eventType: 'identity.capability.granted';
  payload: {
    identityId: string;
    capability: string;
  };
}

export interface CapabilityRevokedEvent extends DomainEvent {
  eventType: 'identity.capability.revoked';
  payload: {
    identityId: string;
    capability: string;
  };
}

export type IdentityEvent = 
  | IdentityCreatedEvent 
  | TrustTierUpgradedEvent 
  | CapabilityGrantedEvent 
  | CapabilityRevokedEvent;
