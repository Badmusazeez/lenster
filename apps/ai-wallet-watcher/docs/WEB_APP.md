# SignalDesk web app

The AI Wallet Watcher now includes a browser app called **SignalDesk**.

## What you get

- Landing page with brand + product story  
- Desk status (mode, watched count, chains)  
- Watchlist table + add wallet form  
- Alert feed with AI explanations  
- Pricing cards ($30 / $99 / $200)  

Telegram bot still works. The web app talks to the same API.

## Run locally / on VPS

```bash
cd ~/lenster/apps/ai-wallet-watcher
git pull origin cursor/ai-wallet-watcher-3c05

# demo data is fine for UI testing
WATCHER_MODE=demo yarn app
```

Open:

```text
http://YOUR_VPS_IP:8787/
```

If the firewall blocks 8787:

```bash
sudo ufw allow 8787/tcp
```

## Production tip

Run bot + app together with two tmux sessions:

```bash
tmux new -s watcher-bot
yarn project
# Ctrl+B D

tmux new -s watcher-app
WATCHER_MODE=live yarn app
# Ctrl+B D
```

## Files

- `web/index.html` — app shell  
- `web/styles.css` — UI  
- `web/app.js` — talks to `/health` `/wallets` `/alerts` `/pricing` `/chains` `/poll`  
