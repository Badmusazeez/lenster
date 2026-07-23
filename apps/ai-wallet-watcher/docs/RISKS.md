# Risks & mitigations

AI Wallet Watcher is only as good as its **data** and **labels**. These are the failure modes we design for.

## 1) Data quality risk

### Problems
- Missing or delayed indexer data  
- Wrong USD notionals / missing price oracle  
- Spam or dust transfers  
- Incomplete ERC-20 coverage  
- Chain reorgs rewriting recent blocks  

### Solutions in this MVP
- **Dual ingestion:** Ethereum RPC + optional Etherscan, with `sources[]` on every transfer/alert  
- **Minimum notional filter:** `MIN_USD_ALERT` (default $25,000)  
- **Stale-data watchdog:** `/health` reports `stale` when polls lag past `STALE_POLL_MS`  
- **Confirmations:** skip very fresh blocks via `MIN_CONFIRMATIONS`  
- **priceConfidence:** `high` | `low` | `missing` — lowers AI confidence when weak  
- **Explorer link** on every alert for human verification  

## 2) Wallet labeling risk (biggest moat AND biggest failure mode)

### Problems
- Mislabeled “VC/MM” wallets  
- Recycled addresses  
- Exchange hot-wallet churn  
- Treating a single EOA as the whole entity  
- Outdated third-party labels  

### Solutions in this MVP
- `labelConfidence`: `verified` | `probable` | `unverified`  
- Required **evidence**: `source`, `lastVerifiedAt`, `notes`  
- **Entity clusters** in `data/entities.json`  
- Human **review queue**: `GET/POST /labels/review`  
- Workspace **overrides**: `POST /wallets/override`  
- **Suppress / downgrade** alerts below confidence threshold (Fund plan / `SUPPRESS_UNVERIFIED`)  
- **Stale label audit**: `POST /labels/audit` soft-deprecates and decays confidence  
- AI copy always uses **likely / reportedly / labeled as** — never certainty  

## 3) Product / legal risk

### Problems
- Product mistaken for signals or advice  
- Performance / guaranteed-alpha claims  
- Custody or pooled-fund expectations  

### Solutions
- Hard **non-goals** (see `docs/NON_GOALS.md`)  
- Disclaimer on every alert and pricing surface  
- Market as research/ops tooling for traders, funds, alpha groups  

## Operating rule

If label confidence is weak, **prefer silence or downgrade** over a loud wrong narrative. False positives churn paid desks faster than missed alerts.
