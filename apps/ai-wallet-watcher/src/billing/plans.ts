import type { PlanId, SubscriptionPlan } from '../types';

export const DISCLAIMER =
  'Market intelligence only — not trade signals, investment advice, custody, or copy-trading.';

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'scout',
    name: 'Scout',
    priceUsdPerMonth: 30,
    buyer: 'Solo / pro traders',
    maxWatchedWallets: 25,
    features: [
      'Personal smart-money watchlist',
      'Telegram alerts',
      'Heuristic + basic AI explanations',
      'Intent + impact score with caveats'
    ],
    telegramChats: 1,
    apiAccess: false,
    labelConfidenceFilter: false,
    priorityPolling: false,
    auditExport: false
  },
  {
    id: 'desk',
    name: 'Desk',
    priceUsdPerMonth: 99,
    buyer: 'Serious traders / small alpha groups',
    maxWatchedWallets: 150,
    features: [
      'Shared Telegram chat for the group',
      'Custom tags + category filters',
      'Higher poll rate',
      'Label confidence visible on every alert'
    ],
    telegramChats: 1,
    apiAccess: false,
    labelConfidenceFilter: true,
    priorityPolling: false,
    auditExport: false
  },
  {
    id: 'fund',
    name: 'Fund',
    priceUsdPerMonth: 200,
    buyer: 'Funds / prop desks / premium alpha groups',
    maxWatchedWallets: 500,
    features: [
      'Priority polling',
      'Suppress/downgrade low-confidence labels',
      'HTTP API access',
      'Alert audit export + feedback loop'
    ],
    telegramChats: 3,
    apiAccess: true,
    labelConfidenceFilter: true,
    priorityPolling: true,
    auditExport: true
  }
];

export function getPlan(id: PlanId): SubscriptionPlan {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === id);
  if (!plan) {
    throw new Error(`Unknown plan: ${id}`);
  }
  return plan;
}

/** Pricing page copy aimed at traders, funds, and alpha groups. */
export function pricingPageCopy(): string {
  return [
    'AI Wallet Watcher — Explain smart-money flow before the narrative forms.',
    '',
    'Built for traders, funds, and alpha groups who need context — not buy/sell calls.',
    '',
    'Scout — $30/mo',
    'For solo traders who want a personal VC / MM / unlock watchlist on Telegram.',
    '25 wallets · heuristic + basic AI · personal alerts',
    '',
    'Desk — $99/mo',
    'For serious traders and small alpha groups sharing one research feed.',
    '150 wallets · custom tags · shared chat · label confidence on every alert',
    '',
    'Fund — $200/mo',
    'For funds, prop desks, and premium groups that need API + auditability.',
    '500 wallets · priority polling · confidence filters · API · audit export',
    '',
    DISCLAIMER
  ].join('\n');
}
