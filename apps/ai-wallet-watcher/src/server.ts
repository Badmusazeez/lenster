import fs from 'fs';
import http from 'http';
import path from 'path';
import { URL } from 'url';
import { DISCLAIMER, SUBSCRIPTION_PLANS, pricingPageCopy } from './billing/plans';
import { getEnabledChains } from './chain/ethereum';
import { config } from './config';
import { PILOT_SCRIPT } from './product/pilot';
import { NON_GOALS, RISK_REGISTER } from './product/risks';
import { WalletRegistry } from './registry/wallets';
import { SeenStore } from './store/seen';
import { SmartMoneyWatcher } from './watcher/poller';
import type { LabelConfidence, LabeledWallet, WalletCategory } from './types';

const registry = WalletRegistry.fromFile();
const seen = new SeenStore();
const watcher = new SmartMoneyWatcher(registry, seen, {
  demo: config.mode === 'demo',
  deliverTelegram: true
});

const WEB_ROOT = path.resolve(__dirname, '../web');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function json(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(body, null, 2));
}

function text(res: http.ServerResponse, status: number, body: string): void {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function safeJoin(root: string, requestPath: string): string | null {
  const cleaned = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(root, cleaned);
  if (!full.startsWith(root)) {
    return null;
  }
  return full;
}

function serveStatic(res: http.ServerResponse, filePath: string): boolean {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return false;
  }
  const ext = path.extname(filePath);
  const body = fs.readFileSync(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(body);
  return true;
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

  // Web app
  if (req.method === 'GET' && (pathName === '/' || pathName === '/app' || pathName === '/app/')) {
    serveStatic(res, path.join(WEB_ROOT, 'index.html'));
    return;
  }
  if (req.method === 'GET' && pathName.startsWith('/app/')) {
    const rel = pathName.replace(/^\/app\//, '');
    const file = safeJoin(WEB_ROOT, rel);
    if (file && serveStatic(res, file)) {
      return;
    }
    json(res, 404, { error: 'asset not found' });
    return;
  }

  if (req.method === 'GET' && pathName === '/api') {
    json(res, 200, {
      name: 'SignalDesk / AI Wallet Watcher',
      app: '/',
      positioning: 'Explain smart-money flow before the narrative forms.',
      audience: ['traders', 'funds', 'alpha groups'],
      endpoints: [
        '/health',
        '/chains',
        '/wallets',
        'POST /wallets',
        '/alerts',
        'POST /poll',
        '/pricing'
      ],
      disclaimer: DISCLAIMER
    });
    return;
  }

  if (req.method === 'GET' && pathName === '/health') {
    const stale = watcher.isStale();
    json(res, 200, {
      ok: !stale || config.mode === 'demo',
      service: 'ai-wallet-watcher',
      mode: config.mode,
      plan: config.planId,
      watched: registry.watchedAddresses().length,
      lastPollAt: seen.getLastPollAt(),
      lastSuccessfulPollAt: watcher.lastSuccessfulPollAt,
      lastPollError: watcher.lastPollError,
      stale,
      stalePollMs: config.stalePollMs,
      alertsCached: watcher.alerts.length,
      precision: watcher.precisionStats(),
      disclaimer: DISCLAIMER
    });
    return;
  }

  if (req.method === 'GET' && pathName === '/chains') {
    json(res, 200, {
      enabled: config.enabledChains,
      chains: getEnabledChains().map((c) => ({
        key: c.key,
        name: c.name,
        chainId: c.chainId,
        nativeSymbol: c.nativeSymbol
      }))
    });
    return;
  }

  if (req.method === 'GET' && pathName === '/wallets') {
    const category = url.searchParams.get('category') as WalletCategory | null;
    const minConfidence = url.searchParams.get('minConfidence') as LabelConfidence | null;
    json(res, 200, {
      wallets: registry.list({
        watchOnly: url.searchParams.get('watchOnly') === '1',
        category: category || undefined,
        minConfidence: minConfidence || undefined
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
    const wallet = registry.upsert({
      address: body.address,
      label: body.label,
      category: body.category,
      tags: body.tags || [],
      notes: body.notes,
      watch: body.watch !== false,
      entityId: body.entityId,
      labelConfidence: body.labelConfidence || 'unverified',
      evidence: body.evidence || {
        source: 'web-app',
        lastVerifiedAt: new Date().toISOString().slice(0, 10),
        notes: 'Added via SignalDesk web app'
      },
      counterpartyRole: body.counterpartyRole,
      pack: 'user'
    });
    registry.save();
    json(res, 201, { wallet });
    return;
  }

  if (req.method === 'POST' && pathName === '/wallets/override') {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}') as { address?: string; patch?: Partial<LabeledWallet> };
    if (!body.address || !body.patch) {
      json(res, 400, { error: 'address and patch are required' });
      return;
    }
    const wallet = registry.overrideLabel(body.address, body.patch);
    if (!wallet) {
      json(res, 404, { error: 'wallet not found' });
      return;
    }
    registry.saveOverrides();
    json(res, 200, { wallet });
    return;
  }

  if (req.method === 'GET' && pathName === '/entities') {
    json(res, 200, { entities: registry.listEntities() });
    return;
  }

  if (req.method === 'GET' && pathName === '/alerts') {
    const limit = Number(url.searchParams.get('limit') || 50);
    json(res, 200, {
      alerts: watcher.alerts.slice(0, Math.max(1, Math.min(limit, 200))),
      precision: watcher.precisionStats()
    });
    return;
  }

  if (req.method === 'POST' && pathName === '/poll') {
    const fresh = await watcher.pollOnce();
    json(res, 200, { newAlerts: fresh.length, alerts: fresh });
    return;
  }

  if (req.method === 'POST' && pathName === '/feedback') {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}') as { alertId?: string; useful?: boolean; note?: string };
    if (!body.alertId || typeof body.useful !== 'boolean') {
      json(res, 400, { error: 'alertId and useful(boolean) are required' });
      return;
    }
    const item = watcher.recordFeedback(body.alertId, body.useful, body.note);
    json(res, 201, { feedback: item, precision: watcher.precisionStats() });
    return;
  }

  if (req.method === 'GET' && pathName === '/labels/review') {
    json(res, 200, { reviews: registry.listReviews('pending') });
    return;
  }

  if (req.method === 'POST' && pathName === '/labels/review') {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}') as {
      address?: string;
      suggestedLabel?: string;
      suggestedCategory?: WalletCategory;
      reason?: string;
    };
    if (!body.address || !body.suggestedLabel || !body.suggestedCategory || !body.reason) {
      json(res, 400, {
        error: 'address, suggestedLabel, suggestedCategory, reason are required'
      });
      return;
    }
    const review = registry.enqueueReview({
      address: body.address,
      suggestedLabel: body.suggestedLabel,
      suggestedCategory: body.suggestedCategory,
      reason: body.reason
    });
    json(res, 201, { review });
    return;
  }

  if (req.method === 'POST' && pathName === '/labels/audit') {
    const stale = registry.auditStaleLabels(Number(url.searchParams.get('maxAgeDays') || 90));
    registry.save();
    json(res, 200, { staleCount: stale.length, stale });
    return;
  }

  if (req.method === 'GET' && pathName === '/pricing') {
    if (url.searchParams.get('format') === 'text') {
      text(res, 200, pricingPageCopy());
      return;
    }
    json(res, 200, {
      positioning: 'Explain smart-money flow before the narrative forms.',
      buyers: ['traders', 'funds', 'alpha groups'],
      plans: SUBSCRIPTION_PLANS,
      disclaimer: DISCLAIMER,
      copy: pricingPageCopy()
    });
    return;
  }

  if (req.method === 'GET' && pathName === '/risks') {
    json(res, 200, { risks: RISK_REGISTER, nonGoals: NON_GOALS });
    return;
  }

  if (req.method === 'GET' && pathName === '/pilot') {
    json(res, 200, { pilot: PILOT_SCRIPT });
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
  console.log(`SignalDesk app + API on http://${config.host}:${config.port}`);
  // eslint-disable-next-line no-console
  console.log(`Open http://localhost:${config.port}/ in your browser`);
});

export { server, watcher, registry };
