/// <reference types="node" />
import type { WalletRegistry } from '../registry/wallets';
import type { SeenStore } from '../store/seen';
import type { TransferEvent, WatchAlert } from '../types';
export declare class SmartMoneyWatcher {
    private registry;
    private seen;
    private options;
    alerts: WatchAlert[];
    constructor(registry: WalletRegistry, seen: SeenStore, options?: {
        demo?: boolean;
        deliverTelegram?: boolean;
    });
    private passesNotionalFilter;
    private resolveWatched;
    analyzeTransfer(transfer: TransferEvent): Promise<WatchAlert | null>;
    pollOnce(): Promise<WatchAlert[]>;
    runLoop(signal?: AbortSignal): Promise<void>;
}
