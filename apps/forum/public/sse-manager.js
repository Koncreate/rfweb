// src/scripts/sse-manager.ts
var INITIAL_BACKOFF_MS = 1000;
var MAX_BACKOFF_MS = 30000;
var BACKOFF_MULTIPLIER = 2;
var RECONNECT_RATE_LIMIT = 10;
var RATE_WINDOW_MS = 60000;

class SSEManager {
  connections = new Map;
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
  connect(url, options) {
    const key = String(url);
    const existing = this.connections.get(key);
    if (existing) {
      existing.close();
    }
    const managed = new ManagedConnection(key, String(url), this, options);
    this.connections.set(key, managed);
    return managed.eventSource;
  }
  closeAll() {
    for (const [, conn] of this.connections) {
      conn.close();
    }
    this.connections.clear();
  }
  pauseAll() {
    for (const conn of this.connections.values()) {
      conn.pause();
    }
  }
  resumeAll() {
    for (const conn of this.connections.values()) {
      conn.resume();
    }
  }
  remove(key) {
    this.connections.delete(key);
  }
}

class ManagedConnection {
  key;
  url;
  manager;
  opts;
  _eventSource = null;
  attempt = 0;
  paused = false;
  closed = false;
  reconnectTimer = null;
  rateTimestamps = [];
  constructor(key, url, manager, opts) {
    this.key = key;
    this.url = url;
    this.manager = manager;
    this.opts = opts;
    this.connect();
  }
  get eventSource() {
    if (!this._eventSource || this._eventSource.readyState === EventSource.CLOSED) {
      this.connect();
    }
    return this._eventSource;
  }
  pause() {
    this.paused = true;
    this.closeSource();
  }
  resume() {
    this.paused = false;
    if (!this._eventSource || this._eventSource.readyState === EventSource.CLOSED) {
      this.attempt = 0;
      this.connect();
    }
  }
  close() {
    this.closed = true;
    this.clearTimers();
    this.closeSource();
  }
  connect() {
    if (this.closed || this.paused)
      return;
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
      es.addEventListener("error", (err) => {
        this.opts?.onError?.(err);
        this.scheduleReconnect();
      });
    } catch (err) {
      console.error("SSE connection failed:", err);
      this.scheduleReconnect();
    }
  }
  scheduleReconnect() {
    if (this.closed || this.paused)
      return;
    this.attempt++;
    this.opts?.onReconnect?.(this.attempt);
    const backoff = Math.min(INITIAL_BACKOFF_MS * Math.pow(BACKOFF_MULTIPLIER, this.attempt - 1), MAX_BACKOFF_MS);
    const jitter = backoff * (0.75 + Math.random() * 0.5);
    const delayMs = Math.round(jitter);
    this.reconnectTimer = setTimeout(() => this.connect(), delayMs);
  }
  closeSource() {
    if (this._eventSource) {
      try {
        this._eventSource.close();
      } catch {}
      this._eventSource = null;
    }
  }
  clearTimers() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
  rateLimitCheck() {
    const now = Date.now();
    this.rateTimestamps = this.rateTimestamps.filter((t) => now - t < RATE_WINDOW_MS);
    if (this.rateTimestamps.length >= RECONNECT_RATE_LIMIT) {
      return false;
    }
    this.rateTimestamps.push(now);
    return true;
  }
  rateLimitRetryAfter() {
    const now = Date.now();
    const oldest = this.rateTimestamps[0];
    if (!oldest)
      return 1000;
    return Math.max(RATE_WINDOW_MS - (now - oldest), 1000);
  }
}
if (typeof window !== "undefined") {
  const init = () => {
    if (!window.__sseManager) {
      window.__sseManager = new SSEManager;
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}
