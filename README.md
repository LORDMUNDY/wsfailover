```text
wsfailover

supervised websocket client that fails over across endpoints
when data stops arriving. zero dependencies. node 22+.

> the problem
  a websocket can stay "open" and simply stop delivering data.
  the process looks alive, the output looks like a quiet
  market, and nothing ever recovers. wsfailover treats silence
  as failure.

> what it does
  - idle watchdog: no frame within idleMs, switch endpoint
  - round robin across any number of endpoints
  - new socket first, old socket retired after, late events
    ignored
  - separate outage clock: one "down" per outage, "recovered"
    after
  - onOpen hook to (re)send subscriptions on every new socket
  - never throws from socket callbacks; errors are events

> install
  npm install github:LORDMUNDY/wsfailover

> test
  npm test            14 tests, node:test, no dependencies
  npm run coverage    100% of lines, 95% gate in ci

> types
  typescript types included: src/index.d.ts
```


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
  idleMs          90000       silence that triggers a switch
                              to the next endpoint
  downAfterMs     1800000     silence that emits "down" (once
                              per outage)
  checkEveryMs    5000        watchdog interval
  retireDelayMs   2000        grace period before a replaced
                              socket is closed
  onOpen(s, url)              called on every new connection
  create(url)     WebSocket   socket factory, injectable for
                              tests or other clients
  now()           Date.now    clock, injectable for tests

> events
  open · message · failover · down · recovered · error

> methods
  start() · stop() · send(data) · check() · failover(reason)
  stats

> design notes
  - silence is the failure signal. close and error events are
    not enough: providers that hit rate limits often keep the
    socket open and stop sending.
  - two clocks. the idle clock resets on every failover so
    each endpoint gets a full window. the outage clock only
    resets on real data, so "down" still fires while cycling
    dead endpoints.
  - replace, then retire. closing a socket before its
    replacement exists leaves a gap, and some clients emit
    errors after close. the old socket is ignored at once and
    closed after a grace period.

mit license
```

```text
> examples
  npm run example     offline: silent endpoint, then failover
  npm run live -- <wss urls>
                      real endpoints, see examples/live.js

> files
  src/index.js        the client, about 170 lines
  src/index.d.ts      typescript types
  test/               14 tests plus a type check
```

<p><a href="https://github.com/LORDMUNDY/wsfailover/actions/workflows/ci.yml"><img src="https://github.com/LORDMUNDY/wsfailover/actions/workflows/ci.yml/badge.svg" alt="ci"></a> <a href="https://github.com/LORDMUNDY/wsfailover/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-mit-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff" alt="license: mit"></a> <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D22-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff&logo=nodedotjs&logoColor=00e5ff" alt="node: >=22"></a> <a href="https://github.com/LORDMUNDY/wsfailover/blob/main/package.json"><img src="https://img.shields.io/badge/dependencies-0-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff" alt="dependencies: 0"></a> <a href="https://github.com/LORDMUNDY/wsfailover/tree/main/test"><img src="https://img.shields.io/badge/tests-14%20passing-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff" alt="tests: 14 passing"></a> <a href="https://github.com/LORDMUNDY/wsfailover/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/coverage-100%25-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff" alt="coverage: 100%"></a> <a href="https://github.com/LORDMUNDY/wsfailover/blob/main/src/index.d.ts"><img src="https://img.shields.io/badge/types-included-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff&logo=typescript&logoColor=00e5ff" alt="types: included"></a> <a href="https://github.com/LORDMUNDY/wsfailover/actions/workflows/codeql.yml"><img src="https://github.com/LORDMUNDY/wsfailover/actions/workflows/codeql.yml/badge.svg" alt="codeql"></a> <a href="https://github.com/LORDMUNDY/wsfailover/releases/latest"><img src="https://img.shields.io/badge/release-v1.1.0-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff" alt="release: v1.1.0"></a></p>

<p><a href="https://github.com/LORDMUNDY"><img src="https://avatars.githubusercontent.com/u/370743645?v=4&s=40" width="20" height="20" alt="LORDMUNDY"></a><a href="https://github.com/LORDMUNDY"><img src="https://img.shields.io/badge/built%20by-LORDMUNDY-00e5ff?style=flat-square&labelColor=1c1c1c&color=00e5ff" height="20" alt="built by LORDMUNDY"></a></p>
