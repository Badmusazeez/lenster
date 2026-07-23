import type { AiExplanation, LabeledWallet, TransferEvent } from '../types';
export declare function explainHeuristically(transfer: TransferEvent, watched: LabeledWallet, counterparty: LabeledWallet | null): AiExplanation;
