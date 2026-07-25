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

  it('includes robinhood in defaults', () => {
    const all = buildChains({});
    const selected = parseEnabledChains(undefined, all);
    assert.ok(selected.some((c) => c.key === 'robinhood'));
    assert.equal(all.robinhood.chainId, 4663);
  });
});
