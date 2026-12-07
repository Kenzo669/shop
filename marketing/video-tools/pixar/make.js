// Histoire IA : clips c1.mp4…cN.mp4 + textes « *action* » et bulles par-dessus.
// node make.js <story.json> <dossier_clips> <sortie.mp4>
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const [storyPath, clipsDir, outArg] = process.argv.slice(2);
const S = JSON.parse(fs.readFileSync(storyPath, "utf8")), OUT = path.resolve(outArg), FPS = 30;
// S.shots = [{c: n° du clip, from: début en s, dur: durée en s}] pour un montage libre ; sinon plans de S.shot secondes dans l'ordre
const SHOTS = S.shots || [...Array(Math.round(S.duration / S.shot)).keys()].map((i) => ({ c: i + 1, from: 0, dur: S.shot }));
const n = SHOTS.length;
// S.keep = {"4": 2.2} : ne garder que le début du clip 4 (2,2 s) et le ralentir pour remplir le plan
const slow = (i) => { const k = (S.keep || {})[i + 1];
  return k ? `trim=0:${k},setpts=(PTS-STARTPTS)*${S.shot / k},minterpolate=fps=${FPS}:mi_mode=blend,trim=0:${S.shot}` : `trim=0:${S.shot},setpts=PTS-STARTPTS`; };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pixar-"));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`window.__STORY=${JSON.stringify(S)};`);
  const p = await ctx.newPage();
  await p.goto("file://" + path.join(__dirname, "template.html"));
  for (let f = 0; f < S.duration * FPS; f++) {
    await p.evaluate((t) => window.render(t), f / FPS);
    await p.screenshot({ path: path.join(dir, `o${String(f).padStart(5, "0")}.png`), omitBackground: true });
  }
  await b.close();
  const wav = path.join(dir, "sfx.wav");
  execFileSync("python3", [path.join(__dirname, "sfx.py"), storyPath, wav]);
  const ins = [], fc = [];
  for (let i = 0; i < n; i++) {
    const sh = SHOTS[i];
    ins.push("-i", path.join(clipsDir, `c${sh.c}.mp4`));
    const cut = S.shots ? `trim=${sh.from}:${sh.from + sh.dur},setpts=PTS-STARTPTS` : slow(i);
    fc.push(`[${i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=${FPS},${cut},setsar=1[v${i}]`);
  }
  fc.push(`${[...Array(n).keys()].map((i) => `[v${i}]`).join("")}concat=n=${n}:v=1:a=0[bg]`, `[bg][${n}:v]overlay=0:0:format=auto[v]`, `[${n + 1}:a]loudnorm=I=-14:TP=-1.5:LRA=11[a]`);
  execFileSync("ffmpeg", ["-v", "error", "-y", ...ins, "-framerate", String(FPS), "-i", path.join(dir, "o%05d.png"), "-i", wav,
    "-filter_complex", fc.join(";"), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-t", String(S.duration), "-movflags", "+faststart", OUT]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("vidéo :", OUT, S.duration + "s");
})();
