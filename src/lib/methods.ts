// Méthodes d'experts (bibliothèque) : le conseiller et les agents choisissent eux-mêmes la bonne méthode.
// Seule la liste des titres est envoyée à chaque fois ; le texte complet n'est chargé que quand une méthode sert.
import { z } from "zod";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { SKILL_LIBRARY } from "./skill-library.generated";
import { SKILL_INDEX } from "./skill-library-index.generated";

const MAX_BODY = 45_000; // au-delà, la fin de la méthode est coupée (coût)

/** Liste compacte des méthodes (toutes, ou celles d'un agent). */
export function methodIndex(agentId?: string) {
  const list = agentId ? SKILL_INDEX.filter((s) => s.agent === agentId) : SKILL_INDEX;
  return list.map((s) => `- ${s.id} : ${s.title} — ${s.job}`).join("\n");
}

export const hasMethods = (agentId: string) => SKILL_INDEX.some((s) => s.agent === agentId);

/** Consignes pour appliquer une méthode écrite pour Claude Code dans Équipia. who = conseiller (discussion) ou agent (tâche). */
export function methodInstructions(id: string, who: "conseiller" | "agent") {
  const skill = SKILL_LIBRARY.find((s) => s.id === id);
  if (!skill) return "";
  const save =
    who === "conseiller"
      ? "Enregistre les livrables (audit, plan, textes, calendrier…) avec save_founder_doc ; ils sont rangés dans les Fichiers. Propose ensuite de confier l'exécution au bon agent du bureau."
      : "Enregistre les livrables avec tes outils (fichiers, brouillons, prospects…) au lieu de seulement les décrire.";
  const ask =
    who === "conseiller"
      ? "Pose une question à la fois quand une information indispensable manque."
      : "Si une information manque, fais une hypothèse raisonnable, signale-la dans le compte rendu et continue.";
  const body = skill.body.length > MAX_BODY ? `${skill.body.slice(0, MAX_BODY)}\n\n[… suite de la méthode coupée]` : skill.body;
  return `MÉTHODE : « ${skill.title} » (${skill.job}). Source : ${skill.source}, licence MIT.
Applique la méthode ci-dessous, écrite pour Claude Code, avec ces adaptations à Équipia :
- Le client est une petite entreprise ou un indépendant (souvent local) : adapte les exemples, les canaux et les budgets à sa taille, à son métier et à son pays. Ignore ce qui ne concerne que les grandes entreprises ou les logiciels SaaS, ou transpose-le.
- Tu n'as ni sous-agents, ni scripts, ni outils ou API externes cités par la méthode (Ahrefs, DataForSEO, Smartlead, Prospeo, Firecrawl, comptes publicitaires…) : fais le travail toi-même avec la recherche web et les données de l'entreprise, et dis clairement ce qui demanderait un outil payant. Les fichiers de référence mentionnés mais absents sont remplacés par tes connaissances.
- ${save}
- Réponds en français (les textes destinés aux clients dans la langue des clients), sans promesse trompeuse ni faux avis, en respectant les règles du pays.
- ${ask}

${body}`;
}

/** Outil qui charge une méthode quand la demande y correspond. */
export function methodTool(who: "conseiller" | "agent", agentId?: string) {
  const ids = (agentId ? SKILL_INDEX.filter((s) => s.agent === agentId) : SKILL_INDEX).map((s) => s.id);
  return betaZodTool({
    name: "use_method",
    description:
      "Charge le texte complet d'une méthode d'expert de la liste (par son id) pour l'appliquer. À utiliser quand la demande correspond clairement à une méthode ; une seule à la fois, sauf besoin réel.",
    inputSchema: z.object({ id: z.enum(ids as [string, ...string[]]) }),
    run: async ({ id }) => methodInstructions(id, who) || "Méthode introuvable.",
  });
}

export const methodTitle = (id: string) => SKILL_INDEX.find((s) => s.id === id)?.title ?? id;
