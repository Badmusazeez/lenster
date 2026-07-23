import path from 'path';
import fs from 'fs';
import { config } from './config';
import { WalletRegistry } from './registry/wallets';
import { SeenStore } from './store/seen';
import { SmartMoneyWatcher } from './watcher/poller';

function printHelp(): void {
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

async function main(): Promise<void> {
  const command = process.argv[2] || 'help';

  if (command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  if (!fs.existsSync(path.dirname(config.statePath))) {
    fs.mkdirSync(path.dirname(config.statePath), { recursive: true });
  }

  const registry = WalletRegistry.fromFile();
  const seen = new SeenStore();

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
    const demoStatePath = path.resolve(__dirname, '../data/state.demo.json');
    if (fs.existsSync(demoStatePath)) {
      fs.unlinkSync(demoStatePath);
    }
    const demoSeen = new SeenStore(demoStatePath);
    const watcher = new SmartMoneyWatcher(registry, demoSeen, {
      demo: true,
      deliverTelegram: Boolean(config.telegramBotToken)
    });
    await watcher.runLoop();
    return;
  }

  if (command === 'watch') {
    const watcher = new SmartMoneyWatcher(registry, seen, {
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
