// Foydalanish:
//   node render.mjs                 -> out/reel.mp4 (video + musiqa + effektlar)
//   node render.mjs --preview 2,6.5 -> out/preview/*.png va tekshiruv hisobot
//   node render.mjs --workers 3     -> parallel render
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import cfg from "./config.mjs";
import { buildTimeline } from "./timeline.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "out");
fs.mkdirSync(OUT, { recursive: true });
const arg = (name, def) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? def : process.argv[i + 1];
};

// ---------- ovoz.mp3 bo'lsa gap bo'laklarini topamiz ----------
const voiceFile = ["ovoz.mp3", "../ovoz.mp3"].map((f) => path.join(ROOT, f)).find((f) => fs.existsSync(f));
let voice = null;
if (voiceFile) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", voiceFile, "-af", "silencedetect=noise=-32dB:d=0.35", "-f", "null", "-"], { encoding: "utf8" });
  const txt = r.stderr;
  const dm = /Duration: (\d+):(\d+):([\d.]+)/.exec(txt);
  const dur = dm ? +dm[1] * 3600 + +dm[2] * 60 + +dm[3] : cfg.duration;
  const segs = [];
  let pos = 0, s0 = null;
  for (const line of txt.split("\n")) {
    let m;
    if ((m = /silence_start: ([\d.]+)/.exec(line))) s0 = +m[1];
    if ((m = /silence_end: ([\d.]+)/.exec(line))) {
      if (s0 !== null && s0 - pos > 0.15) segs.push({ start: pos, end: s0 });
      pos = +m[1];
      s0 = null;
    }
  }
  const tailEnd = s0 !== null ? s0 : dur;
  if (tailEnd - pos > 0.15) segs.push({ start: pos, end: tailEnd });
  voice = segs;
  console.log(`ovoz topildi: ${path.basename(voiceFile)} — ${segs.length} ta gap bo'lagi`, segs.map((s) => `${s.start.toFixed(2)}–${s.end.toFixed(2)}`).join(", "));
}

const T = buildTimeline(cfg, voice);
fs.writeFileSync(path.join(OUT, "timeline.json"), JSON.stringify(T, null, 2));
console.log("plakatlar:", T.posters.map((p) => `${p.index + 1}) ${p.start.toFixed(2)}–${p.end.toFixed(2)}s`).join("  "));

// ---------- statik server ----------
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".woff2": "font/woff2", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL = `http://127.0.0.1:${server.address().port}/scene/index.html`;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
async function newPage() {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  page.on("pageerror", (e) => console.error("SAHIFA XATOSI:", e.message));
  page.on("console", (m) => m.type() === "error" && console.error("console:", m.text()));
  await page.addInitScript((tl) => (window.__TIMELINE__ = tl), T);
  await page.goto(URL);
  await page.waitForFunction(() => window.sceneReady === true, null, { timeout: 120000 });
  return page;
}
const b64 = (d) => Buffer.from(d.slice(d.indexOf(",") + 1), "base64");

const preview = arg("preview", null);
if (preview !== null) {
  const dir = path.join(OUT, "preview");
  fs.mkdirSync(dir, { recursive: true });
  const page = await newPage();
  const times = preview.split(",").map(Number);
  const report = [];
  for (const t of times) {
    const t0 = Date.now();
    const data = await page.evaluate((t) => window.renderFrame(t, "image/png"), t);
    fs.writeFileSync(path.join(dir, `t${t.toFixed(2)}.png`), b64(data));
    const c = await page.evaluate((t) => window.checkFrame(t), t);
    report.push(c);
    console.log(`t=${t}s  ${Date.now() - t0}ms  plakat kadrda: ${c.posterInFrame}  yorliq ostida: ${c.posterBelowLabel}  olma plakatni to'smaydi: ${!c.appleOverlapsPoster}  plakat: x ${c.poster.x0.toFixed(0)}–${c.poster.x1.toFixed(0)} y ${c.poster.y0.toFixed(0)}–${c.poster.y1.toFixed(0)}`);
  }
  console.log("matn tekshiruvi:", report[0].texts.map((x) => `${x.i + 1}:${x.ok ? "ok" : "CHIQIB KETDI"}(${x.size}px, ${x.lines} qator)`).join("  "));
  fs.writeFileSync(path.join(dir, "check.json"), JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exit(0);
}

// ---------- to'liq render ----------
const frames = Math.round(T.duration * T.fps);
const workers = +arg("workers", 3);
const framesDir = path.join(OUT, "frames");
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });
let done = 0;
const started = Date.now();
await Promise.all(
  Array.from({ length: workers }, async (_, w) => {
    const page = await newPage();
    for (let f = w; f < frames; f += workers) {
      const data = await page.evaluate((t) => window.renderFrame(t), f / T.fps);
      fs.writeFileSync(path.join(framesDir, `${String(f).padStart(4, "0")}.jpg`), b64(data));
      if (++done % 25 === 0) {
        const el = (Date.now() - started) / 1000;
        console.log(`kadr ${done}/${frames}  (${el.toFixed(0)}s, qoldi ~${((el / done) * (frames - done)).toFixed(0)}s)`);
      }
    }
    await page.close();
  })
);
await browser.close();
server.close();

// ---------- ovoz ----------
const wav = path.join(OUT, "audio.wav");
const py = ["audio.py", path.join(OUT, "timeline.json"), wav];
if (voiceFile) py.push(voiceFile);
execFileSync("python3", py, { cwd: ROOT, stdio: "inherit" });

// ---------- MP4 ----------
const mp4 = path.join(OUT, "reel.mp4");
execFileSync("ffmpeg", [
  "-y", "-hide_banner", "-loglevel", "error",
  "-framerate", String(T.fps), "-i", path.join(framesDir, "%04d.jpg"),
  "-i", wav,
  "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-profile:v", "high",
  "-c:a", "aac", "-b:a", "192k",
  "-t", String(T.duration), "-movflags", "+faststart", mp4,
], { stdio: "inherit" });
fs.rmSync(framesDir, { recursive: true, force: true });
console.log("tayyor:", mp4);
