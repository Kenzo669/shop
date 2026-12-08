// Application de bureau Équipia : lance le serveur embarqué puis l'affiche dans une fenêtre.
const { app, BrowserWindow, shell, utilityProcess, dialog } = require("electron");
const net = require("net");
const path = require("path");
const fs = require("fs");
// Adresses du service Équipia (passerelle IA et page d'abonnement), renseignées dans desktop/package.json.
const { equipia: SERVICE = {} } = require("./package.json");

// Dossier des données : nom sans accent, identique sur toutes les plateformes.
app.setName("Équipia");
app.setPath("userData", path.join(app.getPath("appData"), "Equipia"));

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let win = null;
let server = null;
let quitting = false;
const logFile = () => path.join(app.getPath("userData"), "equipia.log");
const log = (msg) => {
  try {
    fs.appendFileSync(logFile(), `[${new Date().toISOString()}] ${msg}\n`);
  } catch {}
};

// Port fixe si possible : la session reste valide d'un lancement à l'autre
// et l'adresse de retour des connexions (Google…) ne change pas.
function freePort(start = 3210, end = 3240) {
  return new Promise((resolve, reject) => {
    const tryPort = (p) => {
      if (p > end) return reject(new Error("Aucun port libre"));
      const s = net.createServer();
      s.once("error", () => tryPort(p + 1));
      s.once("listening", () => s.close(() => resolve(p)));
      s.listen(p, "127.0.0.1");
    };
    tryPort(start);
  });
}

async function waitForServer(url, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      const r = await fetch(url, { redirect: "manual" });
      if (r.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Le serveur n'a pas démarré à temps");
}

function serverDir() {
  // Installé : dans les ressources de l'application. En développement : desktop/server.
  const packed = path.join(process.resourcesPath, "server");
  return fs.existsSync(packed) ? packed : path.join(__dirname, "server");
}

const SPLASH = `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:radial-gradient(ellipse at top left,#eef2ff,#f8fafc 45%,#f1f5f9);color:#1b1530">
<div style="text-align:center"><div style="width:72px;height:72px;margin:0 auto 18px;border-radius:20px;background:linear-gradient(135deg,#8b5cf6,#ec4899,#fbbf24);display:grid;place-items:center;color:#fff;font-size:36px;box-shadow:0 12px 30px rgba(139,92,246,.35)">✦</div>
<div style="font-size:22px;font-weight:700">Équipia</div><div style="margin-top:6px;color:#64748b;font-size:14px">Votre équipe arrive au bureau…</div></div></body></html>`)}`;

async function start() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: "Équipia",
    backgroundColor: "#f8fafc",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.loadURL(SPLASH);

  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const dataDir = path.join(app.getPath("userData"), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const dir = serverDir();
  log(`démarrage du serveur ${dir} sur ${origin}`);

  server = utilityProcess.fork(path.join(dir, "server.js"), [], {
    cwd: dir,
    stdio: "pipe",
    serviceName: "Équipia serveur",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      DATA_DIR: dataDir,
      APP_URL: origin,
      EQUIPIA_DESKTOP: "1",
      EQUIPIA_GATEWAY_URL: process.env.EQUIPIA_GATEWAY_URL || SERVICE.gatewayUrl || "",
      EQUIPIA_SHOP_URL: process.env.EQUIPIA_SHOP_URL || SERVICE.shopUrl || "",
      // Client OAuth Google de type « application de bureau » : pour ce type, Google ne considère pas le secret comme confidentiel.
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || SERVICE.googleClientId || "",
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || SERVICE.googleClientSecret || "",
      MICROSOFT_CLIENT_ID: process.env.MICROSOFT_CLIENT_ID || SERVICE.microsoftClientId || "",
      DROPBOX_APP_KEY: process.env.DROPBOX_APP_KEY || SERVICE.dropboxAppKey || "",
      // Empreinte (SHA-256) de l'adresse du propriétaire d'Équipia : lui seul peut utiliser sa propre clé API Claude.
      EQUIPIA_OWNER_EMAIL_SHA256: SERVICE.ownerEmailSha256 || "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  server.stdout?.on("data", (d) => log(String(d).trim()));
  server.stderr?.on("data", (d) => log(String(d).trim()));
  server.on("exit", (code) => {
    log(`serveur arrêté (code ${code})`);
    if (!quitting) {
      dialog.showErrorBox("Équipia s'est arrêté", `Le moteur d'Équipia s'est arrêté (code ${code}).\nDétails : ${logFile()}`);
      app.quit();
    }
  });

  try {
    await waitForServer(`${origin}/login`);
  } catch (e) {
    dialog.showErrorBox("Équipia ne démarre pas", `${e.message}.\nDétails : ${logFile()}`);
    app.quit();
    return;
  }

  // Les liens qui ouvrent un nouvel onglet (aide, console Anthropic…) partent dans le navigateur.
  // Les fichiers d'Équipia (devis, factures, plannings, site) : le navigateur n'a pas la session,
  // on les télécharge depuis le logiciel puis on les ouvre avec l'application habituelle (Aperçu, Excel…).
  // Les documents (devis, factures, notes) deviennent un vrai PDF, ouvert dans Aperçu ; les tableaux s'ouvrent dans Excel/Numbers.
  const downloads = () => {
    const dir = path.join(app.getPath("downloads"), "Équipia");
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  };
  async function openAsPdf(url) {
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop()).replace(/\.\w+$/, ".pdf");
    const w = new BrowserWindow({ show: false, webPreferences: { session: win.webContents.session, javascript: false } });
    try {
      if (/\.html?$/i.test(url)) await w.loadURL(url);
      else await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(textPage(await (await win.webContents.session.fetch(url)).text())));
      const pdf = await w.webContents.printToPDF({ printBackground: true, pageSize: "A4" });
      const file = path.join(downloads(), name);
      fs.writeFileSync(file, pdf);
      shell.openPath(file);
    } catch {
      win.webContents.downloadURL(url); // en dernier recours, le fichier tel quel
    } finally {
      w.destroy();
    }
  }
  win.webContents.setWindowOpenHandler(({ url }) => {
    // Le site internet reste une page web (ouverte dans le navigateur) ; le reste devient un PDF.
    if (url.startsWith(origin + "/") && /\/api\/files\/(?!site-internet)[^?#]+\.(html?|md|txt)$/i.test(url)) openAsPdf(url);
    else if (url.startsWith(origin + "/")) win.webContents.downloadURL(url);
    else if (/^(https?|mailto):/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.session.on("will-download", (_e, item) => {
    const file = path.join(downloads(), item.getFilename());
    item.setSavePath(file);
    item.once("done", (_ev, state) => {
      if (state === "completed") shell.openPath(file);
    });
  });
  win.loadURL(origin);
  checkUpdates();
}

/** Texte ou Markdown écrit par un agent → page propre à imprimer (titres, gras, puces). */
function textPage(txt) {
  const esc = txt.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = esc
    .split("\n")
    .map((l) =>
      /^### /.test(l) ? `<h3>${l.slice(4)}</h3>` : /^## /.test(l) ? `<h2>${l.slice(3)}</h2>` : /^# /.test(l) ? `<h1>${l.slice(2)}</h1>`
        : /^\s*[-*] /.test(l) ? `<li>${l.replace(/^\s*[-*] /, "")}</li>` : l.trim() ? `<p>${l}</p>` : "",
    )
    .join("\n")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  return `<!doctype html><meta charset="utf-8"><style>body{font:13px/1.55 -apple-system,"Segoe UI",Helvetica,sans-serif;color:#111;margin:48px}h1{font-size:22px}h2{font-size:17px;margin-top:22px}h3{font-size:14px}p{margin:4px 0}li{margin:2px 0 2px 18px}</style>${body}`;
}

// Mises à jour automatiques (Windows et Linux ; sur Mac il faut une app signée).
function checkUpdates() {
  if (!app.isPackaged) return;
  if (process.platform === "darwin") return checkMacUpdate();
  try {
    const { autoUpdater } = require("electron-updater");
    autoUpdater.logger = { info: log, warn: log, error: log, debug: () => {} };
    autoUpdater.checkForUpdatesAndNotify().catch((e) => log(`mise à jour : ${e.message}`));
  } catch (e) {
    log(`mise à jour indisponible : ${e.message}`);
  }
}

// Mac (app non signée, pas de mise à jour silencieuse) : on prévient qu'une nouvelle version existe
// et on ouvre le bon fichier à télécharger. « Plus tard » ne redemande pas avant 3 jours pour cette version.
const parseVersion = (v) => (String(v).match(/\d+/g) || []).slice(0, 3).map(Number);
const isNewer = (a, b) => {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};

async function checkMacUpdate() {
  const stateFile = path.join(app.getPath("userData"), "mise-a-jour.json");
  try {
    const r = await fetch("https://api.github.com/repos/Kenzo669/shop/releases/latest", {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Equipia-desktop" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) return log(`mise à jour Mac : GitHub ${r.status}`);
    const rel = await r.json();
    const latest = parseVersion(rel.tag_name).join(".");
    if (!isNewer(latest, app.getVersion())) return;
    let state = {};
    try {
      state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    } catch {}
    if (state.version === latest && Date.now() - (state.at || 0) < 3 * 24 * 3600 * 1000) return;
    const asset = (rel.assets || []).find((a) => a.name === `Equipia-mac-${process.arch}.dmg`);
    const url = asset ? asset.browser_download_url : rel.html_url;
    const { response } = await dialog.showMessageBox(win, {
      type: "info",
      buttons: ["Télécharger", "Plus tard"],
      defaultId: 0,
      cancelId: 1,
      title: "Mise à jour d'Équipia",
      message: `Une nouvelle version d'Équipia est disponible (${latest}).`,
      detail:
        "Cliquez sur Télécharger, ouvrez le fichier reçu puis glissez Équipia dans le dossier Applications en choisissant « Remplacer ». " +
        `Vos données sont conservées. Vous avez actuellement la version ${app.getVersion()}.`,
    });
    if (response === 0) {
      shell.openExternal(url);
    } else {
      fs.writeFileSync(stateFile, JSON.stringify({ version: latest, at: Date.now() }));
    }
  } catch (e) {
    log(`mise à jour Mac : ${e.message}`);
  }
}

app.on("second-instance", () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.on("before-quit", () => {
  quitting = true;
  server?.kill();
});

app.on("window-all-closed", () => app.quit());

app.whenReady().then(start);
