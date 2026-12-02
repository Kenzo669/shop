"use client";

import { useEffect, useState } from "react";
import { AskButton, askAdvisor } from "./shared";

type OnAsked = (taskId: number, agentId: string) => void;
type Action =
  | { kind: "advisor"; label: string; q: string }
  | { kind: "agent"; label: string; agentId: string; instruction: string }
  | { kind: "tab"; label: string; tab: "site" | "metier" | "prospects" | "compta" };
type Step = { title: string; why: string; actions: Action[] };

const DROP: Step[] = [
  {
    title: "Trouver ta niche",
    why: "Une niche avec un vrai problème à résoudre, des clients passionnés et peu de concurrence vaut mieux qu'un produit « tendance » au hasard.",
    actions: [
      {
        kind: "advisor",
        label: "Trouver 5 niches rentables",
        q: "Trouve-moi 5 niches rentables pour du dropshipping vendu dans mon pays, en cherchant sur le web les tendances actuelles (Google Trends, TikTok, Amazon). Pour chacune : le problème résolu, le panier moyen possible, la concurrence publicitaire, la saisonnalité, une note sur 10. Recommande-m'en une et explique pourquoi.",
      },
    ],
  },
  {
    title: "Choisir le produit gagnant",
    why: "Effet « waouh » en vidéo, résout un problème, introuvable en magasin, vendu au moins 3 fois son coût, léger à expédier.",
    actions: [
      {
        kind: "advisor",
        label: "Trouver et valider 5 produits",
        q: "Dans ma niche, trouve 5 produits gagnants : preuves de demande (publicités actives dans la bibliothèque publicitaire Meta, vidéos TikTok, avis), prix de vente conseillé, coût fournisseur estimé, et calcule la marge et le CPA maximal de chacun avec simulate_product. Classe-les et dis-moi lequel tester en premier.",
      },
    ],
  },
  {
    title: "Trouver le meilleur fournisseur",
    why: "Délai de livraison court (idéalement entrepôt en Europe), vendeur fiable, échantillon commandé avant de lancer.",
    actions: [
      { kind: "advisor", label: "📷 Envoyer la photo du produit", q: "📷" },
      {
        kind: "advisor",
        label: "Comparer les fournisseurs",
        q: "Pour mon produit, compare les meilleurs fournisseurs de dropshipping (AliExpress, CJdropshipping, fournisseurs avec entrepôt en Europe) : prix, délai de livraison vers mon pays, avis, retours. Dis-moi lequel choisir et comment commander un échantillon.",
      },
    ],
  },
  {
    title: "Créer la boutique",
    why: "Une page produit qui donne confiance : photos, bénéfices, avis réels, livraison et retours clairs, pages légales.",
    actions: [
      { kind: "tab", label: "🌐 Créer le site / la page produit", tab: "site" },
      {
        kind: "agent",
        label: "Hugo rédige les pages légales",
        agentId: "documents",
        instruction:
          "Rédige les pages légales de ma boutique en ligne conformes au droit de mon pays : conditions générales de vente, politique de retour et de remboursement, livraison, confidentialité (RGPD ou loi locale), mentions légales. Un fichier par page, avec les champs à compléter clairement marqués.",
      },
      {
        kind: "advisor",
        label: "Shopify ou autre ?",
        q: "Shopify ou WooCommerce pour démarrer ma boutique de dropshipping ? Compare le coût réel par mois et dis-moi comment créer la boutique pas à pas, avec les applications indispensables (et gratuites si possible).",
      },
    ],
  },
  {
    title: "Le marketing",
    why: "En dropshipping, la vidéo courte fait la vente : plusieurs accroches testées, un petit budget, des décisions basées sur les chiffres.",
    actions: [
      {
        kind: "agent",
        label: "Chloé écrit les pubs et vidéos",
        agentId: "marketing",
        instruction:
          "Pour mon produit phare : écris 10 accroches de 3 secondes, 3 scripts de vidéos TikTok/Reels de 20 secondes (style UGC, plan par plan), 3 textes de publicité Meta, et la fiche produit qui convertit. Enregistre le tout en fichier.",
      },
      {
        kind: "advisor",
        label: "Lancer mes premières pubs",
        q: "Comment lancer mes premières publicités (TikTok et Meta) avec un petit budget de test : structure de campagne, ciblage, budget par jour, combien de jours, et à partir de quels chiffres couper ou augmenter selon mon CPA maximal ?",
      },
    ],
  },
  {
    title: "Lancer et suivre les chiffres",
    why: "Chaque jour : coût par achat, ROAS, marge nette réelle. On coupe ce qui perd, on augmente ce qui gagne.",
    actions: [
      { kind: "tab", label: "📦 Mes produits et marges", tab: "metier" },
      {
        kind: "advisor",
        label: "Analyser mes résultats",
        q: "Voici mes résultats de publicité (je te les donne ci-dessous) : dois-je couper, garder ou augmenter le budget ? Calcule avec mes marges réelles et dis-moi quoi faire demain.",
      },
    ],
  },
  {
    title: "Tu gagnes de l'argent : et maintenant ?",
    why: "Mettre de côté les impôts, adapter ton statut, séparer les comptes, réinvestir intelligemment.",
    actions: [
      {
        kind: "advisor",
        label: "Que faire de mon argent ?",
        q: "Ma boutique commence à gagner de l'argent. Dans mon pays : combien mettre de côté pour les impôts et cotisations, quels seuils surveiller (TVA, statut, vente dans d'autres pays), quand passer en société, comment séparer mes comptes, et comment réinvestir (pub, stock, marque) ou épargner. Donne-moi un plan clair.",
      },
      {
        kind: "agent",
        label: "Marc calcule ma réserve",
        agentId: "compta",
        instruction:
          "À partir de mon journal (compta_summary), calcule combien je dois mettre de côté ce mois-ci pour la taxe sur les ventes, les cotisations et l'impôt estimé selon mon pays, et ce qui reste vraiment disponible. Enregistre un récapitulatif en fichier.",
      },
    ],
  },
];

const GROW: Step[] = [
  {
    title: "Être visible : site et fiche Google",
    why: "La plupart des clients vous cherchent sur Google avant de venir ou d'appeler.",
    actions: [
      { kind: "tab", label: "🌐 Créer mon site", tab: "site" },
      {
        kind: "agent",
        label: "Chloé prépare ma fiche Google",
        agentId: "marketing",
        instruction:
          "Rédige ma fiche Google Business Profile complète (description, catégories, services, horaires, questions/réponses, premiers posts) et un message type pour demander un avis. Enregistre le tout en fichier.",
      },
    ],
  },
  {
    title: "Trouver des clients",
    why: "Une liste de prospects relancée régulièrement remplit l'agenda.",
    actions: [
      {
        kind: "agent",
        label: "Sami trouve 10 prospects",
        agentId: "prospection",
        instruction:
          "Trouve 10 prospects pertinents pour mon entreprise, enregistre-les dans le CRM, prépare un premier mail personnalisé en brouillon pour chacun et planifie la relance (log_prospect_contact).",
      },
      { kind: "tab", label: "🎯 Mes prospects", tab: "prospects" },
    ],
  },
  {
    title: "Devis, factures et paiements",
    why: "Un devis envoyé vite et relancé, une facture payée à temps.",
    actions: [{ kind: "tab", label: "💶 Devis et factures", tab: "compta" }],
  },
  {
    title: "Fixer les bons prix",
    why: "Le bon prix couvre vos charges, votre salaire et votre temps.",
    actions: [
      {
        kind: "advisor",
        label: "Vérifier mes prix",
        q: "Mes prix sont-ils les bons ? Aide-moi à calculer le prix minimum de mes prestations (charges, salaire voulu, temps réel) et compare avec les prix du marché dans ma ville.",
      },
    ],
  },
  {
    title: "Tu gagnes de l'argent : et maintenant ?",
    why: "Réserve pour les impôts, statut adapté, réinvestissement.",
    actions: [
      {
        kind: "advisor",
        label: "Que faire de mon argent ?",
        q: "Mon activité gagne de l'argent. Dans mon pays : combien mettre de côté pour les impôts et cotisations, quels seuils surveiller, quand changer de statut, comment réinvestir ou épargner. Donne-moi un plan clair.",
      },
    ],
  },
];

/** Parcours guidé : chaque étape explique quoi faire et confie le travail au bon agent ou au conseiller. */
export default function Journey({ sector, onAsked, goTo }: { sector: string; onAsked: OnAsked; goTo: (tab: "site" | "metier" | "prospects" | "compta") => void }) {
  const drop = sector === "dropshipping" || sector === "ecommerce";
  const steps = drop ? DROP : GROW;
  const key = `equipia-journey-${drop ? "drop" : "grow"}`;
  const [done, setDone] = useState<number[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(v)) setDone(v);
    } catch {
      /* stockage indisponible */
    }
  }, [key]);
  const toggle = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* stockage indisponible */
    }
  };
  const current = steps.findIndex((_, i) => !done.includes(i));
  return (
    <div className="rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50 p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-semibold">{drop ? "🧭 Ton parcours : de l'idée à la boutique rentable" : "🧭 Votre parcours pour gagner plus"}</h3>
        <span className="text-xs text-gray-500">
          {done.length}/{steps.length} étapes
        </span>
      </div>
      <ol className="mt-3 space-y-1.5">
        {steps.map((st, i) => {
          const isOpen = open === i || (open === null && i === current);
          return (
            <li key={st.title} className={`rounded-lg bg-white/80 ring-1 ${i === current ? "ring-violet-300" : "ring-slate-200"}`}>
              <div className="flex items-center gap-2 px-3 py-2">
                <button
                  onClick={() => toggle(i)}
                  aria-label={done.includes(i) ? "Marquer à faire" : "Marquer fait"}
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${done.includes(i) ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"}`}
                >
                  {done.includes(i) ? "✓" : i + 1}
                </button>
                <button className={`flex-1 text-left text-sm font-medium ${done.includes(i) ? "text-gray-400 line-through" : ""}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                  {st.title}
                </button>
              </div>
              {isOpen && (
                <div className="px-3 pb-3 pl-11">
                  <p className="text-xs text-gray-600">{st.why}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {st.actions.map((a) =>
                      a.kind === "agent" ? (
                        <AskButton key={a.label} agentId={a.agentId} label={a.label} instruction={a.instruction} onAsked={onAsked} />
                      ) : (
                        <button
                          key={a.label}
                          onClick={() => (a.kind === "tab" ? goTo(a.tab) : askAdvisor(a.q))}
                          className={`rounded-md px-3 py-1.5 text-sm ${a.kind === "advisor" ? "bg-violet-600 text-white hover:bg-violet-700" : "border bg-white hover:bg-gray-50"}`}
                        >
                          {a.kind === "advisor" ? `✦ ${a.label}` : a.label}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
