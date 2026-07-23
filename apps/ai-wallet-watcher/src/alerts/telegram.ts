import { config } from '../config';
import { formatAlertText } from './formatter';
import type { WatchAlert } from '../types';

export async function sendTelegramAlert(alert: WatchAlert): Promise<boolean> {
  if (!config.telegramBotToken || !config.telegramChatId) {
    return false;
  }

  const url = `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.telegramChatId,
      text: formatAlertText(alert),
      disable_web_page_preview: true
    })
  });

  return response.ok;
}
