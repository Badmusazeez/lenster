"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.explainTransfer = void 0;
const config_1 = require("../config");
const impact_1 = require("./impact");
function buildPrompt(transfer, watched, counterparty) {
    return `You are an on-chain intelligence analyst for traders and funds.
Explain a smart-money wallet transfer. Be concise, probabilistic, and non-advisory.

Watched wallet: ${watched.label} [${watched.category}] ${watched.address}
Tags: ${watched.tags.join(', ') || 'none'}
Notes: ${watched.notes || 'none'}
Counterparty: ${counterparty ? `${counterparty.label} [${counterparty.category}]` : 'unknown'} ${transfer.from === watched.address ? transfer.to : transfer.from}
Transfer: ${transfer.amount} ${transfer.tokenSymbol} (usd=${transfer.amountUsd ?? 'n/a'})
Tx: ${transfer.txHash}
Block: ${transfer.blockNumber}

Return JSON only with keys:
summary (string),
whyMoved (string),
intent (one of cex_deposit|cex_withdrawal|dex_swap|otc_or_internal|treasury_diversify|vesting_unlock|bridge_or_wrap|unknown),
impact: { score 1-100, horizon minutes|hours|days, directionBias bullish|bearish|neutral|mixed, confidence 0-1, likelyEffects string[] },
caveats string[].`;
}
async function explainTransfer(transfer, watched, counterparty) {
    const fallback = (0, impact_1.explainHeuristically)(transfer, watched, counterparty);
    if (!config_1.config.openaiApiKey) {
        return fallback;
    }
    try {
        const response = await fetch(`${config_1.config.openaiBaseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${config_1.config.openaiApiKey}`
            },
            body: JSON.stringify({
                model: config_1.config.openaiModel,
                temperature: 0.2,
                response_format: { type: 'json_object' },
                messages: [
                    {
                        role: 'system',
                        content: 'You analyze crypto wallet flows for desks. Never give trade instructions. Output strict JSON.'
                    },
                    { role: 'user', content: buildPrompt(transfer, watched, counterparty) }
                ]
            })
        });
        if (!response.ok) {
            return { ...fallback, model: `heuristic-fallback:${response.status}` };
        }
        const payload = (await response.json());
        const content = payload.choices?.[0]?.message?.content;
        if (!content) {
            return fallback;
        }
        const parsed = JSON.parse(content);
        return {
            summary: parsed.summary || fallback.summary,
            whyMoved: parsed.whyMoved || fallback.whyMoved,
            intent: parsed.intent || fallback.intent,
            impact: {
                ...fallback.impact,
                ...(parsed.impact || {})
            },
            caveats: parsed.caveats?.length ? parsed.caveats : fallback.caveats,
            model: config_1.config.openaiModel
        };
    }
    catch {
        return { ...fallback, model: 'heuristic-fallback:error' };
    }
}
exports.explainTransfer = explainTransfer;
