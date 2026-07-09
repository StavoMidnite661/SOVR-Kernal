import { Command } from './Command';

export interface AuthorizationContext {
  actorId: string;
  trustTier: number;
  capabilities: string[];
}

export interface PolicyDecision {
  decisionId: string;
  status: 'ALLOW' | 'DENY' | 'ESCALATE';
  reason?: string;
}

export interface ExecutionContext<TCommand extends Command> {
  command: TCommand;
  identity: AuthorizationContext;
  policyDecision: PolicyDecision;
  correlationId: string;
  causationId: string;
  eventStore: any; // Type to be defined by EventStore implementation
}
