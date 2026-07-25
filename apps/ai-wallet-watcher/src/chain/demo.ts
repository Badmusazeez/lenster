import type { TransferEvent } from '../types';

/** Deterministic demo transfers across multiple EVM chains. */
export function buildDemoTransfers(now = Date.now()): TransferEvent[] {
  return [
    {
      id: 'ethereum:demo-1',
      txHash: '0xdemo000000000000000000000000000000000000000000000000000000000001',
      blockNumber: 22_000_001,
      timestamp: now - 60_000,
      from: '0x5a52e96bacdabb82fd05763e253f7655d7b5e2f6',
      to: '0x47ac0fb4f2d84898e4d9e7b4dab3c24507a6d503',
      tokenSymbol: 'USDC',
      tokenAddress: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      amount: 2_500_000,
      amountUsd: 2_500_000,
      chainId: 1,
      chainKey: 'ethereum',
      chainName: 'Ethereum',
      sources: ['demo'],
      priceConfidence: 'high',
      confirmations: 12
    },
    {
      id: 'base:demo-2',
      txHash: '0xdemo000000000000000000000000000000000000000000000000000000000002',
      blockNumber: 22_000_002,
      timestamp: now - 120_000,
      from: '0x72a53cdbbcc1b9efa39c834a540550e23463aacb',
      to: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
      tokenSymbol: 'ETH',
      tokenAddress: 'native',
      amount: 850,
      amountUsd: 850 * 3200,
      chainId: 8453,
      chainKey: 'base',
      chainName: 'Base',
      sources: ['demo'],
      priceConfidence: 'high',
      confirmations: 12
    },
    {
      id: 'arbitrum:demo-3',
      txHash: '0xdemo000000000000000000000000000000000000000000000000000000000003',
      blockNumber: 22_000_003,
      timestamp: now - 180_000,
      from: '0x2b1ad6184a6b03eddc65ae326a101852aea9c9d6',
      to: '0x1111111254eeb25477b68fb85ed929f73a960582',
      tokenSymbol: 'WETH',
      tokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
      amount: 420,
      amountUsd: 420 * 3200,
      chainId: 42161,
      chainKey: 'arbitrum',
      chainName: 'Arbitrum One',
      sources: ['demo'],
      priceConfidence: 'high',
      confirmations: 12
    },
    {
      id: 'bsc:demo-4',
      txHash: '0xdemo000000000000000000000000000000000000000000000000000000000004',
      blockNumber: 22_000_004,
      timestamp: now - 240_000,
      from: '0x40b38765696e3d74d860c4c4cd6b6bb2942f3f8f',
      to: '0x7a250d5630b4cf539739df2c5dacb4c659f2488d',
      tokenSymbol: 'USDT',
      tokenAddress: '0x55d398326f99059ff775485246999027b3197955',
      amount: 750_000,
      amountUsd: 750_000,
      chainId: 56,
      chainKey: 'bsc',
      chainName: 'BNB Smart Chain',
      sources: ['demo'],
      priceConfidence: 'high',
      confirmations: 12
    }
  ];
}
