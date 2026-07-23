"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const config_1 = require("./config");
const wallets_1 = require("./registry/wallets");
const seen_1 = require("./store/seen");
const poller_1 = require("./watcher/poller");
function printHelp() {
    // eslint-disable-next-line no-console
    console.log(`AI Wallet Watcher

Usage:
  yarn demo                 Run one demo poll with fixture transfers + AI explanations
  yarn watch                Poll live chain transfers for watched wallets
  yarn server               Start HTTP API for traders/funds/alpha groups
  yarn tsx src/index.ts list

Env: copy .env.example to .env
`);
}
async function main() {
    const command = process.argv[2] || 'help';
    if (command === 'help' || command === '--help' || command === '-h') {
        printHelp();
        return;
    }
    if (!fs_1.default.existsSync(path_1.default.dirname(config_1.config.statePath))) {
        fs_1.default.mkdirSync(path_1.default.dirname(config_1.config.statePath), { recursive: true });
    }
    const registry = wallets_1.WalletRegistry.fromFile();
    const seen = new seen_1.SeenStore();
    if (command === 'list') {
        const wallets = registry.list({ watchOnly: true });
        for (const wallet of wallets) {
            // eslint-disable-next-line no-console
            console.log(`${wallet.category.padEnd(14)} ${wallet.address}  ${wallet.label}`);
        }
        return;
    }
    if (command === 'demo') {
        // Ephemeral state so each demo run re-emits fixture alerts
        const demoStatePath = path_1.default.resolve(__dirname, '../data/state.demo.json');
        if (fs_1.default.existsSync(demoStatePath)) {
            fs_1.default.unlinkSync(demoStatePath);
        }
        const demoSeen = new seen_1.SeenStore(demoStatePath);
        const watcher = new poller_1.SmartMoneyWatcher(registry, demoSeen, {
            demo: true,
            deliverTelegram: Boolean(config_1.config.telegramBotToken)
        });
        await watcher.runLoop();
        return;
    }
    if (command === 'watch') {
        const watcher = new poller_1.SmartMoneyWatcher(registry, seen, {
            demo: false,
            deliverTelegram: true
        });
        const controller = new AbortController();
        process.on('SIGINT', () => controller.abort());
        process.on('SIGTERM', () => controller.abort());
        await watcher.runLoop(controller.signal);
        return;
    }
    printHelp();
    process.exitCode = 1;
}
main().catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exitCode = 1;
});
