// Render the marble pictures of the specialist section (assets/rack-*.webp).
//
// Uses the page's own renderer (assets/glass.js) in headless Chrome, so the
// pictures match the live scenes: one marble per skill, on the block's colour.
// macOS with Google Chrome and Node 22+. No packages needed.
//
// Usage: node scripts/render-marbles.mjs [outDir [name ...]]   all pictures, or only the named ones
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "../.."), OUT = process.argv[2] || join(ROOT, "assets");
const CHROME = process.env.CHROMIUM_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const orange = [1, 0.25, 0.006], green = [0.004, 0.36, 0.11], violet = [0.16, 0.015, 0.6], rose = [0.86, 0.03, 0.22], blue = [0.012, 0.055, 0.6], clear = null;
// name, block colour, rows of marbles from the back, glass colours, picture size
const RACKS = [
  { name: "layout", ground: [255, 205, 40], rows: [4, 3], glass: [clear, rose, green, blue, violet, clear, rose], size: [720, 480] },
  { name: "3d", ground: [200, 190, 255], rows: [2, 2], glass: [rose, clear, orange, blue], size: [720, 480] },
  { name: "motion", ground: [255, 134, 70], rows: [5, 5], glass: [clear, rose, blue, clear, green, green, clear, rose, clear, blue], size: [1180, 440] },
  { name: "react", ground: [140, 205, 250], rows: [3, 2], glass: [violet, clear, blue, rose, clear], size: [720, 480] },
  { name: "server", ground: [212, 247, 233], rows: [3, 3], glass: [green, blue, orange, rose, violet, green], size: [720, 480] },
  { name: "plan", ground: [255, 158, 200], rows: [2, 2], glass: [blue, orange, clear, violet], size: [720, 480] },
  { name: "game", ground: [198, 236, 74], rows: [2, 2], glass: [rose, clear, violet, orange], size: [720, 480] },
];
const PATCH = `
    if (globalThis.RACK) {
      var K = globalThis.RACK, V = [[1, 0.95, 0.86], [1, 0.80, 0.04], [0.10, 0.45, 1], [1, 0.36, 0.55], [0.20, 0.90, 0.62]], at = 0, deep = K.rows.length, most = Math.max.apply(null, K.rows);
      var eye = [0, 6.4, 8.6], f = norm([0, -5.9, -8.6]), r = norm(cross(f, [0, 1, 0]));
      view = { eye: eye, f: f, r: r, u: cross(r, f), zoom: K.zoom, sx: 0, sy: 0 }; colour = K.ground; ground = linear(colour); n = 0; mark = -1;
      K.rows.forEach(function (m, z) { for (var x = 0; x < m; x++) {
        var k = skin(K.glass[at] || CLEAR, !K.glass[at], K.glass[at] ? V[(at * 2 + K.seed) % 5] : at % 2 ? [0.9, 0.03, 0.2] : [0.03, 0.13, 0.9], CUTS[(at * 3 + K.seed) % 7][0], CUTS[(at * 3 + K.seed) % 7][1], CUTS[(at * 3 + K.seed) % 7][2]);
        ballU.set([(x - (most - 1) / 2 + (m < most ? 0.5 : z % 2 && m === most ? 0.5 : 0) - (K.rows[1] === most ? 0.25 : 0)) * 2.06, 1, (z - (deep - 1) / 2) * 1.8, 1], n * 4); toneU.set(k.tone, n * 4); veinU.set(k.vein, n * 4); spinU.set(balls[at + 3].q, n * 4); n++; at++;
      } });
    }`;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://x").pathname.replace(/^\/$/, "/index.html");
  try {
    let body = readFileSync(join(ROOT, path));
    if (path === "/assets/glass.js") {
      const mark = "    var c = view.f[1] < -0.05", text = body.toString();
      if (!text.includes(mark)) throw new Error("glass.js changed: patch point not found");
      body = text.replace(mark, PATCH + "\n" + mark);
    }
    res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = 9900 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ["--headless=new", "--hide-scrollbars", "--use-angle=metal", "--enable-gpu", "--user-data-dir=" + mkdtempSync(join(tmpdir(), "rack-")), "--remote-debugging-port=" + port, "about:blank"], { stdio: "ignore" });
try {
  let tab;
  for (let i = 0; i < 50 && !tab; i++) { await wait(200); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch {} }
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const open = {}; ws.onmessage = (e) => { const m = JSON.parse(e.data); open[m.id]?.(m.result || m.error); };
  const send = (method, params = {}) => new Promise((r) => { open[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  await send("Page.enable");
  const only = process.argv.slice(3);
  for (const [seed, rack] of RACKS.entries()) {
    if (only.length && !only.includes(rack.name)) continue;
    const [width, height] = rack.size, most = Math.max(...rack.rows) + (rack.rows[0] === rack.rows[1] ? 0.5 : 0);
    const zoom = Math.min(2.5, (width / height) * 10.4 * 0.84 / (most * 2.06));
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1.5, mobile: false });
    const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", { source: "globalThis.RACK=" + JSON.stringify({ ...rack, seed, zoom }) });
    await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` }); await wait(1500);
    await send("Runtime.evaluate", { expression: "document.head.insertAdjacentHTML('beforeend','<style>main,header,.float,.skip{visibility:hidden!important}</style>');scrollTo({top:document.querySelector('#context').offsetTop,behavior:'instant'})" });
    await wait(3500);
    const shot = await send("Page.captureScreenshot", { format: "webp", quality: 82 }), data = Buffer.from(shot.data, "base64");
    writeFileSync(join(OUT, `rack-${rack.name}.webp`), data); console.log(`rack-${rack.name}.webp ${Math.round(data.length / 1024)} KB`);
    await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  }
} finally { chrome.kill(); server.close(); }
