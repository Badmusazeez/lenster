export const PILOT_SCRIPT = {
  title: '14-day Telegram pilot → first 3 paying subscribers',
  idealDesignPartners: [
    '1 solo/pro trader (Scout $30)',
    '1 small alpha group lead (Desk $99)',
    '1 fund/prop desk analyst (Fund $200)'
  ],
  day0Offer: [
    'Read-only Telegram feed for their watchlist categories (VC, MM, foundation, whale, vesting).',
    'No auto-trading. No custody. Intelligence only.',
    'Success metric: which alerts were useful vs noise.'
  ],
  outreachScript: `Hey — building AI Wallet Watcher for desks/groups.

It explains likely why a labeled smart-money wallet moved funds (VC/MM/treasury/whale/vesting) and estimates probable market impact with confidence + caveats.

Not signals. Not copy trading.

Can I put a 14-day Telegram pilot on your chat?
You tell me which alerts were useful vs noise; if it earns a seat, Scout is $30, Desk $99, Fund $200.`,
  weeklyCheckIn: [
    'Which 3 alerts were most useful?',
    'Which were noise (bad label / operational CEX flow)?',
    'Any wallets to add/remove?',
    'Would you pay $30 / $99 / $200 to keep this?'
  ],
  day14Close: [
    'Summarize useful vs noise rate.',
    'Offer the matching plan (Scout/Desk/Fund).',
    'If they hesitate: keep Telegram-only Desk for one more week at pilot price, then full rate.'
  ],
  successMetrics: [
    'Alert precision (useful vs noise) from user feedback',
    'Pilot → paid conversion',
    'Churn drivers tied to false positives (track in /feedback)'
  ]
} as const;
