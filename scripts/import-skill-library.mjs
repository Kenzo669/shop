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
  ig: { dir: "jakeschincariol/instagram-agent-skill", root: "skills", url: "https://github.com/Jakeschincariol/instagram-agent-skill", name: "Instagram Agent (Jake Schincariol)" },
  local: { dir: "insightful-pipe/local-skills", root: "skills", url: "https://github.com/Insightful-Pipe/local-skills", name: "Local Skills (Insightful Pipe)" },
  legal: { dir: "evolsb/claude-legal-skill", root: "", url: "https://github.com/evolsb/claude-legal-skill", name: "Claude Legal Skill (evolsb)", file: "skill.md" },
  fm: { dir: "fatihguner/foreman", root: "plugins/foreman/skills", url: "https://github.com/fatihguner/foreman", name: "Foreman (Fatih Güner)" },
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
  ["ig", "ig-plan", "Instagram", "marketing", "Plan Instagram du mois", "Le calendrier de publications : Reels, carrousels et stories."],
  ["ig", "ig-reel", "Instagram", "marketing", "Script de Reel", "Un Reel avec une accroche notée parmi 26 formules qui marchent."],
  ["ig", "ig-carousel", "Instagram", "marketing", "Carrousel", "Un carrousel qu'on lit jusqu'au bout et qu'on enregistre."],
  ["ig", "ig-caption", "Instagram", "marketing", "Légende de post", "Une légende qui fait réagir, avec l'appel à l'action."],
  ["ig", "ig-story", "Instagram", "marketing", "Stories", "Une séquence de stories qui engage et qui vend."],
  ["ig", "ig-viral", "Instagram", "marketing", "Trouver ce qui marche", "Repérer les publications qui cartonnent dans votre domaine et pourquoi."],
  ["ig", "ig-profile", "Instagram", "marketing", "Profil Instagram", "Une bio, une photo et des stories à la une qui donnent envie de suivre."],
  ["ig", "ig-audit", "Instagram", "marketing", "Audit du compte", "Ce qui freine votre compte et quoi changer en premier."],
  ["ig", "ig-reply", "Instagram", "mail", "Répondre aux commentaires", "Des réponses aux commentaires qui créent la conversation."],
  ["ig", "ig-dm", "Instagram", "mail", "Messages privés", "Répondre aux messages privés et transformer les demandes en clients."],
  ["ig", "ig-comment", "Instagram", "marketing", "Commenter pour se faire connaître", "Des commentaires utiles sur d'autres comptes pour gagner en visibilité."],
  ["ig", "ig-repurpose", "Instagram", "marketing", "Recycler un contenu", "Transformer une vidéo ou un article en plusieurs publications."],
  ["ig", "ig-human", "Instagram", "marketing", "Un ton humain", "Des textes qui sonnent comme vous, pas comme une IA."],
  ["local", "google-business-profile-manager", "Commerce local", "marketing", "Fiche Google Business", "Optimiser votre fiche Google : catégories, photos, posts, questions."],
  ["local", "reviews-and-comments-responder", "Commerce local", "mail", "Répondre aux avis", "Une réponse juste à chaque avis, positif comme négatif."],
  ["local", "review-generation-planner", "Commerce local", "marketing", "Obtenir plus d'avis", "Demander des avis au bon moment, dans le respect des règles de Google."],
  ["local", "review-insights-analyzer", "Commerce local", "direction", "Analyser ses avis", "Ce que vos avis disent vraiment, et quoi améliorer."],
  ["local", "review-removal-handler", "Commerce local", "direction", "Avis abusif ou faux", "Les démarches pour signaler un avis qui enfreint les règles."],
  ["local", "local-competitor-gap", "Commerce local", "prospection", "Concurrents du quartier", "Ce que vos concurrents locaux font mieux sur Google, et comment les rattraper."],
  ["local", "local-citation-nap-audit", "Commerce local", "marketing", "Annuaires locaux", "Vos nom, adresse et téléphone identiques partout : annuaires, réseaux, cartes."],
  ["local", "local-lead-ads-planner", "Commerce local", "marketing", "Pubs locales", "Des publicités pour attirer des clients autour de chez vous."],
  ["local", "local-business-marketing-report", "Commerce local", "direction", "Bilan marketing local", "Un bilan clair de votre visibilité locale et des priorités."],
  ["legal", "", "Juridique", "documents", "Relire un contrat", "Les clauses à risque d'un contrat (client, fournisseur, bail, NDA) et quoi négocier."],
  ["fm", "business-model-canvas", "Diriger et décider", "direction", "Modèle économique", "Votre activité sur une page : clients, offre, revenus, coûts."],
  ["fm", "swot-pest-analysis", "Diriger et décider", "direction", "Forces et faiblesses (SWOT)", "Vos forces, faiblesses, opportunités et menaces."],
  ["fm", "blue-ocean-strategy", "Diriger et décider", "direction", "Sortir de la concurrence", "Trouver un espace où vous n'êtes pas comparé aux autres."],
  ["fm", "porters-five-forces", "Diriger et décider", "direction", "Analyser son marché", "Les forces qui pèsent sur vos prix et vos marges."],
  ["fm", "smart-goals", "Diriger et décider", "direction", "Objectifs clairs", "Des objectifs précis, mesurables et datés."],
  ["fm", "eisenhower-matrix", "Diriger et décider", "direction", "Priorités de la semaine", "Distinguer l'urgent de l'important pour avancer."],
  ["fm", "scenario-planning", "Diriger et décider", "direction", "Prévoir plusieurs scénarios", "Se préparer au meilleur comme au pire."],
  ["fm", "decision-making-under-pressure", "Diriger et décider", "direction", "Décider sous pression", "Prendre une bonne décision quand il faut aller vite."],
  ["fm", "cooperative-negotiation", "Négocier et convaincre", "direction", "Négocier gagnant-gagnant", "Trouver un accord qui arrange les deux parties."],
  ["fm", "competitive-negotiation", "Négocier et convaincre", "direction", "Négocier un prix", "Défendre son prix face à un client ou un fournisseur dur."],
  ["fm", "cialdini-influence", "Négocier et convaincre", "marketing", "Les leviers de persuasion", "Les 7 principes qui font dire oui, utilisés honnêtement."],
  ["fm", "writing-effective-emails", "Négocier et convaincre", "mail", "Emails efficaces", "Des emails courts, clairs, qui obtiennent une réponse."],
  ["fm", "net-promoter-score", "Négocier et convaincre", "direction", "Satisfaction client", "Mesurer si vos clients vous recommandent, et agir."],
  ["fm", "delegation-and-empowerment", "Équipe", "rh", "Déléguer", "Confier une tâche sans tout refaire derrière."],
  ["fm", "giving-feedback", "Équipe", "rh", "Faire un retour à un employé", "Dire les choses clairement, sans braquer."],
  ["fm", "resolving-people-conflict", "Équipe", "rh", "Régler un conflit", "Désamorcer un conflit dans l'équipe."],
  ["fm", "employee-engagement-retention", "Équipe", "rh", "Garder ses employés", "Motiver l'équipe et éviter les départs."],
  ["fm", "kaizen-bpr", "Équipe", "rh", "Améliorer son organisation", "Gagner du temps en améliorant les façons de faire, petit à petit."],
];

const strip = (t) => t.replace(/^---[\s\S]*?---\s*/, "").trim();
const skills = PICK.map(([repo, dir, category, agent, title, job, extras = []]) => {
  const r = REPOS[repo];
  const skillDir = path.join(base, r.dir, r.root, dir);
  let body = strip(fs.readFileSync(path.join(skillDir, r.file ?? "SKILL.md"), "utf8"));
  for (const x of extras) {
    const f = path.join(base, r.dir, r.root, x);
    body += `\n\n## Annexe : ${path.basename(x)}\n\n${fs.readFileSync(f, "utf8").trim()}`;
  }
  return { id: `${repo}-${path.basename(dir) || "contrats"}`, category, agent, title, job, source: r.name, body };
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
