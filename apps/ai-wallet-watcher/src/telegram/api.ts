import { config } from '../config';

const BASE = () => `https://api.telegram.org/bot${config.telegramBotToken}`;

export async function telegramSend(chatId: string | number, text: string): Promise<boolean> {
  if (!config.telegramBotToken) {
    return false;
  }
  const response = await fetch(`${BASE()}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: text.slice(0, 3900),
      disable_web_page_preview: true
    })
  });
  return response.ok;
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
  if (offset != null) {
    url.searchParams.set('offset', String(offset));
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Telegram getUpdates HTTP ${response.status}`);
  }
  const payload = (await response.json()) as { ok: boolean; result: TelegramUpdate[] };
  return payload.result || [];
}
