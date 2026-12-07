// Capture les vrais écrans d'Équipia (produits & rentabilité) pour la vidéo « combien il reste vraiment ».
// Pré-requis : npx next dev -p 3123. node capture.js <dossier de sortie>
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const OUT = path.resolve(process.argv[2]); fs.mkdirSync(OUT, { recursive: true });
const P = { name: "Mini-projecteur 4K", supplier: "AliExpress", price_ttc: 29.9, cost_ht: 9, shipping_cost: 4.5, packaging_cost: 0.5, ad_cost: 12 };
// ordre des champs du formulaire (Sector.tsx, PRODUCT_FORM_FIELDS sans les champs de stock)
const IDX = { cost_ht: 0, shipping_cost: 1, packaging_cost: 2, ad_cost: 6, price_ttc: 7 };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ baseURL: "http://localhost:3123", viewport: { width: 1000, height: 1300 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); const h = { origin: "http://localhost:3123" };
  await p.request.post("/api/auth/signup", { data: { email: `e${Date.now()}@test.ch`, password: "motdepasse123", name: "Noah", orgName: "Ma Boutique", stage: "new" }, headers: h });
  await p.request.post("/api/sector", { data: { action: "set_sector", sector: "dropshipping" }, headers: h });
  await p.goto("/"); await p.waitForTimeout(6000);
  await p.addStyleTag({ content: "nextjs-portal{display:none!important} canvas{display:none!important} *{animation:none!important;transition:none!important}" });
  // cache le bouton flottant « Assistant » qui recouvre le formulaire
  await p.evaluate(() => document.querySelectorAll("button").forEach((x) => { if (/Assistant/.test(x.innerText) && getComputedStyle(x).position === "fixed") x.style.display = "none"; }));
  await p.getByRole("button", { name: /Produits & rentabilité/ }).dispatchEvent("click");
  await p.getByRole("button", { name: "+ Produit" }).dispatchEvent("click");
  const form = p.locator("div.rounded-lg.border.bg-slate-50").first();
  await form.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const shots = [];
  const snap = async (id, focus) => {
    const fb = await form.boundingBox();
    let f = null;
    if (focus) { const bb = await focus.boundingBox(); f = { x: (bb.x - fb.x) / fb.width, y: (bb.y - fb.y) / fb.height, w: bb.width / fb.width, h: bb.height / fb.height }; }
    await form.screenshot({ path: path.join(OUT, id + ".png") });
    shots.push({ id, focus: f });
  };
  await snap("vide", null);
  const nameIn = form.getByPlaceholder("Nom du produit");
  await nameIn.fill(P.name); await form.getByPlaceholder("Fournisseur").fill(P.supplier); await snap("nom", nameIn);
  for (const k of ["price_ttc", "cost_ht", "shipping_cost", "packaging_cost", "ad_cost"]) {
    const inp = form.locator("label").nth(IDX[k]).locator("input");
    await inp.fill(String(P[k])); await snap(k, inp);
  }
  await form.getByRole("button", { name: "Enregistrer" }).dispatchEvent("click");
  await p.waitForTimeout(1500);
  const table = p.locator("table").last(); await table.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await table.screenshot({ path: path.join(OUT, "tableau.png") });
  const tb = await table.boundingBox();
  const cell = (i) => table.locator("tbody tr").first().locator("td").nth(i).boundingBox();
  const m = await cell(5), c = await cell(6);
  const rel = (bb) => ({ x: (bb.x - tb.x) / tb.width, y: (bb.y - tb.y) / tb.height, w: bb.width / tb.width, h: bb.height / tb.height });
  shots.push({ id: "tableau", marge: rel(m), cpa: rel(c) });
  const row = await table.locator("tbody tr").first().innerText();
  fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify({ shots, row }, null, 1));
  console.log(row.replace(/\s+/g, " "));
  await b.close();
})();
