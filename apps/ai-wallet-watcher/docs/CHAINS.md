# Multi-chain support

## Why it started as Ethereum-only

MVP speed: one chain, one RPC, one explorer. Same `0x` wallets on other EVM chains were left for the next step.

## What works now (EVM)

Enabled by default via `ENABLED_CHAINS`:

- Ethereum
- Base
- Arbitrum
- Optimism
- Polygon
- BNB Smart Chain (BSC)

A watched `0x` address is checked on **every enabled chain**. Alerts include the chain name and the correct explorer link.

## Configure on VPS

```env
ENABLED_CHAINS=ethereum,base,arbitrum,optimism,polygon,bsc
WATCHER_MODE=live
```

Then run:

```bash
yarn project
```

In Telegram: `/chains`

## Not “all chains” yet

These need different tech (not just another EVM RPC):

| Network | Status |
|---------|--------|
| Solana | Not yet |
| Bitcoin | Not yet |
| Tron | Not yet |
| Cosmos / Move chains | Not yet |

## Tips

- Public RPCs can rate-limit — use Alchemy/Infura/QuickNode URLs in `.env` for production  
- Set `ETHERSCAN_API_KEY` (and family explorers) for better ERC-20 detection  
- Start with fewer chains if the VPS is slow: `ENABLED_CHAINS=ethereum,base,arbitrum`
