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

function counterpartyLooksLike(
  counterparty: LabeledWallet | null,
  roles: string[]
): boolean {
  if (!counterparty) {
    return false;
  }
  if (counterparty.counterpartyRole && roles.includes(counterparty.counterpartyRole)) {
    return true;
  }
  const tags = new Set(counterparty.tags || []);
  return roles.some((role) => tags.has(role));
}

export function classifyIntent(
  watched: LabeledWallet,
  counterparty: LabeledWallet | null,
  transfer: TransferEvent
): MoveIntent {
  const watchedLeaving = transfer.from === watched.address;

  if (watched.category === 'team_vesting' && watchedLeaving) {
    return 'vesting_unlock';
  }
  if (watched.category === 'foundation' && watchedLeaving) {
    return 'treasury_ops';
  }
  if (
    counterpartyLooksLike(counterparty, ['cex', 'exchange']) ||
    (counterparty?.category === 'whale' && counterpartyLooksLike(counterparty, ['cex', 'exchange']))
  ) {
    return watchedLeaving ? 'cex_deposit' : 'cex_withdrawal';
  }
  if (counterpartyLooksLike(counterparty, ['dex', 'router', 'aggregator'])) {
    return 'dex_swap';
  }
  if (watched.category === 'market_maker') {
    return counterpartyLooksLike(counterparty, ['dex', 'aggregator'])
      ? 'dex_swap'
      : 'otc_or_internal';
  }
  if (counterpartyLooksLike(counterparty, ['bridge'])) {
    return 'bridge_or_wrap';
  }
  return 'unknown';
}

function baseImpact(
  watched: LabeledWallet,
  intent: MoveIntent,
  transfer: TransferEvent
): ImpactEstimate {
  const notional = usd(transfer);
  let score = Math.min(92, Math.log10(Math.max(notional, 1)) * 16);
  let directionBias: ImpactEstimate['directionBias'] = 'neutral';
  let horizon: ImpactEstimate['horizon'] = 'hours';
  const likelyEffects: string[] = [];

  switch (intent) {
    case 'cex_deposit':
      directionBias = 'bearish';
      horizon = 'hours';
      score += watched.category === 'vc' || watched.category === 'whale' ? 10 : 5;
      likelyEffects.push('Possible sell pressure if coins enter spot/perp inventory');
      likelyEffects.push('Short-term volatility around venue books is plausible');
      break;
    case 'cex_withdrawal':
      directionBias = 'bullish';
      horizon = 'hours';
      score += 7;
      likelyEffects.push('Coins leaving exchange may reduce immediate sellable inventory');
      break;
    case 'dex_swap':
      directionBias = 'mixed';
      horizon = 'minutes';
      score += watched.category === 'market_maker' ? 3 : 8;
      likelyEffects.push('Immediate pool impact / slippage footprint is likely');
      break;
    case 'vesting_unlock':
      directionBias = 'bearish';
      horizon = 'days';
      score += 12;
      likelyEffects.push('Unlock overhang narrative may develop over hours to days');
      break;
    case 'treasury_ops':
      directionBias = 'neutral';
      horizon = 'days';
      score += 4;
      likelyEffects.push('Likely foundation ops / grants / runway — not necessarily a directional bet');
      break;
    case 'otc_or_internal':
      directionBias = 'neutral';
      horizon = 'hours';
      score += watched.category === 'market_maker' ? 2 : 6;
      likelyEffects.push('May be inventory rebalance rather than a public directional signal');
      break;
    default:
      likelyEffects.push('Insufficient counterparty context for a strong directional read');
  }

  if (watched.category === 'market_maker') {
    likelyEffects.push('MM flow is often inventory/hedge driven — fade retail overreaction');
  }
  if (watched.category === 'vc') {
    likelyEffects.push('VC moves can mark distribution or narrative positioning — treat as probabilistic');
  }

  let confidence =
    intent === 'unknown' ? 0.32 : counterpartyConfidence(watched, intent, notional);

  if (watched.labelConfidence === 'unverified') {
    confidence *= 0.7;
  } else if (watched.labelConfidence === 'probable') {
    confidence *= 0.88;
  }
  if (transfer.priceConfidence !== 'high') {
    confidence *= 0.85;
    likelyEffects.push('USD notional is approximate — price oracle confidence is limited');
  }

  return {
    score: Math.max(1, Math.min(100, Math.round(score))),
    horizon,
    directionBias,
    confidence: Number(Math.min(0.9, confidence).toFixed(2)),
    likelyEffects
  };
}

function counterpartyConfidence(
  watched: LabeledWallet,
  intent: MoveIntent,
  notional: number
): number {
  let c = 0.52;
  if (intent !== 'unknown') {
    c += 0.14;
  }
  if (notional >= 1_000_000) {
    c += 0.08;
  }
  if (['vc', 'team_vesting', 'foundation'].includes(watched.category)) {
    c += 0.04;
  }
  return Math.min(0.9, c);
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
  const counterLabel = counterparty
    ? `labeled as ${counterparty.label}`
    : shorten(counterAddress);

  const summary = `Reportedly ${watched.label} (${watched.category}, ${watched.labelConfidence}) ${side} ${transfer.amount.toLocaleString()} ${transfer.tokenSymbol} (${notional}) ${side === 'sent' ? 'to' : 'from'} ${counterLabel}.`;

  const whyByIntent: Record<MoveIntent, string> = {
    cex_deposit: `This looks like a move toward an exchange-linked wallet. That often precedes inventory sell pressure, though it can also be OTC settlement or custody reshuffle. Treat the directional read as probabilistic.`,
    cex_withdrawal: `Funds appear to leave exchange inventory. That can reduce immediate sellable float, but may also be cold storage or venue migration.`,
    dex_swap: `Counterparty is labeled as a DEX/router/aggregator, so this is likely a swap, LP action, or routed trade rather than a simple transfer.`,
    otc_or_internal: `Flow looks like MM/OTC or internal inventory movement. Directional market impact is usually lower than retail headlines imply.`,
    treasury_ops: `A foundation/treasury-labeled wallet moved capital — commonly grants, runway management, or diversification rather than a short-term trade.`,
    vesting_unlock: `A vesting/team-labeled wallet distributed tokens. Markets often price unlock overhang over hours to days when size is large vs float.`,
    bridge_or_wrap: `Token/path suggests wrapping or bridging. Impact is more about venue migration than spot conviction.`,
    unknown: `A labeled smart-money wallet moved funds, but counterparty context is thin. Treat as a watch item until more hops confirm intent.`
  };

  const caveats = [
    `Wallet label confidence is ${watched.labelConfidence} (source: ${watched.evidence.source}).`,
    'Labels can be wrong, recycled, or outdated — verify before acting.',
    'Not investment advice; impact scores are heuristic and probabilistic.',
    'Single transfers rarely equal a full strategy.',
    `Data sources: ${transfer.sources.join(', ') || 'unknown'}; priceConfidence=${transfer.priceConfidence}.`
  ];

  if (counterparty && counterparty.labelConfidence !== 'verified') {
    caveats.push(
      `Counterparty label is ${counterparty.labelConfidence} — destination interpretation may be wrong.`
    );
  }

  return {
    summary,
    whyMoved: whyByIntent[intent],
    caveats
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
