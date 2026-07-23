import assert from 'assert';
import { describe, it } from 'node:test';
import { explainHeuristically } from './impact';
import type { LabeledWallet, TransferEvent } from '../types';

const vc: LabeledWallet = {
  address: '0x5a52e96bacdabb82fd05763e253f7655d7b5e2f6',
  label: 'Example VC',
  category: 'vc',
  tags: ['vc'],
  watch: true
};

const cex: LabeledWallet = {
  address: '0x47ac0fb4f2d84898e4d9e7b4dab3c24507a6d503',
  label: 'Exchange wallet',
  category: 'whale',
  tags: ['cex', 'exchange'],
  watch: true
};

const transfer: TransferEvent = {
  id: 't1',
  txHash: '0xabc',
  blockNumber: 1,
  timestamp: Date.now(),
  from: vc.address,
  to: cex.address,
  tokenSymbol: 'USDC',
  tokenAddress: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  amount: 1_000_000,
  amountUsd: 1_000_000,
  chainId: 1
};

describe('explainHeuristically', () => {
  it('flags VC to CEX as deposit with bearish bias', () => {
    const explanation = explainHeuristically(transfer, vc, cex);
    assert.equal(explanation.intent, 'cex_deposit');
    assert.equal(explanation.impact.directionBias, 'bearish');
    assert.ok(explanation.impact.score > 20);
    assert.ok(explanation.summary.includes('Example VC'));
  });

  it('flags vesting distribution', () => {
    const vesting: LabeledWallet = {
      address: '0x72a53cdbbcc1b9efa39c834a540550e23463aacb',
      label: 'Team vesting',
      category: 'team_vesting',
      tags: ['vesting'],
      watch: true
    };
    const unlock: TransferEvent = {
      ...transfer,
      from: vesting.address,
      to: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045'
    };
    const explanation = explainHeuristically(unlock, vesting, null);
    assert.equal(explanation.intent, 'vesting_unlock');
    assert.equal(explanation.impact.directionBias, 'bearish');
  });
});
