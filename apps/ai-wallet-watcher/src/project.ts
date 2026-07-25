import { config } from './config';
import { WalletRegistry } from './registry/wallets';
import { SeenStore } from './store/seen';
import { maskToken } from './telegram/api';
import { TelegramBot } from './telegram/bot';
import { chatsForAlert, collectWatchAddresses, deliverAlertToChats } from './telegram/routing';
import { SmartMoneyWatcher } from './watcher/poller';
import { WorkspaceStore } from './workspaces/store';

/**
 * Runs the full product loop:
 * - Telegram commands so buyers can /add wallets
 * - Chain polling over starter pack ∪ buyer wallets
 * - Alerts routed only to desks that watch that address
 */
export async function runProject(options: { demo?: boolean; botOnly?: boolean } = {}): Promise<void> {
  if (!config.telegramBotToken) {
    // eslint-disable-next-line no-console
    console.error(`
TELEGRAM_BOT_TOKEN is missing.

Fix:
  cd ~/lenster/apps/ai-wallet-watcher
  nano .env
  # add: TELEGRAM_BOT_TOKEN=your_new_token
  yarn project
`);
    process.exitCode = 1;
    return;
  }

  const starter = WalletRegistry.fromFile();
  for (const wallet of starter.list()) {
    if (!wallet.pack) {
      wallet.pack = 'starter';
    }
  }

  const workspaces = new WorkspaceStore();
  const seen = new SeenStore();
  const bot = new TelegramBot(workspaces, starter);

  const controller = new AbortController();
  process.on('SIGINT', () => controller.abort());
  process.on('SIGTERM', () => controller.abort());

  // eslint-disable-next-line no-console
  console.log(
    `Project starting · token=${maskToken(config.telegramBotToken)} · starter=${starter.list({ watchOnly: true }).length} · desks=${workspaces.list().length}`
  );

  if (options.botOnly) {
    await bot.runCommandLoop(controller.signal);
    return;
  }

  const refreshWatcher = () => {
    const list = workspaces.list();
    for (const ws of list) {
      for (const wallet of ws.wallets) {
        starter.upsert(wallet);
      }
    }
    return {
      addresses: collectWatchAddresses(starter, list),
      workspaces: list
    };
  };

  const { addresses } = refreshWatcher();
  const watcher = new SmartMoneyWatcher(starter, seen, {
    demo: options.demo === true || config.mode === 'demo',
    deliverTelegram: false,
    watchAddresses: addresses,
    onAlert: async (alert) => {
      const list = workspaces.list();
      const chats = chatsForAlert(alert, starter, list);
      const sent = await deliverAlertToChats(alert, chats);
      // eslint-disable-next-line no-console
      console.log(`[deliver] alert=${alert.id} chats=${sent}/${chats.length}`);
    }
  });

  const pollLoop = (async () => {
    while (!controller.signal.aborted) {
      const snap = refreshWatcher();
      watcher.setWatchAddresses(snap.addresses);
      try {
        const fresh = await watcher.pollOnce();
        // eslint-disable-next-line no-console
        console.log(
          `[poll] ${new Date().toISOString()} · watching=${snap.addresses.length} · new=${fresh.length}`
        );
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[poll]', error);
      }
      await new Promise((r) => setTimeout(r, config.pollIntervalMs));
    }
  })();

  // Keep BOTH loops alive (race would stop commands if poller exited)
  await Promise.all([bot.runCommandLoop(controller.signal), pollLoop]);
}
