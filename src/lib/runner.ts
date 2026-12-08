import Anthropic from "@anthropic-ai/sdk";
import { addLog, db, getCompanyProfile, type Task } from "./db";
import { AGENT_BY_ID, type AgentDef } from "./agents";
import { buildTools } from "./tools";
import { hasMethods, methodIndex } from "./methods";
import { listConnections } from "./connections";
import { mcpForAgent } from "./mcp";
import { getSector } from "./sectors";
import { SECTOR_BY_ID } from "./sector-info";
import { countryGuidance } from "./company";
import { budgetBlockReason, getAgentSettings, getSetting, recordUsage } from "./billing";
import { loadStoredApiKey } from "./apikey";
const MAX_DELEGATION_DEPTH = 2;
export const WATCH_PREFIX = "[Veille 24/7]";

let client: Anthropic | null = null;
let clientKey: string | undefined;
export function getClient() {
  loadStoredApiKey();
  // Recrée le client si la clé a été changée depuis le logiciel.
  if (!client || clientKey !== process.env.ANTHROPIC_API_KEY) {
    client = new Anthropic();
    clientKey = process.env.ANTHROPIC_API_KEY;
  }
  return client;
}

export function aiConfigured() {
  loadStoredApiKey();
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

function systemPrompt(agent: AgentDef, tools: string[] = []) {
  return `Tu es ${agent.name}, ${agent.role}, un agent IA qui travaille dans le bureau virtuel d'une entreprise.

${agent.mission}

Profil de l'entreprise :
${getCompanyProfile()}

${sectorGuidance(agent.id)}Comptes connectés au logiciel : ${connectedAccounts()}
Outils externes auxquels tu as accès : ${tools.length ? tools.join(", ") + ". Avant une action qui envoie, publie, paie ou modifie des données chez un client ou un fournisseur, vérifie que la demande le prévoit clairement ; sinon prépare et décris l'action au lieu de l'exécuter." : "aucun"}

${hasMethods(agent.id) ? `Méthodes d'experts : quand la tâche correspond clairement à l'une d'elles, charge-la avec use_method et applique-la (dis-le dans le compte rendu). Pour une tâche simple, n'en charge pas.\n${methodIndex(agent.id)}\n\n` : ""}Règles :
- Tu agis vraiment avec tes outils : enregistre les résultats (fichiers, brouillons, écritures, prospects) au lieu de seulement les décrire.
- Réponds en français, de façon concise.
- Quand tu as terminé, donne un compte rendu court : ce que tu as fait, où trouver les résultats, et ce qui reste à valider par un humain.
- Si une information indispensable manque, fais une hypothèse raisonnable, signale-la dans le compte rendu et continue.`;
}

function sectorGuidance(agentId: string) {
  const info = SECTOR_BY_ID[getSector()];
  const lines = [info.guidance["*"], info.guidance[agentId]].filter(Boolean);
  const pays = countryGuidance() + "\n\n";
  return pays + (lines.length ? `Métier de l'entreprise (${info.label}) :\n${lines.join("\n")}\n\n` : "");
}

function connectedAccounts() {
  const list = listConnections().map((c) => `${({ google: "Google (Agenda et Drive)", microsoft: "Microsoft (Outlook, agenda, OneDrive)", mail: "Boîte mail", caldav: "Agenda Apple/CalDAV", dropbox: "Dropbox" } as Record<string, string>)[c.provider] ?? c.provider} : ${c.account_email}`);
  return list.length ? list.join(" ; ") : "aucun (pas d'accès à une vraie boîte mail ni à un agenda)";
}

/** Crée une tâche et la lance en arrière-plan. Renvoie son identifiant. */
export function createTask(agentId: string, instruction: string, parentTaskId: number | null = null): number {
  if (!AGENT_BY_ID[agentId]) throw new Error(`Agent inconnu : ${agentId}`);
  const r = db
    .prepare("INSERT INTO tasks (agent_id, instruction, parent_task_id) VALUES (?, ?, ?)")
    .run(agentId, instruction, parentTaskId);
  return Number(r.lastInsertRowid);
}

export function startTask(taskId: number, depth = 0): Promise<string> {
  return runTask(taskId, depth).catch((err) => {
    const msg = err instanceof Error ? err.message : String(err);
    finish(taskId, "error", msg);
    return `Erreur : ${msg}`;
  });
}

function finish(taskId: number, status: "done" | "error", result: string) {
  db.prepare("UPDATE tasks SET status = ?, result = ?, finished_at = datetime('now') WHERE id = ?").run(
    status,
    result,
    taskId,
  );
  addLog(taskId, status === "done" ? "result" : "error", result);
}

async function runTask(taskId: number, depth: number): Promise<string> {
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId) as Task;
  const agent = AGENT_BY_ID[task.agent_id];
  db.prepare("UPDATE tasks SET status = 'running' WHERE id = ?").run(taskId);

  if (!aiConfigured()) {
    const msg = "Équipia n'est pas encore activé : cliquez sur « Activer Équipia » en haut de l'écran.";
    finish(taskId, "error", msg);
    return msg;
  }
  const blocked = budgetBlockReason();
  if (blocked) {
    finish(taskId, "error", blocked);
    return blocked;
  }

  // Veille 24h/24 : passages fréquents sur le modèle le plus économique ; l'agent délègue
  // à un collègue (modèle habituel) seulement quand il y a vraiment quelque chose à faire.
  const watch = task.instruction.startsWith(WATCH_PREFIX);
  const settings = getAgentSettings()[agent.id];
  const model = watch ? "claude-haiku-5-5" : settings.model;
  const effort = watch ? "low" : settings.effort;
  const taskCap = getSetting<number>("task_cap_usd", 3);
  db.prepare("UPDATE tasks SET model = ? WHERE id = ?").run(model, taskId);
  // Outils externes connectés (MCP) autorisés pour cet agent.
  const mcp = await mcpForAgent(agent.id, (msg) => addLog(taskId, "error", msg));
  const betas: string[] = [];
  // Haiku n'a pas de modèle de secours côté serveur en cas de refus.
  if (model !== "claude-haiku-5-5") betas.push("server-side-fallback-2026-07-01");
  if (mcp.servers.length) betas.push("mcp-client-2025-11-20");
  const fallback = model === "claude-haiku-5-5" ? {} : { fallbacks: "default" as const };

  const delegate = async (agentId: string, instruction: string) => {
    if (depth >= MAX_DELEGATION_DEPTH) return "Délégation refusée : trop de niveaux de sous-tâches.";
    const childId = createTask(agentId, instruction, taskId);
    addLog(taskId, "message", `→ Tâche n°${childId} confiée à ${AGENT_BY_ID[agentId].name}`);
    return startTask(childId, depth + 1);
  };

  const runner = getClient().beta.messages.toolRunner({
    model,
    max_tokens: 16000,
    max_iterations: 30,
    // Si le modèle refuse une requête, l'API la relance automatiquement sur un modèle de secours.
    ...fallback,
    ...(betas.length ? { betas } : {}),
    ...(mcp.servers.length ? { mcp_servers: mcp.servers } : {}),
    output_config: { effort },
    cache_control: { type: "ephemeral" },
    system: systemPrompt(agent, mcp.names),
    tools: [...buildTools({ agent, taskId, delegate, model }), ...mcp.toolsets],
    messages: [
      {
        role: "user",
        content: `Date du jour : ${new Date().toISOString().slice(0, 10)}\n\nTâche : ${task.instruction}`,
      },
    ],
  });

  let last: Anthropic.Beta.BetaMessage | null = null;
  let lastText = "";
  let taskCost = 0;
  for await (const message of runner) {
    last = message;
    // Coût calculé au tarif du modèle qui a réellement répondu (il peut différer en cas de repli).
    taskCost += recordUsage(taskId, agent.id, message.model, message.usage);
    for (const block of message.content) {
      if (block.type === "text" && block.text.trim()) {
        addLog(taskId, "message", block.text.trim());
        lastText = block.text.trim();
      }
      if (block.type === "server_tool_use") addLog(taskId, "tool", `${block.name} ${JSON.stringify(block.input)}`);
      if (block.type === "mcp_tool_use")
        addLog(taskId, "tool", `${block.server_name.replace(/^c\d+-/, "")} › ${block.name} ${JSON.stringify(block.input).slice(0, 300)}`);
      if (block.type === "mcp_tool_result" && block.is_error) addLog(taskId, "error", `Échec d'une action externe`);
    }
    if (taskCap > 0 && taskCost >= taskCap) {
      finish(taskId, "error", `Tâche arrêtée : plafond de ${taskCap.toFixed(2)} $ par tâche atteint. Le travail déjà fait est conservé.`);
      return "Arrêtée (plafond par tâche).";
    }
    const over = budgetBlockReason();
    if (over) {
      finish(taskId, "error", `Tâche arrêtée : ${over}`);
      return "Arrêtée (budget mensuel).";
    }
  }

  if (!last) throw new Error("Aucune réponse du modèle.");
  if (last.stop_reason === "refusal") {
    finish(taskId, "error", "La demande a été refusée par le modèle.");
    return "Refusé.";
  }
  const text = last.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  // Le dernier message peut ne contenir qu'une action : on garde alors le dernier texte écrit pendant la tâche.
  const result = text || lastText || "Tâche terminée.";
  db.prepare("UPDATE tasks SET status = 'done', result = ?, finished_at = datetime('now') WHERE id = ?").run(
    result,
    taskId,
  );
  return result;
}
