"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletRegistry = void 0;
const fs_1 = __importDefault(require("fs"));
const config_1 = require("../config");
function normalize(address) {
    return address.trim().toLowerCase();
}
class WalletRegistry {
    constructor(wallets) {
        this.byAddress = new Map();
        for (const wallet of wallets) {
            this.byAddress.set(normalize(wallet.address), {
                ...wallet,
                address: normalize(wallet.address),
                tags: wallet.tags || []
            });
        }
    }
    static fromFile(filePath = config_1.config.walletsPath) {
        const raw = fs_1.default.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        return new WalletRegistry(parsed);
    }
    get(address) {
        return this.byAddress.get(normalize(address)) || null;
    }
    list(options) {
        let wallets = [...this.byAddress.values()];
        if (options?.watchOnly) {
            wallets = wallets.filter((w) => w.watch);
        }
        if (options?.category) {
            wallets = wallets.filter((w) => w.category === options.category);
        }
        return wallets.sort((a, b) => a.label.localeCompare(b.label));
    }
    watchedAddresses() {
        return this.list({ watchOnly: true }).map((w) => w.address);
    }
    upsert(wallet) {
        this.byAddress.set(normalize(wallet.address), {
            ...wallet,
            address: normalize(wallet.address),
            tags: wallet.tags || []
        });
    }
    save(filePath = config_1.config.walletsPath) {
        const payload = this.list();
        fs_1.default.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    }
}
exports.WalletRegistry = WalletRegistry;
