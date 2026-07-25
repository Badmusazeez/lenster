import { config } from '../config';

const BASE = () => `https://api.telegram.org/bot${config.telegramBotToken}`;

async function telegramApi<T>(
  method: string,
  body?: Record<string, unknown>
): Promise<T> {
  if (!config.telegramBotToken) {
    throw new Error('TELEGRAM_BOT_TOKEN is missing. Put it in apps/ai-wallet-watcher/.env');
  }
  const response = await fetch(`${BASE()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const payload = (await response.json()) as {
    ok: boolean;
    description?: string;
    result?: T;
  };
  if (!response.ok || !payload.ok) {
    throw new Error(payload.description || `Telegram ${method} HTTP ${response.status}`);
  }
  return payload.result as T;
}

export async function telegramSend(chatId: string | number, text: string): Promise<boolean> {
  try {
    await telegramApi('sendMessage', {
      chat_id: chatId,
      text: text.slice(0, 3900),
      disable_web_page_preview: true
    });
    return true;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[telegram send]', error instanceof Error ? error.message : error);
    return false;
  }
}

export async function telegramDeleteWebhook(): Promise<void> {
  await telegramApi('deleteWebhook', { drop_pending_updates: false });
}

export async function telegramSetCommands(): Promise<void> {
  await telegramApi('setMyCommands', {
    commands: [
      { command: 'start', description: 'Create your desk workspace' },
      { command: 'help', description: 'Show commands' },
      { command: 'list', description: 'Show your watched wallets' },
      { command: 'liststarter', description: 'Show starter pack wallets' },
      { command: 'chains', description: 'Show enabled blockchains' },
      { command: 'add', description: 'Add wallet: /add 0x... vc verified Label' },
      { command: 'addstarter', description: 'Operator: add to global starter pack' },
      { command: 'remove', description: 'Remove a custom wallet' },
      { command: 'plans', description: 'Pricing Scout/Desk/Fund' },
      { command: 'status', description: 'Plan limits and counts' },
      { command: 'starter', description: 'Toggle starter pack on/off' }
    ]
  });
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number; title?: string; username?: string; first_name?: string };
    from?: { username?: string; first_name?: string };
  };
}

export async function telegramGetUpdates(offset?: number): Promise<TelegramUpdate[]> {
  if (!config.telegramBotToken) {
    return [];
  }
  const url = new URL(`${BASE()}/getUpdates`);
  url.searchParams.set('timeout', '25');
  url.searchParams.set('allowed_updates', JSON.stringify(['message']));
  if (offset != null) {
    url.searchParams.set('offset', String(offset));
  }
  const response = await fetch(url);
  const payload = (await response.json()) as {
    ok: boolean;
    description?: string;
    result?: TelegramUpdate[];
  };
  if (!response.ok || !payload.ok) {
    throw new Error(payload.description || `Telegram getUpdates HTTP ${response.status}`);
  }
  return payload.result || [];
}

export function maskToken(token: string): string {
  if (!token || token.length < 10) {
    return '(missing)';
  }
  return `${token.slice(0, 6)}...${token.slice(-4)}`;
}
