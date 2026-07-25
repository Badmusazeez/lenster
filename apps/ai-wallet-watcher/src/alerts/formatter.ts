import type { WatchAlert } from '../types';

export function formatAlertText(alert: WatchAlert): string {
  const { watchedWallet, counterparty, transfer, explanation } = alert;
  const usd =
    transfer.amountUsd != null ? ` (~$${Math.round(transfer.amountUsd).toLocaleString()})` : '';
  const lines = [
    `AI Wallet Watcher${alert.deliveryStatus === 'downgraded' ? ' · DOWNGRADED' : ''}`,
    ``,
    `${watchedWallet.label} · ${watchedWallet.category} · label=${watchedWallet.labelConfidence}`,
    `Chain: ${transfer.chainName || transfer.chainKey || `chainId=${transfer.chainId}`}`,
    `${transfer.amount.toLocaleString()} ${transfer.tokenSymbol}${usd}`,
    `Intent: ${explanation.intent}`,
    `Impact: ${explanation.impact.score}/100 · ${explanation.impact.directionBias} · ${explanation.impact.horizon} · conf ${explanation.impact.confidence}`,
    `Sources: ${transfer.sources.join('+')} · priceConfidence=${transfer.priceConfidence}`,
    ``,
    explanation.summary,
    ``,
    `Why: ${explanation.whyMoved}`,
    ``,
    `Likely effects:`,
    ...explanation.impact.likelyEffects.map((e) => `• ${e}`),
    ``,
    `Caveats:`,
    ...explanation.caveats.map((c) => `• ${c}`),
    ``,
    `Counterparty: ${counterparty ? `${counterparty.label} (${counterparty.labelConfidence})` : 'unknown'}`,
    `Tx: ${alert.explorerUrl}`,
    `Model: ${explanation.model}`,
    ``,
    alert.disclaimer
  ];
  return lines.join('\n');
}

export function formatAlertHtml(alert: WatchAlert): string {
  const text = formatAlertText(alert)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<pre>${text}</pre>`;
}
