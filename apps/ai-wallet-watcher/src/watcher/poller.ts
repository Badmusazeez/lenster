import { DISCLAIMER, getPlan } from '../billing/plans';
import { buildDemoTransfers } from '../chain/demo';
import { explorerUrlFor, buildChains } from '../chain/chains';
import { fetchWatchedTransfers } from '../chain/ethereum';
import { config } from '../config';
import type { WalletRegistry } from '../registry/wallets';
import type { SeenStore } from '../store/seen';
import type { AlertFeedback, TransferEvent, WatchAlert } from '../types';
import fs from 'fs';
import { explainTransfer } from '../ai/explainer';
import { formatAlertText } from '../alerts/formatter';
import { sendTelegramAlert } from '../alerts/telegram';

export class SmartMoneyWatcher {
  public alerts: WatchAlert[] = [];
  public feedback: AlertFeedback[] = [];
  public lastPollError: string | null = null;
  public lastSuccessfulPollAt: string | null = null;

  constructor(
    private registry: WalletRegistry,
    private seen: SeenStore,
    private options: {
      demo?: boolean;
      deliverTelegram?: boolean;
      /** Extra addresses to poll (e.g. buyer wallets). Defaults to registry watched. */
      watchAddresses?: string[];
      /** Custom delivery hook (multi-chat routing). */
      onAlert?: (alert: WatchAlert) => Promise<void>;
    } = {}
  ) {
    this.loadFeedback();
  }

  private loadFeedback(): void {
    if (!fs.existsSync(config.feedbackPath)) {
      return;
    }
    try {
      this.feedback = JSON.parse(fs.readFileSync(config.feedbackPath, 'utf8')) as AlertFeedback[];
    } catch {
      this.feedback = [];
    }
  }

  private persistFeedback(): void {
    fs.writeFileSync(config.feedbackPath, JSON.stringify(this.feedback, null, 2) + '\n', 'utf8');
  }

  public setWatchAddresses(addresses: string[]): void {
    this.options.watchAddresses = addresses;
  }

  isStale(): boolean {
    if (!this.lastSuccessfulPollAt) {
      return true;
    }
    return Date.now() - Date.parse(this.lastSuccessfulPollAt) > config.stalePollMs;
  }

  private passesNotionalFilter(transfer: TransferEvent): boolean {
    if (transfer.amountUsd == null) {
      // Allow through but AI will mark low price confidence — still require non-dust.
      return transfer.amount > 0;
    }
    return transfer.amountUsd >= config.minUsdAlert;
  }

  private resolveWatched(transfer: TransferEvent) {
    const from = this.registry.get(transfer.from);
    const to = this.registry.get(transfer.to);
    if (from?.watch && !from.deprecated) {
      return { watched: from, counterparty: to };
    }
    if (to?.watch && !to.deprecated) {
      return { watched: to, counterparty: from };
    }
    return null;
  }

  private deliveryFor(watched: typeof this.alerts[0]['watchedWallet']): WatchAlert['deliveryStatus'] {
    const plan = getPlan(config.planId);
    if (!plan.labelConfidenceFilter && !config.suppressUnverified) {
      return 'delivered';
    }
    if (watched.labelConfidence === 'unverified' && (config.suppressUnverified || plan.id === 'fund')) {
      return 'suppressed_low_label_confidence';
    }
    if (watched.labelConfidence === 'probable' && plan.labelConfidenceFilter) {
      return 'downgraded';
    }
    if (!this.registry.meetsConfidence(watched, config.minLabelConfidence)) {
      return 'suppressed_low_label_confidence';
    }
    return 'delivered';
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

    const deliveryStatus = this.deliveryFor(resolved.watched);
    if (deliveryStatus === 'downgraded') {
      explanation.impact.confidence = Number(
        Math.max(0.1, explanation.impact.confidence * 0.75).toFixed(2)
      );
      explanation.caveats.unshift(
        'Downgraded: watched wallet labelConfidence is only probable.'
      );
    }

    const chains = buildChains(process.env);
    const chainMeta = transfer.chainKey
      ? chains[transfer.chainKey as keyof typeof chains]
      : undefined;

    return {
      id: transfer.id,
      createdAt: new Date().toISOString(),
      transfer,
      watchedWallet: resolved.watched,
      counterparty: resolved.counterparty,
      explanation,
      deliveryStatus,
      explorerUrl: explorerUrlFor(chainMeta, transfer.txHash),
      disclaimer: DISCLAIMER
    };
  }

  async pollOnce(): Promise<WatchAlert[]> {
    try {
      const watched =
        this.options.watchAddresses && this.options.watchAddresses.length
          ? this.options.watchAddresses
          : this.registry.watchedAddresses();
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
        if (alert.deliveryStatus === 'suppressed_low_label_confidence') {
          // eslint-disable-next-line no-console
          console.log(
            `[suppressed] ${alert.watchedWallet.label} (${alert.watchedWallet.labelConfidence}) ${alert.id}`
          );
          continue;
        }
        fresh.push(alert);
        if (this.options.onAlert) {
          await this.options.onAlert(alert);
        } else if (this.options.deliverTelegram !== false) {
          await sendTelegramAlert(alert);
        }
        // eslint-disable-next-line no-console
        console.log('\n' + formatAlertText(alert) + '\n');
      }

      this.alerts = this.alerts.slice(0, 200);
      this.seen.markPoll();
      this.seen.persist();
      this.lastSuccessfulPollAt = new Date().toISOString();
      this.lastPollError = null;
      return fresh;
    } catch (error) {
      this.lastPollError = error instanceof Error ? error.message : 'unknown poll error';
      throw error;
    }
  }

  recordFeedback(alertId: string, useful: boolean, note?: string): AlertFeedback {
    const item: AlertFeedback = {
      alertId,
      useful,
      note,
      createdAt: new Date().toISOString()
    };
    this.feedback.unshift(item);
    this.feedback = this.feedback.slice(0, 500);
    this.persistFeedback();
    return item;
  }

  precisionStats(): { useful: number; noise: number; precision: number | null } {
    const useful = this.feedback.filter((f) => f.useful).length;
    const noise = this.feedback.filter((f) => !f.useful).length;
    const total = useful + noise;
    return {
      useful,
      noise,
      precision: total === 0 ? null : Number((useful / total).toFixed(3))
    };
  }

  async runLoop(signal?: AbortSignal): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(
      `AI Wallet Watcher started · mode=${this.options.demo ? 'demo' : 'live'} · plan=${config.planId} · wallets=${this.registry.watchedAddresses().length} · minUsd=${config.minUsdAlert}`
    );

    const tick = async () => {
      try {
        const fresh = await this.pollOnce();
        // eslint-disable-next-line no-console
        console.log(
          `[poll] ${new Date().toISOString()} · newAlerts=${fresh.length} · stale=${this.isStale()}`
        );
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
