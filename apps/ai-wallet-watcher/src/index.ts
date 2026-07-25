import path from 'path';
import fs from 'fs';
import { config } from './config';
import { runProject } from './project';
import { WalletRegistry } from './registry/wallets';
import { SeenStore } from './store/seen';
import { SmartMoneyWatcher } from './watcher/poller';

function printHelp(): void {
  // eslint-disable-next-line no-console
  console.log(`AI Wallet Watcher — project commands

  yarn demo      One-shot fixture alerts (no keys)
  yarn project   Full product: Telegram /add + chain watcher
  yarn watch     Live poller only (single TELEGRAM_CHAT_ID)
  yarn server    HTTP API
  yarn bot       Alias of yarn project

Buyer flow in Telegram:
  /start
  /add 0x... vc My fund wallet
  /list
  /plans

You provide the starter pack (data/wallets.json).
Buyers add their own wallets in the bot.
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

  if (command === 'project' || command === 'bot') {
    await runProject({ demo: config.mode === 'demo' });
    return;
  }

  if (command === 'bot-only') {
    await runProject({ botOnly: true });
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
