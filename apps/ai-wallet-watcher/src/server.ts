import http from 'http';
import { URL } from 'url';
import { config } from './config';
import { WalletRegistry } from './registry/wallets';
import { SeenStore } from './store/seen';
import { SmartMoneyWatcher } from './watcher/poller';
import type { LabeledWallet, WalletCategory } from './types';

const registry = WalletRegistry.fromFile();
const seen = new SeenStore();
const watcher = new SmartMoneyWatcher(registry, seen, {
  demo: config.mode === 'demo',
  deliverTelegram: true
});

function json(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(body, null, 2));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handler(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathName = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && pathName === '/health') {
    json(res, 200, {
      ok: true,
      service: 'ai-wallet-watcher',
      mode: config.mode,
      watched: registry.watchedAddresses().length,
      lastPollAt: seen.getLastPollAt(),
      alertsCached: watcher.alerts.length
    });
    return;
  }

  if (req.method === 'GET' && pathName === '/wallets') {
    const category = url.searchParams.get('category') as WalletCategory | null;
    json(res, 200, {
      wallets: registry.list({
        watchOnly: url.searchParams.get('watchOnly') === '1',
        category: category || undefined
      })
    });
    return;
  }

  if (req.method === 'POST' && pathName === '/wallets') {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}') as Partial<LabeledWallet>;
    if (!body.address || !body.label || !body.category) {
      json(res, 400, { error: 'address, label, and category are required' });
      return;
    }
    const wallet: LabeledWallet = {
      address: body.address,
      label: body.label,
      category: body.category,
      tags: body.tags || [],
      notes: body.notes,
      watch: body.watch !== false
    };
    registry.upsert(wallet);
    registry.save();
    json(res, 201, { wallet });
    return;
  }

  if (req.method === 'GET' && pathName === '/alerts') {
    const limit = Number(url.searchParams.get('limit') || 50);
    json(res, 200, { alerts: watcher.alerts.slice(0, Math.max(1, Math.min(limit, 200))) });
    return;
  }

  if (req.method === 'POST' && pathName === '/poll') {
    const fresh = await watcher.pollOnce();
    json(res, 200, { newAlerts: fresh.length, alerts: fresh });
    return;
  }

  if (req.method === 'GET' && pathName === '/') {
    json(res, 200, {
      name: 'AI Wallet Watcher',
      audience: ['traders', 'funds', 'alpha groups'],
      tracks: ['vc', 'market_maker', 'foundation', 'whale', 'team_vesting'],
      endpoints: ['/health', '/wallets', 'POST /wallets', '/alerts', 'POST /poll']
    });
    return;
  }

  json(res, 404, { error: 'not found' });
}

const server = http.createServer((req, res) => {
  handler(req, res).catch((error) => {
    json(res, 500, { error: error instanceof Error ? error.message : 'unknown error' });
  });
});

server.listen(config.port, config.host, () => {
  // eslint-disable-next-line no-console
  console.log(`AI Wallet Watcher API on http://${config.host}:${config.port}`);
});

export { server, watcher, registry };
