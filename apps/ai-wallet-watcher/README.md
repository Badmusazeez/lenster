# AI Wallet Watcher for Smart Money

**Positioning:** Explain smart-money flow before the narrative forms.  
**Not** trade signals, investment advice, custody, or copy-trading.

Market intelligence for **traders**, **funds**, and **alpha groups**.

## Tracks

| Category | What we watch |
|----------|----------------|
| `vc` | Investor / fund wallets |
| `market_maker` | MM / OTC inventory |
| `foundation` | Protocol treasuries / ops |
| `whale` | Large holders + exchange-linked clusters |
| `team_vesting` | Unlock / vesting escrow |

Counterparties are labeled too (`cex`, `dex`, `router`, `aggregator`, `bridge`) because **intent depends on destination**.

## Architecture

```
wallets.json + entities.json
        │
        ▼
 WalletRegistry (confidence, evidence, clusters, overrides, review queue)
        │
 RPC + Etherscan (dual ingest, sources[]) / demo fixtures
        │
        ▼
 SmartMoneyWatcher (dedupe, notional filter, confidence gate, stale watchdog)
        │
        ├─► AI explainer (LLM or heuristic-v1)
        ├─► Impact model (score, horizon, bias, confidence, effects)
        ├─► Telegram alerts
        └─► HTTP API (/alerts, /pricing, /risks, /pilot, /feedback)
```

## Quick start

```bash
cd apps/ai-wallet-watcher
yarn install
cp .env.example .env

yarn demo                 # offline fixtures — no keys required
yarn project              # full product: Telegram /add + watcher
yarn app                  # SignalDesk web app on :8787
yarn watch                # live ETH/EVM polling only
WATCHER_MODE=demo yarn server
```

Web app: open `http://localhost:8787/` (see `docs/WEB_APP.md`).

See **[PROJECT.md](./PROJECT.md)** for the simple operating model:
you ship a starter pack; buyers `/add` their own wallets in Telegram.
## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Status + stale-data watchdog + alert precision |
| GET | `/wallets` | Labeled wallets (`watchOnly`, `category`, `minConfidence`) |
| POST | `/wallets` | Add/update label (requires evidence fields in production) |
| POST | `/wallets/override` | Workspace label override |
| GET | `/entities` | Entity clusters |
| GET | `/alerts` | Recent AI alerts |
| POST | `/poll` | Force poll |
| POST | `/feedback` | Mark alert useful/noise (precision metric) |
| GET/POST | `/labels/review` | Human review queue |
| POST | `/labels/audit` | Soft-deprecate stale labels |
| GET | `/pricing` | Scout $30 / Desk $99 / Fund $200 |
| GET | `/risks` | Data quality + labeling risk register |
| GET | `/pilot` | 14-day pilot script for first 3 subscribers |

## Wallet taxonomy (label confidence + evidence)

Every wallet includes:

```json
{
  "address": "0x...",
  "label": "Wintermute Trading",
  "category": "market_maker",
  "entityId": "entity-wintermute",
  "labelConfidence": "verified",
  "evidence": {
    "source": "public-disclosures",
    "lastVerifiedAt": "2026-06-01",
    "notes": "Re-verify periodically"
  },
  "tags": ["mm", "otc"],
  "watch": true
}
```

Confidence levels: `verified` | `probable` | `unverified`.  
Alerts use **likely / reportedly / labeled as** — never certainty.

## Risks & mitigations

See [`docs/RISKS.md`](./docs/RISKS.md) and `GET /risks`.

**Data quality:** dual ingestion + `sources[]`, min notional, confirmations, stale watchdog, priceConfidence, explorer links.  
**Wallet labeling:** confidence scores, evidence, entity clusters, review queue, overrides, suppress/downgrade, stale audit.  
**Legal/product:** hard non-goals — no signals, custody, copy trading, memecoin sniping.

## Pricing (SaaS)

| Plan | Price | Buyer | Limits |
|------|-------|-------|--------|
| **Scout** | **$30/mo** | Solo traders | 25 wallets, Telegram, basic AI |
| **Desk** | **$99/mo** | Serious traders / small alpha groups | 150 wallets, shared chat, confidence visible |
| **Fund** | **$200/mo** | Funds / prop / premium groups | 500 wallets, API, confidence filters, audit export |

Copy: `GET /pricing?format=text` or [`docs/PRICING.md`](./docs/PRICING.md).

## Pilot → first 3 paying subscribers

See [`docs/PILOT.md`](./docs/PILOT.md) or `GET /pilot`.

1. 14-day Telegram-only pilot  
2. Ask which alerts were useful vs noise  
3. Convert to Scout / Desk / Fund  

## Explicit non-goals

- No copy trading / mirror wallets  
- No paid “guaranteed alpha” signal groups  
- No memecoin sniping  
- No custody or pooled funds  
- No investment advice  

## Moat (build this, not hype)

1. Verified label corpus + evidence trail  
2. False-positive / useful feedback history  
3. Desk workflow embed (Telegram)  
4. API reliability + stale-data honesty  

## License

GPL-3.0 (same as the Lenster monorepo).
