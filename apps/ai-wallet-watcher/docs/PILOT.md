# Pilot script — first 3 paying subscribers

Goal: convert a 14-day Telegram pilot into **Scout ($30)**, **Desk ($99)**, and **Fund ($200)** seats.

## Ideal design partners

1. Solo / pro trader → Scout  
2. Small alpha group lead → Desk  
3. Fund / prop desk analyst → Fund  

## Day-0 offer

- Read-only Telegram feed for their categories (VC, MM, foundation, whale, vesting)  
- No auto-trading. No custody. Intelligence only.  
- Success metric: which alerts were **useful vs noise**

## Outreach script

> Hey — building AI Wallet Watcher for desks/groups.
>
> It explains *likely* why a labeled smart-money wallet moved funds (VC/MM/treasury/whale/vesting) and estimates *probable* market impact with confidence + caveats.
>
> Not signals. Not copy trading.
>
> Can I put a 14-day Telegram pilot on your chat?  
> You tell me which alerts were useful vs noise; if it earns a seat, Scout is $30, Desk $99, Fund $200.

## Weekly check-in

1. Which 3 alerts were most useful?  
2. Which were noise (bad label / operational CEX flow)?  
3. Any wallets to add/remove?  
4. Would you pay $30 / $99 / $200 to keep this?  

Log answers via `POST /feedback` so precision becomes a product metric.

## Day-14 close

1. Summarize useful vs noise rate  
2. Offer the matching plan  
3. If they hesitate: one more week Telegram-only at pilot courtesy, then full rate  

## Success metrics

- Alert precision (useful vs noise) from feedback  
- Pilot → paid conversion  
- Churn drivers tied to false positives (fix and reduce)
