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
  // accroche : story.hook = { clip, dur, cap } → clip (relatif au json) + légende, collé devant
  if (story.hook) {
    const hk = story.hook, png = path.join(tmp, "cap.png"), seg = path.join(tmp, "hook.mp4"), body = path.join(tmp, "body.mp4");
    const b2 = await chromium.launch(), p2 = await (await b2.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 })).newPage();
    await p2.setContent(`<style>body{margin:0;font-family:Inter,Arial,sans-serif}#c{position:absolute;top:80px;left:20px;right:20px;text-align:center;color:#fff;font-weight:900;font-size:44px;line-height:1.1;text-shadow:0 3px 0 #000,0 0 18px #000,0 0 6px #000}b{color:#facc15}</style><div id=c>${hk.cap}</div>`);
    await p2.screenshot({ path: png, omitBackground: true }); await b2.close();
    const rp = (x) => path.resolve(path.dirname(process.argv[2]), x);
    // hook.clip (vidéo) ou hook.image (image fixe, zoom lent centré sur hook.cx = 0..1) ; hook.audio sinon silence
    const src = hk.clip ? ["-i", rp(hk.clip)] : ["-loop", "1", "-framerate", "30", "-i", rp(hk.image)];
    const fit = hk.clip ? "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
      : `scale=-2:2400,crop=1350:2400:(iw-1350)*${hk.cx ?? 0.5}:0,zoompan=z='1+0.12*on/${Math.round(hk.dur * 30)}':x='iw/2-iw/zoom/2':y='ih/3-ih/zoom/3':d=1:s=1080x1920:fps=30`;
    // hook.clipAudio : garder le son du clip (personnage qui parle)
    const aud = hk.clipAudio ? [] : hk.audio ? ["-i", rp(hk.audio)] : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
    execFileSync("ffmpeg", ["-v", "error", "-y", ...src, "-i", png, ...aud,
      "-filter_complex", `[0:v]${fit},fps=30,setsar=1[v];[v][1:v]overlay=0:0[o];[${hk.clipAudio ? 0 : 2}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad,loudnorm=I=-14:TP=-1.5:LRA=11[a]`, "-map", "[o]", "-map", "[a]",
      "-t", String(hk.dur), "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "44100", seg]);
    fs.renameSync(out, body);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", seg, "-i", body, "-filter_complex", "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "44100", "-movflags", "+faststart", out]);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("vidéo :", out, story.end + "s");
})();
