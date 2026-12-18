// Offline demo: three fake endpoints, the first one goes silent while "open".
// usage: node examples/simulated.js
import { EventEmitter } from "node:events";
import { FailoverSocket } from "../src/index.js";

class FakeSocket extends EventEmitter {
  constructor(url, behaviour) {
    super();
    this.url = url;
    this.readyState = 0;
    setTimeout(() => { this.readyState = 1; this.emit("open"); }, 20);
    if (behaviour === "streams") {
      this.timer = setInterval(() => this.emit("message", { data: `tick from ${url}` }), 100);
    }
  }
  send() {}
  close() { clearInterval(this.timer); this.readyState = 3; }
}

const behaviour = {
  "wss://silent.example.com": "silent",   // stays open, never sends
  "wss://healthy.example.com": "streams",
};

let ticks = 0;
const ws = new FailoverSocket(["wss://silent.example.com", "wss://healthy.example.com"], {
  idleMs: 500,
  checkEveryMs: 100,
  downAfterMs: 2_000,
  retireDelayMs: 50,
  create: (url) => new FakeSocket(url, behaviour[url]),
});

const t0 = Date.now();
const at = () => `${String(Date.now() - t0).padStart(5)} ms`;
ws.on("open", ({ url }) => console.log(`${at()}  open      ${url}`));
ws.on("failover", ({ from, to, reason }) => console.log(`${at()}  failover  ${from} -> ${to} (${reason})`));
ws.on("message", (data) => { if (++ticks <= 3) console.log(`${at()}  message   ${data}`); });

ws.start();
setTimeout(() => {
  ws.stop();
  console.log(`${at()}  stopped   ${ticks} messages received after failover`);
}, 1_500);
