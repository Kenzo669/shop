// Rend la vidéo image par image : bureau 3D de nuit + calque (sous-titres, panneaux).
// node render.js <dossier> [preview]
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const DIR = process.argv[2];
const PREVIEW = process.argv[3] === "preview";
const FPS = 30;
const DURATION = 31.5;
const W = 540, H = 960;

(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await b.newContext({ baseURL: "http://localhost:3123", viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("equipia-theme", "dark"); } catch {}
    // Rendu 3D un peu moins fin que l'écran (beaucoup plus rapide), le texte reste net.
    Object.defineProperty(window, "devicePixelRatio", { get: () => 1.4 });
  });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date("2026-12-03T22:05:00") });
  await p.clock.resume();
  const h = { origin: "http://localhost:3123" };
  await p.request.post("/api/auth/signup", { data: { email: `film${Date.now()}@test.ch`, password: "motdepasse123", name: "Film", orgName: "Atelier Martin", stage: "existing" }, headers: h });
  await p.request.post("/api/demo", { data: { action: "load" }, headers: h });
  await p.goto("/?film");
  await p.waitForFunction(() => window.__film, null, { timeout: 90000 });
  await p.waitForTimeout(4000);
  await p.evaluate(() => {
    let el = document.querySelector("canvas");
    while (el && !/agent pour lui confier/.test(el.innerText || "")) el = el.parentElement;
    el.id = "film-office";
    const st = document.createElement("style");
    st.textContent = `#film-office{position:fixed!important;inset:0!important;z-index:9999!important;border-radius:0!important;margin:0!important;width:100vw!important;height:100vh!important;max-height:none!important;border:0!important}
      #film-office > *:not(:has(canvas)){display:none!important} #film-office div.absolute{opacity:var(--lab,1)} nextjs-portal{display:none!important} body{overflow:hidden!important}`;
    document.head.appendChild(st);
    window.dispatchEvent(new Event("resize"));
  });
  await p.addScriptTag({ content: `window.__WORDS=${fs.readFileSync(path.join(DIR, "words.json"), "utf8")};` });
  await p.addScriptTag({ path: path.join(DIR, "overlay.js") });
  await p.waitForTimeout(3000);
  // Les étiquettes des agents (Léa, Marc…) : on les sélectionne au moment où la voix en parle.
  const selectAgent = (name) =>
    p.evaluate((n) => {
      const el = [...document.querySelectorAll("#film-office div.absolute")].find((d) => d.innerText.trim().startsWith(n));
      el && el.click();
    }, name);

  const cdp = await ctx.newCDPSession(p);
  await p.clock.pauseAt(new Date("2026-12-03T22:05:30"));
  // Plans : [début, fin, [position, cible, fov] de départ, [position, cible, fov] d'arrivée, étiquettes visibles]
  const SHOTS = [
    [0, 2.4, [[0, 17, 21], [0, 0, 0.5], 62], [[0, 13.5, 15.5], [0, 0, 0.5], 60], true],
    [2.4, 5.2, [[2.6, 2.4, -1.6], [0, 1.3, -5], 48], [[1.4, 2.2, -2.4], [0, 1.4, -5], 46], false],
    [5.2, 8.05, [[0, 4.2, 6.5], [0, 0.6, 0], 62], [[1.2, 3.6, 5.2], [0, 0.6, 0], 60], false],
    [8.05, 16.9, [[-1.9, 2.5, -1.9], [0, 1.4, -5], 50], [[-1.1, 2.1, -2.9], [0, 1.45, -5], 46], false],
    [16.9, 19.35, [[-2.0, 2.6, 2.0], [-5, 1.3, -1], 50], [[-2.6, 2.3, 1.2], [-5, 1.35, -1], 46], false],
    [19.35, 20.8, [[-2.0, 2.6, 6.6], [-5, 1.3, 3.5], 50], [[-2.6, 2.3, 5.8], [-5, 1.35, 3.5], 46], false],
    [20.8, 22.7, [[2.0, 2.6, 2.0], [5, 1.3, -1], 50], [[2.6, 2.3, 1.2], [5, 1.35, -1], 46], false],
    [22.7, 31.5, [[0, 9, 11], [0, 0.5, 0.5], 64], [[0, 18, 22], [0, 0, 0.5], 62], true],
  ];
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (k) => k * k * (3 - 2 * k);
  const total = Math.round(DURATION * FPS);
  const picks = PREVIEW ? [1, 6, 9.2, 13, 16.6, 18, 20, 21.5, 23.8, 29.6].map((s) => Math.round(s * FPS)) : null;
  fs.mkdirSync(path.join(DIR, "frames"), { recursive: true });
  for (let f = 0; f < total; f++) {
    const t = f / FPS;
    const sh = SHOTS.find((x) => t >= x[0] && t < x[1]) || SHOTS[SHOTS.length - 1];
    const k = smooth(Math.min(1, (t - sh[0]) / (sh[1] - sh[0])));
    const pose = [0, 1].map((i) => sh[2][i].map((v, j) => lerp(v, sh[3][i][j], k)));
    const fov = lerp(sh[2][2], sh[3][2], k);
    await p.evaluate(([pos, tg, fv, labels]) => {
      const { camera, controls } = window.__film;
      camera.fov = fv; camera.updateProjectionMatrix();
      controls.target.set(...tg); camera.position.set(...pos); controls.update();
      document.getElementById("film-office").style.setProperty("--lab", labels ? "1" : "0");
    }, [pose[0], pose[1], fov, sh[4]]);
    await p.clock.runFor(1000 / FPS);
    if (picks && !picks.includes(f)) continue;
    await p.evaluate((tt) => window.__setT(tt), t);
    const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92, clip: { x: 0, y: 0, width: W, height: H, scale: 2 } });
    fs.writeFileSync(path.join(DIR, "frames", `f${String(f).padStart(5, "0")}.jpg`), Buffer.from(shot.data, "base64"));
    if (f % 60 === 0) console.log(`image ${f}/${total}`);
  }
  await b.close();
})();
