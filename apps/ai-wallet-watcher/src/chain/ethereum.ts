import { config } from '../config';
import type { TransferEvent } from '../types';

const STABLE_PRICES: Record<string, number> = {
  ETH: 3200,
  WETH: 3200,
  USDC: 1,
  USDT: 1,
  DAI: 1,
  WBTC: 95000
};

const KNOWN_TOKENS: Record<string, { symbol: string; decimals: number }> = {
  '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': { symbol: 'USDC', decimals: 6 },
  '0xdac17f958d2ee523a2206206994597c13d831ec7': { symbol: 'USDT', decimals: 6 },
  '0x6b175474e89094c44da98b954eedeac495271d0f': { symbol: 'DAI', decimals: 18 },
  '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': { symbol: 'WETH', decimals: 18 },
  '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599': { symbol: 'WBTC', decimals: 8 }
};

function estimateUsd(symbol: string, amount: number): {
  amountUsd: number | null;
  priceConfidence: TransferEvent['priceConfidence'];
} {
  const px = STABLE_PRICES[symbol.toUpperCase()];
  if (!px) {
    return { amountUsd: null, priceConfidence: 'missing' };
  }
  // Static demo oracle — mark low so alerts stay honest about data quality.
  return { amountUsd: amount * px, priceConfidence: 'low' };
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(config.ethRpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  });
  if (!response.ok) {
    throw new Error(`RPC HTTP ${response.status}`);
  }
  const payload = (await response.json()) as { result?: T; error?: { message: string } };
  if (payload.error) {
    throw new Error(payload.error.message);
  }
  return payload.result as T;
}

function hexToNumber(hex: string): number {
  return Number.parseInt(hex, 16);
}

export async function fetchNativeTransfers(
  addresses: string[],
  lookbackBlocks = 20
): Promise<TransferEvent[]> {
  const latestHex = await rpc<string>('eth_blockNumber', []);
  const latest = hexToNumber(latestHex);
  const fromBlock = Math.max(0, latest - lookbackBlocks);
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
    } | null>('eth_getBlockByNumber', [blockHex, true]);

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
      const priced = estimateUsd('ETH', amount);
      events.push({
        id: `${tx.hash}:native`,
        txHash: tx.hash,
        blockNumber: block,
        timestamp,
        from,
        to,
        tokenSymbol: 'ETH',
        tokenAddress: 'native',
        amount,
        amountUsd: priced.amountUsd,
        chainId: config.chainId,
        sources: ['rpc'],
        priceConfidence: priced.priceConfidence,
        confirmations
      });
    }
  }

  return events;
}

export async function fetchEtherscanTokenTransfers(
  address: string
): Promise<TransferEvent[]> {
  if (!config.etherscanApiKey) {
    return [];
  }

  const url = new URL(config.etherscanBaseUrl);
  url.searchParams.set('module', 'account');
  url.searchParams.set('action', 'tokentx');
  url.searchParams.set('address', address);
  url.searchParams.set('page', '1');
  url.searchParams.set('offset', '25');
  url.searchParams.set('sort', 'desc');
  url.searchParams.set('apikey', config.etherscanApiKey);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Etherscan HTTP ${response.status}`);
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
      id: `${row.hash}:${row.contractAddress}:${row.from}:${row.to}:${row.value}`,
      txHash: row.hash,
      blockNumber: Number(row.blockNumber),
      timestamp: Number(row.timeStamp) * 1000,
      from: row.from.toLowerCase(),
      to: row.to.toLowerCase(),
      tokenSymbol: symbol,
      tokenAddress: row.contractAddress.toLowerCase(),
      amount,
      amountUsd: priced.amountUsd,
      chainId: config.chainId,
      sources: ['etherscan' as const],
      priceConfidence: priced.priceConfidence,
      raw: row as unknown as Record<string, unknown>
    };
  });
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
      sources: sources.length > 1 ? (['merged', ...sources.filter((s) => s !== 'merged')] as TransferEvent['sources']) : sources,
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

export async function fetchWatchedTransfers(addresses: string[]): Promise<TransferEvent[]> {
  const native = await fetchNativeTransfers(addresses);
  const tokenBatches = await Promise.all(
    addresses.slice(0, 8).map((address) => fetchEtherscanTokenTransfers(address))
  );
  return mergeTransfers([...native, ...tokenBatches.flat()]);
}

export function describeKnownToken(address: string): string | null {
  const meta = KNOWN_TOKENS[address.toLowerCase()];
  return meta ? meta.symbol : null;
}
