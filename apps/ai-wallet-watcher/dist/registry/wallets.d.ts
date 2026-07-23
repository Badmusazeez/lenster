import type { LabeledWallet, WalletCategory } from '../types';
export declare class WalletRegistry {
    private byAddress;
    constructor(wallets: LabeledWallet[]);
    static fromFile(filePath?: string): WalletRegistry;
    get(address: string): LabeledWallet | null;
    list(options?: {
        watchOnly?: boolean;
        category?: WalletCategory;
    }): LabeledWallet[];
    watchedAddresses(): string[];
    upsert(wallet: LabeledWallet): void;
    save(filePath?: string): void;
}
