"use client";

import { useState } from "react";
import { askAdvisor } from "./shared";

/** Les 11 étapes du Studio fondateur (méthodes « founder-skill », licence MIT, adaptées pour Équipia). */
export const FOUNDER_STEPS = [
  { id: "board", emoji: "🏛️", title: "Conseil d'administration", job: "Trois regards notent l'idée, listent ce qui peut la tuer et votent.", ask: "Présente mon idée de business au conseil d'administration : pose-moi les questions nécessaires, puis fais voter les trois membres." },
  { id: "competitors", emoji: "🔎", title: "Concurrents", job: "Concurrents, prix, positionnement et plaintes de leurs clients, avec les sources.", ask: "Cartographie les concurrents de mon idée de business, avec leurs prix et ce que leurs clients leur reprochent." },
  { id: "consumer", emoji: "👥", title: "Panel d'acheteurs", job: "Des acheteurs simulés réagissent à votre offre : qui achète, qui refuse, pourquoi.", ask: "Lance le panel d'acheteurs sur mon offre : définis d'abord mon client cible avec moi." },
  { id: "pricing", emoji: "🏷️", title: "Prix", job: "La fourchette de prix acceptable, face aux concurrents et à votre marge.", ask: "Trouve le bon prix pour mon offre à partir du panel et des concurrents." },
  { id: "offer", emoji: "🎁", title: "Offre irrésistible", job: "Bonus, garantie, vraie urgence et nom qui répondent aux objections.", ask: "Construis une offre irrésistible qui répond aux objections des acheteurs." },
  { id: "cfo", emoji: "📊", title: "Directeur financier", job: "Marge par vente, point mort, première année, trésorerie nécessaire.", ask: "Fais les chiffres de mon projet : marge par vente, point mort, première année et trésorerie nécessaire." },
  { id: "marketing", emoji: "📣", title: "Marketing", job: "Positionnement, canaux, campagne de 30 jours, accroches et coût d'acquisition maximal.", ask: "Prépare le marketing de mon lancement : positionnement, canaux et campagne de 30 jours." },
  { id: "brand", emoji: "✨", title: "Marque", job: "Noms, vérifications à faire, ton, promesse et brief visuel.", ask: "Aide-moi à créer la marque : nom, ton, promesse et brief visuel." },
  { id: "ops", emoji: "⚙️", title: "Opérations", job: "Fournisseurs, personnel, routines, outils, autorisations et risques.", ask: "Organise les opérations de mon projet : fournisseurs, personnel, routines, outils et risques." },
  { id: "launch", emoji: "🚀", title: "Lancement", job: "Un test réel peu coûteux, puis le compte à rebours et les 30 premiers jours.", ask: "Prépare mon lancement, en commençant par un test réel peu coûteux." },
  { id: "plan", emoji: "📘", title: "Business plan", job: "Tout est rassemblé, avec un verdict calculé à partir des chiffres.", ask: "Rassemble tout dans mon business plan, avec un verdict basé sur les chiffres." },
] as const;

/** Tester une idée avant d'y mettre de l'argent : chaque étape ouvre le conseiller avec la bonne méthode. */
export default function FounderStudio() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-semibold">🚀 Studio fondateur : tester une idée avant d&apos;y mettre de l&apos;argent</h3>
        <button className="ml-auto text-xs text-amber-800 underline" onClick={() => setOpen((v) => !v)}>
          {open ? "masquer" : "voir les 11 étapes"}
        </button>
      </div>
      <div className="mt-2 grid gap-2 text-xs text-gray-600 sm:grid-cols-3">
        <p>
          <b className="text-gray-800">C&apos;est quoi ?</b> Une équipe d&apos;experts virtuels qui juge votre idée comme le ferait un investisseur :
          est-ce que ça peut marcher, contre qui, à quel prix, combien ça rapporte, comment lancer.
        </p>
        <p>
          <b className="text-gray-800">Quand l&apos;utiliser ?</b> Avant de dépenser de l&apos;argent : un 2e salon, une nouvelle prestation, une gamme
          de produits, des cours en ligne, une boutique en ligne…
        </p>
        <p>
          <b className="text-gray-800">Comment ?</b> Cliquez, répondez à quelques questions : 10 à 20 minutes par étape. Chaque étape produit un
          document rangé dans vos Fichiers.
        </p>
      </div>
      {!open ? (
        <button
          className="mt-3 rounded-md bg-amber-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-700"
          onClick={() => askAdvisor(FOUNDER_STEPS[0].ask, FOUNDER_STEPS[0].id)}
        >
          Commencer : le conseil d&apos;administration
        </button>
      ) : (
        <ol className="mt-3 grid gap-2 sm:grid-cols-2">
          {FOUNDER_STEPS.map((s, i) => (
            <li key={s.id}>
              <button
                onClick={() => askAdvisor(s.ask, s.id)}
                className="flex h-full w-full gap-2 rounded-lg bg-white/80 p-2.5 text-left ring-1 ring-amber-100 transition hover:ring-amber-300"
              >
                <span className="text-lg">{s.emoji}</span>
                <span>
                  <span className="block text-sm font-medium">
                    {i + 1}. {s.title}
                  </span>
                  <span className="block text-xs text-gray-500">{s.job}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-2 text-[10px] text-gray-400">
        Méthodes adaptées du projet libre founder-skill (MIT). Acheteurs simulés et chiffres estimés : à confirmer avec de vrais clients et votre fiduciaire.
      </p>
    </div>
  );
}
