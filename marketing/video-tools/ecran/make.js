// Monte la vidéo à partir des captures (capture.js). node make.js <story.json> <dossier captures> <sortie.mp4>
// story.voice (chemin, relatif au json) + story.tempo : voix off accélérée ; sinon piste muette.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const story = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const dir = path.resolve(process.argv[3]), out = path.resolve(process.argv[4]), FPS = 30;
const shots = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(dir, "shots.json"), "utf8")).shots.map((s) => [s.id, s]));
// la zone visée vient de la capture (champ rempli) ; « marge », « cpa » pointent dans le tableau ; sinon focus donné à la main
const steps = story.steps.map((s) => ({ ...s, focus: s.focus === undefined ? null : typeof s.focus === "string" ? (shots[s.img][s.focus] ?? shots[s.focus].focus) : s.focus }));
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-"));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`window.__CFG=${JSON.stringify({ ...story, steps, dir: "file://" + dir })};`);
  const p = await ctx.newPage();
  await p.goto("file://" + path.join(__dirname, "marge.html"));
  await p.waitForFunction(() => Object.values(window.__sizes).every((i) => i.complete && i.naturalWidth));
  for (let f = 0; f < story.end * FPS; f++) {
    await p.evaluate((t) => window.render(t), f / FPS);
    await p.screenshot({ path: path.join(tmp, `f${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
  }
  await b.close();
  const audio = story.voice
    ? ["-i", path.resolve(path.dirname(process.argv[2]), story.voice), "-af", `atempo=${story.tempo || 1},apad,atrim=0:${story.end},loudnorm=I=-14:TP=-1.5:LRA=11`]
    : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(tmp, "f%05d.jpg"), ...audio,
    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "44100", "-t", String(story.end), "-movflags", "+faststart", out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("vidéo :", out, story.end + "s");
})();
