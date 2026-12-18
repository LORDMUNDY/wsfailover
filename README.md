```text
wsfailover

supervised websocket client that fails over across endpoints
when data stops arriving. zero dependencies. node 22+.

> the problem
  a websocket can stay "open" and simply stop delivering data.
  the process looks alive, the output looks like a quiet market,
  and nothing ever recovers. wsfailover treats silence as failure.

> what it does
  - idle watchdog: no frame within idleMs, switch endpoint
  - round robin across any number of endpoints
  - new socket first, old socket retired after, late events ignored
  - separate outage clock: one "down" per outage, "recovered" after
  - onOpen hook to (re)send subscriptions on every new socket
  - never throws from socket callbacks; errors are events

> install
  npm install github:lordmundy/wsfailover

> test
  npm test        10 tests, node:test, no dependencies
```

[![ci](https://github.com/LORDMUNDY/wsfailover/actions/workflows/ci.yml/badge.svg)](https://github.com/LORDMUNDY/wsfailover/actions/workflows/ci.yml)

```text
> usage
```

```js
import { FailoverSocket } from "wsfailover";

const ws = new FailoverSocket(
  ["wss://node-a.example.com", "wss://node-b.example.com"],
  {
    idleMs: 60_000,           // switch endpoint after 60 s of silence
    downAfterMs: 30 * 60_000, // emit "down" after 30 min without data
    onOpen: (socket) => socket.send(JSON.stringify({ op: "subscribe", channel: "updates" })),
  },
);

ws.on("message", (data, url) => { /* handle frame */ });
ws.on("failover", ({ from, to, reason }) => { /* log or alert */ });
ws.on("down", ({ sinceMs }) => { /* page someone */ });
ws.on("recovered", ({ downMs }) => { /* all clear */ });

ws.start();
```

```text
> options
  idleMs          90000       silence that triggers a switch to the next endpoint
  downAfterMs     1800000     silence that emits "down" (once per outage)
  checkEveryMs    5000        watchdog interval
  retireDelayMs   2000        grace period before a replaced socket is closed
  onOpen(s, url)              called on every new connection
  create(url)     WebSocket   socket factory, injectable for tests or other clients
  now()           Date.now    clock, injectable for tests

> events
  open · message · failover · down · recovered · error

> methods
  start() · stop() · send(data) · check() · failover(reason) · stats

> design notes
  - silence is the failure signal. close and error events are not
    enough: providers that hit rate limits often keep the socket
    open and stop sending.
  - two clocks. the idle clock resets on every failover so each
    endpoint gets a full window. the outage clock only resets on
    real data, so "down" still fires while cycling dead endpoints.
  - replace, then retire. closing a socket before its replacement
    exists leaves a gap, and some clients emit errors after close.
    the old socket is ignored at once and closed after a grace period.

built by lordmundy · mit license
```
