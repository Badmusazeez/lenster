import assert from 'assert';
import { describe, it } from 'node:test';
import { buildChains, parseEnabledChains } from './chains';

describe('parseEnabledChains', () => {
  it('selects requested EVM chains', () => {
    const all = buildChains({});
    const selected = parseEnabledChains('ethereum,base,bsc', all);
    assert.deepEqual(
      selected.map((c) => c.key),
      ['ethereum', 'base', 'bsc']
    );
  });

  it('falls back to ethereum when empty/invalid', () => {
    const all = buildChains({});
    const selected = parseEnabledChains('not-a-chain', all);
    assert.equal(selected[0].key, 'ethereum');
  });
});
