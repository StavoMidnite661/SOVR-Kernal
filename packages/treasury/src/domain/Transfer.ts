import { TreasuryEvent } from '../events/TreasuryEvents';

export type TransferStatus = 'INITIATED' | 'POLICY_REVIEW' | 'APPROVED' | 'SETTLING' | 'SETTLED' | 'REJECTED' | 'FAILED' | 'CANCELLED';

export class Transfer {
  public id: string = '';
  public sourceAccountId: string = '';
  public destinationAccountId: string = '';
  public amount: number = 0;
  public currency: string = '';
  public status: TransferStatus | null = null;
  public version: number = 0;

  constructor(events: TreasuryEvent[]) {
    for (const event of events) {
      this.apply(event);
    }
  }

  private apply(event: TreasuryEvent) {
    switch (event.eventType) {
      case 'treasury.transfer.initiated':
        this.id = event.payload.transferId;
        this.sourceAccountId = event.payload.sourceAccountId;
        this.destinationAccountId = event.payload.destinationAccountId;
        this.amount = event.payload.amount;
        this.currency = event.payload.currency;
        this.status = 'INITIATED'; // Should immediately go to POLICY_REVIEW or APPROVED, but INITIATED for now
        break;
      case 'treasury.transfer.approved':
        this.status = 'APPROVED';
        break;
      case 'treasury.transfer.settled':
        this.status = 'SETTLED';
        break;
      case 'treasury.transfer.cancelled':
        this.status = 'CANCELLED';
        break;
    }
    this.version = event.version;
  }
}
