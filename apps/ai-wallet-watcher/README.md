# AI Wallet Watcher

Smart-money wallet intelligence for **traders**, **funds**, and **alpha groups**.

Tracks labeled wallets and uses AI (or a strong heuristic fallback) to explain **why funds moved** and estimate **likely market impact**.

## Tracks

| Category | Examples |
|----------|----------|
| `vc` | Fund / investor wallets |
| `market_maker` | MM / OTC inventory |
| `foundation` | Treasuries / protocol ops |
| `whale` | Large holders / exchange clusters |
| `team_vesting` | Unlock / vesting escrow |

## What you get

1. Watchlist of labeled smart-money wallets  
2. Live (or demo) transfer detection on Ethereum  
3. AI explanation: intent + why + caveats  
4. Impact score (1–100), horizon, direction bias, likely effects  
5. Telegram alerts for desks / alpha groups  
6. HTTP API for dashboards and bots  

This is **market intelligence software**, not trade signals or investment advice.

## Quick start

```bash
cd apps/ai-wallet-watcher
yarn install
cp .env.example .env

# One-shot fixture run (no RPC / OpenAI required)
yarn demo

# Live poller (needs ETH_RPC_URL; optional Etherscan + OpenAI + Telegram)
yarn watch

# HTTP API on :8787
WATCHER_MODE=demo yarn server
```

### Demo output

`yarn demo` prints alerts like:

- VC → exchange USDC transfer → `cex_deposit`, bearish bias  
- Vesting unlock → `vesting_unlock`  
- MM → aggregator → `dex_swap` / inventory narrative  

### API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Status |
| GET | `/wallets?watchOnly=1` | Labeled wallets |
| POST | `/wallets` | Add/update wallet label |
| GET | `/alerts` | Recent AI alerts |
| POST | `/poll` | Force a poll cycle |

Example add wallet:

```bash
curl -X POST http://localhost:8787/wallets \
  -H 'content-type: application/json' \
  -d '{
    "address":"0x...",
    "label":"Paradigm ops",
    "category":"vc",
    "tags":["vc","fund"],
    "watch":true
  }'
```

## Configuration

Copy `.env.example`:

- `ETH_RPC_URL` — Alchemy / Infura / public RPC  
- `ETHERSCAN_API_KEY` — richer ERC-20 history  
- `OPENAI_API_KEY` — better natural-language explanations (optional)  
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` — desk delivery  
- `MIN_USD_ALERT` — notional filter (default `25000`)  

Without `OPENAI_API_KEY`, the built-in **heuristic explainer** still classifies intent and impact.

## Architecture

```
wallets.json ──► WalletRegistry
                      │
 eth RPC / Etherscan / demo fixtures
                      │
                      ▼
               SmartMoneyWatcher
                      │
         ┌────────────┼────────────┐
         ▼            ▼            ▼
   AI explainer   Impact score   Telegram
   (LLM or        + caveats      + /alerts API
    heuristic)
```

## Labels matter

Seed labels in `data/wallets.json` are **illustrative**. For production:

1. Verify every address against your own research  
2. Prefer entity clusters over single hot wallets  
3. Tag counterparties (`cex`, `dex`, `router`, `vesting`) so intent classification improves  
4. Log false positives — that dataset becomes your moat  

## Go-to-market (first paying users)

| Segment | Pitch | Starter price |
|---------|-------|---------------|
| Prop / OTC desk | Telegram alerts on VC/MM/unlock flow | $750–$2,500/mo |
| Small fund | Custom watchlist + weekly cohort brief | $1,500–$5,000/mo |
| Alpha group leader | Shared feed, no “buy now” CTA | $99–$499/seat |

Pilot script: 14-day read-only Telegram feed → convert on “which alerts stayed useful?”

## Roadmap

- [ ] Multi-chain (Base, Arbitrum, Robinhood Chain when stable)  
- [ ] Wallet graph hops (2–3 hop funding paths)  
- [ ] Exchange overlay (join CEX inventory with on-chain exits)  
- [ ] Prediction-market wallet cohorts  
- [ ] SaaS auth + billing  

## License

GPL-3.0 (same as the Lenster monorepo).
