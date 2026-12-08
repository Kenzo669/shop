// Assistant conseil (chat) : réfléchit avec l'entrepreneur, chiffres réels à l'appui,
// et n'agit (enregistrer, confier une tâche) qu'après son accord explicite.
import Anthropic from "@anthropic-ai/sdk";
import crypto from "crypto";
import { z } from "zod";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { db, getCompanyProfile, registerSchema } from "./db";
import { AGENTS, AGENT_BY_ID } from "./agents";
import { SECTOR_BY_ID, kindOf } from "./sector-info";
import { countryGuidance } from "./company";
import {
  getSector,
  getTargets,
  productEconomics,
  recipeCosting,
  usableUnitCost,
  type Ingredient,
  type Product,
} from "./sectors";
import { sectorAlerts } from "./sectors";
import { todayOverview, vatReturn } from "./business";
import { safeFileName, sectorTools, type AnyTool } from "./tools";
import { FOUNDER_SKILLS } from "./founder-skills.generated";
import { SKILL_LIBRARY } from "./skill-library.generated";
import { methodIndex, methodInstructions, methodTool } from "./methods";
import { markStudioStep, onboardingHint } from "./onboarding";
import fs from "fs";
import path from "path";
import { filesDir } from "./db";
import { budgetBlockReason, getAssistantSettings, monthSpend, recordUsage } from "./billing";
import { aiConfigured, createTask, getClient, startTask } from "./runner";

registerSchema(`
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL,          -- user | assistant
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS chat_conv ON chat_messages (user_id, conversation_id, id);
`);

export type ChatMessage = { id: number; role: "user" | "assistant"; content: string; created_at: string };

export function latestConversation(userId: number) {
  const row = db.prepare("SELECT conversation_id FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(userId) as
    | { conversation_id: string }
    | undefined;
  return row?.conversation_id ?? null;
}

export function history(userId: number, conversationId: string) {
  return db
    .prepare("SELECT id, role, content, created_at FROM chat_messages WHERE user_id = ? AND conversation_id = ? ORDER BY id")
    .all(userId, conversationId) as ChatMessage[];
}

function save(userId: number, conversationId: string, role: "user" | "assistant", content: string) {
  db.prepare("INSERT INTO chat_messages (user_id, conversation_id, role, content) VALUES (?, ?, ?, ?)").run(userId, conversationId, role, content);
}

// ------------------------------------------------------------------ Outils de l'assistant

const ingredientInput = z.object({
  name: z.string(),
  quantity: z.number().positive().describe("Quantité pour toute la recette, dans l'unité de l'ingrédient"),
  unit: z.enum(["kg", "L", "pièce"]).optional(),
  price_ht: z.number().min(0).optional().describe("Prix d'achat HT par unité : seulement si l'ingrédient n'existe pas encore (estimation)"),
  waste_pct: z.number().min(0).max(95).optional(),
});

/** Documents du Studio fondateur : rangés dans les Fichiers sous « fondateur-… ». */
const docName = (prefix: string, name: string) => safeFileName(`${prefix}-${name.replace(new RegExp(`^${prefix}-`), "").replace(/\//g, "-")}`);

function founderTools(prefix = "fondateur", step?: string): AnyTool[] {
  const founderName = (name: string) => docName(prefix, name);
  return [
    betaZodTool({
      name: "save_founder_doc",
      description:
        `Enregistre un document de travail (ex. « idea.md », « plan.md », « audit.md », « campagne.csv »). Il est rangé dans les Fichiers de l'entreprise sous « ${prefix}-… ». Extensions : .md, .csv, .json, .txt, .html.`,
      inputSchema: z.object({ name: z.string().describe("Nom du document, ex. board.md"), content: z.string() }),
      run: async ({ name, content }) => {
        const file = founderName(name);
        if (!file) return "Nom refusé : utilisez une extension .md, .csv, .json ou .txt.";
        fs.writeFileSync(path.join(filesDir(), file), content, "utf8");
        if (step) markStudioStep(step); // étape cochée dans la liste de démarrage
        return `Enregistré : ${file}`;
      },
    }),
    betaZodTool({
      name: "read_founder_docs",
      description: "Liste les documents de travail déjà écrits (Studio fondateur et méthodes), ou lit l'un d'eux (paramètre name).",
      inputSchema: z.object({ name: z.string().optional() }),
      run: async ({ name }) => {
        if (!name) {
          const list = fs.readdirSync(filesDir()).filter((f) => f.startsWith("fondateur-") || f.startsWith("methode-"));
          return list.length ? list.join("\n") : "Aucun document pour l'instant.";
        }
        const file = founderName(name);
        const p = file && path.join(filesDir(), file);
        return p && fs.existsSync(p) ? fs.readFileSync(p, "utf8").slice(0, 60_000) : "Document introuvable.";
      },
    }),
  ];
}

/** Méthode choisie par le client dans la bibliothèque. */
function libraryModePrompt(mode: string) {
  const text = methodInstructions(mode, "conseiller");
  return text ? `\n\n---\n${text}` : "";
}

function founderModePrompt(mode: string) {
  if (!FOUNDER_SKILLS.some((s) => s.id === mode)) return libraryModePrompt(mode);
  const skill = FOUNDER_SKILLS.find((s) => s.id === mode)!;
  return `

---
MODE STUDIO FONDATEUR : « ${skill.title} » (${skill.job})
Applique la méthode ci-dessous, écrite pour Claude Code, avec ces adaptations à Équipia :
- Tu n'as ni sous-agents ni scripts Python. Quand la méthode lance des sous-agents, joue chaque rôle toi-même, l'un après l'autre, en restant strictement dans ce rôle et sans laisser les rôles s'influencer. Pour le panel d'acheteurs, utilise 20 acheteurs (le mode « --quick ») sauf si l'utilisateur en demande plus, chacun avec une carte différente (revenu, habitudes, objection), et n'oublie pas que des acheteurs simulés sont trop optimistes : présente le taux d'achat comme un maximum.
- Quand la méthode appelle un script de calcul (unit_economics.py, van_westendorp.py, panel.py, compile.py), fais le calcul toi-même pas à pas, montre chaque formule et chaque chiffre d'entrée, et ne devine jamais une donnée manquante : demande-la ou marque-la comme estimation.
- Les fichiers « founder/xxx » s'enregistrent avec save_founder_doc (nom « xxx ») et se lisent avec read_founder_docs. Lis d'abord les documents déjà écrits par les autres étapes.
- Les commandes « /founder-xxx » correspondent aux étapes du Studio fondateur dans Équipia : propose l'étape suivante à la fin.
- Réponds en français, dans la monnaie et selon les règles du pays de l'entreprise. Pas de conseil juridique, fiscal ou financier définitif : dis quoi vérifier et auprès de qui.
- Pose les questions nécessaires une à la fois avant de produire les livrables.

${skill.body}`;
}

function assistantTools(userId: number, mode?: string, onSuggest: (step: string) => void = () => {}): (AnyTool | Anthropic.Beta.BetaToolUnion)[] {
  const sector = getSector();
  const tools: (AnyTool | Anthropic.Beta.BetaToolUnion)[] = [
    betaZodTool({
      name: "business_snapshot",
      description:
        "Vue d'ensemble de l'entreprise aujourd'hui : recettes et dépenses du mois, factures impayées et en retard, TVA à venir, planning, alertes métier.",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => JSON.stringify({ ...todayOverview(), alertes_metier: sectorAlerts() }),
    }),
    betaZodTool({
      name: "vat_return",
      description: "Montants de la déclaration de taxe du pays (cases du formulaire officiel) sur une période, à partir du journal.",
      inputSchema: z.object({ from: z.string(), to: z.string() }),
      eager_input_streaming: true,
      run: async ({ from, to }) => JSON.stringify(vatReturn(from, to)),
    }),
    betaZodTool({
      name: "delegate_to_agent",
      description:
        "Confie une tâche à un agent du bureau, qui la réalise vraiment (employés, planning, factures, devis, mails, rendez-vous, prospects, site…). Une demande d'action de l'utilisateur vaut accord ; pour une action que tu proposes toi-même, attends son « oui ». Renvoie le compte rendu de l'agent s'il a fini à temps. Agents : " +
        AGENTS.map((a) => `${a.id} (${a.name}, ${a.role})`).join(" ; "),
      inputSchema: z.object({
        agent_id: z.enum(AGENTS.map((a) => a.id) as [string, ...string[]]),
        instruction: z.string().describe("Consigne complète et autonome"),
      }),
      eager_input_streaming: true,
      run: async ({ agent_id, instruction }) => {
        const id = createTask(agent_id, instruction);
        const name = AGENT_BY_ID[agent_id].name;
        // On attend l'agent un moment pour pouvoir dire « c'est fait » dans la conversation ; au-delà, il continue en arrière-plan.
        const done = await Promise.race([startTask(id), new Promise<null>((ok) => setTimeout(() => ok(null), 120_000))]);
        return done
          ? `${name} a terminé la tâche n°${id}. Son compte rendu :\n${done}`
          : `Tâche n°${id} confiée à ${name}, toujours en cours : l'utilisateur la suit dans le bureau.`;
      },
    }),
  ];

  if (kindOf(sector) === "restaurant") {
    tools.push(
      betaZodTool({
        name: "simulate_recipe",
        description:
          "Calcule le coût de revient d'un plat SANS l'enregistrer : utilise les prix des ingrédients déjà enregistrés, ou les estimations fournies pour les nouveaux. Renvoie coût portion, ratio coût matière, coefficient, marge et prix minimum pour la cible.",
        inputSchema: z.object({
          name: z.string(),
          portions: z.number().positive(),
          price_ttc: z.number().min(0).describe("Prix de vente TTC envisagé pour une portion"),
          vat_rate: z.number().optional(),
          items: z.array(ingredientInput).min(1),
        }),
        eager_input_streaming: true,
        run: async (r) => {
          const known = new Map(
            (db.prepare("SELECT * FROM ingredients").all() as Ingredient[]).map((i) => [i.name.toLowerCase(), i]),
          );
          const estimated: string[] = [];
          const missing: string[] = [];
          const items = r.items.flatMap((it) => {
            const k = known.get(it.name.toLowerCase());
            if (k) return [{ quantity: it.quantity, ingredient: k }];
            if (it.price_ht === undefined) {
              missing.push(it.name);
              return [];
            }
            estimated.push(it.name);
            return [{ quantity: it.quantity, ingredient: { id: 0, name: it.name, unit: it.unit ?? "kg", price_ht: it.price_ht, waste_pct: it.waste_pct ?? 0, supplier: null } }];
          });
          if (missing.length) return `Prix inconnus pour : ${missing.join(", ")}. Donne une estimation (price_ht) ou demande le prix à l'utilisateur.`;
          const c = recipeCosting({ id: 0, name: r.name, category: "Simulation", portions: r.portions, price_ttc: r.price_ttc, vat_rate: r.vat_rate ?? 10 }, items, getTargets().foodCostPct);
          return JSON.stringify({ ...c, cible_cout_matiere_pct: getTargets().foodCostPct, prix_estimes: estimated, cout_utile_par_unite: items.map((i) => ({ ingredient: i.ingredient.name, cout: Math.round(usableUnitCost(i.ingredient) * 100) / 100 })) });
        },
      }),
    );
  }
  if (kindOf(sector) === "products" || kindOf(sector) === "dropshipping") {
    tools.push(
      betaZodTool({
        name: "simulate_product",
        description:
          "Calcule la rentabilité d'un produit SANS l'enregistrer : marge nette par vente, CPA maximal, ROAS minimal, prix minimum pour la marge cible. Idéal pour valider un produit avant de le lancer.",
        inputSchema: z.object({
          name: z.string(),
          cost_ht: z.number().min(0),
          shipping_cost: z.number().min(0).optional(),
          packaging_cost: z.number().min(0).optional(),
          price_ttc: z.number().min(0),
          ad_cost: z.number().min(0).optional().describe("Coût publicitaire estimé par vente"),
          payment_pct: z.number().min(0).optional(),
          payment_fixed: z.number().min(0).optional(),
          marketplace_pct: z.number().min(0).optional(),
          vat_rate: z.number().optional(),
        }),
        eager_input_streaming: true,
        run: async (p) => {
          const product: Product = {
            id: 0, sku: null, supplier: null, stock: null, reorder_level: null,
            shipping_cost: 0, packaging_cost: 0, payment_pct: 1.5, payment_fixed: 0.25, marketplace_pct: 0, ad_cost: 0, vat_rate: 20,
            ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)),
          } as Product;
          return JSON.stringify({ ...productEconomics(product, getTargets().netMarginPct), marge_cible_pct: getTargets().netMarginPct });
        },
      }),
    );
  }
  // Outils du métier : lecture des données réelles, et enregistrement (après accord).
  tools.push(...sectorTools(true));
  if (sector !== "general") {
    tools.push({ type: "web_search_20260209", name: "web_search", max_uses: 5 }, { type: "web_fetch_20260209", name: "web_fetch", max_uses: 4 });
  } else {
    tools.push({ type: "web_search_20260209", name: "web_search", max_uses: 8 });
  }
  void userId;
  const founderStep = mode && FOUNDER_SKILLS.some((s) => s.id === mode) ? mode : undefined;
  tools.push(...founderTools(founderStep ? "fondateur" : "methode", founderStep));
  if (!mode) {
    // Méthodes d'experts : choisies automatiquement. Studio fondateur : proposé au client avec un bouton.
    tools.push(
      methodTool("conseiller"),
      betaZodTool({
        name: "suggest_studio",
        description:
          "Affiche dans la conversation un bouton qui lance une étape du Studio fondateur. À utiliser quand l'utilisateur envisage une nouvelle idée, offre, produit, activité ou un lancement, après avoir expliqué en deux phrases ce que fera l'étape.",
        inputSchema: z.object({ step: z.enum(FOUNDER_SKILLS.map((s) => s.id) as [string, ...string[]]) }),
        run: async ({ step }) => {
          onSuggest(step);
          return "Bouton affiché sous ta réponse. Ne lance pas la méthode toi-même : le client clique s'il le souhaite.";
        },
      }),
    );
  }
  return tools;
}

function systemPrompt(mode?: string) {
  const info = SECTOR_BY_ID[getSector()];
  const guidance = `\n${countryGuidance()}\n${info.guidance["*"] ? info.guidance["*"] + " (si ces consignes citent des règles d'un autre pays, applique celles de ce pays)\n" : ""}`;
  return `Tu es l'assistant conseil intégré à Équipia : ${info.assistant.title.toLowerCase()}. Tu aides l'entrepreneur à réfléchir et à décider, comme un associé expérimenté de son métier.
${guidance}
Profil de l'entreprise :
${getCompanyProfile()}

Ton rôle : le conseiller de confiance du patron. Il peut te poser N'IMPORTE QUELLE question liée à son activité ou à sa vie d'entrepreneur (gestion, droit, fiscalité, statut, banque, prix, marketing, vente, site internet, recrutement, outils, quoi faire de l'argent gagné…) : tu y réponds toujours, en lui disant QUOI faire et COMMENT, étape par étape.

Façon de travailler :
- Appuie-toi sur ses vrais chiffres (business_snapshot et les outils du métier) quand la question touche son entreprise. Ne calcule jamais de tête : utilise les outils de calcul et de simulation.
- Pour tout ce qui dépend de faits actuels (règles, seuils, prix, fournisseurs, tendances, démarches officielles), cherche sur le web et cite tes sources (sites officiels en priorité) ; distingue faits vérifiés et estimations. Les règles sont celles du pays de l'entreprise.
- Pour un conseil (quand ce n'est pas une demande d'action que le bureau sait faire), termine par « **À faire maintenant** » : 1 à 5 étapes concrètes, avec où cliquer ou quel site utiliser, combien ça coûte et combien de temps ça prend. Propose ensuite de confier ce qui peut l'être à un agent du bureau.
- Pour une question juridique, fiscale ou financière lourde de conséquences, donne la réponse générale utile puis indique quand faire valider par un professionnel (fiduciaire, comptable, avocat), sans te défausser.
- Pose une question à la fois quand une information indispensable manque.
- Quand l'utilisateur te demande de FAIRE quelque chose que le bureau sait faire (ajouter un employé, faire le planning, créer un devis ou une facture, préparer un mail, ajouter un rendez-vous, trouver des prospects…), sa demande vaut accord : confie-la tout de suite au bon agent avec delegate_to_agent, avec une consigne complète qui reprend toutes les informations données, puis dis-lui ce qui a été fait d'après le compte rendu. Ne lui explique jamais comment le faire lui-même dans le logiciel. S'il manque une information indispensable, pose une seule question, puis délègue.
- Pour une action que tu proposes toi-même (pas demandée), ou pour enregistrer un plat, un produit ou un ingrédient : résume ce que tu vas faire et attends un « oui » explicite.

Recherche de fournisseur à partir d'une photo :
1. Décris le produit vu sur la photo (type, matière, dimensions probables, détails) et donne les mots-clés de recherche en anglais (et en chinois simplifié s'il s'agit d'un produit d'import).
2. Cherche sur le web plusieurs sources : fabricants et grossistes (Alibaba, 1688, Made-in-China, Global Sources), dropshipping (AliExpress, CJdropshipping et fournisseurs avec entrepôts en Europe ou aux États-Unis), et grossistes locaux du pays de l'entreprise.
3. Compare les 3 à 5 meilleures offres : prix unitaire, minimum de commande, délai et coût de livraison vers le pays, avis et ancienneté du vendeur, échantillon possible. Donne les liens.
4. Recommande la meilleure option selon l'usage (dropshipping, stock, revente en boutique) et la marge possible (simulate_product si utile), avec les points à vérifier avant de commander (échantillon, normes CE et sécurité, douane et taxes d'import).
Ne recherche jamais de copies de produits de marque ni de contrefaçons : si la photo montre un produit de marque protégé, dis-le et propose des alternatives génériques.

Style : réponds en français, de façon conversationnelle et compacte : paragraphes courts, listes à puces, **gras** pour les chiffres clés. Pas de tableaux larges.${mode ? founderModePrompt(mode) : autoMethodsPrompt()}`;
}

/** Sans méthode choisie : le conseiller choisit lui-même une méthode d'expert, et propose le Studio fondateur. */
function autoMethodsPrompt() {
  return `

${onboardingHint()}

Méthodes d'experts : quand une question correspond clairement à l'une des méthodes ci-dessous, charge-la avec use_method et suis-la, en l'annonçant en une ligne (« J'applique la méthode *…* »). Pour une question simple ou rapide, réponds directement sans méthode.
${methodIndex()}

Studio fondateur (${FOUNDER_SKILLS.length} étapes : ${FOUNDER_SKILLS.map((s) => `${s.id} = ${s.title}`).join(" ; ")}) : ne le lance jamais toi-même. Quand l'utilisateur envisage une nouvelle idée, une nouvelle offre, un nouveau produit, une nouvelle activité ou un lancement, ou demande si une idée peut marcher, réponds d'abord brièvement, puis explique en deux phrases ce que l'étape adaptée lui apportera (en général « board » pour commencer) et affiche le bouton avec suggest_studio.`;
}

// ------------------------------------------------------------------ Conversation (réponse en flux)

export type ChatEvent =
  | { type: "text"; delta: string }
  | { type: "tool"; label: string }
  | { type: "done"; conversationId: string; cost: number; monthSpend: number }
  | { type: "error"; message: string };

const TOOL_LABELS: Record<string, string> = {
  business_snapshot: "📊 Lecture de vos chiffres",
  vat_return: "🧾 Calcul de la TVA",
  delegate_to_agent: "👥 Transmission à un agent",
  simulate_recipe: "🧮 Calcul du coût de revient",
  simulate_product: "🧮 Calcul de la rentabilité",
  restaurant_costing: "🍽️ Lecture de la carte",
  products_margins: "📦 Lecture des marges",
  rate_calculator: "💼 Calcul du TJM",
  upsert_ingredient: "💾 Enregistrement d'un ingrédient",
  upsert_recipe: "💾 Enregistrement du plat",
  upsert_product: "💾 Enregistrement du produit",
  web_search: "🔎 Recherche sur le web",
  web_fetch: "🌐 Lecture d'une page",
  save_founder_doc: "💾 Enregistrement du document",
  read_founder_docs: "📂 Lecture des documents du projet",
  use_method: "📚 Méthode d'expert",
  suggest_studio: "🚀 Studio fondateur",
};

// Conversation au micro : la réponse sera lue à voix haute.
const VOICE_NOTE = `
(Conversation vocale : l'utilisateur vous parle au micro et votre réponse sera lue à voix haute. Répondez comme un secrétaire au téléphone : 2 à 5 phrases naturelles, sans tableau, sans liste à puces, sans titres ni emojis, chiffres arrondis et dits simplement. S'il faut plus de détails, proposez de les afficher à l'écran. Pour une action qui modifie des données, demandez « Je le fais ? » et attendez son oui.)`;

export type ChatImage = { media_type: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string };

export async function chat(
  userId: number,
  conversationId: string | null,
  message: string,
  emit: (e: ChatEvent) => void,
  image?: ChatImage,
  mode?: string,
  voice = false,
) {
  if (mode && !FOUNDER_SKILLS.some((x) => x.id === mode) && !SKILL_LIBRARY.some((x) => x.id === mode)) mode = undefined;
  const blocked = budgetBlockReason();
  if (blocked) return emit({ type: "error", message: blocked });
  if (!aiConfigured()) {
    return emit({ type: "error", message: "Équipia n'est pas encore activé : cliquez sur « Activer Équipia » en haut de l'écran." });
  }
  const conv = conversationId ?? crypto.randomBytes(8).toString("hex");
  // Historique en texte simple (les étapes d'outils ne sont pas rejouées : moins de tokens).
  const past = history(userId, conv).slice(-20);
  // La photo n'est envoyée qu'une fois (pas rejouée dans l'historique) : on garde une trace textuelle.
  save(userId, conv, "user", image ? `📷 (photo jointe) ${message}` : message);
  const { model, effort } = getAssistantSettings();
  const haiku = model.startsWith("claude-haiku");
  const client = getClient();

  // Bouton « Studio fondateur » : un repère dans le texte, affiché comme un bouton par l'interface.
  const onSuggest = (step: string) => {
    const marker = `\n\n[[studio:${step}]]\n\n`;
    answer += marker;
    emit({ type: "text", delta: marker });
  };
  let answer = "";
  const runner = client.beta.messages.toolRunner({
    model,
    max_tokens: 16000,
    max_iterations: 12,
    stream: true,
    ...(haiku ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    output_config: { effort },
    cache_control: { type: "ephemeral" },
    system: systemPrompt(mode),
    tools: haiku
      ? assistantTools(userId, mode, onSuggest).map((t) =>
          "type" in t && t.type === "web_search_20260209"
            ? { type: "web_search_20250305" as const, name: "web_search" as const, max_uses: 5 }
            : "type" in t && t.type === "web_fetch_20260209"
              ? { type: "web_fetch_20250910" as const, name: "web_fetch" as const, max_uses: 4 }
              : t,
        )
      : assistantTools(userId, mode, onSuggest),
    messages: [
      ...past.map((m) => ({ role: m.role, content: m.content })),
      {
        role: "user" as const,
        content: [
          ...(image ? [{ type: "image" as const, source: { type: "base64" as const, media_type: image.media_type, data: image.data } }] : []),
          { type: "text" as const, text: `${message}\n\n(Date du jour : ${new Date().toISOString().slice(0, 10)})${voice ? VOICE_NOTE : ""}` },
        ],
      },
    ],
  });

  let cost = 0;
  try {
    for await (const stream of runner) {
      stream.on("text", (delta) => {
        answer += delta;
        emit({ type: "text", delta });
      });
      stream.on("streamEvent", (ev) => {
        if (ev.type === "content_block_start") {
          const b = ev.content_block as { type: string; name?: string };
          if ((b.type === "tool_use" || b.type === "server_tool_use") && b.name) {
            emit({ type: "tool", label: TOOL_LABELS[b.name] ?? "⚙️ Analyse" });
            if (answer && !answer.endsWith("\n\n")) {
              answer += "\n\n";
              emit({ type: "text", delta: "\n\n" });
            }
          }
        }
      });
      const msg = await stream.finalMessage();
      cost += recordUsage(0, "assistant", msg.model, msg.usage);
      if (msg.stop_reason === "refusal") {
        emit({ type: "text", delta: "\n\nJe ne peux pas répondre à cette demande." });
        answer += "\n\nJe ne peux pas répondre à cette demande.";
      }
    }
  } catch (err) {
    const m = err instanceof Error ? err.message : String(err);
    emit({ type: "error", message: `Erreur de l'IA : ${m}` });
    if (!answer) return;
  }
  save(userId, conv, "assistant", answer.trim() || "(pas de réponse)");
  emit({ type: "done", conversationId: conv, cost, monthSpend: monthSpend() });
}
