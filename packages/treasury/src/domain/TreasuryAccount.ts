import { TreasuryEvent } from '../events/TreasuryEvents';

export class TreasuryAccount {
  public id: string = '';
  public currency: string = '';
  public ownerId: string = '';
  public version: number = 0;

  constructor(events: TreasuryEvent[]) {
    for (const event of events) {
      this.apply(event);
    }
  }

  private apply(event: TreasuryEvent) {
    if (event.eventType === 'treasury.account.created') {
      this.id = event.payload.accountId;
      this.currency = event.payload.currency;
      this.ownerId = event.payload.ownerId;
    }
    this.version = event.version;
  }
}
