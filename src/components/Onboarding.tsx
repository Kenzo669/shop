"use client";

import { useState } from "react";
import { askAdvisor, postJson, usePoll } from "./shared";

type Tab = "compta" | "prospects" | "site" | "equipe" | "metier" | "mails";
type Action =
  | { type: "ask"; text: string; mode?: string }
  | { type: "tab"; tab: Tab }
  | { type: "open"; modal: "company" | "connections" | "recurring" }
  | { type: "autopilot" };
type Step = { id: string; emoji: string; title: string; why: string; action: Action; label: string; manual: boolean; done: boolean };
type Status = { stage: "existing" | "creating"; hidden: boolean; steps: Step[]; percent: number };

/** Liste de démarrage : prise en main (entreprise existante) ou pack création de A à Z. */
export default function Onboarding({ goTo }: { goTo: (tab: Tab) => void }) {
  const [d, reload] = usePoll<Status>("/api/onboarding", 15000);
  const [showDone, setShowDone] = useState(false);
  if (!d || d.hidden) return null;
  const creating = d.stage === "creating";
  const next = d.steps.find((s) => !s.done);
  const visible = showDone ? d.steps : d.steps.filter((s) => !s.done);
  const doneCount = d.steps.length - d.steps.filter((s) => !s.done).length;

  const run = async (a: Action) => {
    if (a.type === "ask") askAdvisor(a.text, a.mode);
    else if (a.type === "tab") goTo(a.tab);
    else if (a.type === "open") window.dispatchEvent(new CustomEvent("equipia:open", { detail: a.modal }));
    else if (a.type === "autopilot") {
      await postJson("/api/recurring", { autopilot: true });
      reload();
    }
  };
  const check = async (id: string, value: boolean) => {
    await postJson("/api/onboarding", { check: id, value });
    reload();
  };

  return (
    <div className={`rounded-xl border p-4 ${creating ? "border-emerald-200 bg-emerald-50/60" : "border-violet-200 bg-violet-50/60"}`}>
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-semibold">{creating ? "🌱 Pack création : de l'idée aux premiers clients" : "🧭 Prise en main d'Équipia"}</h3>
        <span className="ml-auto text-xs text-gray-500">
          {doneCount}/{d.steps.length} · vous utilisez {d.percent} % d&apos;Équipia
        </span>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        {creating
          ? "Tout ce qu'il faut faire pour créer votre entreprise, dans l'ordre. Chaque étape vous explique quoi faire et le fait avec vous ; les documents sont rangés dans vos Fichiers."
          : "Les fonctions qui vous font gagner le plus de temps. Chaque étape se coche toute seule quand c'est fait."}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
        <div className={`h-full ${creating ? "bg-emerald-500" : "bg-violet-500"}`} style={{ width: `${d.percent}%` }} />
      </div>

      {d.percent === 100 ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span>🎉 Tout est en place : vous utilisez Équipia à fond.</span>
          <button className="text-xs text-gray-500 underline" onClick={() => postJson("/api/onboarding", { hidden: true }).then(reload)}>
            Masquer cette liste
          </button>
        </div>
      ) : (
        <ol className="mt-3 space-y-2">
          {visible.map((s) => {
            const isNext = s.id === next?.id;
            return (
              <li
                key={s.id}
                className={`flex flex-wrap items-center gap-3 rounded-lg bg-white p-3 ring-1 ${isNext ? "ring-2 ring-slate-400" : "ring-black/5"} ${s.done ? "opacity-60" : ""}`}
              >
                <span className="text-xl">{s.done ? "✅" : s.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">
                    {s.title} {isNext && <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">à faire maintenant</span>}
                  </div>
                  <div className="text-xs text-gray-500">{s.why}</div>
                </div>
                {!s.done && (
                  <button
                    onClick={() => run(s.action)}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${isNext ? "bg-slate-800 text-white hover:bg-slate-700" : "border hover:bg-gray-50"}`}
                  >
                    {s.label}
                  </button>
                )}
                {s.manual && (
                  <label className="flex items-center gap-1 text-xs text-gray-500">
                    <input type="checkbox" checked={s.done} onChange={(e) => check(s.id, e.target.checked)} />
                    C&apos;est fait
                  </label>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {doneCount > 0 && d.percent < 100 && (
        <button className="mt-2 text-xs text-gray-500 underline" onClick={() => setShowDone(!showDone)}>
          {showDone ? "Masquer les étapes faites" : `Voir les ${doneCount} étape${doneCount > 1 ? "s" : ""} déjà faite${doneCount > 1 ? "s" : ""}`}
        </button>
      )}
    </div>
  );
}
