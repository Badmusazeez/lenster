import { formatAlertText } from '../alerts/formatter';
import { config } from '../config';
import type { WalletRegistry } from '../registry/wallets';
import type { LabeledWallet, WatchAlert, Workspace } from '../types';
import { WorkspaceStore } from '../workspaces/store';
import { telegramSend } from './api';

/** Build the combined address set to poll: starter pack ∪ all buyer wallets. */
export function collectWatchAddresses(
  starter: WalletRegistry,
  workspaces: Workspace[]
): string[] {
  const set = new Set<string>();
  const anyWantsStarter = workspaces.some((w) => w.includeStarterPack) || workspaces.length === 0;
  if (anyWantsStarter) {
    for (const w of starter.list({ watchOnly: true })) {
      set.add(w.address);
    }
  }
  for (const ws of workspaces) {
    for (const w of ws.wallets) {
      if (w.watch) {
        set.add(w.address);
      }
    }
  }
  return [...set];
}

/** Resolve wallet metadata preferring buyer label, then starter pack. */
export function resolveWalletMeta(
  address: string,
  starter: WalletRegistry,
  workspaces: Workspace[]
): LabeledWallet | null {
  for (const ws of workspaces) {
    const hit = ws.wallets.find((w) => w.address === address.toLowerCase());
    if (hit) {
      return hit;
    }
  }
  return starter.get(address);
}

/** Which chats should receive this alert? */
export function chatsForAlert(
  alert: WatchAlert,
  starter: WalletRegistry,
  workspaces: Workspace[]
): string[] {
  const addr = alert.watchedWallet.address.toLowerCase();
  const chats: string[] = [];

  for (const ws of workspaces) {
    const inUserList = ws.wallets.some((w) => w.address === addr);
    const inStarter =
      ws.includeStarterPack && Boolean(starter.get(addr)?.watch);
    if (inUserList || inStarter) {
      chats.push(ws.chatId);
    }
  }

  // Fallback for solo operator with env TELEGRAM_CHAT_ID and no workspaces yet
  if (!chats.length && config.telegramChatId) {
    chats.push(config.telegramChatId);
  }
  return [...new Set(chats)];
}

export async function deliverAlertToChats(
  alert: WatchAlert,
  chatIds: string[]
): Promise<number> {
  const text = formatAlertText(alert);
  let sent = 0;
  for (const chatId of chatIds) {
    if (await telegramSend(chatId, text)) {
      sent += 1;
    }
  }
  return sent;
}

export function mergeRegistryForPoll(
  starter: WalletRegistry,
  workspaces: WorkspaceStore
): { addresses: string[]; workspaces: Workspace[] } {
  const list = workspaces.list();
  return {
    addresses: collectWatchAddresses(starter, list),
    workspaces: list
  };
}
