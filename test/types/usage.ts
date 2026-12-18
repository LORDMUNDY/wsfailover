// Compile-only check of the public types: tsc --noEmit
import { FailoverSocket, type FailoverSocketOptions } from "../../src/index.js";

const options: FailoverSocketOptions = {
  idleMs: 60_000,
  onOpen: (socket, url) => socket.send(JSON.stringify({ subscribe: url })),
};

const ws = new FailoverSocket(["wss://a.example.com", "wss://b.example.com"], options);
ws.on("failover", ({ from, to, reason }) => console.log(from, to, reason));
ws.on("down", ({ sinceMs }) => console.log(sinceMs.toFixed(0)));
ws.on("message", (data, url) => console.log(url, data));
const started: FailoverSocket = ws.start();
const sent: boolean = started.send("ping");
const down: boolean = ws.stats.down;
console.log(sent, down);

// @ts-expect-error urls must be strings
new FailoverSocket([1, 2]);
// @ts-expect-error unknown event payload shape
ws.on("down", (info: { nope: string }) => info);
