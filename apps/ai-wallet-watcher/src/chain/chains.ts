export type ChainKey =
  | 'ethereum'
  | 'base'
  | 'arbitrum'
  | 'optimism'
  | 'polygon'
  | 'bsc'
  | 'robinhood';

export interface ChainConfig {
  key: ChainKey;
  name: string;
  chainId: number;
  nativeSymbol: string;
  rpcUrl: string;
  explorerTx: (hash: string) => string;
  explorerApiUrl: string;
  /** How many recent blocks to scan for native transfers. */
  lookbackBlocks: number;
}

/** Default public RPCs — override via env (ETH_RPC_URL, BASE_RPC_URL, ...). */
export function buildChains(env: NodeJS.ProcessEnv = process.env): Record<ChainKey, ChainConfig> {
  return {
    ethereum: {
      key: 'ethereum',
      name: 'Ethereum',
      chainId: 1,
      nativeSymbol: 'ETH',
      rpcUrl: env.ETH_RPC_URL || 'https://eth.llamarpc.com',
      explorerTx: (hash) => `https://etherscan.io/tx/${hash}`,
      explorerApiUrl: env.ETHERSCAN_BASE_URL || 'https://api.etherscan.io/api',
      lookbackBlocks: 12
    },
    base: {
      key: 'base',
      name: 'Base',
      chainId: 8453,
      nativeSymbol: 'ETH',
      rpcUrl: env.BASE_RPC_URL || 'https://mainnet.base.org',
      explorerTx: (hash) => `https://basescan.org/tx/${hash}`,
      explorerApiUrl: env.BASESCAN_BASE_URL || 'https://api.basescan.org/api',
      lookbackBlocks: 40
    },
    arbitrum: {
      key: 'arbitrum',
      name: 'Arbitrum One',
      chainId: 42161,
      nativeSymbol: 'ETH',
      rpcUrl: env.ARBITRUM_RPC_URL || 'https://arb1.arbitrum.io/rpc',
      explorerTx: (hash) => `https://arbiscan.io/tx/${hash}`,
      explorerApiUrl: env.ARBISCAN_BASE_URL || 'https://api.arbiscan.io/api',
      lookbackBlocks: 80
    },
    optimism: {
      key: 'optimism',
      name: 'Optimism',
      chainId: 10,
      nativeSymbol: 'ETH',
      rpcUrl: env.OPTIMISM_RPC_URL || 'https://mainnet.optimism.io',
      explorerTx: (hash) => `https://optimistic.etherscan.io/tx/${hash}`,
      explorerApiUrl: env.OPTIMISM_EXPLORER_API_URL || 'https://api-optimistic.etherscan.io/api',
      lookbackBlocks: 40
    },
    polygon: {
      key: 'polygon',
      name: 'Polygon',
      chainId: 137,
      nativeSymbol: 'POL',
      rpcUrl: env.POLYGON_RPC_URL || 'https://polygon-rpc.com',
      explorerTx: (hash) => `https://polygonscan.com/tx/${hash}`,
      explorerApiUrl: env.POLYGONSCAN_BASE_URL || 'https://api.polygonscan.com/api',
      lookbackBlocks: 40
    },
    bsc: {
      key: 'bsc',
      name: 'BNB Smart Chain',
      chainId: 56,
      nativeSymbol: 'BNB',
      rpcUrl: env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org',
      explorerTx: (hash) => `https://bscscan.com/tx/${hash}`,
      explorerApiUrl: env.BSCSCAN_BASE_URL || 'https://api.bscscan.com/api',
      lookbackBlocks: 30
    },
    robinhood: {
      key: 'robinhood',
      name: 'Robinhood Chain',
      chainId: 4663,
      nativeSymbol: 'ETH',
      rpcUrl: env.ROBINHOOD_RPC_URL || 'https://rpc.mainnet.chain.robinhood.com',
      explorerTx: (hash) => `https://robinhoodchain.blockscout.com/tx/${hash}`,
      // Blockscout-compatible API
      explorerApiUrl:
        env.ROBINHOOD_EXPLORER_API_URL || 'https://robinhoodchain.blockscout.com/api',
      // ~250ms blocks — scan more recent blocks than L1
      lookbackBlocks: 120
    }
  };
}

export function parseEnabledChains(
  raw: string | undefined,
  all: Record<ChainKey, ChainConfig>
): ChainConfig[] {
  const keys = (raw || 'ethereum,base,arbitrum,optimism,polygon,bsc,robinhood')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean) as ChainKey[];
  const selected: ChainConfig[] = [];
  for (const key of keys) {
    if (all[key]) {
      selected.push(all[key]);
    }
  }
  return selected.length ? selected : [all.ethereum];
}

export function explorerUrlFor(chain: ChainConfig | undefined, txHash: string): string {
  if (chain) {
    return chain.explorerTx(txHash);
  }
  return `https://etherscan.io/tx/${txHash}`;
}
