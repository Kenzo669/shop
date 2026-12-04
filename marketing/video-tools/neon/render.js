// node render.js <dossier> [preview|full]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const DIR = process.argv[2], MODE = process.argv[3] || "full";
const FPS = 30, DURATION = 29.6;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const words = fs.readFileSync(path.join(DIR, "words.json"), "utf8");
  await ctx.addInitScript(`window.__WORDS=${words};`);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("file://" + path.join(DIR, "scene.html"));
  const out = path.join(DIR, MODE === "preview" ? "preview" : "frames");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const list = MODE === "preview" ? [0.5, 2.6, 5, 7.9, 10.6, 12.5, 14.8, 17.8, 22.8, 27.6] : null;
  const total = Math.round(DURATION * FPS);
  const frames = list ? list.map((s) => Math.round(s * FPS)) : [...Array(total).keys()];
  for (const f of frames) {
    await p.evaluate((t) => window.render(t), f / FPS);
    await p.screenshot({ path: path.join(out, `f${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 93 });
  }
  if (errs.length) console.log("ERREURS", errs);
  await b.close();
})();
