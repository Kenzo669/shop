// Vidéo « texte jaune » sans voix. node make.js <beats.json> <sortie.mp4>
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const beats = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const OUT = path.resolve(process.argv[3]), FPS = 30;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jaune-"));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`window.__BEATS=${JSON.stringify(beats)};`);
  const p = await ctx.newPage();
  await p.goto("file://" + path.join(__dirname, "template.html"));
  for (let f = 0; f < beats.duration * FPS; f++) {
    await p.evaluate((t) => window.render(t), f / FPS);
    await p.screenshot({ path: path.join(dir, `f${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
  }
  await b.close();
  // musique originale + bruitages (libres de droits)
  const wav = path.join(dir, "music.wav");
  execFileSync("python3", [path.join(__dirname, "music.py"), process.argv[2], wav]);
  const voice = beats.voice ? ["-i", path.resolve(path.dirname(process.argv[2]), beats.voice)] : [];
  const af = beats.voice ? ["-filter_complex", "[1:a]volume=0.35[s];[2:a][s]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11[a]", "-map", "0:v", "-map", "[a]"] : ["-af", "loudnorm=I=-14:TP=-1.5:LRA=11"];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(dir, "f%05d.jpg"), "-i", wav, ...voice,
    ...af, "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-shortest", "-movflags", "+faststart", OUT]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("vidéo :", OUT, beats.duration + "s");
})();
