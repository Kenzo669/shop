// Catalogue des outils connectables via MCP. Données seulement : importé côté client et serveur.
// Les adresses sont celles publiées par les éditeurs (liste des serveurs MCP distants de la doc Claude) ;
// elles restent modifiables au moment de la connexion si un éditeur en change.

export type CatalogEntry = {
  id: string;
  name: string;
  logo: string; // 1-2 caractères affichés dans la pastille
  color: string;
  category: "Création & documents";
  desc: string;
  url: string; // adresse du serveur MCP ("" = à saisir)
  auth: ("oauth" | "token")[]; // méthodes proposées, la première est recommandée
  tokenHelp?: string; // où trouver la clé / l'adresse personnelle
  urlFromToken?: boolean; // la « clé » est en fait une adresse personnelle complète
  agents: string[]; // agents autorisés par défaut
  examples: string[];
};

export const CATALOG: CatalogEntry[] = [
  {
    id: "canva",
    name: "Canva",
    logo: "C",
    color: "#00c4cc",
    category: "Création & documents",
    desc: "Visuels, posts, affiches et présentations dans votre compte Canva",
    url: "https://mcp.canva.com/mcp",
    auth: ["oauth"],
    agents: ["marketing", "documents", "direction"],
    examples: ["Crée 3 visuels Instagram pour la promo de la semaine", "Fais une affiche A4 pour notre soirée portes ouvertes"],
  },
  {
    id: "notion",
    name: "Notion",
    logo: "N",
    color: "#111111",
    category: "Création & documents",
    desc: "Pages, bases de données, wiki de l'entreprise",
    url: "https://mcp.notion.com/mcp",
    auth: ["oauth"],
    agents: ["direction", "documents", "marketing", "rh"],
    examples: ["Crée une page Notion avec le compte rendu de la réunion", "Mets à jour notre base clients dans Notion"],
  },
];

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((c) => [c.id, c])) as Record<string, CatalogEntry>;
