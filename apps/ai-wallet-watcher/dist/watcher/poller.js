"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SmartMoneyWatcher = void 0;
const explainer_1 = require("../ai/explainer");
const formatter_1 = require("../alerts/formatter");
const telegram_1 = require("../alerts/telegram");
const demo_1 = require("../chain/demo");
const ethereum_1 = require("../chain/ethereum");
const config_1 = require("../config");
class SmartMoneyWatcher {
    constructor(registry, seen, options = {}) {
        this.registry = registry;
        this.seen = seen;
        this.options = options;
        this.alerts = [];
    }
    passesNotionalFilter(transfer) {
        if (transfer.amountUsd == null) {
            return transfer.amount > 0;
        }
        return transfer.amountUsd >= config_1.config.minUsdAlert;
    }
    resolveWatched(transfer) {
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
    async analyzeTransfer(transfer) {
        const resolved = this.resolveWatched(transfer);
        if (!resolved) {
            return null;
        }
        if (!this.passesNotionalFilter(transfer)) {
            return null;
        }
        const explanation = await (0, explainer_1.explainTransfer)(transfer, resolved.watched, resolved.counterparty);
        return {
            id: transfer.id,
            createdAt: new Date().toISOString(),
            transfer,
            watchedWallet: resolved.watched,
            counterparty: resolved.counterparty,
            explanation
        };
    }
    async pollOnce() {
        const watched = this.registry.watchedAddresses();
        const transfers = this.options.demo
            ? (0, demo_1.buildDemoTransfers)()
            : await (0, ethereum_1.fetchWatchedTransfers)(watched);
        const fresh = [];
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
                await (0, telegram_1.sendTelegramAlert)(alert);
            }
            // eslint-disable-next-line no-console
            console.log('\n' + (0, formatter_1.formatAlertText)(alert) + '\n');
        }
        this.alerts = this.alerts.slice(0, 200);
        this.seen.markPoll();
        this.seen.persist();
        return fresh;
    }
    async runLoop(signal) {
        // eslint-disable-next-line no-console
        console.log(`AI Wallet Watcher started · mode=${this.options.demo ? 'demo' : 'live'} · wallets=${this.registry.watchedAddresses().length} · minUsd=${config_1.config.minUsdAlert}`);
        const tick = async () => {
            try {
                const fresh = await this.pollOnce();
                // eslint-disable-next-line no-console
                console.log(`[poll] ${new Date().toISOString()} · newAlerts=${fresh.length}`);
            }
            catch (error) {
                // eslint-disable-next-line no-console
                console.error('[poll] failed', error);
            }
        };
        await tick();
        if (this.options.demo) {
            return;
        }
        const timer = setInterval(tick, config_1.config.pollIntervalMs);
        if (signal) {
            signal.addEventListener('abort', () => clearInterval(timer));
        }
    }
}
exports.SmartMoneyWatcher = SmartMoneyWatcher;
