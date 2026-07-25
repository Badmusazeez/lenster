export const RISK_REGISTER = {
  dataQuality: {
    problems: [
      'Missing or delayed indexer data',
      'Wrong USD notionals / missing price oracle',
      'Spam or dust transfers',
      'Incomplete ERC-20 coverage',
      'Chain reorgs rewriting recent blocks'
    ],
    solutions: [
      'Dual ingestion (RPC + explorer API) with sources[] on every transfer/alert',
      'Configurable minimum notional filter (default $25k+)',
      'Stale-data watchdog on /health when polls lag',
      'Prefer confirmed blocks (MIN_CONFIRMATIONS)',
      'Mark priceConfidence low/missing and lower AI confidence',
      'Always store tx hash + explorer link for human verification'
    ]
  },
  walletLabeling: {
    problems: [
      'Mislabeled VC/MM wallets',
      'Recycled addresses',
      'Exchange hot-wallet churn',
      'Single EOA treated as whole entity',
      'Outdated third-party labels'
    ],
    solutions: [
      'labelConfidence: verified | probable | unverified',
      'Required evidence: source, lastVerifiedAt, notes',
      'Entity clusters (entities.json) over single-address dogma',
      'Human review queue at /labels/review',
      'Workspace overrides via POST /wallets/override',
      'Suppress or downgrade alerts below confidence threshold',
      'Weekly stale-label audit (soft deprecate + confidence decay)',
      'AI copy always uses likely / reportedly / labeled as — never certainty'
    ]
  },
  productLegal: {
    problems: [
      'Product mistaken for signals / advice',
      'Performance or guaranteed-alpha claims',
      'Custody or pooled-fund expectations'
    ],
    solutions: [
      'Hard non-goals: no copy trading, no signal groups, no memecoin sniping, no custody',
      'Disclaimer on every alert and pricing surface',
      'Market as research/ops tooling for traders, funds, alpha groups'
    ]
  }
} as const;

export const NON_GOALS = [
  'Copy trading / mirror wallets',
  'Paid signal groups or “guaranteed alpha”',
  'Memecoin sniping or launch bots',
  'Custody, deposits, or pooled funds',
  'Investment advice or trade instructions'
] as const;
