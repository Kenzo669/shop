// Fonctions de gestion « classiques » : calculs exacts, sans IA (donc sans coût en tokens).
// Les agents les utilisent comme outils, et l'interface les affiche directement.
import fs from "fs";
import path from "path";
import { db, filesDir, getCompanyProfile, getSetting } from "./db";
import { formatMoney, type VatRegime } from "./country";
import { getCountry, getCountryInfo, getDocLang } from "./company";
import { DOC_LABELS, docDate } from "./doc-i18n";
import { invoicesToChase, listQuotes, prospectsDue, timeSavedSummary } from "./sales";

const round = (n: number) => Math.round(n * 100) / 100;
const eur = (n: number) => formatMoney(n, getCountry());
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// ---------------------------------------------------------------- TVA

export type { VatRegime };
export function getVatRegime(): VatRegime {
  const c = getCountryInfo();
  const r = getSetting<VatRegime>("vat_regime", c.defaultRegime);
  return c.regimes.some((x) => x.id === r) ? r : c.defaultRegime;
}

type Tx = { date: string; label: string; category: string; amount: number; vat_rate: number };

type Amounts = { base: number; tva: number };
type Lines = Record<string, number | Amounts>;

/**
 * Prépare les montants de la déclaration de taxe du pays (CA3, décompte AFC, grilles belges, UStVA, modelo 303,
 * VAT return…) à partir du journal, en comptabilité d'encaissements : recettes = ventes encaissées, dépenses = achats payés (TTC).
 * Les numéros de cases sont ceux des formulaires officiels connus ; ils restent à vérifier sur le formulaire en vigueur.
 */
export function vatReturn(from: string, to: string) {
  const rows = db
    .prepare("SELECT date, label, category, amount, vat_rate FROM transactions WHERE date >= ? AND date <= ? ORDER BY date")
    .all(from, to) as Tx[];
  const sales: Record<string, Amounts> = {};
  const buys: Record<string, Amounts> = {};
  let exempt = 0;
  let purchasesNet = 0; // tous les achats hors taxe
  let assetsBase = 0;
  let otherBuysBase = 0;
  let deductibleAssets = 0;
  let deductibleOther = 0;
  for (const r of rows) {
    const ht = r.amount / (1 + r.vat_rate / 100);
    const vat = r.amount - ht;
    if (r.amount >= 0) {
      if (r.vat_rate === 0) exempt += r.amount;
      else {
        const k = String(r.vat_rate);
        sales[k] ??= { base: 0, tva: 0 };
        sales[k].base += ht;
        sales[k].tva += vat;
      }
    } else {
      purchasesNet += -ht;
      const k = String(r.vat_rate);
      buys[k] ??= { base: 0, tva: 0 };
      buys[k].base += -ht;
      buys[k].tva += -vat;
      if (/immobilisation/i.test(r.category)) {
        deductibleAssets += -vat;
        assetsBase += -ht;
      } else {
        deductibleOther += -vat;
        otherBuysBase += -ht;
      }
    }
  }
  const line = (rate: number): Amounts => ({ base: round(sales[rate]?.base ?? 0), tva: round(sales[rate]?.tva ?? 0) });
  const totalBase = round(Object.values(sales).reduce((t, x) => t + x.base, 0));
  const collected = round(Object.values(sales).reduce((t, x) => t + x.tva, 0));
  const deductible = round(deductibleAssets + deductibleOther);
  const net = round(collected - deductible);
  const pay = net > 0 ? net : 0;
  const credit = net < 0 ? -net : 0;
  const country = getCountryInfo();
  let lignes: Lines;
  let note = "";
  switch (country.id) {
    case "CH":
      lignes = {
        "200 — Total des contre-prestations (hors TVA)": round(totalBase + exempt),
        "220 — Prestations exonérées": round(exempt),
        "289 — Total des déductions": round(exempt),
        "299 — Chiffre d'affaires imposable": totalBase,
        "303 — Taux normal 8,1 %": line(8.1),
        "313 — Taux réduit 2,6 %": line(2.6),
        "343 — Taux spécial hébergement 3,8 %": line(3.8),
        "399 — Total de l'impôt dû": collected,
        "400 — Impôt préalable sur coûts en matériel et prestations": round(deductibleOther),
        "405 — Impôt préalable sur investissements": round(deductibleAssets),
        "479 — Total impôt préalable": deductible,
        "500 — Montant à payer": pay,
        "510 — Solde en faveur de l'entreprise": credit,
      };
      break;
    case "BE":
      lignes = {
        "00 — Opérations à 0 %": round(exempt),
        "01 — Opérations à 6 %": line(6),
        "02 — Opérations à 12 %": line(12),
        "03 — Opérations à 21 %": line(21),
        "82 — Achats de biens et services divers (base)": round(otherBuysBase),
        "83 — Biens d'investissement (base)": round(assetsBase),
        "54 — TVA due sur les opérations": collected,
        "59 — TVA déductible": deductible,
        "71 — Taxe due à l'État": pay,
        "72 — Somme due par l'État": credit,
      };
      note = "Les achats de marchandises destinées à la revente vont en grille 81 : à reclasser si besoin.";
      break;
    case "FR":
      lignes = {
        "A1 — Ventes et prestations (HT)": totalBase,
        "E — Opérations non imposables": round(exempt),
        "08 — Taux normal 20 %": line(20),
        "9B — Taux réduit 10 %": line(10),
        "09 — Taux réduit 5,5 %": line(5.5),
        "Taux particulier 2,1 %": line(2.1),
        "16 — Total TVA brute due": collected,
        "19 — TVA déductible sur immobilisations": round(deductibleAssets),
        "20 — TVA déductible sur autres biens et services": round(deductibleOther),
        "23 — Total TVA déductible": deductible,
        "25 — Crédit de TVA": credit,
        "28 — TVA nette due": pay,
      };
      break;
    case "LU":
      lignes = {
        "Chiffre d'affaires total (hors TVA)": round(totalBase + exempt),
        "Opérations exonérées": round(exempt),
        "Opérations à 17 %": line(17),
        "Opérations à 14 %": line(14),
        "Opérations à 8 %": line(8),
        "Opérations à 3 %": line(3),
        "Total de la TVA due": collected,
        "Total de la TVA déductible": deductible,
        "Excédent à payer": pay,
        "Excédent à rembourser": credit,
      };
      note = "Reportez ces montants dans les cases correspondantes du formulaire eCDF.";
      break;
    case "DE":
      lignes = {
        "Kz 81 — Steuerpflichtige Umsätze 19 % (Bemessungsgrundlage)": line(19),
        "Kz 86 — Steuerpflichtige Umsätze 7 % (Bemessungsgrundlage)": line(7),
        "Steuerfreie Umsätze (Kz 41, 43 ou 48 selon le cas)": round(exempt),
        "Umsatzsteuer gesamt": collected,
        "Kz 66 — Vorsteuerbeträge": deductible,
        "Kz 83 — Verbleibende Vorauszahlung (à payer)": pay,
        "Kz 83 — Überschuss (en votre faveur, montant négatif)": credit,
      };
      break;
    case "AT":
      lignes = {
        "KZ 000 — Gesamtbetrag der Bemessungsgrundlagen": round(totalBase + exempt),
        "KZ 022 — Normalsteuersatz 20 %": line(20),
        "KZ 006 — Ermäßigter Steuersatz 13 %": line(13),
        "KZ 029 — Ermäßigter Steuersatz 10 %": line(10),
        "Steuerfreie Umsätze (KZ 011 à 020 selon le cas)": round(exempt),
        "KZ 060 — Gesamtbetrag der Vorsteuern": deductible,
        "KZ 095 — Vorauszahlung (à payer)": pay,
        "KZ 095 — Überschuss (en votre faveur)": credit,
      };
      break;
    case "ES":
      lignes = {
        "[01]-[03] — Base y cuota al 4 %": line(4),
        "[04]-[06] — Base y cuota al 10 %": line(10),
        "[07]-[09] — Base y cuota al 21 %": line(21),
        "[27] — Total cuota devengada": collected,
        "[28]-[29] — Operaciones interiores corrientes (base y cuota deducible)": { base: round(otherBuysBase), tva: round(deductibleOther) },
        "[30]-[31] — Bienes de inversión (base y cuota deducible)": { base: round(assetsBase), tva: round(deductibleAssets) },
        "[45] — Total a deducir": deductible,
        "[46]/[71] — Resultado (a ingresar)": pay,
        "[71] — Resultado (a compensar o devolver)": credit,
        "Operaciones exentas o no sujetas": round(exempt),
      };
      break;
    case "IT":
      lignes = {
        "VP2 — Totale operazioni attive (al netto dell'IVA)": round(totalBase + exempt),
        "VP3 — Totale operazioni passive (al netto dell'IVA)": round(purchasesNet),
        "VP4 — IVA esigibile": collected,
        "VP5 — IVA detratta": deductible,
        "VP6 — IVA dovuta": pay,
        "VP6 — IVA a credito": credit,
        "Di cui al 22 %": line(22),
        "Di cui al 10 %": line(10),
        "Di cui al 5 %": line(5),
        "Di cui al 4 %": line(4),
      };
      note = "Liquidazione periodica (LIPE) ; versamento con F24.";
      break;
    case "PT":
      lignes = {
        "Campos 1-2 — Taxa reduzida 6 % (base e imposto)": line(6),
        "Campos 5-6 — Taxa intermédia 13 % (base e imposto)": line(13),
        "Campos 3-4 — Taxa normal 23 % (base e imposto)": line(23),
        "Operações isentas": round(exempt),
        "Campo 20 — IVA dedutível: imobilizado": round(deductibleAssets),
        "Campo 24 — IVA dedutível: outros bens e serviços": round(deductibleOther),
        "Campo 93 — Imposto a entregar ao Estado": pay,
        "Campo 94 — Imposto a recuperar": credit,
      };
      note = "Taux du continent ; aux Açores et à Madère, les taux sont différents.";
      break;
    case "NL":
      lignes = {
        "1a — Leveringen/diensten belast met hoog tarief (21 %)": line(21),
        "1b — Leveringen/diensten belast met laag tarief (9 %)": line(9),
        "1e — Leveringen/diensten belast met 0 % of niet bij u belast": round(exempt),
        "5a — Verschuldigde btw": collected,
        "5b — Voorbelasting": deductible,
        "5c — Subtotaal": net,
        "5g — Totaal te betalen": pay,
        "5g — Totaal terug te vragen": credit,
      };
      break;
    case "GB":
      lignes = {
        "Box 1 — VAT due on sales": collected,
        "Box 2 — VAT due on acquisitions (Northern Ireland, from EU)": 0,
        "Box 3 — Total VAT due": collected,
        "Box 4 — VAT reclaimed on purchases": deductible,
        "Box 5 — Net VAT to pay (or reclaim)": round(Math.abs(net)),
        "Box 6 — Total sales excluding VAT": Math.round(totalBase + exempt),
        "Box 7 — Total purchases excluding VAT": Math.round(purchasesNet),
        "Box 8 — Supplies to EU (Northern Ireland only)": 0,
        "Box 9 — Acquisitions from EU (Northern Ireland only)": 0,
      };
      note = net < 0 ? "Box 5 : montant à vous rembourser." : "Boxes 6 et 7 en livres entières.";
      break;
    case "IE":
      lignes = {
        "T1 — VAT on sales": collected,
        "T2 — VAT on purchases": deductible,
        "T3 — VAT payable": pay,
        "T4 — VAT repayable": credit,
        "E1/E2/ES1/ES2 — Échanges intra-UE": 0,
        "Ventes à 23 %": line(23),
        "Ventes à 13,5 %": line(13.5),
        "Ventes à 9 %": line(9),
      };
      break;
    case "CA": {
      // TPS/TVH d'un côté, TVQ (Québec) de l'autre : le taux combiné 14,975 % se répartit en 5 % + 9,975 %.
      let gst = 0;
      let qst = 0;
      let itc = 0;
      let itr = 0;
      for (const [rate, v] of Object.entries(sales)) {
        if (Number(rate) === 14.975) {
          gst += v.base * 0.05;
          qst += v.base * 0.09975;
        } else gst += v.tva;
      }
      for (const [rate, v] of Object.entries(buys)) {
        if (Number(rate) === 14.975) {
          itc += v.base * 0.05;
          itr += v.base * 0.09975;
        } else itc += v.tva;
      }
      lignes = {
        "Ligne 101 — Ventes et autres revenus": Math.round(totalBase + exempt),
        "Ligne 103 — TPS/TVH perçue": round(gst),
        "Ligne 106 — Crédits de taxe sur les intrants (CTI)": round(itc),
        "Ligne 109 — Taxe nette (TPS/TVH)": round(gst - itc),
        ...(qst || itr
          ? {
              "TVQ perçue (Québec)": round(qst),
              "Remboursements de taxe sur les intrants (RTI)": round(itr),
              "Taxe nette TVQ": round(qst - itr),
            }
          : {}),
      };
      note = "Un montant de taxe nette négatif est un remboursement.";
      break;
    }
    case "US":
      lignes = {
        "Gross sales": round(totalBase + exempt),
        "Exempt / non-taxable sales": round(exempt),
        "Taxable sales": totalBase,
        "Sales tax collected (to remit)": collected,
      };
      note = "Aux États-Unis, la sales tax ne se déduit pas sur les achats : vous reversez ce que vous avez collecté, État par État.";
      break;
  }
  return {
    pays: country.label,
    devise: country.currency,
    formulaire: country.vatFormName,
    periode: { du: from, au: to },
    nb_ecritures: rows.length,
    lignes,
    a_payer: country.id === "US" ? collected : pay,
    credit: country.id === "US" ? 0 : credit,
    avertissement: `Montants préparés automatiquement à partir du journal (encaissements). ${note ? note + " " : ""}Numéros de cases indicatifs : vérifiez-les sur le formulaire en vigueur avant de déclarer sur ${country.vatPortal}, ou transmettez-les à votre comptable.`,
  };
}

/** Date limite de déclaration d'une période qui se termine le jour « to ». */
function deadlineOf(to: Date): { text: string; date: Date } {
  const c = getCountryInfo();
  const longDate = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  if (c.id === "CH") {
    const d = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() + 60));
    return { text: `au plus tard le ${longDate(d)} (60 jours après la fin de la période)`, date: d };
  }
  if (c.id === "FR") {
    const d = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 24));
    return { text: `entre le 15 et le 24 ${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" })} (selon votre SIREN)`, date: d };
  }
  if (c.id === "ES" && to.getUTCMonth() === 11) {
    const d = new Date(Date.UTC(to.getUTCFullYear() + 1, 0, 30));
    return { text: `au plus tard le ${longDate(d)} (4e trimestre)`, date: d };
  }
  const rule = c.deadline ?? { monthsAfter: 1, day: 20 };
  const d =
    rule.day === "last"
      ? new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + rule.monthsAfter + 1, 0))
      : new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + rule.monthsAfter, rule.day));
  const exact = c.deadline && c.id !== "US" ? "" : " (indicatif : la date dépend de votre État ou province)";
  return { text: `au plus tard le ${longDate(d)}${exact}`, date: d };
}

/**
 * Déclaration à préparer : la dernière période terminée si sa date limite n'est pas passée,
 * sinon la période en cours (à déclarer à sa fin).
 */
export function nextVatDeadline(today = new Date()) {
  const regime = getVatRegime();
  if (regime === "franchise") return null;
  const tax = getCountryInfo().taxName.split(" ")[0].replace(/^sales$/, "Sales tax");
  const months = regime === "mensuel" ? 1 : regime === "trimestriel" ? 3 : 6;
  const y = today.getFullYear();
  const k = Math.floor(today.getMonth() / months);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const todayIso = iso(new Date(Date.UTC(y, today.getMonth(), today.getDate())));
  const period = (i: number) => ({ from: new Date(Date.UTC(y, i * months, 1)), to: new Date(Date.UTC(y, (i + 1) * months, 0)) });
  let p = period(k - 1);
  let current = false;
  if (iso(deadlineOf(p.to).date) < todayIso) {
    p = period(k);
    current = true;
  }
  const { from, to } = p;
  const label =
    months === 1
      ? (() => {
          const mo = from.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
          return `${tax} ${/^[aeiouyh]/i.test(mo) ? "d'" : "de "}${mo}`;
        })()
      : months === 3
        ? `${tax} du ${Math.floor(from.getUTCMonth() / 3) + 1}${from.getUTCMonth() === 0 ? "er" : "e"} trimestre ${from.getUTCFullYear()}`
        : `${tax} du ${from.getUTCMonth() === 0 ? "1er" : "2e"} semestre ${from.getUTCFullYear()}`;
  return { label: current ? `${label} (en cours)` : label, from: iso(from), to: iso(to), deadline: deadlineOf(to).text, current };
}

// ---------------------------------------------------------------- Factures

export type InvoiceLine = { label: string; qty: number; unit_price_ht: number; vat_rate: number };

export type Invoice = {
  id: number;
  number: string;
  client: string;
  client_email: string | null;
  client_address: string | null;
  issue_date: string;
  due_date: string;
  lines: string;
  total_ht: number;
  total_vat: number;
  total_ttc: number;
  status: "brouillon" | "envoyée" | "payée" | "annulée";
  paid_date: string | null;
  file: string | null;
};

const INVOICE_PREFIX = { fr: "FAC", de: "RE", en: "INV", es: "FAC", it: "FT", pt: "FT", nl: "FAC" } as const;

/** Numérotation continue par année ; le préfixe suit la langue des clients (FAC, RE, INV, FT). */
function nextInvoiceNumber(year: string) {
  const prefix = INVOICE_PREFIX[getDocLang()];
  const row = db
    .prepare("SELECT number FROM invoices WHERE number LIKE ? ORDER BY id DESC LIMIT 1")
    .get(`${prefix}-${year}-%`) as { number: string } | undefined;
  const n = row ? Number(row.number.split("-")[2]) + 1 : 1;
  return `${prefix}-${year}-${String(n).padStart(4, "0")}`;
}

export function createInvoice(input: {
  client: string;
  client_email?: string;
  client_address?: string;
  issue_date?: string;
  due_days?: number;
  lines: InvoiceLine[];
}) {
  if (!input.lines.length) throw new Error("Une facture doit avoir au moins une ligne.");
  const issue = input.issue_date ?? new Date().toISOString().slice(0, 10);
  const due = new Date(issue);
  due.setDate(due.getDate() + (input.due_days ?? 30));
  const dueDate = due.toISOString().slice(0, 10);
  let ht = 0;
  let vat = 0;
  for (const l of input.lines) {
    ht += l.qty * l.unit_price_ht;
    vat += l.qty * l.unit_price_ht * (l.vat_rate / 100);
  }
  const number = nextInvoiceNumber(issue.slice(0, 4));
  const file = `facture-${number}.html`;
  const totals = { ht: round(ht), vat: round(vat), ttc: round(ht + vat) };
  fs.writeFileSync(
    path.join(filesDir(), file),
    documentHtml({ kind: "invoice", number, issue, dueDate, ...input, totals }),
    "utf8",
  );
  const r = db
    .prepare(
      `INSERT INTO invoices (number, client, client_email, client_address, issue_date, due_date, lines, total_ht, total_vat, total_ttc, status, file)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'envoyée', ?)`,
    )
    .run(
      number,
      input.client,
      input.client_email ?? null,
      input.client_address ?? null,
      issue,
      dueDate,
      JSON.stringify(input.lines),
      totals.ht,
      totals.vat,
      totals.ttc,
      file,
    );
  return { id: Number(r.lastInsertRowid), number, file, due_date: dueDate, ...totals };
}

/** Facture ou devis au format HTML, dans la langue des clients. */
export function documentHtml(d: {
  kind: "invoice" | "quote";
  number: string;
  issue: string;
  dueDate: string;
  client: string;
  client_address?: string | null;
  client_email?: string | null;
  lines: InvoiceLine[];
  totals: { ht: number; vat: number; ttc: number };
  notes?: string | null;
}) {
  const company = getCompanyProfile();
  const country = getCountryInfo();
  const lang = getDocLang();
  const L = DOC_LABELS[lang];
  const money = (n: number) => n.toLocaleString(country.locale.startsWith(lang) ? country.locale : lang, { style: "currency", currency: country.currency });
  const day = (x: string) => docDate(x, lang, country.locale);
  const noVat = d.lines.every((l) => l.vat_rate === 0);
  const showTax = !(noVat && !country.franchiseMention);
  const rows = d.lines
    .map(
      (l) =>
        `<tr><td>${esc(l.label)}</td><td class="r">${l.qty}</td><td class="r">${money(l.unit_price_ht)}</td>${showTax ? `<td class="r">${l.vat_rate} %</td>` : ""}<td class="r">${money(round(l.qty * l.unit_price_ht))}</td></tr>`,
    )
    .join("");
  const span = showTax ? 4 : 3;
  const title = d.kind === "invoice" ? L.invoice : L.quote;
  const legal =
    d.kind === "invoice"
      ? `${noVat && country.franchiseMention ? esc(country.franchiseMention) + "<br>" : ""}${L.payBy} ${day(d.dueDate)}.${country.id === "FR" && L.noDiscount ? " " + L.noDiscount : ""}<br>${esc(country.latePaymentMention)}`
      : `${noVat && country.franchiseMention ? esc(country.franchiseMention) + "<br>" : ""}${L.validUntil} ${day(d.dueDate)}.<br><br>${L.acceptQuote}`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${title} ${d.number}</title>
<style>body{font-family:system-ui,Arial,sans-serif;color:#111;max-width:800px;margin:40px auto;padding:0 24px}
h1{font-size:28px;margin:0}.top{display:flex;justify-content:space-between;gap:24px;margin-bottom:32px}
.box{white-space:pre-line;font-size:14px;line-height:1.5}table{width:100%;border-collapse:collapse;margin-top:24px;font-size:14px}
th,td{padding:8px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}tfoot td{font-weight:600}
.notes{margin-top:24px;font-size:14px;white-space:pre-line}
.legal{margin-top:40px;font-size:11px;color:#555;line-height:1.5}@media print{body{margin:0}}</style></head><body>
<div class="top"><div><h1>${title}</h1><div>${L.number} ${d.number}</div><div>${L.date} : ${day(d.issue)}</div><div>${d.kind === "invoice" ? L.due : L.validUntil} : ${day(d.dueDate)}</div></div>
<div class="box">${esc(company)}</div></div>
<div class="box"><strong>${d.kind === "invoice" ? L.billedTo : L.quotedFor} :</strong>\n${esc(d.client)}${d.client_address ? "\n" + esc(d.client_address) : ""}${d.client_email ? "\n" + esc(d.client_email) : ""}</div>
<table><thead><tr><th>${L.item}</th><th class="r">${L.qty}</th><th class="r">${L.unitPrice}</th>${showTax ? `<th class="r">${L.tax}</th>` : ""}<th class="r">${L.totalNet}</th></tr></thead>
<tbody>${rows}</tbody><tfoot>
${showTax ? `<tr><td colspan="${span}" class="r">${L.totalNet}</td><td class="r">${money(d.totals.ht)}</td></tr>
<tr><td colspan="${span}" class="r">${L.totalTax}</td><td class="r">${money(d.totals.vat)}</td></tr>` : ""}
<tr><td colspan="${span}" class="r">${L.totalGross}</td><td class="r">${money(d.totals.ttc)}</td></tr></tfoot></table>
${d.notes ? `<div class="notes">${esc(d.notes)}</div>` : ""}
<div class="legal">${legal}</div>
</body></html>`;
}

export function listInvoices(status?: string) {
  const rows = (
    status
      ? db.prepare("SELECT * FROM invoices WHERE status = ? ORDER BY id DESC").all(status)
      : db.prepare("SELECT * FROM invoices ORDER BY id DESC").all()
  ) as Invoice[];
  const today = new Date().toISOString().slice(0, 10);
  return rows.map((i) => ({ ...i, en_retard: i.status === "envoyée" && i.due_date < today }));
}

/** Marque une facture payée et enregistre la recette correspondante dans le journal. */
export function markInvoicePaid(id: number, paidDate?: string) {
  const inv = db.prepare("SELECT * FROM invoices WHERE id = ?").get(id) as Invoice | undefined;
  if (!inv) throw new Error("Facture introuvable.");
  if (inv.status === "payée") return `La facture ${inv.number} est déjà payée.`;
  const date = paidDate ?? new Date().toISOString().slice(0, 10);
  db.prepare("UPDATE invoices SET status = 'payée', paid_date = ? WHERE id = ?").run(date, id);
  // Une écriture par taux de TVA, pour que la déclaration de TVA reste juste.
  const byRate: Record<string, number> = {};
  for (const l of JSON.parse(inv.lines) as InvoiceLine[]) {
    byRate[l.vat_rate] = (byRate[l.vat_rate] ?? 0) + l.qty * l.unit_price_ht * (1 + l.vat_rate / 100);
  }
  const ins = db.prepare("INSERT INTO transactions (date, label, category, amount, vat_rate) VALUES (?, ?, 'Ventes', ?, ?)");
  for (const [rate, ttc] of Object.entries(byRate)) ins.run(date, `Facture ${inv.number} — ${inv.client}`, round(ttc), Number(rate));
  return `Facture ${inv.number} marquée payée le ${date} ; recette de ${eur(inv.total_ttc)} enregistrée.`;
}

// ---------------------------------------------------------------- Planning

export type Employee = { id: number; name: string; role: string | null; email: string | null; weekly_hours: number; notes: string | null; active: number };
export type Shift = { id: number; employee_id: number; date: string; start: string; end: string; label: string | null };
export type Leave = { id: number; employee_id: number; start_date: string; end_date: string; type: string };

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
/** Durée en heures ; un créneau qui finit après minuit (ex. 22:00-02:00) est accepté. */
export const shiftHours = (s: { start: string; end: string }) => {
  let d = toMin(s.end) - toMin(s.start);
  if (d <= 0) d += 24 * 60;
  return d / 60;
};

export function mondayOf(date: string) {
  const d = new Date(date + "T12:00:00Z");
  const day = (d.getUTCDay() + 6) % 7; // 0 = lundi
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekPlanning(anyDate: string) {
  const from = mondayOf(anyDate);
  const to = addDays(from, 6);
  const employees = db.prepare("SELECT * FROM employees WHERE active = 1 ORDER BY name").all() as Employee[];
  const shifts = db
    .prepare("SELECT * FROM shifts WHERE date >= ? AND date <= ? ORDER BY date, start")
    .all(from, to) as Shift[];
  const leaves = db
    .prepare("SELECT * FROM leaves WHERE end_date >= ? AND start_date <= ?")
    .all(from, to) as Leave[];
  const hours = Object.fromEntries(
    employees.map((e) => [e.id, round(shifts.filter((s) => s.employee_id === e.id).reduce((t, s) => t + shiftHours(s), 0))]),
  );
  return { from, to, employees, shifts, leaves, hours, alerts: checkPlanning(from, employees, shifts, leaves) };
}

/**
 * Contrôles de base du Code du travail (cas général, hors accords particuliers) :
 * 10 h max par jour, 48 h max par semaine, 11 h de repos entre deux journées,
 * au moins un jour de repos par semaine, pas de créneau pendant une absence.
 */
export function checkPlanning(from: string, employees: Employee[], shifts: Shift[], leaves: Leave[]) {
  const { dayMax, weekMax, restMin } = getCountryInfo().work;
  const fr = (d: string) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const alerts: { employee: string; level: "erreur" | "info"; message: string }[] = [];
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  for (const e of employees) {
    const mine = shifts.filter((s) => s.employee_id === e.id);
    const perDay = days.map((d) => mine.filter((s) => s.date === d));
    const week = mine.reduce((t, s) => t + shiftHours(s), 0);
    perDay.forEach((list, i) => {
      const h = list.reduce((t, s) => t + shiftHours(s), 0);
      if (h > dayMax) alerts.push({ employee: e.name, level: "erreur", message: `${round(h)} h le ${fr(days[i])} (max ${dayMax} h par jour)` });
    });
    if (week > weekMax) alerts.push({ employee: e.name, level: "erreur", message: `${round(week)} h sur la semaine (max ${weekMax} h)` });
    else if (week > e.weekly_hours)
      alerts.push({ employee: e.name, level: "info", message: `${round(week - e.weekly_hours)} h au-delà du contrat (${e.weekly_hours} h) : heures supplémentaires` });
    if (mine.length && perDay.every((l) => l.length > 0))
      alerts.push({ employee: e.name, level: "erreur", message: "aucun jour de repos dans la semaine" });
    // Repos quotidien : fin du dernier créneau d'un jour → début du premier créneau du lendemain.
    for (let i = 0; i < 6; i++) {
      const today = perDay[i];
      const tomorrow = perDay[i + 1];
      if (!today.length || !tomorrow.length) continue;
      const lastEnd = Math.max(...today.map((s) => toMin(s.start) + shiftHours(s) * 60));
      const firstStart = Math.min(...tomorrow.map((s) => toMin(s.start))) + 24 * 60;
      const rest = (firstStart - lastEnd) / 60;
      if (rest < restMin) alerts.push({ employee: e.name, level: "erreur", message: `seulement ${round(rest)} h de repos entre le ${fr(days[i])} et le ${fr(days[i + 1])} (min ${restMin} h)` });
    }
    for (const l of leaves.filter((l) => l.employee_id === e.id)) {
      const clash = mine.filter((s) => s.date >= l.start_date && s.date <= l.end_date);
      if (clash.length) alerts.push({ employee: e.name, level: "erreur", message: `${clash.length} créneau(x) pendant une absence (${l.type})` });
    }
  }
  return alerts;
}

// ---------------------------------------------------------------- Tableau « Aujourd'hui »

export function todayOverview() {
  const today = new Date().toISOString().slice(0, 10);
  const overdue = listInvoices("envoyée").filter((i) => i.en_retard);
  const unpaid = listInvoices("envoyée");
  const drafts = (db.prepare("SELECT COUNT(*) AS n FROM emails WHERE status = 'draft'").get() as { n: number }).n;
  const employees = (db.prepare("SELECT COUNT(*) AS n FROM employees WHERE active = 1").get() as { n: number }).n;
  const nextMonday = addDays(mondayOf(today), 7);
  const nextWeekShifts = (
    db.prepare("SELECT COUNT(*) AS n FROM shifts WHERE date >= ? AND date <= ?").get(nextMonday, addDays(nextMonday, 6)) as { n: number }
  ).n;
  const upcomingLeaves = db
    .prepare(
      `SELECT l.*, e.name FROM leaves l JOIN employees e ON e.id = l.employee_id
       WHERE l.start_date >= ? AND l.start_date <= ? ORDER BY l.start_date`,
    )
    .all(today, addDays(today, 14));
  const thisWeek = weekPlanning(today);
  const month = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN amount > 0 THEN amount END), 0) AS recettes,
              COALESCE(SUM(CASE WHEN amount < 0 THEN -amount END), 0) AS depenses
       FROM transactions WHERE date >= date('now', 'start of month')`,
    )
    .get() as { recettes: number; depenses: number };
  const vat = nextVatDeadline();
  const chase = invoicesToChase();
  const quotes = listQuotes("envoyé");
  return {
    today,
    toChase: chase.a_relancer.length,
    toEscalate: chase.a_escalader.length,
    quotesToFollow: quotes.filter((q) => q.a_relancer).length,
    quotesOpenTotal: round(quotes.filter((q) => !q.expire).reduce((t, q) => t + q.total_ttc, 0)),
    prospectsDue: prospectsDue().length,
    timeSaved: timeSavedSummary(),
    vat: vat ? { ...vat, estimate: vatReturn(vat.from, vat.to).a_payer } : null,
    overdue,
    unpaidTotal: round(unpaid.reduce((t, i) => t + i.total_ttc, 0)),
    drafts,
    planning: {
      employees,
      nextWeekMissing: employees > 0 && nextWeekShifts === 0,
      nextMonday,
      alerts: thisWeek.alerts.filter((a) => a.level === "erreur"),
    },
    upcomingLeaves,
    month,
  };
}
