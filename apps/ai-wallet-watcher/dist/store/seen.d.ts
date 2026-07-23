export declare class SeenStore {
    private filePath;
    private seen;
    private lastPollAt;
    constructor(filePath?: string);
    private load;
    has(id: string): boolean;
    mark(id: string): void;
    markPoll(): void;
    getLastPollAt(): string | null;
    persist(): void;
}
