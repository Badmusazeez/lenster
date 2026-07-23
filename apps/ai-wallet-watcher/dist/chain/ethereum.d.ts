import type { TransferEvent } from '../types';
export declare function fetchNativeTransfers(addresses: string[], lookbackBlocks?: number): Promise<TransferEvent[]>;
export declare function fetchEtherscanTokenTransfers(address: string): Promise<TransferEvent[]>;
export declare function fetchWatchedTransfers(addresses: string[]): Promise<TransferEvent[]>;
export declare function describeKnownToken(address: string): string | null;
