// Importe une sélection de méthodes (« skills ») libres dans la bibliothèque d'Équipia.
// Usage : node scripts/import-skill-library.mjs <dossier qui contient les dépôts clonés, ex. /home/user>
import fs from "fs";
import path from "path";

const base = process.argv[2];
if (!base) throw new Error("Indiquez le dossier des dépôts clonés.");

const REPOS = {
  mk: { dir: "coreyhaines31/marketingskills", root: "skills", url: "https://github.com/coreyhaines31/marketingskills", name: "Marketing Skills (Corey Haines)" },
  seo: { dir: "agricidaniel/claude-seo", root: "skills", url: "https://github.com/AgriciDaniel/claude-seo", name: "Claude SEO (Daniel Agrici)" },
  geo: { dir: "zubair-trabzada/geo-seo-claude", root: "", url: "https://github.com/zubair-trabzada/geo-seo-claude", name: "GEO-SEO Claude (Zubair Trabzada)" },
  ads: { dir: "agricidaniel/claude-ads", root: "plugins/paid-ads/skills", url: "https://github.com/AgriciDaniel/claude-ads", name: "Claude Ads (Daniel Agrici)" },
  cold: { dir: "growthenginenowoslawski/coldoutboundskills", root: "skills", url: "https://github.com/growthenginenowoslawski/coldoutboundskills", name: "Cold Outbound Skills" },
};

const ADS_REFS = ["ads/references/copy-frameworks.md", "ads/references/platform-specs.md"];

// [dépôt, dossier du skill, catégorie, agent conseillé, titre, ce que ça fait, fichiers annexes]
const PICK = [
  ["mk", "copywriting", "Marketing & contenu", "marketing", "Textes qui vendent", "Écrire ou réécrire une page d'accueil, une page d'offre ou de prix qui convertit."],
  ["mk", "copy-editing", "Marketing & contenu", "marketing", "Relire et améliorer un texte", "Rendre un texte existant plus clair, plus court et plus convaincant."],
  ["mk", "social", "Marketing & contenu", "marketing", "Réseaux sociaux", "Posts Instagram, TikTok, LinkedIn et Facebook : quoi publier, quand et comment."],
  ["mk", "content-strategy", "Marketing & contenu", "marketing", "Stratégie de contenu", "Choisir les sujets qui amènent des clients et planifier les publications."],
  ["mk", "emails", "Marketing & contenu", "marketing", "Emails automatiques", "Séquences de bienvenue, de relance et de fidélisation : quoi envoyer et quand."],
  ["mk", "sms", "Marketing & contenu", "marketing", "SMS et WhatsApp", "Campagnes par SMS ou WhatsApp : quand ça vaut la peine et quoi écrire."],
  ["mk", "marketing-psychology", "Marketing & contenu", "marketing", "Psychologie d'achat", "Comprendre pourquoi les clients achètent et l'appliquer honnêtement."],
  ["mk", "influencer-marketing", "Marketing & contenu", "marketing", "Influenceurs et créateurs", "Trouver les bons créateurs, quoi leur proposer et combien payer."],
  ["mk", "public-relations", "Marketing & contenu", "marketing", "Relations presse", "Obtenir des articles : quelle histoire raconter et à qui."],
  ["mk", "marketing-plan", "Croissance", "direction", "Plan marketing complet", "Un plan de mise sur le marché de A à Z pour votre entreprise."],
  ["mk", "marketing-ideas", "Croissance", "direction", "Idées pour trouver des clients", "Des idées concrètes de croissance, triées selon votre situation."],
  ["mk", "offers", "Croissance", "direction", "Améliorer son offre", "Rendre l'offre plus attirante : contenu, garantie, urgence honnête."],
  ["mk", "pricing", "Croissance", "compta", "Prix et formules", "Fixer ses prix, créer des formules, savoir quand augmenter."],
  ["mk", "launch", "Croissance", "direction", "Lancer un produit", "Préparer et réussir le lancement d'une offre ou d'un produit."],
  ["mk", "lead-magnets", "Croissance", "marketing", "Cadeau contre email", "Créer un guide, un modèle ou un outil gratuit qui attire des prospects."],
  ["mk", "referrals", "Croissance", "direction", "Parrainage et bouche-à-oreille", "Un programme de parrainage : quoi offrir et comment le lancer."],
  ["mk", "customer-research", "Croissance", "direction", "Écouter ses clients", "Tirer des avis, entretiens et retours ce que les clients veulent vraiment."],
  ["mk", "competitor-profiling", "Croissance", "prospection", "Fiches concurrents", "Ce que vos concurrents proposent, à quel prix et comment ils se présentent."],
  ["mk", "churn-prevention", "Croissance", "direction", "Garder ses clients", "Réduire les départs : pourquoi les clients partent et comment les retenir."],
  ["mk", "directory-submissions", "Croissance", "marketing", "Annuaires et plateformes", "Les annuaires où inscrire votre entreprise, et comment remplir la fiche."],
  ["seo", "seo", "Google & IA", "marketing", "Analyse SEO complète", "Ce qui empêche votre site de bien se classer sur Google, et quoi corriger d'abord."],
  ["seo", "seo-local", "Google & IA", "marketing", "SEO local et fiche Google", "Apparaître sur Google Maps et dans les recherches « près de moi »."],
  ["seo", "seo-page", "Google & IA", "marketing", "Analyser une page", "L'analyse détaillée d'une page de votre site, point par point."],
  ["seo", "seo-content", "Google & IA", "marketing", "Qualité du contenu", "Des textes utiles, crédibles et faciles à citer par Google et les IA."],
  ["seo", "seo-plan", "Google & IA", "marketing", "Plan de référencement", "Une stratégie SEO adaptée à votre métier et à votre ville."],
  ["seo", "seo-schema", "Google & IA", "marketing", "Données structurées", "Le code invisible qui aide Google à comprendre votre activité."],
  ["seo", "seo-ecommerce", "Google & IA", "marketing", "SEO boutique en ligne", "Fiches produits, catégories et Google Shopping."],
  ["geo", "geo", "Google & IA", "marketing", "Être visible dans ChatGPT", "Être recommandé par ChatGPT, Perplexity, Gemini et les réponses IA de Google."],
  ["geo", "skills/geo-citability", "Google & IA", "marketing", "Être cité par les IA", "Rendre vos pages faciles à citer par les assistants IA."],
  ["geo", "skills/geo-llmstxt", "Google & IA", "marketing", "Fichier llms.txt", "Créer le fichier qui présente votre site aux intelligences artificielles."],
  ["geo", "skills/geo-platform-optimizer", "Google & IA", "marketing", "Optimiser pour chaque IA", "Les réglages propres à Google IA, ChatGPT, Perplexity et Gemini."],
  ["ads", "ads", "Publicité", "marketing", "Publicité en ligne : stratégie", "Google, Meta (Instagram, Facebook), TikTok : la bonne stratégie publicitaire.", ADS_REFS],
  ["ads", "ads-plan", "Publicité", "marketing", "Plan média et budget", "Où mettre son budget, combien, et quels tests lancer en premier."],
  ["ads", "ads-create", "Publicité", "marketing", "Concepts et textes de pubs", "Des idées de pubs vraiment différentes, avec accroches et textes.", ["ads/references/copy-frameworks.md"]],
  ["mk", "ad-creative", "Publicité", "marketing", "Créations publicitaires", "Quelle pub, quelle accroche, quel angle garder ou arrêter."],
  ["ads", "ads-math", "Publicité", "compta", "Calculs de rentabilité pub", "Coût par client, ROAS, seuil de rentabilité, valeur client."],
  ["ads", "ads-budget", "Publicité", "marketing", "Répartition du budget", "Répartir et ajuster le budget entre campagnes et plateformes."],
  ["ads", "ads-landing", "Publicité", "marketing", "Page d'arrivée des pubs", "La page où arrivent les clients : message, mobile, formulaire."],
  ["ads", "ads-competitor", "Publicité", "prospection", "Pubs des concurrents", "Analyser les publicités de vos concurrents (bibliothèques publicitaires)."],
  ["ads", "ads-meta", "Publicité", "marketing", "Instagram et Facebook Ads", "Vérifier et améliorer vos campagnes Meta."],
  ["ads", "ads-google", "Publicité", "marketing", "Google Ads", "Vérifier et améliorer vos campagnes Google (recherche, Shopping, Performance Max)."],
  ["ads", "ads-tiktok", "Publicité", "marketing", "TikTok Ads", "Vérifier et améliorer vos campagnes TikTok."],
  ["cold", "icp-onboarding", "Prospection", "prospection", "Définir son client idéal", "Qui cibler exactement, avec quels signaux et quelle offre."],
  ["cold", "campaign-strategy", "Prospection", "prospection", "Idées de campagnes de prospection", "15 à 25 idées de campagnes avec cibles et personnalisation."],
  ["cold", "campaign-copywriting", "Prospection", "prospection", "Emails de prospection", "Écrire des emails de prospection courts qui obtiennent des réponses."],
  ["mk", "cold-email", "Prospection", "prospection", "Premier contact par email", "La bonne raison d'écrire, la bonne accroche, la bonne relance."],
  ["mk", "prospecting", "Prospection", "prospection", "Trouver et qualifier des prospects", "Qui contacter en premier et à quels signaux s'intéresser."],
  ["cold", "lead-magnet-brainstorm", "Prospection", "prospection", "Quoi offrir pour obtenir une réponse", "Des petites offres gratuites à proposer dans vos messages."],
  ["cold", "spam-word-checker", "Prospection", "prospection", "Éviter les spams", "Les règles pour que vos emails arrivent en boîte de réception."],
  ["cold", "cold-email-weekly-rhythm", "Prospection", "prospection", "Routine de prospection", "Quoi faire chaque lundi, mercredi et vendredi pour prospecter."],
  ["cold", "experiment-design", "Prospection", "prospection", "Tester ses messages", "Tester une seule chose à la fois pour savoir ce qui marche."],
];

const strip = (t) => t.replace(/^---[\s\S]*?---\s*/, "").trim();
const skills = PICK.map(([repo, dir, category, agent, title, job, extras = []]) => {
  const r = REPOS[repo];
  const skillDir = path.join(base, r.dir, r.root, dir);
  let body = strip(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8"));
  for (const x of extras) {
    const f = path.join(base, r.dir, r.root, x);
    body += `\n\n## Annexe : ${path.basename(x)}\n\n${fs.readFileSync(f, "utf8").trim()}`;
  }
  return { id: `${repo}-${path.basename(dir)}`, category, agent, title, job, source: r.name, body };
});

const here = path.dirname(new URL(import.meta.url).pathname);
fs.writeFileSync(
  path.join(here, "..", "src", "lib", "skill-library.generated.ts"),
  `// Généré par scripts/import-skill-library.mjs : ne pas modifier à la main.
// Méthodes libres (licence MIT) adaptées pour Équipia ; auteurs et licences dans THIRD_PARTY_NOTICES.md.
export type LibrarySkill = { id: string; category: string; agent: string; title: string; job: string; source: string; body: string };
export const SKILL_LIBRARY: LibrarySkill[] = ${JSON.stringify(skills, null, 2)};
`,
);
// Liste légère pour l'interface (sans le texte des méthodes).
fs.writeFileSync(
  path.join(here, "..", "src", "lib", "skill-library-index.generated.ts"),
  `// Généré par scripts/import-skill-library.mjs : ne pas modifier à la main.
export const SKILL_INDEX = ${JSON.stringify(skills.map(({ body, ...s }) => (void body, s)), null, 2)} as const;
`,
);
const notices = path.join(here, "..", "THIRD_PARTY_NOTICES.md");
let txt = fs.readFileSync(notices, "utf8").split("\n## Bibliothèque de méthodes")[0].trimEnd();
txt += "\n\n## Bibliothèque de méthodes\n";
for (const r of Object.values(REPOS)) {
  const lic = ["LICENSE", "LICENSE.md", "LICENSE.txt"].map((f) => path.join(base, r.dir, f)).find((f) => fs.existsSync(f));
  txt += `\n### ${r.name}\n\n${r.url}\n\n\`\`\`\n${fs.readFileSync(lic, "utf8").trim()}\n\`\`\`\n`;
}
fs.writeFileSync(notices, txt + "\n");
const size = skills.reduce((t, s) => t + s.body.length, 0);
console.log(`${skills.length} méthodes importées (${Math.round(size / 1000)} ko).`);
