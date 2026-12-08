// Pilote automatique : un ensemble d'automatisations recommandées, activables en un clic.
// Avant chaque lancement, une vérification sans IA évite de consommer une tâche quand il n'y a rien à faire.
import { db } from "./db";
import { googleConnected } from "./google";
import { mailboxConnected } from "./mailbox";
import { invoicesToChase, listQuotes } from "./sales";
import { nextVatDeadline } from "./business";

export const AUTOPILOT_PREFIX = "[Pilote auto]";

type Step = {
  key: string;
  label: string;
  agent_id: string;
  frequency: "daily" | "weekly" | "monthly";
  weekday?: number;
  monthday?: number;
  hour: number;
  instruction: string;
  /** Vérification gratuite : faut-il vraiment réveiller l'agent ? */
  needed: () => boolean;
};

const count = (sql: string, ...args: unknown[]) => (db.prepare(sql).get(...args) as { n: number }).n;

export const AUTOPILOT: Step[] = [
  {
    key: "mails",
    label: "Chaque matin : réponses aux nouveaux mails préparées",
    agent_id: "mail",
    frequency: "daily",
    hour: 8,
    instruction:
      "Lis les mails reçus depuis hier et prépare une réponse en brouillon pour chacun de ceux qui en demandent une (demandes de devis, questions de clients, rendez-vous). Signale-moi ce qui est urgent.",
    needed: () => googleConnected() || mailboxConnected() || count("SELECT COUNT(*) AS n FROM emails WHERE direction = 'in' AND created_at >= datetime('now', '-1 day')") > 0,
  },
  {
    key: "argent",
    label: "Lundi et jeudi : relances des factures et des devis",
    agent_id: "compta",
    frequency: "weekly",
    weekday: 1,
    hour: 9,
    instruction:
      "Fais rentrer l'argent : utilise invoices_to_chase et prépare chaque relance en brouillon avec le ton de son étape, puis record_invoice_reminder ; fais de même pour les devis à relancer (list_quotes, a_relancer, puis record_quote_followup). Termine par les clients à escalader.",
    needed: () => invoicesToChase().a_relancer.length > 0 || listQuotes("envoyé").some((q) => q.a_relancer),
  },
  {
    key: "argent-jeudi",
    label: "",
    agent_id: "compta",
    frequency: "weekly",
    weekday: 4,
    hour: 9,
    instruction:
      "Fais rentrer l'argent : utilise invoices_to_chase et prépare chaque relance en brouillon avec le ton de son étape, puis record_invoice_reminder ; fais de même pour les devis à relancer (list_quotes, a_relancer, puis record_quote_followup). Termine par les clients à escalader.",
    needed: () => invoicesToChase().a_relancer.length > 0 || listQuotes("envoyé").some((q) => q.a_relancer),
  },
  {
    key: "prospects",
    label: "Mardi : relance des prospects et 5 nouveaux contacts",
    agent_id: "prospection",
    frequency: "weekly",
    weekday: 2,
    hour: 10,
    instruction:
      "Avec prospects_due, prépare les relances des prospects en brouillon puis log_prospect_contact. Ensuite, trouve 5 nouveaux prospects pertinents pour l'entreprise, ajoute-les au CRM et prépare leur premier mail en brouillon.",
    needed: () => true,
  },
  {
    key: "planning",
    label: "Jeudi : planning de la semaine suivante",
    agent_id: "rh",
    frequency: "weekly",
    weekday: 4,
    hour: 14,
    instruction:
      "Prépare le planning de la semaine prochaine en respectant les contrats, les absences et les règles du pays, et corrige toutes les alertes. Si un planning existe déjà, vérifie-le seulement.",
    needed: () => count("SELECT COUNT(*) AS n FROM employees WHERE active = 1") > 0,
  },
  {
    key: "taxe",
    label: "Le 5 du mois : déclaration de taxe préparée si une période vient de finir",
    agent_id: "compta",
    frequency: "monthly",
    monthday: 5,
    hour: 9,
    instruction:
      "Si une période de déclaration de taxe vient de se terminer, prépare la déclaration avec vat_return et résume les montants à reporter, avec la date limite. Fais aussi le récapitulatif du mois écoulé (compta_summary).",
    needed: () => nextVatDeadline() !== null || count("SELECT COUNT(*) AS n FROM transactions") > 0,
  },
  {
    key: "bilan",
    label: "Lundi : point de la semaine et 3 priorités",
    agent_id: "direction",
    frequency: "weekly",
    weekday: 1,
    hour: 7,
    instruction:
      "Fais le point de la semaine en 10 lignes : argent à encaisser et devis en attente, prospects chauds, mails importants, planning, échéances. Termine par mes 3 priorités de la semaine. Ne délègue pas : seulement le point.",
    needed: () => true,
  },
];

const instructionOf = (s: Step) => `${AUTOPILOT_PREFIX} ${s.instruction}`;

export function autopilotStatus() {
  const rows = db.prepare("SELECT instruction, enabled FROM recurring WHERE instruction LIKE ?").all(`${AUTOPILOT_PREFIX}%`) as {
    instruction: string;
    enabled: number;
  }[];
  return {
    enabled: rows.length > 0 && rows.every((r) => r.enabled),
    steps: AUTOPILOT.filter((s) => s.label).map((s) => s.label),
  };
}

export function setAutopilot(on: boolean) {
  db.prepare("DELETE FROM recurring WHERE instruction LIKE ?").run(`${AUTOPILOT_PREFIX}%`);
  if (!on) return;
  const ins = db.prepare("INSERT INTO recurring (agent_id, instruction, frequency, weekday, monthday, hour) VALUES (?, ?, ?, ?, ?, ?)");
  for (const s of AUTOPILOT) ins.run(s.agent_id, instructionOf(s), s.frequency, s.weekday ?? null, s.monthday ?? null, s.hour);
}

/** false si cette automatisation du pilote n'a rien à faire aujourd'hui (aucune tâche n'est créée). */
export function autopilotNeeded(instruction: string, agentId: string) {
  if (!instruction.startsWith(AUTOPILOT_PREFIX)) return true;
  const step = AUTOPILOT.find((s) => instructionOf(s) === instruction && s.agent_id === agentId);
  try {
    return step ? step.needed() : true;
  } catch {
    return true;
  }
}
