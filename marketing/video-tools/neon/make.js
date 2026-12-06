// Fabrique une vidéo complète à partir d'un dossier contenant voix.mp3, words.json et story.json.
// node make.js <dossier> <sortie.mp4> [preview]
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const TOOLS = __dirname;
const DIR = path.resolve(process.argv[2]);
const OUT = path.resolve(process.argv[3] || path.join(DIR, "video.mp4"));
const PREVIEW = process.argv[4] === "preview";
const FPS = 30, WORKERS = 4;
const words = JSON.parse(fs.readFileSync(path.join(DIR, "words.json"), "utf8"));
const story = fs.readFileSync(path.join(DIR, "story.json"), "utf8");
const CUT = JSON.parse(story).cut; // coupe la voix à cet instant (ex. retirer « lien dans la bio »)
const DURATION = Math.ceil((words[words.length - 1][2] + 1.6) * 10) / 10;

async function page(b) {
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`window.__WORDS=${JSON.stringify(words)};window.__STORY=${story};`);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("file://" + path.join(TOOLS, "template.html"));
  return [p, errs];
}

(async () => {
  const b = await chromium.launch();
  const out = path.join(DIR, PREVIEW ? "preview" : "frames");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const [p0, errs0] = await page(b);
  const sfx = await p0.evaluate(() => window.sfx());
  // Aperçu : une image au milieu de chaque scène
  const total = Math.round(DURATION * FPS);
  let frames;
  if (PREVIEW) {
    const cuts = [0, ...sfx.whoosh.map((x) => x + 0.1), DURATION];
    frames = cuts.slice(0, -1).map((c, i) => Math.round((cuts[i + 1] - 0.2) * FPS));
    frames.push(Math.round((DURATION - 0.3) * FPS));
  } else frames = [...Array(total).keys()];
  const shoot = async (p, list) => {
    for (const f of list) {
      await p.evaluate((t) => window.render(t), f / FPS);
      await p.screenshot({ path: path.join(out, `f${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    }
  };
  const pages = [[p0, errs0]];
  for (let i = 1; i < (PREVIEW ? 1 : WORKERS); i++) pages.push(await page(b));
  await Promise.all(pages.map(([p], i) => shoot(p, frames.filter((_, k) => k % pages.length === i))));
  const errs = pages.flatMap((x) => x[1]);
  await b.close();
  if (errs.length) { console.error("ERREURS", [...new Set(errs)]); process.exit(1); }
  if (PREVIEW) { console.log("aperçu :", out); return; }

  // Mixage : voix + bruitages placés automatiquement
  const inputs = ["-i", path.join(DIR, "voix.mp3")];
  const parts = [], labels = [];
  let n = 1;
  for (const [kind, vol] of [["pop", 0.35], ["whoosh", 0.45], ["hit", 0.6]])
    for (const t of sfx[kind]) {
      inputs.push("-i", path.join(TOOLS, kind + ".wav"));
      const ms = Math.max(0, Math.round(t * 1000));
      parts.push(`[${n}:a]adelay=${ms}|${ms},volume=${vol}[s${n}]`);
      labels.push(`[s${n}]`);
      n++;
    }
  const mix = path.join(DIR, "mix.wav");
  execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex",
    `${parts.join(";")};[0:a]${CUT ? `atrim=0:${CUT},afade=t=out:st=${CUT - 0.08}:d=0.08,` : ""}apad[v];[v]${labels.join("")}amix=inputs=${n}:normalize=0:duration=first[a]`,
    "-map", "[a]", "-t", String(DURATION), mix]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(out, "f%05d.jpg"), "-i", mix,
    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", OUT]);
  fs.rmSync(out, { recursive: true, force: true });
  console.log("vidéo :", OUT, DURATION + "s");
})();
