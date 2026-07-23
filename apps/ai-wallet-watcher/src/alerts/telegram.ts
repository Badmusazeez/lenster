import { formatAlertText } from './formatter';
import { telegramSend } from '../telegram/api';
import { config } from '../config';
import type { WatchAlert } from '../types';

export async function sendTelegramAlert(
  alert: WatchAlert,
  chatId = config.telegramChatId
): Promise<boolean> {
  if (!config.telegramBotToken || !chatId) {
    return false;
  }
  return telegramSend(chatId, formatAlertText(alert));
}
