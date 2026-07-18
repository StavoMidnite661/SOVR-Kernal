import { Command, CommandResult, ExecutionContext, DomainEvent } from '@sovr/protocol';
import { ValidatorPipeline } from '../validator/ValidatorPipeline';
import { EventStore } from '../event-store/EventStore';
import { v4 as uuidv4 } from 'uuid';
import { createHash } from 'crypto';
import { Pool } from 'pg';
import { signEvent } from '../crypto/signature';

export interface CommandHandler<TCommand extends Command> {
  handle(context: ExecutionContext<TCommand>): Promise<DomainEvent[]>;
}

export class CommandBus {
  private handlers = new Map<string, CommandHandler<any>>();

  constructor(
    private validator: ValidatorPipeline,
    private eventStore: EventStore,
    private pool: Pool
  ) {}

  registerHandler(commandName: string, handler: CommandHandler<any>) {
    this.handlers.set(commandName, handler);
  }

  private async updateCommandStatus(commandId: string, actorId: string, correlationId: string, status: string, error?: any) {
    await this.pool.query(`
      INSERT INTO command_results (command_id, actor_id, correlation_id, status, error_code, error_message)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (command_id) DO UPDATE SET 
        status = $4, error_code = $5, error_message = $6
    `, [commandId, actorId, correlationId, status, error?.code || null, error?.message || null]);
  }

  async execute(command: Command): Promise<CommandResult> {
    const correlationId = uuidv4();
    await this.updateCommandStatus(command.id, command.actorId, correlationId, 'RECEIVED');

    const validationResult = await this.validator.executeGates(command);
    
    if (!validationResult.success) {
      await this.updateCommandStatus(command.id, command.actorId, correlationId, 'FAILED', validationResult.error);
      return {
        success: false,
        commandId: command.id,
        events: [],
        error: validationResult.error,
        executedAt: new Date()
      };
    }

    await this.updateCommandStatus(command.id, command.actorId, correlationId, 'AUTHORIZED');

    const handler = this.handlers.get(command.name);
    if (!handler) {
      const err = { code: 'HANDLER_NOT_FOUND', message: `No handler found for command ${command.name}` };
      await this.updateCommandStatus(command.id, command.actorId, correlationId, 'FAILED', err);
      return {
        success: false,
        commandId: command.id,
        events: [],
        error: err,
        executedAt: new Date()
      };
    }
    
    const context: ExecutionContext<Command> = {
      command,
      identity: validationResult.identity!,
      policyDecision: validationResult.policyDecision!,
      correlationId,
      causationId: command.id,
      eventStore: this.eventStore
    };

    await this.updateCommandStatus(command.id, command.actorId, correlationId, 'EXECUTING');

    try {
      const events = await handler.handle(context);
      
      
      // Group by aggregateId to handle previousHashes correctly
      const streamHashes = new Map<string, string>();
      for (const event of events) {
        if (!streamHashes.has(event.aggregateId)) {
          const stream = await this.eventStore.readStream(event.aggregateId);
          if (stream.length > 0) {
            streamHashes.set(event.aggregateId, stream[stream.length - 1].payloadHash);
          } else {
            streamHashes.set(event.aggregateId, 'GENESIS');
          }
        }
        
        const previousHash = streamHashes.get(event.aggregateId)!;
        const payloadStr = JSON.stringify(event.payload);
        const payloadHash = createHash('sha256').update(previousHash + payloadStr).digest('hex');
        const signature = signEvent(payloadHash);

        await this.eventStore.appendEvent({
          eventId: event.eventId,
          eventType: event.eventType,
          aggregateId: event.aggregateId,
          aggregateType: event.aggregateType,
          domain: command.domain,
          partitionKey: event.aggregateId,
          globalSequence: 0,
          aggregateSequence: event.version,
          causationId: context.causationId,
          correlationId: context.correlationId,
          actorId: context.identity.actorId,
          actorTrustTier: context.identity.trustTier,
          capability: command.name,
          scope: '*',
          policyDecision: context.policyDecision.decisionId,
          previousHash: previousHash,
          payloadHash: payloadHash,
          payload: event.payload,
          createdAt: new Date(),
          signature
        });
        
        streamHashes.set(event.aggregateId, payloadHash);
      }


      await this.updateCommandStatus(command.id, command.actorId, correlationId, 'COMMITTED');

      return {
        success: true,
        commandId: command.id,
        aggregateId: events.length > 0 ? events[0].aggregateId : undefined,
        events,
        executedAt: new Date()
      };
    } catch (error: any) {
      const err = { code: 'EXECUTION_FAILED', message: error.message };
      await this.updateCommandStatus(command.id, command.actorId, correlationId, 'FAILED', err);
      return {
        success: false,
        commandId: command.id,
        events: [],
        error: err,
        executedAt: new Date()
      };
    }
  }
}
