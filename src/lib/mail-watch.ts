import { getSetting, setSetting } from "./db";
import { listConnections } from "./connections";
import { mailSearch, mailSource } from "./accounts";
import { aiConfigured, createTask, startTask } from "./runner";
import { budgetBlockReason } from "./billing";

/** Expéditeurs automatiques : rien à répondre, inutile de réveiller Léa. */
const AUTO = /no-?reply|ne-?pas-?repondre|newsletter|notification|mailer-daemon|postmaster|bounce/i;

/**
 * Regarde la boîte du client (sans IA) ; s'il y a de vrais nouveaux mails, Léa les lit
 * et prépare les réponses en brouillon. Rien ne part sans validation.
 */
export async function checkNewMails() {
  if (!mailSource() || !aiConfigured() || budgetBlockReason()) return;
  const rows = await mailSearch({ unread: true, since_days: 2, max: 20 });
  const seen = getSetting<string[] | null>("mail_seen", null);
  setSetting("mail_seen", [...new Set([...rows.map((r) => r.id), ...(seen ?? [])])].slice(0, 300));
  if (!seen) return; // premier passage : on ne traite pas l'arriéré, seulement ce qui arrive ensuite
  const mine = listConnections().map((c) => c.account_email.toLowerCase());
  const fresh = rows.filter((r) => !seen.includes(r.id) && !AUTO.test(r.from) && !mine.some((m) => r.from.toLowerCase().includes(m)));
  if (!fresh.length) return;
  const list = fresh.map((r) => `- id ${r.id} · de ${r.from} · « ${r.subject} »`).join("\n");
  const id = createTask(
    "mail",
    `[Automatique] Nouveaux mails reçus :\n${list}\n\nPour chacun : lis-le avec mail_read, comprends la demande, puis prépare la réponse en brouillon avec draft_email dans le bon fil (reply_id). Si c'est une demande de rendez-vous, propose un créneau. Ignore publicités et newsletters. Termine par un résumé d'une ligne par mail.`,
  );
  void startTask(id);
}
