import { DISCLAIMER, SUBSCRIPTION_PLANS, getPlan } from '../billing/plans';
import { getEnabledChains } from '../chain/ethereum';
import { config } from '../config';
import type { WalletRegistry } from '../registry/wallets';
import { CATEGORY_ALIASES, WorkspaceStore } from '../workspaces/store';
import {
  maskToken,
  telegramDeleteWebhook,
  telegramGetUpdates,
  telegramSend,
  telegramSetCommands
} from './api';

function helpText(): string {
  return [
    'AI Wallet Watcher v0.3',
    DISCLAIMER,
    '',
    'Testing: keep starter pack ON (/starter on).',
    'Verified wallets: add with confidence flag, or use /addstarter (operators).',
    '',
    'Commands:',
    '/start — create your desk workspace',
    '/help — this message',
    '/plans — Scout $30 / Desk $99 / Fund $200',
    '/plan scout|desk|fund — set your plan',
    '/starter on|off — include curated starter pack (for testing)',
    '/liststarter — show the 8 starter wallets',
    '/add <address> <category> [verified|probable|unverified] <label...>',
    '   categories: vc | mm | foundation | whale | vesting',
    '   example: /add 0xabc... vc verified Paradigm ops',
    '/addstarter <address> <category> verified <label...>',
    '   (operators only) adds to global starter pack for everyone',
    '/list — show your wallets (+ starter status)',
    '/chains — which blockchains are watched',
    '/remove <address> — remove a custom wallet',
    '/status — plan limits and counts',
    '',
    'EVM chains supported: ethereum, base, arbitrum, optimism, polygon, bsc, robinhood',
    'Solana / Bitcoin / Tron are not in this MVP yet.',
    '',
    'Alerts explain likely why money moved — not buy/sell calls.'
  ].join('\n');
}

function parseAddArgs(parts: string[]): {
  ok: true;
  address: string;
  categoryKey: string;
  confidence: 'verified' | 'probable' | 'unverified';
  label: string;
} | { ok: false; error: string } {
  // /add <address> <category> [confidence] <label...>
  if (parts.length < 4) {
    return {
      ok: false,
      error:
        'Usage: /add <address> <category> [verified|probable|unverified] <label...>\nExample: /add 0xabc... vc verified Paradigm ops'
    };
  }
  const address = parts[1];
  const categoryKey = parts[2].toLowerCase();
  const maybeConfidence = parts[3]?.toLowerCase();
  const confidences = ['verified', 'probable', 'unverified'] as const;
  if (confidences.includes(maybeConfidence as (typeof confidences)[number])) {
    const label = parts.slice(4).join(' ');
    if (!label) {
      return { ok: false, error: 'Missing label after confidence. Example: /add 0x.. vc verified My Fund' };
    }
    return {
      ok: true,
      address,
      categoryKey,
      confidence: maybeConfidence as 'verified' | 'probable' | 'unverified',
      label
    };
  }
  return {
    ok: true,
    address,
    categoryKey,
    confidence: 'unverified',
    label: parts.slice(3).join(' ')
  };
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

    if (command === '/chains') {
      const chains = getEnabledChains();
      return [
        'Enabled chains (EVM):',
        ...chains.map((c) => `• ${c.name} (${c.key}) · chainId ${c.chainId}`),
        '',
        `Config: ENABLED_CHAINS=${config.enabledChains}`,
        '',
        'Same 0x address is watched on every enabled EVM chain.',
        'Not yet: Solana, Bitcoin, Tron, Cosmos, etc.'
      ].join('\n');
    }

    if (command === '/liststarter' || command === '/starterlist' || command === '/starters') {
      const lines = ['Starter pack (testing feed):'];
      for (const w of this.starter.list({ watchOnly: true })) {
        lines.push(
          `• [${w.category}] ${w.label} (${w.labelConfidence})\n  ${w.address}`
        );
      }
      lines.push('', 'Add your own verified wallet: /add 0x... vc verified My Fund');
      lines.push('Operators can grow the pack: /addstarter 0x... mm verified Wintermute 2');
      return lines.join('\n');
    }

    if (command === '/add') {
      const parsed = parseAddArgs(parts);
      if (!parsed.ok) {
        return parsed.error;
      }
      const category = CATEGORY_ALIASES[parsed.categoryKey];
      if (!category) {
        return `Unknown category "${parsed.categoryKey}". Use: vc, mm, foundation, whale, vesting`;
      }
      const result = this.workspaces.addWallet(chatId, {
        address: parsed.address,
        category,
        label: parsed.label,
        labelConfidence: parsed.confidence
      });
      if (!result.ok) {
        return result.error;
      }
      return [
        'Added to YOUR watchlist (personal testing / desk list):',
        `${result.wallet.label} (${result.wallet.category})`,
        result.wallet.address,
        `Confidence: ${result.wallet.labelConfidence}`,
        `Custom wallets: ${result.workspace.wallets.length}/${getPlan(result.workspace.planId).maxWatchedWallets}`,
        '',
        'Starter pack is still watched separately if /starter on.'
      ].join('\n');
    }

    if (command === '/addstarter') {
      if (!config.operatorChatIds.includes(chatId) && config.operatorChatIds.length > 0) {
        return 'Only operators can edit the global starter pack. Set OPERATOR_CHAT_IDS in .env to your Telegram chat id (see /status).';
      }
      if (config.operatorChatIds.length === 0) {
        // Allow first-time setup: any user can addstarter until OPERATOR_CHAT_IDS is set,
        // but warn them.
      }
      const parsed = parseAddArgs(['/add', ...parts.slice(1)]);
      if (!parsed.ok) {
        return parsed.error.replace('/add', '/addstarter');
      }
      const category = CATEGORY_ALIASES[parsed.categoryKey];
      if (!category) {
        return `Unknown category "${parsed.categoryKey}". Use: vc, mm, foundation, whale, vesting`;
      }
      if (parsed.confidence === 'unverified') {
        return 'Starter pack should use verified or probable. Example:\n/addstarter 0x... mm verified Wintermute inventory';
      }
      const existing = this.starter.get(parsed.address);
      const wallet = this.starter.upsert({
        address: parsed.address,
        label: parsed.label,
        category,
        tags: [category, 'starter', parsed.confidence],
        notes: 'Added to starter pack via Telegram operator command',
        watch: true,
        pack: 'starter',
        labelConfidence: parsed.confidence,
        evidence: {
          source: 'operator-telegram',
          lastVerifiedAt: new Date().toISOString().slice(0, 10),
          notes: existing?.evidence?.notes || 'Operator-verified starter label'
        },
        entityId: existing?.entityId,
        counterpartyRole: existing?.counterpartyRole
      });
      this.starter.save();
      return [
        'Added to GLOBAL starter pack (everyone with /starter on will watch this):',
        `${wallet.label} (${wallet.category}) · ${wallet.labelConfidence}`,
        wallet.address,
        config.operatorChatIds.length === 0
          ? 'Tip: set OPERATOR_CHAT_IDS=<your chat id> in .env so only you can run /addstarter.'
          : 'Operator access OK.'
      ].join('\n');
    }

    if (command === '/list') {
      const ws = this.workspaces.get(chatId) || this.workspaces.start(chatId, displayName);
      const starterWallets = this.starter.list({ watchOnly: true });
      const lines = [
        `Desk: ${ws.name}`,
        `Plan: ${getPlan(ws.planId).name}`,
        `Starter pack: ${ws.includeStarterPack ? `ON (${starterWallets.length} testing wallets)` : 'OFF'}`,
        ''
      ];
      if (ws.includeStarterPack) {
        lines.push('Starter wallets:');
        for (const w of starterWallets) {
          lines.push(`• [${w.category}] ${w.label} (${w.labelConfidence})`);
          lines.push(`  ${w.address}`);
        }
        lines.push('');
      }
      lines.push(`Your wallets (${ws.wallets.length}):`);
      if (!ws.wallets.length) {
        lines.push('(none yet)');
        lines.push('Add verified: /add 0x... vc verified My Fund');
      } else {
        for (const w of ws.wallets) {
          lines.push(
            `• [${w.category}] ${w.label} (${w.labelConfidence}) — ${w.address}`
          );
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
        `Your Telegram chat id: ${chatId}`,
        `(put this in .env as OPERATOR_CHAT_IDS=${chatId} to lock /addstarter)`,
        `Chains: ${getEnabledChains()
          .map((c) => c.key)
          .join(', ')}`,
        `Watching ~${starter + ws.wallets.length} wallets`,
        `Starter: ${starter} | Yours: ${ws.wallets.length}/${plan.maxWatchedWallets}`,
        `Plan: ${plan.name} $${plan.priceUsdPerMonth}/mo`,
        DISCLAIMER
      ].join('\n');
    }

    return 'Unknown command. Try /help\nUseful: /list  /liststarter  /add  /status';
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
