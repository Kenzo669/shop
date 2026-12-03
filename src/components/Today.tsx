"use client";

import { useState } from "react";
import { AskButton, Stat, eur, postJson, usd, usePoll } from "./shared";
import Journey from "./Journey";
import Onboarding from "./Onboarding";

type TodayData = {
  today: string;
  vat: {
    label: string;
    from: string;
    to: string;
    deadline: string;
    estimate: number;
  } | null;
  overdue: {
    id: number;
    number: string;
    client: string;
    total_ttc: number;
    due_date: string;
  }[];
  unpaidTotal: number;
  drafts: number;
  planning: {
    employees: number;
    nextWeekMissing: boolean;
    nextMonday: string;
    alerts: { employee: string; message: string }[];
  };
  upcomingLeaves: {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    type: string;
  }[];
  month: { recettes: number; depenses: number };
  ai: { spent: number; budget: number };
  toChase: number;
  toEscalate: number;
  quotesToFollow: number;
  quotesOpenTotal: number;
  prospectsDue: number;
  timeSaved: { mois_minutes: number; total_minutes: number; detail: { action: string; n: number; m: number }[] };
  sectorAlerts: { kind: "food_cost" | "loss" | "stock"; names: string[]; target?: number }[];
};

const MONEY_INSTRUCTION =
  "Fais rentrer l'argent : utilise invoices_to_chase, puis pour chaque facture à relancer prépare le mail en brouillon (draft_email) avec le ton de son étape, en rappelant numéro, montant, échéance et moyen de paiement, et appelle record_invoice_reminder. Termine par la liste des clients à escalader, s'il y en a.";

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min} min`);

const ACTION_LABEL: Record<string, string> = {
  draft_email: "mails préparés",
  create_invoice: "factures",
  create_quote: "devis",
  quote_to_invoice: "devis facturés",
  "relance de facture": "relances de factures",
  "relance de devis": "relances de devis",
  "suivi de prospect": "suivis de prospects",
  add_prospect: "prospects trouvés",
  vat_return: "déclarations de taxe",
  set_shifts: "plannings",
  create_file: "documents",
  add_transaction: "écritures",
  upsert_recipe: "fiches techniques",
  upsert_product: "fiches produits",
  calendar_create: "rendez-vous",
  save_website: "site internet",
};

/** Pilote automatique : l'équipe travaille seule, l'IA n'est appelée que s'il y a quelque chose à faire. */
function Autopilot() {
  const [d, reload] = usePoll<{ autopilot: { enabled: boolean; steps: string[] } }>("/api/recurring", 30000);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  if (!d?.autopilot) return null;
  const on = d.autopilot.enabled;
  return (
    <div className={`rounded-md border p-3 ${on ? "border-violet-300 bg-violet-50" : "bg-white"}`}>
      <div className="flex items-center gap-2">
        <div className="text-sm font-semibold">🤖 Pilote automatique</div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await postJson("/api/recurring", { autopilot: !on });
              reload();
            } finally {
              setBusy(false);
            }
          }}
          className={`ml-auto rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-violet-600 text-white" : "bg-slate-800 text-white"} disabled:opacity-50`}
        >
          {on ? "Activé ✓" : "Activer"}
        </button>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        {on
          ? "Votre équipe travaille toute seule. Vous n'avez plus qu'à valider les brouillons."
          : "Vos agents relancent, répondent et prospectent tout seuls, chaque semaine. Rien ne part sans votre validation."}{" "}
        <button className="underline" onClick={() => setOpen((v) => !v)}>
          {open ? "masquer" : "détail"}
        </button>
      </p>
      {open && (
        <ul className="mt-1 list-inside list-disc text-xs text-gray-600">
          {d.autopilot.steps.map((x) => (
            <li key={x}>{x}</li>
          ))}
          <li>Une tâche n&apos;est lancée que s&apos;il y a vraiment quelque chose à faire.</li>
        </ul>
      )}
    </div>
  );
}

/** Temps que l'équipe a épargné au patron ce mois-ci (estimation prudente par action). */
function TimeSaved({ t }: { t: TodayData["timeSaved"] }) {
  if (!t) return null;
  return (
    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
      <div className="text-xs text-emerald-800">⏱ Temps gagné ce mois-ci</div>
      <div className="text-2xl font-bold text-emerald-900">{t.mois_minutes ? hm(t.mois_minutes) : "—"}</div>
      {t.detail.length > 0 ? (
        <div className="mt-1 text-xs text-emerald-800">
          {t.detail
            .slice(0, 4)
            .map((x) => `${x.n} ${ACTION_LABEL[x.action] ?? x.action}`)
            .join(" · ")}
        </div>
      ) : (
        <div className="mt-1 text-xs text-emerald-800">Confiez une première tâche : le compteur démarre.</div>
      )}
      <div className="mt-1 text-[10px] text-emerald-700/70">Estimation : temps qu&apos;il vous aurait fallu pour faire vous-même chaque action.</div>
    </div>
  );
}

const fr = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
  });

/** Page d'accueil : ce qui demande l'attention de l'entrepreneur aujourd'hui. Aucun appel à l'IA. */
export default function Today({
  onAsked,
  goTo,
  sector,
}: {
  onAsked: (taskId: number, agentId: string) => void;
  goTo: (tab: "mails" | "compta" | "equipe" | "metier" | "prospects" | "site") => void;
  sector: string;
}) {
  const [d] = usePoll<TodayData>("/api/today", 10000);
  const [ob] = usePoll<{ stage: "existing" | "creating" }>("/api/onboarding", 60000);
  if (!d) return <p className="text-sm text-gray-500">Chargement…</p>;

  const todo: {
    icon: string;
    title: string;
    detail: string;
    action?: React.ReactNode;
    tone: "red" | "amber" | "blue";
  }[] = [];
  if (d.drafts)
    todo.push({
      icon: "✉️",
      title: `${d.drafts} mail${d.drafts > 1 ? "s" : ""} à valider`,
      detail:
        "Vos agents ont préparé des brouillons : relisez-les avant envoi.",
      action: (
        <button
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50"
          onClick={() => goTo("mails")}
        >
          Voir les mails
        </button>
      ),
      tone: "blue",
    });
  if (d.overdue.length)
    todo.push({
      icon: "⏰",
      title: `${d.overdue.length} facture${d.overdue.length > 1 ? "s" : ""} en retard (${eur(d.overdue.reduce((t, i) => t + i.total_ttc, 0))})`,
      detail: d.overdue
        .map((i) => `${i.number} — ${i.client}, échue le ${fr(i.due_date)}`)
        .join(" · "),
      action: d.toChase ? (
        <AskButton
          agentId="compta"
          label={`Préparer ${d.toChase} relance${d.toChase > 1 ? "s" : ""}`}
          instruction={MONEY_INSTRUCTION}
          onAsked={onAsked}
        />
      ) : (
        <span className="text-xs text-gray-500">Relances à jour</span>
      ),
      tone: "red",
    });
  if (d.toEscalate)
    todo.push({
      icon: "📞",
      title: `${d.toEscalate} client${d.toEscalate > 1 ? "s" : ""} toujours impayé${d.toEscalate > 1 ? "s" : ""} après 3 relances`,
      detail: "À vous de jouer : un appel, puis une mise en demeure si besoin. Marc peut la rédiger.",
      action: (
        <AskButton
          agentId="compta"
          label="Préparer les mises en demeure"
          instruction="Pour chaque facture à escalader (invoices_to_chase, a_escalader), rédige une lettre de mise en demeure conforme au droit du pays de l'entreprise, enregistrée en fichier, et prépare le mail d'envoi en brouillon."
          onAsked={onAsked}
        />
      ),
      tone: "red",
    });
  if (d.quotesToFollow)
    todo.push({
      icon: "📝",
      title: `${d.quotesToFollow} devis sans réponse à relancer`,
      detail: `${eur(d.quotesOpenTotal)} de devis en attente au total.`,
      action: (
        <AskButton
          agentId="compta"
          label="Faire relancer par Marc"
          instruction="Pour chaque devis à relancer (list_quotes, a_relancer), prépare une relance courte et aimable en brouillon (draft_email) qui propose de répondre aux questions, puis appelle record_quote_followup."
          onAsked={onAsked}
        />
      ),
      tone: "amber",
    });
  if (d.prospectsDue)
    todo.push({
      icon: "🎯",
      title: `${d.prospectsDue} prospect${d.prospectsDue > 1 ? "s" : ""} à relancer aujourd'hui`,
      detail: "Une relance au bon moment fait souvent la différence.",
      action: (
        <AskButton
          agentId="prospection"
          label="Faire relancer par Sami"
          instruction="Utilise prospects_due : pour chaque prospect à relancer, prépare une relance courte et personnalisée en brouillon (draft_email), différente des précédentes, puis appelle log_prospect_contact avec la prochaine action. Après 3 relances sans réponse, marque-le « perdu »."
          onAsked={onAsked}
        />
      ),
      tone: "blue",
    });
  // En création, pas de rappel de TVA tant que rien n'est encore encaissé.
  if (d.vat && (ob?.stage !== "creating" || d.vat.estimate !== 0))
    todo.push({
      icon: "🧾",
      title: `${d.vat.label} : environ ${eur(d.vat.estimate)} à payer`,
      detail: `À déclarer ${d.vat.deadline}. Montant estimé à partir de votre journal.`,
      action: (
        <button
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50"
          onClick={() => goTo("compta")}
        >
          Préparer la déclaration
        </button>
      ),
      tone: "amber",
    });
  if (d.planning.nextWeekMissing)
    todo.push({
      icon: "📅",
      title: "Planning de la semaine prochaine à faire",
      detail: `Aucun créneau pour la semaine du ${fr(d.planning.nextMonday)}.`,
      action: (
        <AskButton
          agentId="rh"
          label="Demander à Inès"
          instruction={`Fais le planning de la semaine du ${d.planning.nextMonday} en respectant les contrats, les absences et les contraintes notées sur les fiches des employés. Corrige toutes les alertes.`}
          onAsked={onAsked}
        />
      ),
      tone: "amber",
    });
  if (d.planning.alerts.length)
    todo.push({
      icon: "⚠️",
      title: `${d.planning.alerts.length} alerte${d.planning.alerts.length > 1 ? "s" : ""} sur le planning de cette semaine`,
      detail: d.planning.alerts
        .map((a) => `${a.employee} : ${a.message}`)
        .join(" · "),
      action: (
        <button
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50"
          onClick={() => goTo("equipe")}
        >
          Voir le planning
        </button>
      ),
      tone: "red",
    });

  for (const a of d.sectorAlerts ?? []) {
    const list = a.names.slice(0, 4).join(", ") + (a.names.length > 4 ? "…" : "");
    if (a.kind === "food_cost")
      todo.push({
        icon: "🍽️",
        title: `${a.names.length} plat${a.names.length > 1 ? "s" : ""} au-dessus de ${a.target} % de coût matière`,
        detail: list,
        action: (
          <button className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50" onClick={() => goTo("metier")}>
            Voir la carte
          </button>
        ),
        tone: "amber",
      });
    if (a.kind === "loss")
      todo.push({
        icon: "📉",
        title: `${a.names.length} produit${a.names.length > 1 ? "s" : ""} vendu${a.names.length > 1 ? "s" : ""} à perte`,
        detail: list,
        action: (
          <button className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50" onClick={() => goTo("metier")}>
            Voir les marges
          </button>
        ),
        tone: "red",
      });
    if (a.kind === "stock")
      todo.push({
        icon: "📦",
        title: `${a.names.length} produit${a.names.length > 1 ? "s" : ""} à réapprovisionner`,
        detail: list,
        action: (
          <button className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50" onClick={() => goTo("metier")}>
            Voir le stock
          </button>
        ),
        tone: "amber",
      });
  }

  const toneClass = {
    red: "border-l-red-500",
    amber: "border-l-amber-500",
    blue: "border-l-sky-500",
  };
  const aiPct = d.ai.budget
    ? Math.min(100, (d.ai.spent / d.ai.budget) * 100)
    : 0;

  return (
    <>
      <Welcome />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div>
          <h3 className="mb-2 font-semibold">
            À faire{" "}
            {todo.length > 0 && (
              <span className="text-sm font-normal text-gray-500">
                ({todo.length})
              </span>
            )}
          </h3>
          {todo.length === 0 && (
            <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
              ✓ Rien d&apos;urgent. Tout est à jour.
            </div>
          )}
          <ul className="space-y-2">
            {todo.map((t) => (
              <li
                key={t.title}
                className={`flex flex-wrap items-center gap-3 rounded-lg border border-l-4 p-3 ${toneClass[t.tone]}`}
              >
                <span className="text-xl">{t.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{t.title}</div>
                  <div className="text-xs text-gray-500">{t.detail}</div>
                </div>
                {t.action}
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <Onboarding goTo={goTo} />
          </div>
          {/* Entreprise existante : parcours de croissance. En création, le pack ci-dessus remplace parcours et Studio. */}
          {ob?.stage === "existing" && (
            <div className="mt-4">
              <Journey sector={sector} onAsked={onAsked} goTo={goTo} />
            </div>
          )}
          {d.upcomingLeaves.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 font-semibold">Absences à venir</h3>
              <ul className="text-sm text-gray-700">
                {d.upcomingLeaves.map((l) => (
                  <li key={l.id}>
                    🌴 {l.name} — {l.type} du {fr(l.start_date)} au{" "}
                    {fr(l.end_date)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="space-y-2">
          <TimeSaved t={d.timeSaved} />
          <Autopilot />
          <h3 className="font-semibold">Ce mois-ci</h3>
          <div className="grid grid-cols-2 gap-2">
            <Stat
              label="Recettes TTC"
              value={eur(d.month.recettes)}
              tone="good"
            />
            <Stat label="Dépenses TTC" value={eur(d.month.depenses)} />
            <Stat
              label="Factures non payées"
              value={eur(d.unpaidTotal)}
              tone={d.overdue.length ? "bad" : undefined}
            />
            <Stat label="Employés" value={String(d.planning.employees)} />
          </div>
          <div className="rounded-md bg-slate-50 p-3">
            <div className="flex text-xs text-gray-500">
              <span>Consommation IA</span>
              <span className="ml-auto">
                {d.ai.budget ? `budget ${usd(d.ai.budget)}` : "sans plafond"}
              </span>
            </div>
            <div className="text-lg font-semibold">{usd(d.ai.spent)}</div>
            {d.ai.budget > 0 && (
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full ${aiPct >= 100 ? "bg-red-500" : aiPct >= 80 ? "bg-amber-500" : "bg-emerald-500"}`}
                  style={{ width: `${aiPct}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** Carte de bienvenue tant que le bureau est vide : étapes de démarrage et données d'exemple. */
function Welcome() {
  const [d, reload] = usePoll<{ empty: boolean }>("/api/demo", 15000);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!d?.empty) return null;
  return (
    <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm">
      <div className="text-base font-semibold">
        👋 Bienvenue dans votre bureau
      </div>
      <p className="mt-1 text-gray-700">
        Suivez la liste de démarrage ci-dessous : chaque étape a son bouton. Pour tout essayer sans risque, chargez d&apos;abord une
        entreprise d&apos;exemple.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          disabled={busy}
          className="rounded-md bg-sky-700 px-3 py-1.5 font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
          onClick={async () => {
            setBusy(true);
            try {
              await postJson("/api/demo", { action: "load" });
              window.location.reload();
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
              setBusy(false);
              reload();
            }
          }}
        >
          {busy ? "Chargement…" : "Découvrir avec des données d'exemple"}
        </button>
        <span className="text-xs text-gray-500">
          Une entreprise fictive pour tout essayer. Aucun coût IA. Effaçable
          ensuite depuis ⚙️ Entreprise.
        </span>
        {err && <span className="text-xs text-red-600">{err}</span>}
      </div>
    </div>
  );
}
