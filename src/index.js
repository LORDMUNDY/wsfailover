import { EventEmitter } from "node:events";

/**
 * A supervised WebSocket that fails over across several endpoints.
 *
 * Plain WebSocket clients have one failure mode that is easy to miss: the
 * socket stays "open" but stops delivering data. The process looks alive,
 * output looks like a quiet market, and nothing recovers. This client treats
 * silence as failure. If no message arrives within `idleMs`, it opens a socket
 * to the next endpoint, and only then retires the old one.
 *
 * Events
 *   open      { url, attempt }        a socket is connected
 *   message   (data, url)             a frame arrived
 *   failover  { from, to, reason }    switching endpoint
 *   down      { sinceMs, attempts }   no data for longer than downAfterMs (once per outage)
 *   recovered { downMs, url }         data is flowing again after a "down"
 *   error     (err, url)             socket error (never thrown)
 */
export class FailoverSocket extends EventEmitter {
  /**
   * @param {string[]} urls              endpoints, tried round robin
   * @param {object}   [opts]
   * @param {number}   [opts.idleMs=90000]       silence that triggers failover
   * @param {number}   [opts.checkEveryMs=5000]  watchdog interval
   * @param {number}   [opts.downAfterMs=1800000] silence that emits "down"
   * @param {number}   [opts.retireDelayMs=2000] grace before closing a replaced socket
   * @param {(url:string)=>object} [opts.create] socket factory (defaults to global WebSocket)
   * @param {(socket:object, url:string)=>void} [opts.onOpen] e.g. send a subscription
   * @param {()=>number} [opts.now]      clock, injectable for tests
   */
  constructor(urls, opts = {}) {
    super();
    if (!Array.isArray(urls) || urls.length === 0) throw new TypeError("urls must be a non empty array");
    this.urls = urls.slice();
    this.idleMs = opts.idleMs ?? 90_000;
    this.checkEveryMs = opts.checkEveryMs ?? 5_000;
    this.downAfterMs = opts.downAfterMs ?? 30 * 60_000;
    this.retireDelayMs = opts.retireDelayMs ?? 2_000;
    this.create = opts.create ?? ((url) => new globalThis.WebSocket(url));
    this.onOpen = opts.onOpen;
    this.now = opts.now ?? Date.now;

    this.attempt = 0;
    this.socket = null;
    this.url = null;
    this.lastDataAt = 0;   // last real frame, drives "down"
    this.idleSince = 0;    // last frame or failover, drives the idle switch
    this.downSince = null;
    this.timer = null;
    this.stopped = true;
  }

  /** Connect to the first endpoint and start the watchdog. */
  start() {
    if (!this.stopped) return this;
    this.stopped = false;
    this.lastDataAt = this.idleSince = this.now();
    this.#connect();
    this.timer = setInterval(() => this.check(), this.checkEveryMs);
    this.timer.unref?.();
    return this;
  }

  /** Stop the watchdog and close the current socket. */
  stop() {
    this.stopped = true;
    clearInterval(this.timer);
    this.timer = null;
    this.#retire(this.socket, 0);
    this.socket = null;
  }

  /** Send on the current socket. Returns false if it is not open. */
  send(data) {
    const s = this.socket;
    if (!s || s.readyState !== 1) return false;
    s.send(data);
    return true;
  }

  /** One watchdog pass. Public so callers and tests can drive it directly. */
  check() {
    if (this.stopped) return;
    const now = this.now();
    const silent = now - this.lastDataAt;
    if (silent >= this.downAfterMs && this.downSince === null) {
      this.downSince = this.lastDataAt;
      this.emit("down", { sinceMs: silent, attempts: this.attempt });
    }
    const idle = now - this.idleSince;
    if (idle >= this.idleMs) this.failover(`no data for ${formatMs(idle)}`);
  }

  /** Switch to the next endpoint now. */
  failover(reason = "manual") {
    const from = this.url;
    this.attempt++;
    const to = this.urls[this.attempt % this.urls.length];
    this.emit("failover", { from, to, reason });
    // Give the new endpoint a full idle window. The "down" clock keeps running.
    this.idleSince = this.now();
    this.#connect();
  }

  get stats() {
    return { url: this.url, attempt: this.attempt, lastDataAt: this.lastDataAt, down: this.downSince !== null };
  }

  #connect() {
    const previous = this.socket;
    const url = this.urls[this.attempt % this.urls.length];
    let socket;
    try {
      socket = this.create(url);
    } catch (err) {
      this.emit("error", err, url);
      return;
    }
    this.socket = socket;
    this.url = url;

    on(socket, "open", () => {
      if (socket !== this.socket) return;
      this.emit("open", { url, attempt: this.attempt });
      try { this.onOpen?.(socket, url); } catch (err) { this.emit("error", err, url); }
    });
    on(socket, "message", (ev) => {
      if (socket !== this.socket) return;
      this.lastDataAt = this.idleSince = this.now();
      if (this.downSince !== null) {
        const downMs = this.lastDataAt - this.downSince;
        this.downSince = null;
        this.emit("recovered", { downMs, url });
      }
      this.emit("message", ev && typeof ev === "object" && "data" in ev ? ev.data : ev, url);
    });
    on(socket, "error", (ev) => {
      if (socket !== this.socket) return;
      this.emit("error", ev?.error ?? ev, url);
    });
    on(socket, "close", () => {
      if (socket !== this.socket || this.stopped) return;
      this.failover("socket closed");
    });

    // Retire the old socket only after the replacement exists. Its late events are ignored above.
    this.#retire(previous, this.retireDelayMs);
  }

  #retire(socket, delay) {
    if (!socket) return;
    const close = () => { try { socket.close(); } catch { /* already closed */ } };
    if (delay > 0) setTimeout(close, delay).unref?.();
    else close();
  }
}

function on(target, type, fn) {
  if (typeof target.addEventListener === "function") target.addEventListener(type, fn);
  else if (typeof target.on === "function") target.on(type, fn);
}

function formatMs(ms) {
  return ms < 10_000 ? `${Math.round(ms)}ms` : `${Math.round(ms / 1000)}s`;
}
