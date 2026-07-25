import assert from 'assert';
import { describe, it } from 'node:test';
import { explainHeuristically } from './impact';
import type { LabeledWallet, TransferEvent } from '../types';

const vc: LabeledWallet = {
  address: '0x5a52e96bacdabb82fd05763e253f7655d7b5e2f6',
  label: 'Example VC',
  category: 'vc',
  tags: ['vc'],
  watch: true,
  labelConfidence: 'probable',
  evidence: {
    source: 'test',
    lastVerifiedAt: '2026-07-01',
    notes: 'unit test'
  }
};

const cex: LabeledWallet = {
  address: '0x47ac0fb4f2d84898e4d9e7b4dab3c24507a6d503',
  label: 'Exchange wallet',
  category: 'whale',
  tags: ['cex', 'exchange'],
  watch: true,
  labelConfidence: 'probable',
  counterpartyRole: 'cex',
  evidence: {
    source: 'test',
    lastVerifiedAt: '2026-07-01'
  }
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
  chainId: 1,
  sources: ['demo'],
  priceConfidence: 'high'
};

describe('explainHeuristically', () => {
  it('flags VC to CEX as deposit with bearish bias and probabilistic copy', () => {
    const explanation = explainHeuristically(transfer, vc, cex);
    assert.equal(explanation.intent, 'cex_deposit');
    assert.equal(explanation.impact.directionBias, 'bearish');
    assert.ok(explanation.impact.score > 20);
    assert.ok(explanation.summary.toLowerCase().includes('reportedly'));
    assert.ok(explanation.caveats.some((c) => c.includes('probable')));
  });

  it('flags vesting distribution', () => {
    const vesting: LabeledWallet = {
      address: '0x72a53cdbbcc1b9efa39c834a540550e23463aacb',
      label: 'Team vesting',
      category: 'team_vesting',
      tags: ['vesting'],
      watch: true,
      labelConfidence: 'unverified',
      evidence: { source: 'demo', lastVerifiedAt: '2026-07-01' }
    };
    const unlock: TransferEvent = {
      ...transfer,
      from: vesting.address,
      to: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045'
    };
    const explanation = explainHeuristically(unlock, vesting, null);
    assert.equal(explanation.intent, 'vesting_unlock');
    assert.equal(explanation.impact.directionBias, 'bearish');
    assert.ok(explanation.impact.confidence < 0.7);
  });

  it('classifies foundation flow as treasury_ops', () => {
    const foundation: LabeledWallet = {
      address: '0x40b38765696e3d74d860c4c4cd6b6bb2942f3f8f',
      label: 'Foundation',
      category: 'foundation',
      tags: ['treasury'],
      watch: true,
      labelConfidence: 'verified',
      evidence: { source: 'test', lastVerifiedAt: '2026-07-01' }
    };
    const move: TransferEvent = {
      ...transfer,
      from: foundation.address,
      to: '0x7a250d5630b4cf539739df2c5dacb4c659f2488d'
    };
    const explanation = explainHeuristically(move, foundation, null);
    assert.equal(explanation.intent, 'treasury_ops');
    assert.equal(explanation.impact.directionBias, 'neutral');
  });
});
