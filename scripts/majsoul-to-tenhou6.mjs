// Convert Mahjong Soul `fetchGameRecord` responses from an anyRiichi debug-extension capture into
// tenhou.net/6 JSON, using AsaChiri/majsoul-naga (MIT) as a black box.
//
// The userscript runs inside a node:vm context with only the globals its pure converter needs:
// no network, no filesystem, no GM_* APIs, no WebSocket. Its own entry point (window.__majsoulNaga)
// is the only thing we call.
//
// Usage: node scripts/majsoul-to-tenhou6.mjs <capture.json> [outDir=data/logs]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const [capPath, outDir = "data/logs"] = process.argv.slice(2);
if (!capPath) {
  console.error("usage: majsoul-to-tenhou6.mjs <capture.json> [outDir]");
  process.exit(2);
}

const require = createRequire(import.meta.url);
const scriptPath = require.resolve("majsoul-naga/majsoul-naga.user.js");
const quiet = { log() {}, warn() {}, error() {} };
const ctx = vm.createContext({
  window: {},
  document: { addEventListener() {} },
  console: quiet,
  TextDecoder,
  atob,
});
vm.runInContext(fs.readFileSync(scriptPath, "utf8"), ctx, { filename: "majsoul-naga.user.js", timeout: 5000 });
// Build the byte array inside the context so the converter's `instanceof Uint8Array` checks hold.
const convertB64 = vm.runInContext(
  `(b64) => window.__majsoulNaga.recordToTenhou(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))`,
  ctx,
);

const cap = JSON.parse(fs.readFileSync(capPath, "utf8"));
fs.mkdirSync(outDir, { recursive: true });
let n = 0;
for (const e of cap.entries) {
  if (e.name !== ".lq.Lobby.fetchGameRecord" || e.dir !== "in" || !e.rawB64) continue;
  const t = JSON.parse(JSON.stringify(convertB64(e.rawB64))); // copy out of the vm realm
  const file = path.join(outDir, `majsoul-${t.ref}.tenhou6.json`);
  fs.writeFileSync(file, JSON.stringify(t) + "\n");
  console.log(`${file}: ${t.log.length} rounds, players ${t.name.join(" / ")}`);
  n++;
}
if (!n) {
  console.error("no fetchGameRecord responses with rawB64 found");
  process.exit(1);
}
