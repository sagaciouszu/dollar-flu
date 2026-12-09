export type DebugLevel = "debug" | "info" | "warn" | "error";

export interface DebugEntry {
  seq: number;
  at: string;
  level: DebugLevel;
  topic: string;
  message: string;
  data?: unknown;
}

/**
 * Structured, exportable log of everything the sandbox does - for later
 * ingestion/action. Also exposed as window.__dollarFluDebug so an agent or
 * developer can read it from the browser console.
 */
export class DebugLog {
  private entries: DebugEntry[] = [];
  private seq = 0;
  private readonly limit: number;
  private readonly listeners = new Set<() => void>();

  constructor(limit = 1000) {
    this.limit = limit;
  }

  /** Notifies on every new entry and on clear. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  log(level: DebugLevel, topic: string, message: string, data?: unknown): void {
    this.entries.push({
      seq: ++this.seq,
      at: new Date().toISOString(),
      level,
      topic,
      message,
      data,
    });
    if (this.entries.length > this.limit) this.entries.shift();
    const line = `[${topic}] ${message}`;
    this.notify();
    if (level === "error") console.error(line, data ?? "");
    else if (level === "warn") console.warn(line, data ?? "");
    else if (level === "info") console.info(line, data ?? "");
    else console.debug(line, data ?? "");
  }

  debug(topic: string, message: string, data?: unknown): void {
    this.log("debug", topic, message, data);
  }
  info(topic: string, message: string, data?: unknown): void {
    this.log("info", topic, message, data);
  }
  warn(topic: string, message: string, data?: unknown): void {
    this.log("warn", topic, message, data);
  }
  error(topic: string, message: string, data?: unknown): void {
    this.log("error", topic, message, data);
  }

  list(): readonly DebugEntry[] {
    return this.entries;
  }

  toJSONL(): string {
    return this.entries.map((entry) => JSON.stringify(entry)).join("\n");
  }

  clear(): void {
    this.entries = [];
    this.notify();
  }
}

export const debugLog = new DebugLog();

if (typeof window !== "undefined") {
  (window as unknown as { __dollarFluDebug?: DebugLog }).__dollarFluDebug = debugLog;
}
