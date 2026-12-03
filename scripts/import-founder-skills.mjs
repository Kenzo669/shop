// Importe les 11 « founder skills » (MIT, Jake Schincariol) dans Équipia.
// Usage : node scripts/import-founder-skills.mjs <dossier du dépôt founder-skill>
import fs from "fs";
import path from "path";

const src = process.argv[2];
if (!src) throw new Error("Indiquez le dossier du dépôt founder-skill.");
const ORDER = [
  ["board", "Conseil d'administration", "Trois regards (offre, monopole, produit) notent l'idée, listent ce qui peut la tuer et votent."],
  ["competitors", "Concurrents", "Concurrents directs, indirects et solutions de remplacement, avec prix, positionnement et plaintes de leurs clients."],
  ["consumer", "Panel d'acheteurs", "Des acheteurs simulés issus de votre client cible réagissent à votre offre : qui achète, qui refuse, et pourquoi."],
  ["pricing", "Prix", "La fourchette de prix acceptable, comparée aux concurrents et à votre marge."],
  ["offer", "Offre irrésistible", "Bonus, garantie, vraie urgence et nom : une offre qui répond aux objections."],
  ["cfo", "Directeur financier", "Marge par vente, point mort, première année mois par mois, trésorerie nécessaire."],
  ["marketing", "Marketing", "Positionnement, canaux, campagne de lancement de 30 jours, accroches et coût d'acquisition maximal."],
  ["brand", "Marque", "Noms possibles avec les vérifications à faire, ton, promesse et brief visuel."],
  ["ops", "Opérations", "Fournisseurs, personnel, routines, outils, autorisations à vérifier et risques."],
  ["launch", "Lancement", "Un test réel peu coûteux, puis le compte à rebours, le jour J et les 30 premiers jours."],
  ["plan", "Business plan", "Tout est rassemblé en un business plan, avec un verdict calculé à partir des chiffres."],
];
const strip = (t) => t.replace(/^---[\s\S]*?---\s*/, "").trim();
const skills = ORDER.map(([id, title, job]) => {
  const dir = path.join(src, "skills", `founder-${id}`);
  let body = strip(fs.readFileSync(path.join(dir, "SKILL.md"), "utf8"));
  if (id === "board") body += "\n\n## lenses.md\n\n" + fs.readFileSync(path.join(dir, "lenses.md"), "utf8").trim();
  for (const ex of ["example.json", "customer.example.json", "pitch.example.md"]) {
    const f = path.join(dir, ex);
    if (fs.existsSync(f)) body += `\n\n## ${ex}\n\n\`\`\`\n${fs.readFileSync(f, "utf8").trim()}\n\`\`\``;
  }
  return { id, title, job, body };
});
const out = `// Généré par scripts/import-founder-skills.mjs : ne pas modifier à la main.
// Source : https://github.com/Jakeschincariol/founder-skill (licence MIT, © 2026 Jake Schincariol). Voir THIRD_PARTY_NOTICES.md.
export type FounderSkill = { id: string; title: string; job: string; body: string };
export const FOUNDER_SKILLS: FounderSkill[] = ${JSON.stringify(skills, null, 2)};
`;
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "..", "src", "lib", "founder-skills.generated.ts"), out);
fs.writeFileSync(
  path.join(path.dirname(new URL(import.meta.url).pathname), "..", "THIRD_PARTY_NOTICES.md"),
  `# Composants tiers\n\n## founder-skill\n\nLes méthodes du « Studio fondateur » d'Équipia viennent de https://github.com/Jakeschincariol/founder-skill, adaptées pour Équipia.\n\n\`\`\`\n${fs.readFileSync(path.join(src, "LICENSE"), "utf8").trim()}\n\`\`\`\n`,
);
console.log(`${skills.length} méthodes importées.`);
