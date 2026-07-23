# AI Wallet Watcher — Project plan

## One-sentence pitch
Buyers add rich wallets they care about; you ship a starter pack + AI that explains big moves on Telegram.

## Who does what

| Role | Responsibility |
|------|----------------|
| **You** | Starter pack labels, bot, AI explanations, hosting |
| **Buyer** | Adds their own VC/MM/vesting/whale addresses via `/add` |

## How the product runs

```
Buyer Telegram                  Your VPS
─────────────                   ────────
/start  ────────────────────►  create desk workspace
/add 0x.. vc Paradigm  ──────►  save to their watchlist
                                poll chain (starter ∪ buyer lists)
big transfer  ◄──────────────  AI explains why + impact
alert in their chat
```

## Commands buyers use

- `/start` — open their desk  
- `/add <address> <category> <label>` — watch a wallet  
- `/list` `/remove` `/starter on|off`  
- `/plans` `/plan scout|desk|fund`  

Categories: `vc` `mm` `foundation` `whale` `vesting`

## Pricing

- Scout **$30**/mo — 25 custom wallets  
- Desk **$99**/mo — 150  
- Fund **$200**/mo — 500 + API  

## 30-day build / sell checklist

### Week 1 — Run it
- [ ] Create Telegram bot via @BotFather → `TELEGRAM_BOT_TOKEN`  
- [ ] Copy `.env.example` → `.env`  
- [ ] `yarn project` on your VPS  
- [ ] `/start` + `/add` a test wallet from your phone  

### Week 2 — Starter pack quality
- [ ] Verify 30–50 real MM/CEX/whale labels (confidence + evidence)  
- [ ] Remove weak demo addresses from paid feeds  
- [ ] Turn on `MIN_USD_ALERT=25000`  

### Week 3 — First pilots
- [ ] 1 trader (Scout), 1 alpha group (Desk), 1 desk (Fund)  
- [ ] 14-day free Telegram pilot (see `docs/PILOT.md`)  
- [ ] Collect useful vs noise via `/feedback` API  

### Week 4 — Convert
- [ ] Close 3 paid seats at $30 / $99 / $200  
- [ ] Fix top false-positive labels  
- [ ] Optional: Stripe checkout link in `/plans` reply  

## Run locally

```bash
cd apps/ai-wallet-watcher
cp .env.example .env
# set TELEGRAM_BOT_TOKEN (and optional ETH_RPC_URL)

yarn demo       # no Telegram needed
yarn project    # full product loop
yarn server     # HTTP API on :8787
```

## Moat to build (not hype)

1. Better verified labels than your competitors  
2. Low false-positive rate (buyer feedback)  
3. Stuck in their Telegram workflow  
4. Reliable uptime  

## Non-goals

No copy trading, no signal calls, no custody, no memecoin snipers.
