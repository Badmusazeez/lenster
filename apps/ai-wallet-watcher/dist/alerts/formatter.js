"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatAlertHtml = exports.formatAlertText = void 0;
function formatAlertText(alert) {
    const { watchedWallet, counterparty, transfer, explanation } = alert;
    const usd = transfer.amountUsd != null ? ` (~$${Math.round(transfer.amountUsd).toLocaleString()})` : '';
    const lines = [
        `AI Wallet Watcher`,
        ``,
        `${watchedWallet.label} · ${watchedWallet.category}`,
        `${transfer.amount.toLocaleString()} ${transfer.tokenSymbol}${usd}`,
        `Intent: ${explanation.intent}`,
        `Impact: ${explanation.impact.score}/100 · ${explanation.impact.directionBias} · ${explanation.impact.horizon} · conf ${explanation.impact.confidence}`,
        ``,
        explanation.summary,
        ``,
        `Why: ${explanation.whyMoved}`,
        ``,
        `Likely effects:`,
        ...explanation.impact.likelyEffects.map((e) => `• ${e}`),
        ``,
        `Counterparty: ${counterparty?.label || 'unknown'}`,
        `Tx: https://etherscan.io/tx/${transfer.txHash}`,
        `Model: ${explanation.model}`
    ];
    return lines.join('\n');
}
exports.formatAlertText = formatAlertText;
function formatAlertHtml(alert) {
    const text = formatAlertText(alert)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    return `<pre>${text}</pre>`;
}
exports.formatAlertHtml = formatAlertHtml;
