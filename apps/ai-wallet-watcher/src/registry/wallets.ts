import fs from 'fs';
import { config } from '../config';
import type { LabeledWallet, WalletCategory } from '../types';

function normalize(address: string): string {
  return address.trim().toLowerCase();
}

export class WalletRegistry {
  private byAddress = new Map<string, LabeledWallet>();

  constructor(wallets: LabeledWallet[]) {
    for (const wallet of wallets) {
      this.byAddress.set(normalize(wallet.address), {
        ...wallet,
        address: normalize(wallet.address),
        tags: wallet.tags || []
      });
    }
  }

  static fromFile(filePath = config.walletsPath): WalletRegistry {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as LabeledWallet[];
    return new WalletRegistry(parsed);
  }

  get(address: string): LabeledWallet | null {
    return this.byAddress.get(normalize(address)) || null;
  }

  list(options?: { watchOnly?: boolean; category?: WalletCategory }): LabeledWallet[] {
    let wallets = [...this.byAddress.values()];
    if (options?.watchOnly) {
      wallets = wallets.filter((w) => w.watch);
    }
    if (options?.category) {
      wallets = wallets.filter((w) => w.category === options.category);
    }
    return wallets.sort((a, b) => a.label.localeCompare(b.label));
  }

  watchedAddresses(): string[] {
    return this.list({ watchOnly: true }).map((w) => w.address);
  }

  upsert(wallet: LabeledWallet): void {
    this.byAddress.set(normalize(wallet.address), {
      ...wallet,
      address: normalize(wallet.address),
      tags: wallet.tags || []
    });
  }

  save(filePath = config.walletsPath): void {
    const payload = this.list();
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }
}
