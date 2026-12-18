import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { FailoverSocket } from "../src/index.js";

class FakeSocket extends EventEmitter {
  constructor(url) { super(); this.url = url; this.readyState = 0; this.sent = []; this.closed = false; }
  open() { this.readyState = 1; this.emit("open"); }
  push(data) { this.emit("message", { data }); }
  send(d) { this.sent.push(d); }
  close() { this.closed = true; this.readyState = 3; }
}

function harness(urls, opts = {}) {
  let t = 0;
  const sockets = [];
  const ws = new FailoverSocket(urls, {
    idleMs: 1000, downAfterMs: 5000, retireDelayMs: 0, checkEveryMs: 1e9,
    now: () => t,
    create: (url) => { const s = new FakeSocket(url); sockets.push(s); return s; },
    ...opts,
  });
  return { ws, sockets, tick: (ms) => { t += ms; ws.check(); } };
}

test("connects to the first endpoint and forwards messages", () => {
  const { ws, sockets } = harness(["wss://a", "wss://b"]);
  const got = [];
  ws.on("message", (d, url) => got.push([d, url]));
  ws.start();
  sockets[0].open();
  sockets[0].push("hello");
  assert.deepEqual(got, [["hello", "wss://a"]]);
  ws.stop();
});

test("fails over round robin when an endpoint goes silent", () => {
  const { ws, sockets, tick } = harness(["wss://a", "wss://b"]);
  const events = [];
  ws.on("failover", (e) => events.push(e.to));
  ws.start();
  tick(1000);
  tick(1000);
  assert.deepEqual(events, ["wss://b", "wss://a"]);
  assert.deepEqual(sockets.map((s) => s.url), ["wss://a", "wss://b", "wss://a"]);
  ws.stop();
});

test("data inside the idle window prevents failover", () => {
  const { ws, sockets, tick } = harness(["wss://a", "wss://b"]);
  let failovers = 0;
  ws.on("failover", () => failovers++);
  ws.start();
  for (let i = 0; i < 5; i++) { tick(900); sockets[0].push("x"); }
  assert.equal(failovers, 0);
  ws.stop();
});

test("the replaced socket is closed and its late events are ignored", () => {
  const { ws, sockets, tick } = harness(["wss://a", "wss://b"]);
  const got = [];
  ws.on("message", (d) => got.push(d));
  ws.start();
  tick(1000);
  assert.equal(sockets[0].closed, true);
  sockets[0].push("stale");
  sockets[1].push("fresh");
  assert.deepEqual(got, ["fresh"]);
  ws.stop();
});

test("emits down once per outage and recovered when data returns", () => {
  const { ws, sockets, tick } = harness(["wss://a"], { idleMs: 1e9 });
  const seen = [];
  ws.on("down", () => seen.push("down"));
  ws.on("recovered", (e) => seen.push(`recovered:${e.downMs}`));
  ws.start();
  tick(5000);
  tick(1000);
  sockets[0].push("x");
  assert.deepEqual(seen, ["down", "recovered:6000"]);
  ws.stop();
});

test("a closed socket triggers immediate failover", () => {
  const { ws, sockets } = harness(["wss://a", "wss://b"]);
  const reasons = [];
  ws.on("failover", (e) => reasons.push(e.reason));
  ws.start();
  sockets[0].emit("close");
  assert.deepEqual(reasons, ["socket closed"]);
  assert.equal(ws.url, "wss://b");
  ws.stop();
});

test("onOpen runs for each new socket, send only works when open", () => {
  const { ws, sockets, tick } = harness(["wss://a", "wss://b"], {
    onOpen: (s) => s.send("subscribe"),
  });
  ws.start();
  assert.equal(ws.send("early"), false);
  sockets[0].open();
  tick(1000);
  sockets[1].open();
  assert.deepEqual(sockets[0].sent, ["subscribe"]);
  assert.deepEqual(sockets[1].sent, ["subscribe"]);
  assert.equal(ws.send("late"), true);
  ws.stop();
});

test("factory errors are emitted, not thrown", () => {
  const ws = new FailoverSocket(["wss://a"], { create: () => { throw new Error("boom"); }, checkEveryMs: 1e9 });
  const errors = [];
  ws.on("error", (e) => errors.push(e.message));
  ws.start();
  assert.deepEqual(errors, ["boom"]);
  ws.stop();
});

test("rejects an empty endpoint list", () => {
  assert.throws(() => new FailoverSocket([]), TypeError);
});

test("down still fires while failing over through dead endpoints", () => {
  const { ws, tick } = harness(["wss://a", "wss://b"], { idleMs: 1000, downAfterMs: 3000 });
  let down = 0, failovers = 0;
  ws.on("down", () => down++);
  ws.on("failover", () => failovers++);
  ws.start();
  for (let i = 0; i < 4; i++) tick(1000);
  assert.equal(failovers, 4);
  assert.equal(down, 1);
  ws.stop();
});
