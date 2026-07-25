import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';
import { WalletRegistry } from '../registry/wallets';
import { TelegramBot } from '../telegram/bot';
import { chatsForAlert, collectWatchAddresses } from '../telegram/routing';
import type { WatchAlert } from '../types';
import { WorkspaceStore } from './store';

describe('WorkspaceStore buyer wallets', () => {
  it('lets buyers add wallets under plan limits', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-'));
    const store = new WorkspaceStore(dir);
    store.start('111', 'Test desk');
    const added = store.addWallet('111', {
      address: '0x1111111111111111111111111111111111111111',
      category: 'vc',
      label: 'My VC wallet'
    });
    assert.equal(added.ok, true);
    if (added.ok) {
      assert.equal(added.wallet.pack, 'user');
      assert.equal(added.wallet.labelConfidence, 'unverified');
    }
    const list = store.get('111')!;
    assert.equal(list.wallets.length, 1);
  });
});

describe('TelegramBot commands', () => {
  it('handles /start /add /list without Telegram network', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-bot-'));
    const walletsPath = path.join(dir, 'wallets.json');
    fs.copyFileSync(path.resolve(__dirname, '../../data/wallets.json'), walletsPath);
    const entitiesPath = path.join(dir, 'entities.json');
    fs.copyFileSync(path.resolve(__dirname, '../../data/entities.json'), entitiesPath);

    const starter = WalletRegistry.fromFile(walletsPath, entitiesPath);
    const store = new WorkspaceStore(path.join(dir, 'workspaces'));
    const bot = new TelegramBot(store, starter);

    const start = await bot.handleText('42', '/start', 'Alice');
    assert.ok(start.includes('Welcome'));

    const add = await bot.handleText(
      '42',
      '/add 0x2222222222222222222222222222222222222222 vesting verified Project Unlock',
      'Alice'
    );
    assert.ok(add.includes('Added'));
    assert.ok(add.toLowerCase().includes('verified'));

    const list = await bot.handleText('42', '/list', 'Alice');
    assert.ok(list.includes('Project Unlock'));

    const listStarter = await bot.handleText('42', '/liststarter', 'Alice');
    assert.ok(listStarter.includes('Wintermute'));
  });
});

describe('alert routing', () => {
  it('routes starter alerts only to desks with starter enabled', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-route-'));
    const walletsPath = path.join(dir, 'wallets.json');
    fs.copyFileSync(path.resolve(__dirname, '../../data/wallets.json'), walletsPath);
    const starter = WalletRegistry.fromFile(walletsPath, path.resolve(__dirname, '../../data/entities.json'));
    const store = new WorkspaceStore(path.join(dir, 'workspaces'));
    const a = store.start('1', 'A');
    const b = store.start('2', 'B');
    store.setStarterPack('2', false);
    b.includeStarterPack = false;
    store.save(b);

    const wintermute = starter.list({ watchOnly: true }).find((w) => w.label.includes('Wintermute'))!;
    const alert = {
      watchedWallet: wintermute
    } as WatchAlert;

    const chats = chatsForAlert(alert, starter, store.list());
    assert.ok(chats.includes('1'));
    assert.ok(!chats.includes('2'));

    const addresses = collectWatchAddresses(starter, store.list());
    assert.ok(addresses.includes(wintermute.address));
    assert.equal(a.includeStarterPack, true);
  });
});
