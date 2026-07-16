

const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;
const BACKOFF_MULTIPLIER = 2;
const RECONNECT_RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60000;

type SSEManagerOptions = {
  onReconnect?: (attempt: number) => void;
  onError?: (err: Event) => void;
};

class SSEManager {
  private connections = new Map<string, ManagedConnection>();

  constructor() {

    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", () => this.closeAll());
      window.addEventListener("popstate", () => this.closeAll());

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.pauseAll();
        } else {
          this.resumeAll();
        }
      });
    }
  }


  connect(
    url: string | URL,
    options?: SSEManagerOptions,
  ): EventSource {
    const key = String(url);

    const existing = this.connections.get(key);
    if (existing) {
      existing.close();
    }

    const managed = new ManagedConnection(key, String(url), this, options);
    this.connections.set(key, managed);
    return managed.eventSource;
  }


  closeAll(): void {
    for (const [, conn] of this.connections) {
      conn.close();
    }
    this.connections.clear();
  }


  private pauseAll(): void {
    for (const conn of this.connections.values()) {
      conn.pause();
    }
  }


  private resumeAll(): void {
    for (const conn of this.connections.values()) {
      conn.resume();
    }
  }


  private remove(key: string): void {
    this.connections.delete(key);
  }
}

class ManagedConnection {
  private key: string;
  private url: string;
  private manager: SSEManager;
  private opts: SSEManagerOptions | undefined;
  private _eventSource: EventSource | null = null;
  private attempt = 0;
  private paused = false;
  private closed = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private rateTimestamps: number[] = [];

  constructor(
    key: string,
    url: string,
    manager: SSEManager,
    opts?: SSEManagerOptions,
  ) {
    this.key = key;
    this.url = url;
    this.manager = manager;
    this.opts = opts;
    this.connect();
  }

  get eventSource(): EventSource {

    if (!this._eventSource || this._eventSource.readyState === EventSource.CLOSED) {
      this.connect();
    }
    return this._eventSource!;
  }

  pause(): void {
    this.paused = true;
    this.closeSource();
  }

  resume(): void {
    this.paused = false;
    if (!this._eventSource || this._eventSource.readyState === EventSource.CLOSED) {
      this.attempt = 0;
      this.connect();
    }
  }

  close(): void {
    this.closed = true;
    this.clearTimers();
    this.closeSource();
  }

  private connect(): void {
    if (this.closed || this.paused) return;

    this.clearTimers();
    this.closeSource();

    if (!this.rateLimitCheck()) {

      const retryAfter = this.rateLimitRetryAfter();
      this.reconnectTimer = setTimeout(() => this.connect(), retryAfter);
      return;
    }

    try {
      const es = new EventSource(this.url);
      this._eventSource = es;

      es.addEventListener("open", () => {
        this.attempt = 0;
      });

      es.addEventListener("error", (err: Event) => {
        this.opts?.onError?.(err);
        this.scheduleReconnect();
      });
    } catch (err) {
      console.error("SSE connection failed:", err);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.closed || this.paused) return;

    this.attempt++;
    this.opts?.onReconnect?.(this.attempt);

    const backoff = Math.min(
      INITIAL_BACKOFF_MS * Math.pow(BACKOFF_MULTIPLIER, this.attempt - 1),
      MAX_BACKOFF_MS,
    );

    const jitter = backoff * (0.75 + Math.random() * 0.5);
    const delayMs = Math.round(jitter);

    this.reconnectTimer = setTimeout(() => this.connect(), delayMs);
  }

  private closeSource(): void {
    if (this._eventSource) {
      try { this._eventSource.close(); } catch {}
      this._eventSource = null;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }


  private rateLimitCheck(): boolean {
    const now = Date.now();

    this.rateTimestamps = this.rateTimestamps.filter(t => now - t < RATE_WINDOW_MS);
    if (this.rateTimestamps.length >= RECONNECT_RATE_LIMIT) {
      return false;
    }
    this.rateTimestamps.push(now);
    return true;
  }

  private rateLimitRetryAfter(): number {
    const now = Date.now();
    const oldest = this.rateTimestamps[0];
    if (!oldest) return 1000;
    return Math.max(RATE_WINDOW_MS - (now - oldest), 1000);
  }
}

if (typeof window !== "undefined") {
  const init = () => {
    if (!(window as any).__sseManager) {
      (window as any).__sseManager = new SSEManager();
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}
