import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';
import { SUBSCRIPTION_PLANS } from '../billing/plans';
import { NON_GOALS, RISK_REGISTER } from '../product/risks';
import { WalletRegistry } from '../registry/wallets';
import { SeenStore } from '../store/seen';
import { SmartMoneyWatcher } from './poller';

describe('SmartMoneyWatcher demo poll', () => {
  it('produces AI alerts for fixture smart-money transfers', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wallet-watcher-'));
    const walletsPath = path.join(tmp, 'wallets.json');
    const entitiesPath = path.join(tmp, 'entities.json');
    const statePath = path.join(tmp, 'state.json');

    fs.copyFileSync(
      path.resolve(__dirname, '../../data/wallets.json'),
      walletsPath
    );
    fs.copyFileSync(
      path.resolve(__dirname, '../../data/entities.json'),
      entitiesPath
    );

    const registry = WalletRegistry.fromFile(walletsPath, entitiesPath);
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
    assert.ok(alerts.every((a) => a.explorerUrl.includes('/tx/')));
    assert.ok(alerts.every((a) => a.disclaimer.toLowerCase().includes('not')));
    assert.ok(alerts.some((a) => (a.transfer.chainKey || '') !== 'ethereum'));
  });
});

describe('product packaging', () => {
  it('exposes Scout Desk Fund pricing at $30/$99/$200', () => {
    assert.deepEqual(
      SUBSCRIPTION_PLANS.map((p) => p.priceUsdPerMonth),
      [30, 99, 200]
    );
  });

  it('documents data quality and labeling risks with solutions', () => {
    assert.ok(RISK_REGISTER.dataQuality.solutions.length >= 4);
    assert.ok(RISK_REGISTER.walletLabeling.solutions.length >= 4);
    assert.ok(NON_GOALS.some((g) => g.toLowerCase().includes('copy trading')));
  });
});
