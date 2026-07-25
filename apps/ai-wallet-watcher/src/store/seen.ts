import path from 'path';
import fs from 'fs';
import { config } from '../config';

interface StateFile {
  seenTransferIds: string[];
  lastPollAt: string | null;
}

export class SeenStore {
  private seen = new Set<string>();
  private lastPollAt: string | null = null;

  constructor(private filePath = config.statePath) {
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as StateFile;
      this.seen = new Set(parsed.seenTransferIds || []);
      this.lastPollAt = parsed.lastPollAt || null;
    } catch {
      this.seen = new Set();
      this.lastPollAt = null;
    }
  }

  has(id: string): boolean {
    return this.seen.has(id);
  }

  mark(id: string): void {
    this.seen.add(id);
    if (this.seen.size > 5_000) {
      const trimmed = [...this.seen].slice(-3_000);
      this.seen = new Set(trimmed);
    }
  }

  markPoll(): void {
    this.lastPollAt = new Date().toISOString();
  }

  getLastPollAt(): string | null {
    return this.lastPollAt;
  }

  persist(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload: StateFile = {
      seenTransferIds: [...this.seen],
      lastPollAt: this.lastPollAt
    };
    fs.writeFileSync(this.filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }
}
