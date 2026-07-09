import { Command, CommandResult } from '@sovr/protocol';

export interface IConnector {
  id: string;
  name: string;
  
  // Handles outbound communication based on completed domain events
  onDomainEvent(event: any): Promise<void>;
  
  // Maps inbound webhooks to SOVR Commands
  handleWebhook(payload: any, signature: string): Promise<CommandResult>;
}
