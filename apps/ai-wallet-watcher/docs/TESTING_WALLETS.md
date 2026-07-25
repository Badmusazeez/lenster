# Testing wallets + verified addresses

## Goal

1. Keep the **starter pack** on for testing (`/starter on`)
2. Add **verified** wallets you trust (your list or public research)

## Starter pack (8 watched — for testing)

| Label | Confidence | Address |
|-------|------------|---------|
| Jump Trading (reported) | probable | `0x220866b1a2219f40e72f5c628b65d985ffed6d9d` |
| Wintermute Trading | verified | `0x2b1ad6184a6b03eddc65ae326a101852aea9c9d6` |
| Binance 14 | probable | `0x47ac0fb4f2d84898e4d9e7b4dab3c24507a6d503` |
| Binance 7 | probable | `0xbe0eb53f46cd790cd13851d5eff43d12404d33e8` |
| a16z crypto (example) | unverified | `0x5a52e96bacdabb82fd05763e253f7655d7b5e2f6` |
| vitalik.eth | verified | `0xd8da6bf26964af9d7eed9e03e53415d37aa96045` |
| Example team vesting | unverified | `0x72a53cdbbcc1b9efa39c834a540550e23463aacb` |
| Example foundation treasury | unverified | `0x40b38765696e3d74d860c4c4cd6b6bb2942f3f8f` |

In Telegram: `/liststarter`

## Add verified wallets (your personal/desk list)

On VPS keep bot running (`yarn bot-only`), then in Telegram:

```text
/start
/starter on
/add 0xYourAddress vc verified Fund ops wallet
/add 0xAnother mm probable Inventory wallet
/list
```

Format:

```text
/add <address> <category> verified <label words...>
```

Categories: `vc` `mm` `foundation` `whale` `vesting`  
Confidence: `verified` `probable` `unverified` (optional; default unverified)

## Add verified wallets to the GLOBAL starter pack (everyone)

```text
/status
```

Copy your chat id, then on VPS:

```bash
nano ~/lenster/apps/ai-wallet-watcher/.env
# add:
# OPERATOR_CHAT_IDS=123456789
```

Restart bot, then:

```text
/addstarter 0xAddress mm verified Wintermute inventory 2
/liststarter
```

Or edit the file directly on VPS:

```bash
nano ~/lenster/apps/ai-wallet-watcher/data/wallets.json
```

Set `"watch": true`, `"labelConfidence": "verified"`, and fill `evidence`.

## Recommended testing setup

1. `/starter on` — keep demo/testing feed  
2. `/add ... verified ...` — your real research wallets  
3. Later remove unverified demo labels from starter before paid customers  
