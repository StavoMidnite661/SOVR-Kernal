import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { PostJournalCommand } from '../commands/PostJournalCommand';
import { JournalPostedEvent } from '../events/LedgerEvents';
import { v4 as uuidv4 } from 'uuid';

export class PostJournalHandler implements CommandHandler<PostJournalCommand> {
  async handle(context: ExecutionContext<PostJournalCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;

    let debits = 0;
    let credits = 0;

    if (!payload.postings || payload.postings.length < 2) {
      throw new Error('A journal must have at least 2 postings');
    }

    const seenAccounts = new Set<string>();

    for (const posting of payload.postings) {
      if (posting.amount <= 0) {
        throw new Error('Posting amounts must be positive');
      }
      if (posting.direction === 'DEBIT') debits += posting.amount;
      else credits += posting.amount;

      seenAccounts.add(posting.accountId);
    }

    if (seenAccounts.size < payload.postings.length) {
      throw new Error('Duplicate account in postings is not allowed');
    }

    if (debits !== credits) {
      throw new Error(`UNBALANCED_JOURNAL: Debits (${debits}) do not equal Credits (${credits})`);
    }

    const event: JournalPostedEvent = {
      eventId: uuidv4(),
      eventType: 'ledger.journal.posted',
      aggregateId: payload.journalId,
      aggregateType: 'journal',
      version: 1,
      payload: {
        journalId: payload.journalId,
        postings: payload.postings,
        currency: payload.currency
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    return [event];
  }
}
