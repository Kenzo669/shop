import { db, runAsOrg } from "./db";
import { allOrgIds } from "./auth";
import { WATCH_PREFIX, createTask, startTask } from "./runner";
import { budgetBlockReason } from "./billing";
import { autopilotNeeded } from "./autopilot";
import { checkNewMails } from "./mail-watch";

export type Recurring = {
  id: number;
  agent_id: string;
  instruction: string;
  frequency: "hourly" | "daily" | "weekly" | "monthly";
  weekday: number | null; // 1 = lundi … 7 = dimanche
  monthday: number | null;
  hour: number;
  enabled: number;
  last_run: string | null;
};

/** Date, heure et jour de la semaine dans le fuseau de l'entreprise. */
export function localNow(now = new Date()) {
  const tz = process.env.TIMEZONE ?? "Europe/Paris";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday) + 1;
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), weekday, monthday: Number(parts.day) };
}

/** Repère du dernier passage : le jour, ou le jour et l'heure pour la veille horaire. */
const slot = (r: Pick<Recurring, "frequency">, now: ReturnType<typeof localNow>) =>
  r.frequency === "hourly" ? `${now.date} ${String(now.hour).padStart(2, "0")}` : now.date;

export function isDue(r: Recurring, now = localNow()) {
  if (!r.enabled || r.last_run === slot(r, now)) return false;
  if (r.frequency === "hourly") return true;
  if (now.hour < r.hour) return false;
  if (r.frequency === "weekly") return r.weekday === now.weekday;
  if (r.frequency === "monthly") return r.monthday === now.monthday;
  return true;
}

export function runDueTasks(now = localNow()) {
  const due = (db.prepare("SELECT * FROM recurring WHERE enabled = 1").all() as Recurring[]).filter((r) => isDue(r, now));
  if (!due.length || budgetBlockReason()) return [];
  const started: number[] = [];
  for (const r of due) {
    db.prepare("UPDATE recurring SET last_run = ? WHERE id = ?").run(slot(r, now), r.id);
    if (!autopilotNeeded(r.instruction, r.agent_id)) continue; // rien à faire : aucune tâche consommée
    const prefix = r.frequency === "hourly" ? WATCH_PREFIX : "[Automatique]";
    const id = createTask(r.agent_id, `${prefix} ${r.instruction}`);
    void startTask(id);
    started.push(id);
  }
  return started;
}

const g = globalThis as unknown as { __bureauScheduler?: NodeJS.Timeout; __mailTick?: number; __mailBusy?: Set<number> };

/** Vérifie chaque minute s'il y a des tâches automatiques à lancer. */
export function startScheduler() {
  if (g.__bureauScheduler) return;
  g.__bureauScheduler = setInterval(() => {
    // Toutes les 5 minutes : nouveaux mails → réponses préparées par Léa.
    const mails = (g.__mailTick = ((g.__mailTick ?? 0) + 1) % 5) === 0;
    const busy = (g.__mailBusy ??= new Set());
    // Chaque entreprise a sa propre base : on passe de l'une à l'autre.
    for (const orgId of allOrgIds()) {
      if (mails && !busy.has(orgId)) {
        busy.add(orgId);
        runAsOrg({ orgId, userId: null, role: "system" }, () => checkNewMails())
          .catch((err) => console.error(`[mails] entreprise ${orgId}`, err))
          .finally(() => busy.delete(orgId));
      }
      try {
        runAsOrg({ orgId, userId: null, role: "system" }, () => runDueTasks());
      } catch (err) {
        console.error(`[automatisations] entreprise ${orgId}`, err);
      }
    }
  }, 60_000);
}
