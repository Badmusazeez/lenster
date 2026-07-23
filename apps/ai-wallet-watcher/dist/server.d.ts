/// <reference types="node" />
import http from 'http';
import { WalletRegistry } from './registry/wallets';
import { SmartMoneyWatcher } from './watcher/poller';
declare const registry: WalletRegistry;
declare const watcher: SmartMoneyWatcher;
declare const server: http.Server<typeof http.IncomingMessage, typeof http.ServerResponse>;
export { server, watcher, registry };
