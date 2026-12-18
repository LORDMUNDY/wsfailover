// Connect to real endpoints with the global WebSocket (Node 22+).
// usage: node examples/live.js wss://first.example.com wss://second.example.com
import { FailoverSocket } from "../src/index.js";

const urls = process.argv.slice(2);
if (urls.length === 0) {
  console.error("usage: node examples/live.js <wss-url> [wss-url ...]");
  process.exit(1);
}

const ws = new FailoverSocket(urls, { idleMs: 30_000, downAfterMs: 5 * 60_000 });

ws.on("open", ({ url, attempt }) => console.log(`open      ${url} (attempt ${attempt})`));
ws.on("message", (data, url) => console.log(`message   ${url} ${String(data).slice(0, 80)}`));
ws.on("failover", ({ from, to, reason }) => console.log(`failover  ${from} -> ${to}: ${reason}`));
ws.on("down", ({ sinceMs }) => console.log(`down      no data for ${Math.round(sinceMs / 1000)}s`));
ws.on("recovered", ({ downMs, url }) => console.log(`recovered ${url} after ${Math.round(downMs / 1000)}s`));
ws.on("error", (err, url) => console.log(`error     ${url} ${err?.message ?? err}`));

ws.start();
process.on("SIGINT", () => { ws.stop(); process.exit(0); });
