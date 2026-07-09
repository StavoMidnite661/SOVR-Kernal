import { VaultEvent } from '../events/VaultEvents';

export class VaultAccount {
  public id: string = '';
  public ownerId: string = '';
  public balances: Record<string, number> = {};
  public locked: Record<string, { asset: string; amount: number }> = {};
  public version: number = 0;

  constructor(events: VaultEvent[]) {
    for (const event of events) {
      this.apply(event);
    }
  }

  private apply(event: VaultEvent) {
    switch (event.eventType) {
      case 'vault.account.created':
        this.id = event.payload.accountId;
        this.ownerId = event.payload.ownerId;
        break;
      case 'vault.asset.deposited':
        this.balances[event.payload.asset] = (this.balances[event.payload.asset] || 0) + event.payload.amount;
        break;
      case 'vault.asset.locked':
        this.locked[event.payload.lockId] = { asset: event.payload.asset, amount: event.payload.amount };
        break;
      case 'vault.asset.released':
        delete this.locked[event.payload.lockId];
        break;
      case 'vault.withdrawal.completed':
        this.balances[event.payload.asset] = (this.balances[event.payload.asset] || 0) - event.payload.amount;
        break;
    }
    this.version = (event as any).version || (event as any).aggregateSequence || 0;
  }

  public getAvailableBalance(asset: string): number {
    const total = this.balances[asset] || 0;
    const lockedTotal = Object.values(this.locked)
      .filter(l => l.asset === asset)
      .reduce((sum, l) => sum + l.amount, 0);
    return total - lockedTotal;
  }
}

export class WithdrawalRequest {
  public id: string = '';
  public accountId: string = '';
  public asset: string = '';
  public amount: number = 0;
  public status: 'REQUESTED' | 'APPROVED' | 'COMPLETED' | 'FAILED' | null = null;
  public version: number = 0;

  constructor(events: VaultEvent[]) {
    for (const event of events) {
      this.apply(event);
    }
  }

  private apply(event: VaultEvent) {
    switch (event.eventType) {
      case 'vault.withdrawal.requested':
        this.id = event.payload.withdrawalId;
        this.accountId = event.payload.accountId;
        this.asset = event.payload.asset;
        this.amount = event.payload.amount;
        this.status = 'REQUESTED';
        break;
      case 'vault.withdrawal.approved':
        this.status = 'APPROVED';
        break;
      case 'vault.withdrawal.completed':
        this.status = 'COMPLETED';
        break;
    }
    this.version = (event as any).version || (event as any).aggregateSequence || 0;
  }
}
