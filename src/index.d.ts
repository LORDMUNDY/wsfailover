import { EventEmitter } from "node:events";

/** Minimal socket shape: the browser/Node WebSocket API or an EventEmitter-style client. */
export interface SocketLike {
  readyState: number;
  send(data: unknown): void;
  close(): void;
  addEventListener?(type: string, listener: (event: any) => void): void;
  on?(type: string, listener: (event: any) => void): void;
}

export interface FailoverSocketOptions<S extends SocketLike = WebSocket> {
  /** Silence that triggers a switch to the next endpoint. Default 90000. */
  idleMs?: number;
  /** Watchdog interval. Default 5000. */
  checkEveryMs?: number;
  /** Silence that emits "down", once per outage. Default 1800000. */
  downAfterMs?: number;
  /** Grace period before a replaced socket is closed. Default 2000. */
  retireDelayMs?: number;
  /** Socket factory. Defaults to the global WebSocket. */
  create?: (url: string) => S;
  /** Called on every new connection, e.g. to send subscriptions. */
  onOpen?: (socket: S, url: string) => void;
  /** Clock in milliseconds. Defaults to Date.now. */
  now?: () => number;
}

export interface FailoverSocketStats {
  url: string | null;
  attempt: number;
  lastDataAt: number;
  down: boolean;
}

export interface FailoverSocketEvents {
  open: [info: { url: string; attempt: number }];
  message: [data: unknown, url: string];
  failover: [info: { from: string | null; to: string; reason: string }];
  down: [info: { sinceMs: number; attempts: number }];
  recovered: [info: { downMs: number; url: string }];
  error: [error: unknown, url: string];
}

export class FailoverSocket<S extends SocketLike = WebSocket> extends EventEmitter<FailoverSocketEvents> {
  constructor(urls: readonly string[], options?: FailoverSocketOptions<S>);
  readonly urls: string[];
  readonly socket: S | null;
  readonly url: string | null;
  /** Connect to the first endpoint and start the watchdog. */
  start(): this;
  /** Stop the watchdog and close the current socket. */
  stop(): void;
  /** Send on the current socket. Returns false if it is not open. */
  send(data: unknown): boolean;
  /** Run one watchdog pass now. */
  check(): void;
  /** Switch to the next endpoint now. */
  failover(reason?: string): void;
  readonly stats: FailoverSocketStats;
}
