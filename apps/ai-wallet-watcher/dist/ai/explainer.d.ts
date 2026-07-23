import type { AiExplanation, LabeledWallet, TransferEvent } from '../types';
export declare function explainTransfer(transfer: TransferEvent, watched: LabeledWallet, counterparty: LabeledWallet | null): Promise<AiExplanation>;
