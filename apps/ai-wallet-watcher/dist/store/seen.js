"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SeenStore = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const config_1 = require("../config");
class SeenStore {
    constructor(filePath = config_1.config.statePath) {
        this.filePath = filePath;
        this.seen = new Set();
        this.lastPollAt = null;
        this.load();
    }
    load() {
        if (!fs_1.default.existsSync(this.filePath)) {
            return;
        }
        try {
            const parsed = JSON.parse(fs_1.default.readFileSync(this.filePath, 'utf8'));
            this.seen = new Set(parsed.seenTransferIds || []);
            this.lastPollAt = parsed.lastPollAt || null;
        }
        catch {
            this.seen = new Set();
            this.lastPollAt = null;
        }
    }
    has(id) {
        return this.seen.has(id);
    }
    mark(id) {
        this.seen.add(id);
        if (this.seen.size > 5000) {
            const trimmed = [...this.seen].slice(-3000);
            this.seen = new Set(trimmed);
        }
    }
    markPoll() {
        this.lastPollAt = new Date().toISOString();
    }
    getLastPollAt() {
        return this.lastPollAt;
    }
    persist() {
        const dir = path_1.default.dirname(this.filePath);
        if (!fs_1.default.existsSync(dir)) {
            fs_1.default.mkdirSync(dir, { recursive: true });
        }
        const payload = {
            seenTransferIds: [...this.seen],
            lastPollAt: this.lastPollAt
        };
        fs_1.default.writeFileSync(this.filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    }
}
exports.SeenStore = SeenStore;
