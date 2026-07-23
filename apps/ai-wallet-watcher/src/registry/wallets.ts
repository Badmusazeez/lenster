import fs from 'fs';
import path from 'path';
import { config } from '../config';
import type {
  EntityCluster,
  LabelConfidence,
  LabelReviewItem,
  LabeledWallet,
  WalletCategory
} from '../types';

function normalize(address: string): string {
  return address.trim().toLowerCase();
}

const CONFIDENCE_RANK: Record<LabelConfidence, number> = {
  unverified: 0,
  probable: 1,
  verified: 2
};

function defaultEvidence(wallet: Partial<LabeledWallet>): LabeledWallet['evidence'] {
  return (
    wallet.evidence || {
      source: 'unknown',
      lastVerifiedAt: new Date().toISOString().slice(0, 10),
      notes: 'Missing evidence — treat as unverified.'
    }
  );
}

function normalizeWallet(wallet: Partial<LabeledWallet> & { address: string; label: string; category: WalletCategory }): LabeledWallet {
  return {
    address: normalize(wallet.address),
    label: wallet.label,
    category: wallet.category,
    tags: wallet.tags || [],
    notes: wallet.notes,
    watch: wallet.watch !== false,
    entityId: wallet.entityId,
    labelConfidence: wallet.labelConfidence || 'unverified',
    evidence: defaultEvidence(wallet),
    counterpartyRole: wallet.counterpartyRole,
    deprecated: wallet.deprecated === true,
    pack: wallet.pack
  };
}

export class WalletRegistry {
  private byAddress = new Map<string, LabeledWallet>();
  private entities = new Map<string, EntityCluster>();
  private reviewQueue: LabelReviewItem[] = [];
  private overrides = new Map<string, Partial<LabeledWallet>>();

  constructor(wallets: LabeledWallet[], entities: EntityCluster[] = []) {
    for (const wallet of wallets) {
      this.byAddress.set(wallet.address, wallet);
    }
    for (const entity of entities) {
      this.entities.set(entity.id, {
        ...entity,
        addresses: entity.addresses.map(normalize)
      });
    }
  }

  static fromFile(
    walletsPath = config.walletsPath,
    entitiesPath = config.entitiesPath
  ): WalletRegistry {
    const walletsRaw = JSON.parse(fs.readFileSync(walletsPath, 'utf8')) as Array<
      Partial<LabeledWallet> & { address: string; label: string; category: WalletCategory }
    >;
    const wallets = walletsRaw.map(normalizeWallet);
    let entities: EntityCluster[] = [];
    if (fs.existsSync(entitiesPath)) {
      entities = JSON.parse(fs.readFileSync(entitiesPath, 'utf8')) as EntityCluster[];
    }
    return new WalletRegistry(wallets, entities);
  }

  get(address: string): LabeledWallet | null {
    const key = normalize(address);
    const base = this.byAddress.get(key);
    if (!base) {
      return null;
    }
    const override = this.overrides.get(key);
    if (!override) {
      return base;
    }
    return normalizeWallet({ ...base, ...override, address: key });
  }

  list(options?: {
    watchOnly?: boolean;
    category?: WalletCategory;
    minConfidence?: LabelConfidence;
  }): LabeledWallet[] {
    let wallets = [...this.byAddress.keys()].map((addr) => this.get(addr)!);
    if (options?.watchOnly) {
      wallets = wallets.filter((w) => w.watch && !w.deprecated);
    }
    if (options?.category) {
      wallets = wallets.filter((w) => w.category === options.category);
    }
    if (options?.minConfidence) {
      const min = CONFIDENCE_RANK[options.minConfidence];
      wallets = wallets.filter((w) => CONFIDENCE_RANK[w.labelConfidence] >= min);
    }
    return wallets.sort((a, b) => a.label.localeCompare(b.label));
  }

  watchedAddresses(minConfidence?: LabelConfidence): string[] {
    return this.list({ watchOnly: true, minConfidence }).map((w) => w.address);
  }

  meetsConfidence(wallet: LabeledWallet, min: LabelConfidence): boolean {
    return CONFIDENCE_RANK[wallet.labelConfidence] >= CONFIDENCE_RANK[min];
  }

  upsert(wallet: Partial<LabeledWallet> & { address: string; label: string; category: WalletCategory }): LabeledWallet {
    const normalized = normalizeWallet(wallet);
    this.byAddress.set(normalized.address, normalized);
    return normalized;
  }

  /** Workspace-level label override without rewriting global corpus. */
  overrideLabel(address: string, patch: Partial<LabeledWallet>): LabeledWallet | null {
    const key = normalize(address);
    if (!this.byAddress.has(key)) {
      return null;
    }
    this.overrides.set(key, { ...(this.overrides.get(key) || {}), ...patch });
    return this.get(key);
  }

  listEntities(): EntityCluster[] {
    return [...this.entities.values()];
  }

  getEntity(id: string): EntityCluster | null {
    return this.entities.get(id) || null;
  }

  enqueueReview(item: Omit<LabelReviewItem, 'id' | 'createdAt' | 'status'>): LabelReviewItem {
    const review: LabelReviewItem = {
      id: `review-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      status: 'pending',
      ...item,
      address: normalize(item.address)
    };
    this.reviewQueue.unshift(review);
    this.reviewQueue = this.reviewQueue.slice(0, 200);
    return review;
  }

  listReviews(status: LabelReviewItem['status'] = 'pending'): LabelReviewItem[] {
    return this.reviewQueue.filter((r) => r.status === status);
  }

  resolveReview(id: string, status: 'approved' | 'rejected'): LabelReviewItem | null {
    const item = this.reviewQueue.find((r) => r.id === id);
    if (!item) {
      return null;
    }
    item.status = status;
    if (status === 'approved') {
      this.upsert({
        address: item.address,
        label: item.suggestedLabel,
        category: item.suggestedCategory,
        tags: [],
        watch: true,
        labelConfidence: 'probable',
        evidence: {
          source: 'human-review',
          lastVerifiedAt: new Date().toISOString().slice(0, 10),
          notes: item.reason
        }
      });
    }
    return item;
  }

  /** Soft-deprecate labels older than N days without evidence refresh. */
  auditStaleLabels(maxAgeDays = 90): LabeledWallet[] {
    const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
    const stale: LabeledWallet[] = [];
    for (const wallet of this.byAddress.values()) {
      const verifiedMs = Date.parse(wallet.evidence.lastVerifiedAt);
      if (!Number.isFinite(verifiedMs) || verifiedMs < cutoff) {
        wallet.deprecated = true;
        if (wallet.labelConfidence === 'verified') {
          wallet.labelConfidence = 'probable';
        } else if (wallet.labelConfidence === 'probable') {
          wallet.labelConfidence = 'unverified';
        }
        stale.push(wallet);
      }
    }
    return stale;
  }

  save(filePath = config.walletsPath): void {
    const payload = [...this.byAddress.values()];
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }

  saveOverrides(filePath = config.overridesPath): void {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload = Object.fromEntries(this.overrides.entries());
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }
}

export { CONFIDENCE_RANK };
