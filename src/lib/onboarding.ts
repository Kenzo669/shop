// Démarrage : une liste d'étapes adaptée à la situation (entreprise existante ou en création),
// cochées automatiquement à partir des données, pour que le client découvre tout Équipia.
import { db, getCompanyProfile, getSetting, setSetting } from "./db";
import { listConnections } from "./connections";
import { autopilotStatus } from "./autopilot";
import { websiteInfo } from "./website";
import { voiceConfigured } from "./voice";

export type Stage = "existing" | "creating";
export const getStage = () => getSetting<Stage>("stage", "existing");
export function setStage(s: Stage) {
  setSetting("stage", s === "creating" ? "creating" : "existing");
}

/** Étapes du Studio fondateur menées à bien (un document a été produit). */
export function markStudioStep(step: string) {
  const done = getSetting<string[]>("studio_done", []);
  if (!done.includes(step)) setSetting("studio_done", [...done, step]);
}
const studioDone = (step: string) => getSetting<string[]>("studio_done", []).includes(step);

export type Action =
  | { type: "ask"; text: string; mode?: string }
  | { type: "tab"; tab: "compta" | "prospects" | "site" | "equipe" | "metier" | "mails" }
  | { type: "open"; modal: "company" | "connections" | "recurring" }
  | { type: "autopilot" };

type Step = {
  id: string;
  emoji: string;
  title: string;
  why: string; // ce que ça apporte, en une phrase
  action: Action;
  label: string; // texte du bouton
  done: () => boolean;
  manual?: boolean; // l'utilisateur coche lui-même « C'est fait »
};

const count = (sql: string) => {
  try {
    return (db.prepare(sql).get() as { n: number }).n;
  } catch {
    return 0; // table pas encore créée
  }
};
const profileFilled = () => {
  const p = getCompanyProfile();
  return p.length > 0 && !/\(précisez|\(qui sont vos clients|\(votre ville/.test(p);
};
const hasTools = () => listConnections().length > 0 || count("SELECT COUNT(*) n FROM mcp_connections") > 0 || voiceConfigured();

const COMMON = {
  profile: {
    id: "profile",
    emoji: "⚙️",
    title: "Décrire votre entreprise",
    why: "Activité, ville, clients, ton : tous les agents et le conseiller s'en servent pour travailler comme vous.",
    action: { type: "open", modal: "company" },
    label: "Compléter",
    done: profileFilled,
  },
  quote: {
    id: "quote",
    emoji: "🧾",
    title: "Faire un premier devis ou une facture",
    why: "Mentions légales et TVA de votre pays, numérotation et relances automatiques : en deux minutes.",
    action: { type: "tab", tab: "compta" },
    label: "Ouvrir la compta",
    done: () => count("SELECT COUNT(*) n FROM quotes") + count("SELECT COUNT(*) n FROM invoices") > 0,
  },
  tools: {
    id: "tools",
    emoji: "🔌",
    title: "Connecter vos outils",
    why: "Gmail, Agenda, Drive, Canva, Notion, voix off : vos agents travaillent directement dedans.",
    action: { type: "open", modal: "connections" },
    label: "Connecter",
    done: hasTools,
  },
  prospects: {
    id: "prospects",
    emoji: "🎯",
    title: "Trouver ou suivre vos clients",
    why: "Sami trouve des clients potentiels et vous rappelle qui relancer et quand.",
    action: { type: "tab", tab: "prospects" },
    label: "Voir les prospects",
    done: () => count("SELECT COUNT(*) n FROM prospects") > 0,
  },
  site: {
    id: "site",
    emoji: "🌐",
    title: "Créer votre site internet",
    why: "Chloé le crée pour votre métier ; publication gratuite, nom de domaine et référencement expliqués.",
    action: { type: "tab", tab: "site" },
    label: "Créer le site",
    done: () => websiteInfo().exists,
  },
  task: {
    id: "task",
    emoji: "👥",
    title: "Confier une première tâche à un agent",
    why: "Cliquez sur un agent dans le bureau et écrivez la demande : il la fait, vous validez.",
    action: { type: "ask", text: "Quelle tâche puis-je confier à un agent du bureau dès maintenant pour gagner du temps cette semaine ? Propose-m'en 3, adaptées à mon métier." },
    label: "Des idées",
    done: () => count("SELECT COUNT(*) n FROM tasks") > 0,
  },
  autopilot: {
    id: "autopilot",
    emoji: "🤖",
    title: "Activer le pilote automatique",
    why: "Chaque matin : relances d'impayés, suivi des devis et des prospects, sans que vous y pensiez.",
    action: { type: "autopilot" },
    label: "Activer",
    done: () => autopilotStatus().enabled,
  },
} satisfies Record<string, Step>;

/** Entreprise qui tourne déjà : prise en main des fonctions de base. */
const EXISTING: Step[] = [
  COMMON.profile,
  COMMON.quote,
  COMMON.tools,
  COMMON.task,
  COMMON.prospects,
  {
    id: "team",
    emoji: "📅",
    title: "Ajouter votre équipe et le planning",
    why: "Plannings vérifiés selon le droit du travail de votre pays, absences et congés au même endroit.",
    action: { type: "tab", tab: "equipe" },
    label: "Ajouter",
    done: () => count("SELECT COUNT(*) n FROM employees") > 0,
    manual: true, // « pas de salarié » : l'utilisateur peut cocher
  },
  COMMON.site,
  COMMON.autopilot,
];

const studio = (id: string, emoji: string, title: string, why: string, text: string): Step => ({
  id: `studio-${id}`,
  emoji,
  title,
  why,
  action: { type: "ask", text, mode: id },
  label: "Commencer",
  done: () => studioDone(id),
  manual: true,
});
const advice = (id: string, emoji: string, title: string, why: string, text: string): Step => ({
  id,
  emoji,
  title,
  why,
  action: { type: "ask", text },
  label: "Me guider",
  done: () => false,
  manual: true,
});

/** Entreprise en création : le pack complet, de l'idée aux premiers clients. */
const CREATING: Step[] = [
  studio("board", "🏛️", "Tester l'idée", "Trois regards notent votre idée, disent ce qui peut la faire échouer et votent : avant de dépenser un centime.",
    "Présente mon idée de business au conseil d'administration : pose-moi les questions nécessaires, puis fais voter les trois membres."),
  studio("competitors", "🔎", "Connaître vos concurrents", "Qui fait déjà la même chose, à quel prix, et ce que leurs clients leur reprochent : votre place à prendre.",
    "Cartographie les concurrents de mon idée de business, avec leurs prix et ce que leurs clients leur reprochent."),
  studio("pricing", "🏷️", "Fixer vos prix", "Le prix que vos clients acceptent, face aux concurrents, et qui vous laisse une vraie marge.",
    "Trouve le bon prix pour mon offre à partir des concurrents et de ma marge."),
  studio("cfo", "📊", "Faire les chiffres", "Combien vous gagnez par vente, à partir de quand vous êtes rentable, et l'argent qu'il faut au départ.",
    "Fais les chiffres de mon projet : marge par vente, point mort, première année et trésorerie nécessaire."),
  advice("legal", "⚖️", "Choisir votre statut et immatriculer l'entreprise",
    "Le statut adapté à votre situation dans votre pays, les démarches officielles dans l'ordre, les coûts et les délais.",
    "Je crée mon entreprise. Aide-moi à choisir le statut juridique adapté à ma situation dans mon pays, puis donne-moi les démarches d'immatriculation dans l'ordre, avec les sites officiels, les coûts et les délais. Pose-moi d'abord les questions nécessaires."),
  advice("bank", "🏦", "Banque pro, assurances et obligations",
    "Compte professionnel, assurances obligatoires de votre métier, cotisations et TVA : ce qu'il faut ouvrir et quand.",
    "Je crée mon entreprise. Quelles sont mes obligations de départ dans mon pays et mon métier : compte bancaire professionnel, assurances obligatoires, cotisations sociales, TVA (seuils), comptabilité ? Fais-moi une liste ordonnée avec les coûts."),
  studio("brand", "✨", "Nom, marque et logo", "Un nom disponible, une promesse claire et un brief visuel ; le logo se fait ensuite dans Canva.",
    "Aide-moi à créer la marque : nom, ton, promesse et brief visuel."),
  { ...COMMON.profile, title: "Décrire l'entreprise dans Équipia" },
  COMMON.site,
  studio("launch", "🚀", "Préparer le lancement", "Un test réel peu coûteux, puis le compte à rebours et le plan des 30 premiers jours.",
    "Prépare mon lancement, en commençant par un test réel peu coûteux."),
  COMMON.prospects,
  COMMON.quote,
  COMMON.tools,
  COMMON.autopilot,
];

export function onboardingStatus() {
  const stage = getStage();
  const checked = getSetting<string[]>("onboarding_checked", []);
  const hidden = getSetting<boolean>("onboarding_hidden", false);
  const steps = (stage === "creating" ? CREATING : EXISTING).map((s) => ({
    id: s.id,
    emoji: s.emoji,
    title: s.title,
    why: s.why,
    action: s.action,
    label: s.label,
    manual: Boolean(s.manual),
    done: s.done() || checked.includes(s.id),
  }));
  const done = steps.filter((s) => s.done).length;
  return { stage, hidden, steps, percent: Math.round((done / steps.length) * 100) };
}

export function checkStep(id: string, value: boolean) {
  const checked = getSetting<string[]>("onboarding_checked", []);
  setSetting("onboarding_checked", value ? [...new Set([...checked, id])] : checked.filter((c) => c !== id));
}
export const hideOnboarding = (v: boolean) => setSetting("onboarding_hidden", v);

/** Pour le conseiller : ce que l'entreprise n'utilise pas encore. */
export function onboardingHint() {
  const s = onboardingStatus();
  const todo = s.steps.filter((x) => !x.done).map((x) => x.title);
  const situation =
    s.stage === "creating"
      ? "L'entrepreneur est EN TRAIN DE CRÉER son entreprise : guide-le dans l'ordre du pack de création (idée, concurrents, prix, chiffres, statut et démarches, banque et assurances, marque, site, lancement, premiers clients)."
      : "L'entreprise existe déjà et a des clients : concentre-toi sur la gestion, le temps gagné et la croissance.";
  return `${situation}
Fonctions d'Équipia pas encore utilisées : ${todo.length ? todo.join(" ; ") : "aucune"}. Quand c'est pertinent pour la question posée, propose UNE de ces fonctions en une phrase (ce qu'elle lui ferait gagner, où cliquer), sans insister ni la répéter dans chaque réponse.`;
}
