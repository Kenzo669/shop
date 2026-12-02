// Ventes et encaissements : devis, relances de paiement, suivi des prospects, temps gagné.
// Calculs exacts sans IA ; les agents s'en servent comme outils et l'interface les affiche.
import fs from "fs";
import path from "path";
import { db, filesDir } from "./db";
import { createInvoice, documentHtml, type Invoice, type InvoiceLine } from "./business";

const round = (n: number) => Math.round(n * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// ---------------------------------------------------------------- Devis

export type Quote = {
  id: number;
  number: string;
  client: string;
  client_email: string | null;
  client_address: string | null;
  issue_date: string;
  valid_until: string;
  lines: string;
  total_ht: number;
  total_vat: number;
  total_ttc: number;
  notes: string | null;
  status: "envoyé" | "accepté" | "refusé" | "facturé";
  invoice_id: number | null;
  prospect_id: number | null;
  last_followup: string | null;
  file: string | null;
};

function nextQuoteNumber(year: string) {
  const row = db.prepare("SELECT number FROM quotes WHERE number LIKE ? ORDER BY id DESC LIMIT 1").get(`DEV-${year}-%`) as
    | { number: string }
    | undefined;
  const n = row ? Number(row.number.split("-")[2]) + 1 : 1;
  return `DEV-${year}-${String(n).padStart(4, "0")}`;
}

function totals(lines: InvoiceLine[]) {
  let ht = 0;
  let vat = 0;
  for (const l of lines) {
    ht += l.qty * l.unit_price_ht;
    vat += l.qty * l.unit_price_ht * (l.vat_rate / 100);
  }
  return { ht: round(ht), vat: round(vat), ttc: round(ht + vat) };
}

export function createQuote(input: {
  client: string;
  client_email?: string;
  client_address?: string;
  valid_days?: number;
  lines: InvoiceLine[];
  notes?: string;
  prospect_id?: number;
}) {
  if (!input.lines.length) throw new Error("Un devis doit avoir au moins une ligne.");
  const issue = today();
  const validUntil = addDays(issue, input.valid_days ?? 30);
  const number = nextQuoteNumber(issue.slice(0, 4));
  const t = totals(input.lines);
  const file = `devis-${number}.html`;
  fs.writeFileSync(
    path.join(filesDir(), file),
    documentHtml({ kind: "quote", number, issue, dueDate: validUntil, ...input, totals: t }),
    "utf8",
  );
  const r = db
    .prepare(
      `INSERT INTO quotes (number, client, client_email, client_address, issue_date, valid_until, lines, total_ht, total_vat, total_ttc, notes, prospect_id, file)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      number,
      input.client,
      input.client_email ?? null,
      input.client_address ?? null,
      issue,
      validUntil,
      JSON.stringify(input.lines),
      t.ht,
      t.vat,
      t.ttc,
      input.notes ?? null,
      input.prospect_id ?? null,
      file,
    );
  return { id: Number(r.lastInsertRowid), number, file, valid_until: validUntil, ...t };
}

/** Un devis sans réponse depuis 5 jours (puis tous les 7 jours) est à relancer, tant qu'il est valable. */
export function listQuotes(status?: string) {
  const rows = (
    status ? db.prepare("SELECT * FROM quotes WHERE status = ? ORDER BY id DESC").all(status) : db.prepare("SELECT * FROM quotes ORDER BY id DESC").all()
  ) as Quote[];
  const t = today();
  return rows.map((q) => {
    const expire = q.status === "envoyé" && q.valid_until < t;
    const since = daysBetween(q.last_followup ?? q.issue_date, t);
    return {
      ...q,
      expire,
      a_relancer: q.status === "envoyé" && !expire && since >= (q.last_followup ? 7 : 5),
    };
  });
}

export function setQuoteStatus(id: number, status: "accepté" | "refusé") {
  const q = db.prepare("SELECT * FROM quotes WHERE id = ?").get(id) as Quote | undefined;
  if (!q) throw new Error("Devis introuvable.");
  if (q.status === "facturé") throw new Error(`Le devis ${q.number} est déjà facturé.`);
  db.prepare("UPDATE quotes SET status = ? WHERE id = ?").run(status, id);
  if (q.prospect_id) {
    db.prepare("UPDATE prospects SET status = ? WHERE id = ?").run(status === "accepté" ? "client" : "perdu", q.prospect_id);
  }
  return `Devis ${q.number} marqué ${status}.`;
}

/** Transforme un devis accepté (ou envoyé) en facture, sans rien ressaisir. */
export function quoteToInvoice(id: number, due_days?: number) {
  const q = db.prepare("SELECT * FROM quotes WHERE id = ?").get(id) as Quote | undefined;
  if (!q) throw new Error("Devis introuvable.");
  if (q.status === "facturé") throw new Error(`Le devis ${q.number} est déjà facturé.`);
  if (q.status === "refusé") throw new Error(`Le devis ${q.number} a été refusé.`);
  const inv = createInvoice({
    client: q.client,
    client_email: q.client_email ?? undefined,
    client_address: q.client_address ?? undefined,
    due_days,
    lines: JSON.parse(q.lines) as InvoiceLine[],
  });
  db.prepare("UPDATE quotes SET status = 'facturé', invoice_id = ? WHERE id = ?").run(inv.id, id);
  if (q.prospect_id) db.prepare("UPDATE prospects SET status = 'client' WHERE id = ?").run(q.prospect_id);
  return { ...inv, from_quote: q.number };
}

export function recordQuoteFollowup(id: number) {
  const r = db.prepare("UPDATE quotes SET last_followup = ? WHERE id = ?").run(today(), id);
  if (!r.changes) throw new Error("Devis introuvable.");
  recordTimeSaved("relance de devis");
  return "Relance du devis enregistrée.";
}

// ---------------------------------------------------------------- Relances de paiement

/** Les trois étapes de relance d'une facture en retard. */
export const DUNNING_STEPS = [
  { step: 1, afterDays: 1, tone: "rappel amical : simple oubli possible, rappeler numéro, montant, échéance et moyen de paiement" },
  { step: 2, afterDays: 10, tone: "relance ferme et polie : demander une date de paiement précise" },
  { step: 3, afterDays: 30, tone: "dernier rappel avant mise en demeure : rappeler les pénalités de retard prévues sur la facture" },
] as const;

export function invoicesToChase() {
  const t = today();
  const rows = db.prepare("SELECT * FROM invoices WHERE status = 'envoyée' AND due_date < ? ORDER BY due_date").all(t) as (Invoice & {
    reminder_count: number;
    last_reminder: string | null;
  })[];
  const chase: object[] = [];
  const escalate: object[] = [];
  for (const i of rows) {
    const late = daysBetween(i.due_date, t);
    const base = { id: i.id, number: i.number, client: i.client, client_email: i.client_email, total_ttc: i.total_ttc, due_date: i.due_date, jours_de_retard: late, relances_deja_faites: i.reminder_count };
    if (i.reminder_count >= DUNNING_STEPS.length) {
      escalate.push({ ...base, conseil: "3 relances sans paiement : appeler le client, puis mise en demeure ou procédure de recouvrement (décision du patron)." });
      continue;
    }
    const next = DUNNING_STEPS[i.reminder_count];
    const waitedEnough = !i.last_reminder || daysBetween(i.last_reminder, t) >= 5;
    if (late >= next.afterDays && waitedEnough) chase.push({ ...base, etape: next.step, ton: next.tone });
  }
  return { a_relancer: chase, a_escalader: escalate };
}

export function recordInvoiceReminder(id: number) {
  const r = db.prepare("UPDATE invoices SET reminder_count = reminder_count + 1, last_reminder = ? WHERE id = ? AND status = 'envoyée'").run(today(), id);
  if (!r.changes) throw new Error("Facture introuvable ou déjà payée.");
  recordTimeSaved("relance de facture");
  return "Relance enregistrée.";
}

// ---------------------------------------------------------------- Prospects

export type Prospect = {
  id: number;
  company: string;
  contact: string | null;
  email: string | null;
  status: string;
  last_contact: string | null;
  next_action: string | null;
  next_action_date: string | null;
  value: number | null;
};

/** Prospects dont la prochaine action est due, ou contactés sans nouvelle depuis 5 jours. */
export function prospectsDue() {
  const t = today();
  const rows = db.prepare("SELECT * FROM prospects WHERE status NOT IN ('client', 'perdu') ORDER BY id").all() as Prospect[];
  return rows
    .filter((p) =>
      p.next_action_date ? p.next_action_date <= t : p.status !== "nouveau" && p.last_contact !== null && daysBetween(p.last_contact, t) >= 5,
    )
    .map((p) => ({ ...p, raison: p.next_action_date ? `prévu : ${p.next_action ?? "relance"}` : "sans réponse depuis 5 jours" }));
}

export function logProspectContact(input: { id: number; status?: string; next_action?: string; next_action_in_days?: number; value?: number }) {
  const p = db.prepare("SELECT id FROM prospects WHERE id = ?").get(input.id);
  if (!p) throw new Error("Prospect introuvable.");
  const t = today();
  db.prepare(
    `UPDATE prospects SET last_contact = ?, status = COALESCE(?, CASE WHEN status = 'nouveau' THEN 'contacté' ELSE status END),
     next_action = ?, next_action_date = ?, value = COALESCE(?, value) WHERE id = ?`,
  ).run(
    t,
    input.status ?? null,
    input.next_action ?? null,
    input.next_action ? addDays(t, input.next_action_in_days ?? 5) : null,
    input.value ?? null,
    input.id,
  );
  recordTimeSaved("suivi de prospect");
  return "Contact enregistré.";
}

export function pipeline() {
  const rows = db.prepare("SELECT status, COUNT(*) AS n, COALESCE(SUM(value), 0) AS v FROM prospects GROUP BY status").all() as {
    status: string;
    n: number;
    v: number;
  }[];
  return Object.fromEntries(rows.map((r) => [r.status, { nombre: r.n, valeur_estimee: round(r.v) }]));
}

// ---------------------------------------------------------------- Temps gagné

/**
 * Minutes qu'une personne passerait à faire elle-même chaque action.
 * Estimations prudentes, affichées comme telles dans l'interface.
 */
export const MINUTES_SAVED: Record<string, number> = {
  draft_email: 6,
  create_invoice: 8,
  create_quote: 12,
  quote_to_invoice: 6,
  "relance de facture": 6,
  "relance de devis": 5,
  "suivi de prospect": 4,
  add_prospect: 5,
  vat_return: 40,
  set_shifts: 20,
  create_file: 15,
  add_transaction: 2,
  upsert_recipe: 10,
  upsert_product: 5,
  calendar_create: 3,
  web_search: 4,
  save_website: 240,
};

export function recordTimeSaved(action: string, taskId?: number) {
  const minutes = MINUTES_SAVED[action];
  if (!minutes) return;
  db.prepare("INSERT INTO time_saved (action, minutes, task_id) VALUES (?, ?, ?)").run(action, minutes, taskId ?? null);
}

export function timeSavedSummary() {
  const month = new Date().toISOString().slice(0, 7);
  const rows = db
    .prepare("SELECT action, COUNT(*) AS n, SUM(minutes) AS m FROM time_saved WHERE substr(created_at, 1, 7) = ? GROUP BY action ORDER BY m DESC")
    .all(month) as { action: string; n: number; m: number }[];
  const total = rows.reduce((t, r) => t + r.m, 0);
  const allTime = (db.prepare("SELECT COALESCE(SUM(minutes), 0) AS m FROM time_saved").get() as { m: number }).m;
  return { mois_minutes: Math.round(total), total_minutes: Math.round(allTime), detail: rows };
}
