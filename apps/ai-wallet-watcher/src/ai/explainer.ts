import { config } from '../config';
import { explainHeuristically } from './impact';
import type { AiExplanation, LabeledWallet, MoveIntent, TransferEvent } from '../types';

function buildPrompt(
  transfer: TransferEvent,
  watched: LabeledWallet,
  counterparty: LabeledWallet | null
): string {
  return `You are an on-chain intelligence analyst for traders, funds, and alpha groups.
Explain a smart-money wallet transfer. Be concise, probabilistic, and non-advisory.
Never give buy/sell instructions. Use words like likely / reportedly / labeled as.

Watched wallet: ${watched.label} [${watched.category}] confidence=${watched.labelConfidence}
Address: ${watched.address}
Evidence: ${watched.evidence.source} @ ${watched.evidence.lastVerifiedAt}
Tags: ${watched.tags.join(', ') || 'none'}
Notes: ${watched.notes || 'none'}
Counterparty: ${
    counterparty
      ? `${counterparty.label} [${counterparty.category}] confidence=${counterparty.labelConfidence}`
      : 'unknown'
  } ${transfer.from === watched.address ? transfer.to : transfer.from}
Transfer: ${transfer.amount} ${transfer.tokenSymbol} (usd=${transfer.amountUsd ?? 'n/a'})
Sources: ${transfer.sources.join(', ')}
priceConfidence: ${transfer.priceConfidence}
Tx: ${transfer.txHash}
Block: ${transfer.blockNumber}

Return JSON only with keys:
summary (string),
whyMoved (string, 2-4 sentences),
intent (one of cex_deposit|cex_withdrawal|dex_swap|otc_or_internal|treasury_ops|vesting_unlock|bridge_or_wrap|unknown),
impact: { score 1-100, horizon minutes|hours|days, directionBias bullish|bearish|neutral|mixed, confidence 0-1, likelyEffects string[] },
caveats string[] (must mention label uncertainty).`;
}

function normalizeIntent(intent: string | undefined, fallback: MoveIntent): MoveIntent {
  if (!intent) {
    return fallback;
  }
  if (intent === 'treasury_diversify') {
    return 'treasury_ops';
  }
  const allowed: MoveIntent[] = [
    'cex_deposit',
    'cex_withdrawal',
    'dex_swap',
    'otc_or_internal',
    'treasury_ops',
    'vesting_unlock',
    'bridge_or_wrap',
    'unknown'
  ];
  return allowed.includes(intent as MoveIntent) ? (intent as MoveIntent) : fallback;
}

export async function explainTransfer(
  transfer: TransferEvent,
  watched: LabeledWallet,
  counterparty: LabeledWallet | null
): Promise<AiExplanation> {
  const fallback = explainHeuristically(transfer, watched, counterparty);
  if (!config.openaiApiKey) {
    return fallback;
  }

  try {
    const response = await fetch(`${config.openaiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.openaiApiKey}`
      },
      body: JSON.stringify({
        model: config.openaiModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You analyze crypto wallet flows for desks. Never give trade instructions. Output strict JSON. Always sound probabilistic.'
          },
          { role: 'user', content: buildPrompt(transfer, watched, counterparty) }
        ]
      })
    });

    if (!response.ok) {
      return { ...fallback, model: `heuristic-fallback:${response.status}` };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      return fallback;
    }

    const parsed = JSON.parse(content) as AiExplanation;
    return {
      summary: parsed.summary || fallback.summary,
      whyMoved: parsed.whyMoved || fallback.whyMoved,
      intent: normalizeIntent(parsed.intent, fallback.intent),
      impact: {
        ...fallback.impact,
        ...(parsed.impact || {})
      },
      caveats: parsed.caveats?.length ? parsed.caveats : fallback.caveats,
      model: config.openaiModel
    };
  } catch {
    return { ...fallback, model: 'heuristic-fallback:error' };
  }
}
