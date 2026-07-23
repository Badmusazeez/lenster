export type WalletCategory = 'vc' | 'market_maker' | 'foundation' | 'whale' | 'team_vesting';
export interface LabeledWallet {
    address: string;
    label: string;
    category: WalletCategory;
    tags: string[];
    notes?: string;
    watch: boolean;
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
    raw?: Record<string, unknown>;
}
export type MoveIntent = 'cex_deposit' | 'cex_withdrawal' | 'dex_swap' | 'otc_or_internal' | 'treasury_diversify' | 'vesting_unlock' | 'bridge_or_wrap' | 'unknown';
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
export interface WatchAlert {
    id: string;
    createdAt: string;
    transfer: TransferEvent;
    watchedWallet: LabeledWallet;
    counterparty: LabeledWallet | null;
    explanation: AiExplanation;
}
