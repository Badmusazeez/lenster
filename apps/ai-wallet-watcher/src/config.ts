import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export const config = {
  mode: (process.env.WATCHER_MODE || 'live') as 'live' | 'demo',
  pollIntervalMs: num('POLL_INTERVAL_MS', 45_000),
  minUsdAlert: num('MIN_USD_ALERT', 25_000),
  chainId: num('CHAIN_ID', 1),
  ethRpcUrl: process.env.ETH_RPC_URL || 'https://eth.llamarpc.com',
  etherscanApiKey: process.env.ETHERSCAN_API_KEY || '',
  etherscanBaseUrl: process.env.ETHERSCAN_BASE_URL || 'https://api.etherscan.io/api',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  port: num('PORT', 8787),
  host: process.env.HOST || '0.0.0.0',
  walletsPath:
    process.env.WALLETS_PATH ||
    path.resolve(__dirname, '../data/wallets.json'),
  statePath:
    process.env.STATE_PATH || path.resolve(__dirname, '../data/state.json')
};
