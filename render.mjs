// node render.mjs stills [f1,f2,...] | node render.mjs frames a-b | node render.mjs total      (output: out/stills, out/frames)
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const [mode = "stills", arg = ""] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf" };
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
page.on("pageerror", (e) => console.error("PAGE", e.message));
await page.route("http://app/**", (r) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
  return r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" });
});
await page.goto("http://app/web/index.html");
await page.waitForFunction("window.story || window.loadError", null, { timeout: 120000 });
const err = await page.evaluate("window.loadError"); if (err) { console.error(err); process.exit(1); }
const info = await page.evaluate("({total: story.total, shots: story.shots})");
if (mode === "total") console.log(info.total);
else {
  let list;
  if (mode === "frames") { const [a, b] = arg.split("-").map(Number); list = Array.from({ length: Math.min(b, info.total - 1) - a + 1 }, (_, i) => a + i); }
  else list = arg ? arg.split(",").map(Number) : info.shots.map(([a, n]) => a + Math.floor(n * 0.7));
  const dir = path.join(ROOT, "out", mode === "frames" ? "frames" : "stills"); fs.mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  for (const f of list) { const url = await page.evaluate((i) => story.frame(i), f); fs.writeFileSync(path.join(dir, `f${String(f).padStart(5, "0")}.jpg`), Buffer.from(url.slice(url.indexOf(",") + 1), "base64")); }
  console.log(`${list.length} frames, ${((Date.now() - t0) / 1000 / list.length).toFixed(2)} s/frame (total ${info.total})`);
}
await browser.close();
