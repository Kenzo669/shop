// Vidéo « guide gratuit » à partir du PDF. node make.js <guide.pdf> <voix.mp3> <sortie.mp4>
// Les temps (t) suivent les mots de la voix : « gratuitement », « complet », « abonne-toi / commente / l'envoie ».
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const [pdf, voice, out] = process.argv.slice(2).map((p) => path.resolve(p));
const FPS = 30, DUR = 8.8, T = { stamp: 0.56, fan: 1.8, steps: [4.67, 5.52, 6.56] };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ebook-"));
  execFileSync("pdftoppm", ["-r", "80", "-png", pdf, path.join(dir, "p")]);
  const pages = fs.readdirSync(dir).filter((f) => f.startsWith("p")).sort().map((f) => "file://" + path.join(dir, f));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`window.__CFG=${JSON.stringify({ pages, t: T })};`);
  const p = await ctx.newPage();
  await p.goto("file://" + path.join(__dirname, "promo.html"));
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  for (let f = 0; f < DUR * FPS; f++) {
    await p.evaluate((t) => window.render(t), f / FPS);
    await p.screenshot({ path: path.join(dir, `f${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
  }
  await b.close();
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(dir, "f%05d.jpg"), "-i", voice,
    "-af", `apad,atrim=0:${DUR},loudnorm=I=-14:TP=-1.5:LRA=11`, "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-t", String(DUR), "-movflags", "+faststart", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("vidéo :", out, DUR + "s");
})();
