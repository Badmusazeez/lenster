export type WalletCategory =
  | 'vc'
  | 'market_maker'
  | 'foundation'
  | 'whale'
  | 'team_vesting';

/** Counterparty roles used for intent classification. */
export type CounterpartyRole = 'cex' | 'dex' | 'router' | 'aggregator' | 'bridge' | 'unknown';

export type LabelConfidence = 'verified' | 'probable' | 'unverified';

export type DataSource = 'rpc' | 'etherscan' | 'demo' | 'merged';

export type PlanId = 'scout' | 'desk' | 'fund';

export interface LabelEvidence {
  source: string;
  lastVerifiedAt: string;
  notes?: string;
  url?: string;
}

export interface LabeledWallet {
  address: string;
  label: string;
  category: WalletCategory;
  tags: string[];
  notes?: string;
  watch: boolean;
  /** Entity cluster id — prefer clusters over single EOAs. */
  entityId?: string;
  labelConfidence: LabelConfidence;
  evidence: LabelEvidence;
  /** Optional explicit counterparty role override. */
  counterpartyRole?: CounterpartyRole;
  /** Soft-deprecate stale labels without deleting history. */
  deprecated?: boolean;
  /** starter = your curated pack; user = buyer-added. */
  pack?: 'starter' | 'user';
}

export interface Workspace {
  chatId: string;
  name: string;
  planId: PlanId;
  /** Include the curated starter pack in this workspace's watch set. */
  includeStarterPack: boolean;
  wallets: LabeledWallet[];
  createdAt: string;
  updatedAt: string;
}

export interface EntityCluster {
  id: string;
  name: string;
  category: WalletCategory;
  addresses: string[];
  notes?: string;
}

export interface TransferEvent {
  id: string;
  txHash: string;
  blockNumber: number;
  timestamp: number;
  from: string;
  to: string;
  tokenSymbol: string;
  tokenAddress: string;
  amount: number;
  amountUsd: number | null;
  chainId: number;
  chainKey?: string;
  chainName?: string;
  /** Dual-ingestion provenance for data-quality audits. */
  sources: DataSource[];
  priceConfidence: 'high' | 'low' | 'missing';
  confirmations?: number;
  raw?: Record<string, unknown>;
}

export type MoveIntent =
  | 'cex_deposit'
  | 'cex_withdrawal'
  | 'dex_swap'
  | 'otc_or_internal'
  | 'treasury_ops'
  | 'vesting_unlock'
  | 'bridge_or_wrap'
  | 'unknown';

export interface ImpactEstimate {
  score: number;
  horizon: 'minutes' | 'hours' | 'days';
  directionBias: 'bullish' | 'bearish' | 'neutral' | 'mixed';
  confidence: number;
  likelyEffects: string[];
}

export interface AiExplanation {
  summary: string;
  whyMoved: string;
  intent: MoveIntent;
  impact: ImpactEstimate;
  caveats: string[];
  model: string;
}

export type AlertDeliveryStatus = 'delivered' | 'suppressed_low_label_confidence' | 'downgraded';

export interface WatchAlert {
  id: string;
  createdAt: string;
  transfer: TransferEvent;
  watchedWallet: LabeledWallet;
  counterparty: LabeledWallet | null;
  explanation: AiExplanation;
  deliveryStatus: AlertDeliveryStatus;
  explorerUrl: string;
  disclaimer: string;
}

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  priceUsdPerMonth: number;
  buyer: string;
  maxWatchedWallets: number;
  features: string[];
  telegramChats: number;
  apiAccess: boolean;
  labelConfidenceFilter: boolean;
  priorityPolling: boolean;
  auditExport: boolean;
}

export interface LabelReviewItem {
  id: string;
  address: string;
  suggestedLabel: string;
  suggestedCategory: WalletCategory;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AlertFeedback {
  alertId: string;
  useful: boolean;
  note?: string;
  createdAt: string;
}
