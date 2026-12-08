// Capture les vrais écrans « factures en retard → relance » d'Équipia pour la vidéo impayés.
// Pré-requis : npx next dev -p 3123. node capture-impayes.js <dossier de sortie>
// shortcut: l'app n'a pas de clé IA ici, la relance de Marc est écrite dans la base (même format que draft_email + record_invoice_reminder) ; relancer le vrai agent si une clé est configurée.
const { chromium } = require("playwright");
const Database = require("better-sqlite3");
const fs = require("fs"), path = require("path");
const OUT = path.resolve(process.argv[2]); fs.mkdirSync(OUT, { recursive: true });
const eur = (n) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2 }) + " €";
const fr = (d) => d.split("-").reverse().join(".");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ baseURL: "http://localhost:3123", viewport: { width: 1000, height: 1300 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); p.setDefaultTimeout(30000); const h = { origin: "http://localhost:3123" };
  await p.request.post("/api/auth/signup", { data: { email: `i${Date.now()}@test.ch`, password: "motdepasse123", name: "Noah", orgName: "Studio Noah", stage: "new" }, headers: h });
  await p.request.post("/api/demo", { data: { action: "load" }, headers: h });
  const prep = async () => {
    await p.goto("/", { waitUntil: "domcontentloaded", timeout: 60000 }); await p.waitForTimeout(6000);
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} canvas{display:none!important} *{animation:none!important;transition:none!important}" });
    await p.evaluate(() => document.querySelectorAll("button").forEach((x) => { if (/Assistant/.test(x.innerText) && getComputedStyle(x).position === "fixed") x.style.display = "none"; }));
  };
  const shots = [];
  const rel = (bb, fb) => ({ x: (bb.x - fb.x) / fb.width, y: (bb.y - fb.y) / fb.height, w: bb.width / fb.width, h: bb.height / fb.height });
  const factures = async (id, nav = true) => {
    if (nav) {
    await p.getByRole("button", { name: /Compta & TVA/ }).dispatchEvent("click");
    await p.getByRole("button", { name: "Factures", exact: true }).dispatchEvent("click");
    }
    await p.waitForTimeout(1500);
    const sec = p.locator("table").last().locator("xpath=ancestor::div[.//button[contains(.,'Nouvelle facture')]][1]");
    await sec.evaluate((e) => e.scrollIntoView({ block: "center" }));
    const fb = await sec.boundingBox();
    const f = {};
    f.retard = rel(await sec.getByText("Dont en retard").locator("..").boundingBox(), fb);
    const btn = sec.getByRole("button", { name: /Faire rentrer l'argent/ });
    const bb = await btn.boundingBox({ timeout: 2000 }).catch(() => null); if (bb) f.bouton = rel(bb, fb);
    const late = sec.locator("tbody tr.bg-red-50\\/60");
    const r0 = await late.first().boundingBox(), r1 = await late.last().boundingBox();
    f.lignes = rel({ x: r0.x, y: r0.y, width: r0.width, height: r1.y + r1.height - r0.y }, fb);
    await p.screenshot({ path: path.join(OUT, id + ".png"), clip: fb }); // pas de element.screenshot : la page n'est jamais « stable »
    shots.push({ id, ...f });
  };
  await prep(); await factures("factures");

  // Marc prépare les relances (une par facture en retard) puis les enregistre
  const { invoices } = await (await p.request.get("/api/invoices")).json();
  const late = invoices.filter((i) => i.en_retard);
  const orgs = path.resolve("data/orgs");
  const org = fs.readdirSync(orgs).map((d) => path.join(orgs, d)).sort((a, z) => fs.statSync(z).mtimeMs - fs.statSync(a).mtimeMs)[0];
  const db = new Database(path.join(org, "bureau.db"));
  const ins = db.prepare("INSERT INTO emails (direction, status, from_addr, to_addr, subject, body, agent_id) VALUES ('out', 'draft', NULL, ?, ?, ?, 'compta')");
  for (const i of late.reverse()) {
    ins.run(i.client_email || "", `Facture ${i.number} — petit rappel`,
      `Bonjour,\n\nSauf erreur de notre part, la facture ${i.number} de ${eur(i.total_ttc)} (échéance le ${fr(i.due_date)}) n'est pas encore réglée. Un simple oubli peut arriver !\n\nVous pouvez la régler par virement (coordonnées sur la facture). Si c'est déjà fait, merci d'ignorer ce message.\n\nBelle journée,\nNoah — Studio Noah`);
    db.prepare("UPDATE invoices SET reminder_count = reminder_count + 1, last_reminder = date('now') WHERE id = ?").run(i.id);
  }
  db.close();

  await p.waitForTimeout(7000); await factures("factures-relancees", false); // usePoll recharge les factures toutes les 5 s
  // le brouillon de relance dans l'onglet Mails
  await p.getByRole("button", { name: /Mails/ }).first().dispatchEvent("click");
  await p.waitForTimeout(1500);
  const card = p.getByText("Rédigé par").first().locator("..");
  await card.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const cb = await card.boundingBox();
  const sub = rel(await card.locator("input").nth(1).boundingBox(), cb), send = rel(await card.getByRole("button", { name: "Valider et envoyer" }).boundingBox(), cb);
  await p.screenshot({ path: path.join(OUT, "brouillon.png"), clip: cb });
  shots.push({ id: "brouillon", objet: sub, envoyer: send });
  fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify({ shots, late: late.map((i) => [i.number, i.client, i.total_ttc]) }, null, 1));
  console.log(JSON.stringify(late.map((i) => [i.number, i.client, i.total_ttc, i.due_date])));
  await b.close();
})();
