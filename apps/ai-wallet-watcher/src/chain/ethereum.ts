import { config } from '../config';
import type { TransferEvent } from '../types';
import type { ChainConfig } from './chains';
import { buildChains, parseEnabledChains } from './chains';

const STABLE_PRICES: Record<string, number> = {
  ETH: 3200,
  WETH: 3200,
  BNB: 600,
  POL: 0.45,
  MATIC: 0.45,
  USDC: 1,
  USDT: 1,
  DAI: 1,
  WBTC: 95000
};

function estimateUsd(symbol: string, amount: number): {
  amountUsd: number | null;
  priceConfidence: TransferEvent['priceConfidence'];
} {
  const px = STABLE_PRICES[symbol.toUpperCase()];
  if (!px) {
    return { amountUsd: null, priceConfidence: 'missing' };
  }
  return { amountUsd: amount * px, priceConfidence: 'low' };
}

async function rpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  });
  if (!response.ok) {
    throw new Error(`RPC HTTP ${response.status} (${rpcUrl})`);
  }
  const payload = (await response.json()) as { result?: T; error?: { message: string } };
  if (payload.error) {
    throw new Error(`${payload.error.message} (${rpcUrl})`);
  }
  return payload.result as T;
}

function hexToNumber(hex: string): number {
  return Number.parseInt(hex, 16);
}

export async function fetchNativeTransfersOnChain(
  chain: ChainConfig,
  addresses: string[]
): Promise<TransferEvent[]> {
  const latestHex = await rpc<string>(chain.rpcUrl, 'eth_blockNumber', []);
  const latest = hexToNumber(latestHex);
  const fromBlock = Math.max(0, latest - chain.lookbackBlocks);
  const watched = new Set(addresses.map((a) => a.toLowerCase()));
  const events: TransferEvent[] = [];

  for (let block = fromBlock; block <= latest; block++) {
    const confirmations = latest - block;
    if (confirmations < config.minConfirmations) {
      continue;
    }
    const blockHex = `0x${block.toString(16)}`;
    const raw = await rpc<{
      number: string;
      timestamp: string;
      transactions: Array<{
        hash: string;
        from: string;
        to: string | null;
        value: string;
      }>;
    } | null>(chain.rpcUrl, 'eth_getBlockByNumber', [blockHex, true]);

    if (!raw) {
      continue;
    }

    const timestamp = hexToNumber(raw.timestamp) * 1000;
    for (const tx of raw.transactions || []) {
      if (!tx.to) {
        continue;
      }
      const from = tx.from.toLowerCase();
      const to = tx.to.toLowerCase();
      if (!watched.has(from) && !watched.has(to)) {
        continue;
      }
      const amount = Number(BigInt(tx.value)) / 1e18;
      if (amount <= 0) {
        continue;
      }
      const priced = estimateUsd(chain.nativeSymbol, amount);
      events.push({
        id: `${chain.key}:${tx.hash}:native`,
        txHash: tx.hash,
        blockNumber: block,
        timestamp,
        from,
        to,
        tokenSymbol: chain.nativeSymbol,
        tokenAddress: 'native',
        amount,
        amountUsd: priced.amountUsd,
        chainId: chain.chainId,
        chainKey: chain.key,
        chainName: chain.name,
        sources: ['rpc'],
        priceConfidence: priced.priceConfidence,
        confirmations
      });
    }
  }

  return events;
}

export async function fetchExplorerTokenTransfers(
  chain: ChainConfig,
  address: string
): Promise<TransferEvent[]> {
  if (!config.etherscanApiKey) {
    return [];
  }

  const url = new URL(chain.explorerApiUrl);
  url.searchParams.set('module', 'account');
  url.searchParams.set('action', 'tokentx');
  url.searchParams.set('address', address);
  url.searchParams.set('page', '1');
  url.searchParams.set('offset', '20');
  url.searchParams.set('sort', 'desc');
  url.searchParams.set('apikey', config.etherscanApiKey);

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return [];
    }
    const payload = (await response.json()) as {
      status: string;
      result: Array<{
        hash: string;
        blockNumber: string;
        timeStamp: string;
        from: string;
        to: string;
        value: string;
        tokenDecimal: string;
        tokenSymbol: string;
        contractAddress: string;
      }>;
    };

    if (!Array.isArray(payload.result)) {
      return [];
    }

    return payload.result.map((row) => {
      const decimals = Number(row.tokenDecimal || 18);
      const amount = Number(row.value) / 10 ** decimals;
      const symbol = row.tokenSymbol || 'TOKEN';
      const priced = estimateUsd(symbol, amount);
      return {
        id: `${chain.key}:${row.hash}:${row.contractAddress}:${row.from}:${row.to}:${row.value}`,
        txHash: row.hash,
        blockNumber: Number(row.blockNumber),
        timestamp: Number(row.timeStamp) * 1000,
        from: row.from.toLowerCase(),
        to: row.to.toLowerCase(),
        tokenSymbol: symbol,
        tokenAddress: row.contractAddress.toLowerCase(),
        amount,
        amountUsd: priced.amountUsd,
        chainId: chain.chainId,
        chainKey: chain.key,
        chainName: chain.name,
        sources: ['etherscan' as const],
        priceConfidence: priced.priceConfidence,
        raw: row as unknown as Record<string, unknown>
      };
    });
  } catch {
    return [];
  }
}

function mergeTransfers(events: TransferEvent[]): TransferEvent[] {
  const byId = new Map<string, TransferEvent>();
  for (const event of events) {
    const existing = byId.get(event.id);
    if (!existing) {
      byId.set(event.id, event);
      continue;
    }
    const sources = Array.from(new Set([...existing.sources, ...event.sources]));
    byId.set(event.id, {
      ...existing,
      ...event,
      sources:
        sources.length > 1
          ? (['merged', ...sources.filter((s) => s !== 'merged')] as TransferEvent['sources'])
          : sources,
      amountUsd: existing.amountUsd ?? event.amountUsd,
      priceConfidence:
        existing.priceConfidence === 'high' || event.priceConfidence === 'high'
          ? 'high'
          : existing.priceConfidence === 'low' || event.priceConfidence === 'low'
            ? 'low'
            : 'missing'
    });
  }
  return [...byId.values()].sort((a, b) => b.timestamp - a.timestamp);
}

export function getEnabledChains(): ChainConfig[] {
  const all = buildChains(process.env);
  return parseEnabledChains(config.enabledChains, all);
}

/** Poll all enabled EVM chains for watched addresses. */
export async function fetchWatchedTransfers(addresses: string[]): Promise<TransferEvent[]> {
  const chains = getEnabledChains();
  const perChain = await Promise.all(
    chains.map(async (chain) => {
      try {
        const native = await fetchNativeTransfersOnChain(chain, addresses);
        const tokenBatches = await Promise.all(
          addresses.slice(0, 6).map((address) => fetchExplorerTokenTransfers(chain, address))
        );
        return [...native, ...tokenBatches.flat()];
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error(`[chain:${chain.key}] poll failed`, error instanceof Error ? error.message : error);
        return [] as TransferEvent[];
      }
    })
  );
  return mergeTransfers(perChain.flat());
}

/** @deprecated use fetchWatchedTransfers — kept for import compatibility */
export async function fetchNativeTransfers(
  addresses: string[],
  _lookbackBlocks?: number
): Promise<TransferEvent[]> {
  const chains = getEnabledChains();
  const eth = chains.find((c) => c.key === 'ethereum') || chains[0];
  return fetchNativeTransfersOnChain(eth, addresses);
}

export async function fetchEtherscanTokenTransfers(address: string): Promise<TransferEvent[]> {
  const chains = getEnabledChains();
  const eth = chains.find((c) => c.key === 'ethereum') || chains[0];
  return fetchExplorerTokenTransfers(eth, address);
}
