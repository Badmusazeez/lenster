import fs from 'fs';
import path from 'path';
import { getPlan } from '../billing/plans';
import { config } from '../config';
import type { LabelConfidence, LabeledWallet, PlanId, WalletCategory, Workspace } from '../types';

function normalize(address: string): string {
  return address.trim().toLowerCase();
}

export function isEthAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value.trim());
}

export const CATEGORY_ALIASES: Record<string, WalletCategory> = {
  vc: 'vc',
  investor: 'vc',
  mm: 'market_maker',
  market_maker: 'market_maker',
  marketmaker: 'market_maker',
  foundation: 'foundation',
  treasury: 'foundation',
  whale: 'whale',
  vesting: 'team_vesting',
  team_vesting: 'team_vesting',
  unlock: 'team_vesting'
};

export class WorkspaceStore {
  constructor(private dir = config.workspacesDir) {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
  }

  private fileFor(chatId: string): string {
    const safe = String(chatId).replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(this.dir, `${safe}.json`);
  }

  get(chatId: string): Workspace | null {
    const file = this.fileFor(chatId);
    if (!fs.existsSync(file)) {
      return null;
    }
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Workspace;
  }

  list(): Workspace[] {
    return fs
      .readdirSync(this.dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8')) as Workspace);
  }

  save(workspace: Workspace): void {
    workspace.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.fileFor(workspace.chatId), JSON.stringify(workspace, null, 2) + '\n');
  }

  start(chatId: string, name = 'My desk'): Workspace {
    const existing = this.get(chatId);
    if (existing) {
      return existing;
    }
    const workspace: Workspace = {
      chatId: String(chatId),
      name,
      planId: 'scout',
      includeStarterPack: true,
      wallets: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.save(workspace);
    return workspace;
  }

  setPlan(chatId: string, planId: PlanId): Workspace | null {
    const workspace = this.get(chatId) || this.start(chatId);
    workspace.planId = planId;
    this.save(workspace);
    return workspace;
  }

  setStarterPack(chatId: string, enabled: boolean): Workspace {
    const workspace = this.get(chatId) || this.start(chatId);
    workspace.includeStarterPack = enabled;
    this.save(workspace);
    return workspace;
  }

  addWallet(
    chatId: string,
    input: {
      address: string;
      label: string;
      category: WalletCategory;
      labelConfidence?: LabelConfidence;
      evidenceNote?: string;
    }
  ): { ok: true; workspace: Workspace; wallet: LabeledWallet } | { ok: false; error: string } {
    const workspace = this.get(chatId) || this.start(chatId);
    const plan = getPlan(workspace.planId);
    if (workspace.wallets.length >= plan.maxWatchedWallets) {
      return {
        ok: false,
        error: `Plan ${plan.name} allows ${plan.maxWatchedWallets} custom wallets. Upgrade via /plans.`
      };
    }
    if (!isEthAddress(input.address)) {
      return { ok: false, error: 'Invalid Ethereum address. Use 0x + 40 hex chars.' };
    }
    const address = normalize(input.address);
    if (workspace.wallets.some((w) => w.address === address)) {
      return { ok: false, error: 'That wallet is already on your list.' };
    }

    const labelConfidence = input.labelConfidence || 'unverified';
    const wallet: LabeledWallet = {
      address,
      label: input.label,
      category: input.category,
      tags: [input.category, 'user', labelConfidence],
      notes: input.evidenceNote || 'Added by buyer via Telegram',
      watch: true,
      pack: 'user',
      labelConfidence,
      evidence: {
        source: labelConfidence === 'verified' ? 'buyer-verified' : 'buyer',
        lastVerifiedAt: new Date().toISOString().slice(0, 10),
        notes:
          input.evidenceNote ||
          (labelConfidence === 'verified'
            ? 'Marked verified by desk operator — still re-check periodically.'
            : 'Buyer-supplied label — treat as unverified until reviewed.')
      }
    };
    workspace.wallets.push(wallet);
    this.save(workspace);
    return { ok: true, workspace, wallet };
  }

  removeWallet(chatId: string, address: string): { ok: true; workspace: Workspace } | { ok: false; error: string } {
    const workspace = this.get(chatId);
    if (!workspace) {
      return { ok: false, error: 'Start with /start first.' };
    }
    const before = workspace.wallets.length;
    workspace.wallets = workspace.wallets.filter((w) => w.address !== normalize(address));
    if (workspace.wallets.length === before) {
      return { ok: false, error: 'Wallet not found on your custom list.' };
    }
    this.save(workspace);
    return { ok: true, workspace };
  }
}
