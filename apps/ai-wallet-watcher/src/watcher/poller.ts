import { explainTransfer } from '../ai/explainer';
import { formatAlertText } from '../alerts/formatter';
import { sendTelegramAlert } from '../alerts/telegram';
import { buildDemoTransfers } from '../chain/demo';
import { fetchWatchedTransfers } from '../chain/ethereum';
import { config } from '../config';
import type { WalletRegistry } from '../registry/wallets';
import type { SeenStore } from '../store/seen';
import type { TransferEvent, WatchAlert } from '../types';

export class SmartMoneyWatcher {
  public alerts: WatchAlert[] = [];

  constructor(
    private registry: WalletRegistry,
    private seen: SeenStore,
    private options: { demo?: boolean; deliverTelegram?: boolean } = {}
  ) {}

  private passesNotionalFilter(transfer: TransferEvent): boolean {
    if (transfer.amountUsd == null) {
      return transfer.amount > 0;
    }
    return transfer.amountUsd >= config.minUsdAlert;
  }

  private resolveWatched(transfer: TransferEvent) {
    const from = this.registry.get(transfer.from);
    const to = this.registry.get(transfer.to);
    if (from?.watch) {
      return { watched: from, counterparty: to };
    }
    if (to?.watch) {
      return { watched: to, counterparty: from };
    }
    return null;
  }

  async analyzeTransfer(transfer: TransferEvent): Promise<WatchAlert | null> {
    const resolved = this.resolveWatched(transfer);
    if (!resolved) {
      return null;
    }
    if (!this.passesNotionalFilter(transfer)) {
      return null;
    }

    const explanation = await explainTransfer(
      transfer,
      resolved.watched,
      resolved.counterparty
    );

    return {
      id: transfer.id,
      createdAt: new Date().toISOString(),
      transfer,
      watchedWallet: resolved.watched,
      counterparty: resolved.counterparty,
      explanation
    };
  }

  async pollOnce(): Promise<WatchAlert[]> {
    const watched = this.registry.watchedAddresses();
    const transfers = this.options.demo
      ? buildDemoTransfers()
      : await fetchWatchedTransfers(watched);

    const fresh: WatchAlert[] = [];
    for (const transfer of transfers) {
      if (this.seen.has(transfer.id)) {
        continue;
      }
      const alert = await this.analyzeTransfer(transfer);
      this.seen.mark(transfer.id);
      if (!alert) {
        continue;
      }
      this.alerts.unshift(alert);
      fresh.push(alert);
      if (this.options.deliverTelegram !== false) {
        await sendTelegramAlert(alert);
      }
      // eslint-disable-next-line no-console
      console.log('\n' + formatAlertText(alert) + '\n');
    }

    this.alerts = this.alerts.slice(0, 200);
    this.seen.markPoll();
    this.seen.persist();
    return fresh;
  }

  async runLoop(signal?: AbortSignal): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(
      `AI Wallet Watcher started · mode=${this.options.demo ? 'demo' : 'live'} · wallets=${this.registry.watchedAddresses().length} · minUsd=${config.minUsdAlert}`
    );

    const tick = async () => {
      try {
        const fresh = await this.pollOnce();
        // eslint-disable-next-line no-console
        console.log(`[poll] ${new Date().toISOString()} · newAlerts=${fresh.length}`);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[poll] failed', error);
      }
    };

    await tick();
    if (this.options.demo) {
      return;
    }

    const timer = setInterval(tick, config.pollIntervalMs);
    if (signal) {
      signal.addEventListener('abort', () => clearInterval(timer));
    }
  }
}
