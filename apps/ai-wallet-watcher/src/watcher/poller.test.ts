import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';
import { WalletRegistry } from '../registry/wallets';
import { SeenStore } from '../store/seen';
import { SmartMoneyWatcher } from './poller';

describe('SmartMoneyWatcher demo poll', () => {
  it('produces AI alerts for fixture smart-money transfers', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wallet-watcher-'));
    const walletsPath = path.join(tmp, 'wallets.json');
    const statePath = path.join(tmp, 'state.json');

    fs.copyFileSync(
      path.resolve(__dirname, '../../data/wallets.json'),
      walletsPath
    );

    const registry = WalletRegistry.fromFile(walletsPath);
    const seen = new SeenStore(statePath);
    const watcher = new SmartMoneyWatcher(registry, seen, {
      demo: true,
      deliverTelegram: false
    });

    const alerts = await watcher.pollOnce();
    assert.ok(alerts.length >= 3);
    assert.ok(alerts.some((a) => a.explanation.intent === 'cex_deposit'));
    assert.ok(alerts.every((a) => a.explanation.summary.length > 10));
    assert.ok(alerts.every((a) => a.explanation.impact.score >= 1));
  });
});
