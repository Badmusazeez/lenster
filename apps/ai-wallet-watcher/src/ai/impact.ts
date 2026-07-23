import type {
  AiExplanation,
  ImpactEstimate,
  LabeledWallet,
  MoveIntent,
  TransferEvent
} from '../types';

function usd(transfer: TransferEvent): number {
  return transfer.amountUsd ?? 0;
}

function classifyIntent(
  watched: LabeledWallet,
  counterparty: LabeledWallet | null,
  transfer: TransferEvent
): MoveIntent {
  const counterTags = new Set(counterparty?.tags || []);
  const watchedLeaving = transfer.from === watched.address;

  if (watched.category === 'team_vesting' && watchedLeaving) {
    return 'vesting_unlock';
  }
  if (watched.category === 'foundation' && watchedLeaving) {
    if (counterTags.has('dex') || counterTags.has('router') || counterTags.has('aggregator')) {
      return 'treasury_diversify';
    }
    return 'treasury_diversify';
  }
  if (counterTags.has('cex') || (counterparty?.category === 'whale' && counterTags.has('exchange'))) {
    return watchedLeaving ? 'cex_deposit' : 'cex_withdrawal';
  }
  if (counterTags.has('dex') || counterTags.has('router') || counterTags.has('aggregator')) {
    return 'dex_swap';
  }
  if (watched.category === 'market_maker') {
    return counterTags.has('dex') || counterTags.has('aggregator') ? 'dex_swap' : 'otc_or_internal';
  }
  if (transfer.tokenSymbol === 'WETH' || transfer.tokenAddress !== 'native') {
    if (counterTags.has('bridge')) {
      return 'bridge_or_wrap';
    }
  }
  return 'unknown';
}

function baseImpact(
  watched: LabeledWallet,
  intent: MoveIntent,
  transfer: TransferEvent
): ImpactEstimate {
  const notional = usd(transfer);
  let score = Math.min(100, Math.log10(Math.max(notional, 1)) * 18);
  let directionBias: ImpactEstimate['directionBias'] = 'neutral';
  let horizon: ImpactEstimate['horizon'] = 'hours';
  const likelyEffects: string[] = [];

  switch (intent) {
    case 'cex_deposit':
      directionBias = 'bearish';
      horizon = 'hours';
      score += watched.category === 'vc' || watched.category === 'whale' ? 12 : 6;
      likelyEffects.push('Possible sell pressure if coins hit spot/perp inventory');
      likelyEffects.push('Short-term volatility around venue books');
      break;
    case 'cex_withdrawal':
      directionBias = 'bullish';
      horizon = 'hours';
      score += 8;
      likelyEffects.push('Coins leaving exchange may reduce immediate sell inventory');
      break;
    case 'dex_swap':
      directionBias = 'mixed';
      horizon = 'minutes';
      score += watched.category === 'market_maker' ? 4 : 10;
      likelyEffects.push('Immediate pool impact / slippage footprint');
      break;
    case 'vesting_unlock':
      directionBias = 'bearish';
      horizon = 'days';
      score += 15;
      likelyEffects.push('Unlock overhang narrative; watch for staged distribution');
      break;
    case 'treasury_diversify':
      directionBias = 'neutral';
      horizon = 'days';
      score += 5;
      likelyEffects.push('Foundation ops / grants / runway management more than directional bet');
      break;
    case 'otc_or_internal':
      directionBias = 'neutral';
      horizon = 'hours';
      score += watched.category === 'market_maker' ? 3 : 7;
      likelyEffects.push('May be inventory rebalance, not a public directional signal');
      break;
    default:
      likelyEffects.push('Insufficient counterparty context for a strong directional read');
  }

  if (watched.category === 'market_maker') {
    likelyEffects.push('MM flow is often inventory/hedge driven — fade retail overreaction');
  }
  if (watched.category === 'vc') {
    likelyEffects.push('VC moves can front-run narrative or mark secondary distribution');
  }

  const confidence =
    intent === 'unknown' ? 0.35 : counterpartyConfidence(watched, intent, notional);

  return {
    score: Math.max(1, Math.min(100, Math.round(score))),
    horizon,
    directionBias,
    confidence: Number(confidence.toFixed(2)),
    likelyEffects
  };
}

function counterpartyConfidence(
  watched: LabeledWallet,
  intent: MoveIntent,
  notional: number
): number {
  let c = 0.55;
  if (intent !== 'unknown') {
    c += 0.15;
  }
  if (notional >= 1_000_000) {
    c += 0.1;
  }
  if (['vc', 'team_vesting', 'foundation'].includes(watched.category)) {
    c += 0.05;
  }
  return Math.min(0.92, c);
}

function heuristicWhy(
  watched: LabeledWallet,
  counterparty: LabeledWallet | null,
  transfer: TransferEvent,
  intent: MoveIntent
): { summary: string; whyMoved: string; caveats: string[] } {
  const side = transfer.from === watched.address ? 'sent' : 'received';
  const notional =
    transfer.amountUsd != null
      ? `~$${Math.round(transfer.amountUsd).toLocaleString()}`
      : `${transfer.amount} ${transfer.tokenSymbol}`;
  const counterAddress = transfer.to === watched.address ? transfer.from : transfer.to;
  const counterLabel = counterparty?.label || shorten(counterAddress);

  const summary = `${watched.label} (${watched.category}) ${side} ${transfer.amount.toLocaleString()} ${transfer.tokenSymbol} (${notional}) ${side === 'sent' ? 'to' : 'from'} ${counterLabel}.`;

  const whyByIntent: Record<MoveIntent, string> = {
    cex_deposit: `${watched.label} moved funds toward an exchange-linked wallet. That often precedes inventory sell pressure, though it can also be OTC settlement or custody reshuffle.`,
    cex_withdrawal: `${watched.label} pulled funds away from exchange inventory. That can reduce immediate sellable float, but may also be cold storage or venue migration.`,
    dex_swap: `Counterparty looks like a DEX/router/aggregator, so this is likely a swap, LP action, or routed trade rather than a simple transfer.`,
    otc_or_internal: `Flow looks like MM/OTC or internal inventory movement. Directional market impact is usually lower than retail headlines imply.`,
    treasury_diversify: `Foundation/treasury-style wallet moved capital — commonly grants, runway management, or diversification rather than a short-term trade.`,
    vesting_unlock: `Vesting/team-linked wallet distributed tokens. Markets often price unlock overhang over hours to days, especially if size is large vs float.`,
    bridge_or_wrap: `Token/path suggests wrapping or bridging. Impact is more about venue migration than spot conviction.`,
    unknown: `Labeled smart-money wallet moved funds, but counterparty context is thin. Treat as a watch item until more hops confirm intent.`
  };

  return {
    summary,
    whyMoved: whyByIntent[intent],
    caveats: [
      'Labels can be wrong or outdated — verify before trading.',
      'Not investment advice; impact scores are heuristic.',
      'Single transfers rarely equal full strategy.'
    ]
  };
}

function shorten(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function explainHeuristically(
  transfer: TransferEvent,
  watched: LabeledWallet,
  counterparty: LabeledWallet | null
): AiExplanation {
  const intent = classifyIntent(watched, counterparty, transfer);
  const impact = baseImpact(watched, intent, transfer);
  const text = heuristicWhy(watched, counterparty, transfer, intent);
  return {
    ...text,
    intent,
    impact,
    model: 'heuristic-v1'
  };
}
