import path from 'path';
import dotenv from 'dotenv';
import type { LabelConfidence, PlanId } from './types';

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
  /** Prefer confirmed blocks to reduce reorg noise. */
  minConfirmations: num('MIN_CONFIRMATIONS', 2),
  /** Stale-data watchdog: mark unhealthy if no successful poll within this window. */
  stalePollMs: num('STALE_POLL_MS', 5 * 60_000),
  /** Suppress alerts when watched-wallet label confidence is below this (fund plan default). */
  minLabelConfidence: (process.env.MIN_LABEL_CONFIDENCE || 'unverified') as LabelConfidence,
  /** Downgrade (don't fully suppress) when confidence is only probable and plan filters are on. */
  suppressUnverified: process.env.SUPPRESS_UNVERIFIED === '1',
  planId: (process.env.PLAN_ID || 'desk') as PlanId,
  /** Comma-separated EVM chains: ethereum,base,arbitrum,optimism,polygon,bsc */
  enabledChains:
    process.env.ENABLED_CHAINS ||
    'ethereum,base,arbitrum,optimism,polygon,bsc,robinhood',
  ethRpcUrl: process.env.ETH_RPC_URL || 'https://eth.llamarpc.com',
  etherscanApiKey: process.env.ETHERSCAN_API_KEY || '',
  etherscanBaseUrl: process.env.ETHERSCAN_BASE_URL || 'https://api.etherscan.io/api',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  /** Comma-separated Telegram chat IDs allowed to edit the global starter pack. */
  operatorChatIds: (process.env.OPERATOR_CHAT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  port: num('PORT', 8787),
  host: process.env.HOST || '0.0.0.0',
  walletsPath:
    process.env.WALLETS_PATH || path.resolve(__dirname, '../data/wallets.json'),
  entitiesPath:
    process.env.ENTITIES_PATH || path.resolve(__dirname, '../data/entities.json'),
  statePath: process.env.STATE_PATH || path.resolve(__dirname, '../data/state.json'),
  overridesPath:
    process.env.OVERRIDES_PATH || path.resolve(__dirname, '../data/overrides.json'),
  feedbackPath:
    process.env.FEEDBACK_PATH || path.resolve(__dirname, '../data/feedback.json'),
  workspacesDir:
    process.env.WORKSPACES_DIR || path.resolve(__dirname, '../data/workspaces')
};
