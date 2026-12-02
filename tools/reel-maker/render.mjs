#!/usr/bin/env node
// Renders a reel frame by frame: stage/index.html in headless Chromium (540x960 at 2x = 1080x1920, 30 fps),
// window.REEL.render(t) for every frame, JPEG frames piped into ffmpeg, then the voice from tts.py is added.
// Usage: node render.mjs <reel.json> <out_dir>   (out_dir must hold voice.wav + timeline.json from tts.py)
// Env: FPS (30), ONLY_STILLS=1 renders a few stills to <out_dir>/stills/ without a video.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const [reelPath, outDir] = process.argv.slice(2);
if (!reelPath || !outDir) { console.error("usage: render.mjs <reel.json> <out_dir>"); process.exit(2); }
const FPS = Number(process.env.FPS || 30);
const reel = JSON.parse(await readFile(reelPath, "utf8"));
const timeline = JSON.parse(await readFile(join(outDir, "timeline.json"), "utf8"));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };
const server = createServer(async (req, res) => {
  try {
    const p = resolve(HERE, "." + decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!p.startsWith(HERE)) { res.writeHead(403).end(); return; }
    const body = await readFile(p);
    res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ["--font-render-hinting=none", "--disable-lcd-text"] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${base}/stage/index.html`, { waitUntil: "load" });
const info = await page.evaluate(([r, t]) => window.REEL.init(r, t), [reel, timeline]);
console.log(`stage ready: ${info.groups} visual groups, ${info.total}s`);

const shot = () => page.screenshot({ type: "jpeg", quality: 92, clip: { x: 0, y: 0, width: 540, height: 960 } });

if (process.env.ONLY_STILLS) {
  await mkdir(join(outDir, "stills"), { recursive: true });
  for (const s of timeline.scenes) {
    for (const f of [0.35, 0.75]) {
      const t = s.start + s.voice_at + s.voice * f;
      await page.evaluate((x) => window.REEL.render(x), t);
      await writeFile(join(outDir, "stills", `${s.id}-${Math.round(f * 100)}.jpg`), await shot());
    }
  }
} else {
  const frames = Math.ceil(timeline.total * FPS);
  const silent = join(outDir, "silent.mp4");
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), silent], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((r, j) => ff.on("close", (c) => (c === 0 ? r() : j(new Error("ffmpeg " + c)))));
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    await page.evaluate((x) => window.REEL.render(x), i / FPS);
    const buf = await shot();
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(`frame ${i}/${frames} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await done;
  const final = join(outDir, `${reel.id}.mp4`);
  await new Promise((r, j) => {
    const p = spawn("ffmpeg", ["-v", "error", "-y", "-i", silent, "-i", join(outDir, "voice.wav"),
      "-filter_complex", "[1:a]highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000[a]",
      "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-shortest", "-movflags", "+faststart", final], { stdio: "inherit" });
    p.on("close", (c) => (c === 0 ? r() : j(new Error("mux " + c))));
  });
  console.log(`wrote ${final} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

await browser.close();
server.close();
if (errors.length) { console.error("page errors:\n" + errors.join("\n")); process.exit(1); }
