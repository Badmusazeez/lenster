import { config } from './config';
import { WalletRegistry } from './registry/wallets';
import { SeenStore } from './store/seen';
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
export async function runProject(options: { demo?: boolean } = {}): Promise<void> {
  const starter = WalletRegistry.fromFile();
  // Mark curated corpus as starter pack
  for (const wallet of starter.list()) {
    if (!wallet.pack) {
      wallet.pack = 'starter';
    }
  }

  const workspaces = new WorkspaceStore();
  const seen = new SeenStore();
  const bot = new TelegramBot(workspaces, starter);

  const refreshWatcher = () => {
    const list = workspaces.list();
    // Merge buyer wallets into registry so AI can resolve labels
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

  const controller = new AbortController();
  process.on('SIGINT', () => controller.abort());
  process.on('SIGTERM', () => controller.abort());

  // eslint-disable-next-line no-console
  console.log(
    `Project running · demo=${options.demo === true || config.mode === 'demo'} · starter=${starter.list({ watchOnly: true }).length} · desks=${workspaces.list().length}`
  );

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
      if (options.demo === true || config.mode === 'demo') {
        // In demo, still keep the command bot alive unless no token
        if (!config.telegramBotToken) {
          break;
        }
      }
      await new Promise((r) => setTimeout(r, config.pollIntervalMs));
    }
  })();

  if (config.telegramBotToken) {
    await Promise.race([bot.runCommandLoop(controller.signal), pollLoop]);
  } else {
    // eslint-disable-next-line no-console
    console.log('No TELEGRAM_BOT_TOKEN — running poller only. Set token for /add buyer commands.');
    await pollLoop;
  }
}
