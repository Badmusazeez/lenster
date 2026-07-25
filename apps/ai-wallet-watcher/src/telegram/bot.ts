import { DISCLAIMER, SUBSCRIPTION_PLANS, getPlan } from '../billing/plans';
import type { WalletRegistry } from '../registry/wallets';
import { CATEGORY_ALIASES, WorkspaceStore } from '../workspaces/store';
import {
  maskToken,
  telegramDeleteWebhook,
  telegramGetUpdates,
  telegramSend,
  telegramSetCommands
} from './api';
import { config } from '../config';

function helpText(): string {
  return [
    'AI Wallet Watcher',
    DISCLAIMER,
    '',
    'You add the wallets you care about. We also offer a starter pack of known smart-money wallets.',
    '',
    'Commands:',
    '/start — create your desk workspace',
    '/help — this message',
    '/plans — Scout $30 / Desk $99 / Fund $200',
    '/plan scout|desk|fund — set your plan',
    '/starter on|off — include curated starter pack',
    '/add <address> <category> <label...>',
    '   categories: vc | mm | foundation | whale | vesting',
    '   example: /add 0xabc... vc Paradigm ops',
    '/list — show your wallets (+ starter status)',
    '/remove <address> — remove a custom wallet',
    '/status — plan limits and counts',
    '',
    'Alerts explain likely why money moved — not buy/sell calls.'
  ].join('\n');
}

function plansText(): string {
  return SUBSCRIPTION_PLANS.map(
    (p) =>
      `${p.name} — $${p.priceUsdPerMonth}/mo\nFor: ${p.buyer}\nCustom wallets: ${p.maxWatchedWallets}\n• ${p.features.join('\n• ')}`
  ).join('\n\n');
}

export class TelegramBot {
  private offset: number | undefined;

  constructor(
    private workspaces: WorkspaceStore,
    private starter: WalletRegistry
  ) {}

  async handleText(chatId: string, text: string, displayName: string): Promise<string> {
    const parts = text.trim().split(/\s+/);
    const command = (parts[0] || '').split('@')[0].toLowerCase();

    if (command === '/start') {
      const ws = this.workspaces.start(chatId, displayName);
      return [
        `Welcome ${displayName}. Your desk is ready.`,
        `Plan: ${getPlan(ws.planId).name} ($${getPlan(ws.planId).priceUsdPerMonth}/mo)`,
        `Starter pack: ${ws.includeStarterPack ? 'ON' : 'OFF'} (${this.starter.list({ watchOnly: true }).length} wallets)`,
        `Your custom wallets: ${ws.wallets.length}`,
        '',
        'Next: /add 0x... vc My fund wallet',
        'Or /list to see what you are watching.',
        '',
        DISCLAIMER
      ].join('\n');
    }

    if (command === '/help') {
      return helpText();
    }

    if (command === '/plans') {
      return plansText() + '\n\nSet plan with /plan scout|desk|fund';
    }

    if (command === '/plan') {
      const id = (parts[1] || '').toLowerCase();
      if (!['scout', 'desk', 'fund'].includes(id)) {
        return 'Usage: /plan scout|desk|fund';
      }
      const ws = this.workspaces.setPlan(chatId, id as 'scout' | 'desk' | 'fund');
      const plan = getPlan(ws!.planId);
      return `Plan set to ${plan.name} ($${plan.priceUsdPerMonth}/mo). Custom wallet limit: ${plan.maxWatchedWallets}.`;
    }

    if (command === '/starter') {
      const flag = (parts[1] || '').toLowerCase();
      if (flag !== 'on' && flag !== 'off') {
        return 'Usage: /starter on|off';
      }
      const ws = this.workspaces.setStarterPack(chatId, flag === 'on');
      return `Starter pack ${ws.includeStarterPack ? 'enabled' : 'disabled'}.`;
    }

    if (command === '/add') {
      if (parts.length < 4) {
        return 'Usage: /add <address> <category> <label...>\nExample: /add 0xabc... vesting Project X unlock';
      }
      const address = parts[1];
      const categoryKey = parts[2].toLowerCase();
      const category = CATEGORY_ALIASES[categoryKey];
      if (!category) {
        return `Unknown category "${parts[2]}". Use: vc, mm, foundation, whale, vesting`;
      }
      const label = parts.slice(3).join(' ');
      const result = this.workspaces.addWallet(chatId, { address, category, label });
      if (!result.ok) {
        return result.error;
      }
      return [
        'Added to your watchlist:',
        `${result.wallet.label} (${result.wallet.category})`,
        result.wallet.address,
        `Custom wallets: ${result.workspace.wallets.length}/${getPlan(result.workspace.planId).maxWatchedWallets}`,
        'Label confidence: unverified (you added it — we will not overclaim).'
      ].join('\n');
    }

    if (command === '/list') {
      const ws = this.workspaces.get(chatId) || this.workspaces.start(chatId, displayName);
      const starterCount = this.starter.list({ watchOnly: true }).length;
      const lines = [
        `Desk: ${ws.name}`,
        `Plan: ${getPlan(ws.planId).name}`,
        `Starter pack: ${ws.includeStarterPack ? `ON (${starterCount})` : 'OFF'}`,
        `Your wallets (${ws.wallets.length}):`
      ];
      if (!ws.wallets.length) {
        lines.push('(none yet — /add 0x... vc My label)');
      } else {
        for (const w of ws.wallets) {
          lines.push(`• [${w.category}] ${w.label} — ${w.address}`);
        }
      }
      return lines.join('\n');
    }

    if (command === '/remove') {
      if (!parts[1]) {
        return 'Usage: /remove <address>';
      }
      const result = this.workspaces.removeWallet(chatId, parts[1]);
      if (!result.ok) {
        return result.error;
      }
      return `Removed. Custom wallets left: ${result.workspace.wallets.length}`;
    }

    if (command === '/status') {
      const ws = this.workspaces.get(chatId) || this.workspaces.start(chatId, displayName);
      const plan = getPlan(ws.planId);
      const starter = ws.includeStarterPack ? this.starter.list({ watchOnly: true }).length : 0;
      return [
        `Watching ~${starter + ws.wallets.length} wallets`,
        `Starter: ${starter} | Yours: ${ws.wallets.length}/${plan.maxWatchedWallets}`,
        `Plan: ${plan.name} $${plan.priceUsdPerMonth}/mo`,
        DISCLAIMER
      ].join('\n');
    }

    return 'Unknown command. Try /help';
  }

  async pollCommandsOnce(): Promise<number> {
    const updates = await telegramGetUpdates(this.offset);
    for (const update of updates) {
      this.offset = update.update_id + 1;
      const msg = update.message;
      if (!msg?.text || !msg.text.startsWith('/')) {
        continue;
      }
      const chatId = String(msg.chat.id);
      const name =
        msg.chat.title ||
        msg.from?.username ||
        msg.from?.first_name ||
        msg.chat.first_name ||
        'Desk';
      try {
        const reply = await this.handleText(chatId, msg.text, name);
        // eslint-disable-next-line no-console
        console.log(`[cmd] chat=${chatId} text=${msg.text}`);
        await telegramSend(chatId, reply);
      } catch (error) {
        await telegramSend(
          chatId,
          `Error: ${error instanceof Error ? error.message : 'unknown'}`
        );
      }
    }
    return updates.length;
  }

  async runCommandLoop(signal?: AbortSignal): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(`Telegram bot starting · token=${maskToken(config.telegramBotToken)}`);
    try {
      await telegramDeleteWebhook();
      await telegramSetCommands();
      // eslint-disable-next-line no-console
      console.log('Telegram webhook cleared · command menu registered');
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(
        '[telegram-bot] setup failed — check TELEGRAM_BOT_TOKEN in .env',
        error instanceof Error ? error.message : error
      );
      throw error;
    }

    // eslint-disable-next-line no-console
    console.log('Listening for /start /help /list /add ... (keep this process running)');
    while (!signal?.aborted) {
      try {
        await this.pollCommandsOnce();
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error(
          '[telegram-bot]',
          error instanceof Error ? error.message : error
        );
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }
}
