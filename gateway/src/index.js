// Passerelle Équipia : relaie les requêtes du logiciel vers Claude avec la clé API de l'éditeur.
// Le client n'a qu'une clé de licence Équipia. La passerelle vérifie la licence,
// applique une limite de consommation mensuelle par licence et compte le coût réel de chaque requête.

const ANTHROPIC = "https://api.anthropic.com";

// Prix en dollars par million de tokens (mêmes valeurs que src/lib/billing.ts).
const PRICES = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};
const WEB_SEARCH_USD = 10 / 1000;
const MAX_TOKENS_CAP = 32000;
const LICENSE_CACHE_MS = 60 * 60 * 1000; // une vérification de licence chez le vendeur par heure au plus

export function costOf(model, u) {
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  const write = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  const searches = u.server_tool_use?.web_search_requests ?? 0;
  return (
    ((u.input_tokens ?? 0) * p.input + write * p.input * 1.25 + read * p.cacheRead + (u.output_tokens ?? 0) * p.output) / 1e6 +
    searches * WEB_SEARCH_USD
  );
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
// Même forme que les erreurs de l'API Claude : le logiciel affiche le message tel quel.
const apiError = (status, type, message) => json({ type: "error", error: { type, message } }, status);

const month = () => new Date().toISOString().slice(0, 7);

function licenseKeyOf(req) {
  const k = req.headers.get("x-api-key") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return k.trim();
}

// ---------------------------------------------------------------- Licences

/** Licences de test ou offertes, déclarées dans la variable secrète MANUAL_LICENSES (JSON). */
function manualLicense(env, key) {
  try {
    const all = JSON.parse(env.MANUAL_LICENSES || "{}");
    const l = all[key];
    if (l) return { valid: true, plan: l.plan || "test", limitUsd: Number(l.limit_usd ?? l.limit ?? env.DEFAULT_LIMIT_USD ?? 10), hourly: Boolean(l.hourly) };
  } catch {}
  return null;
}

/** Formules : { "<identifiant>": { name, limit_usd, hourly } }, identifiant = benefit_id Polar (ou variant_id Lemon Squeezy). */
function planOf(env, id, fallbackName) {
  let plans = {};
  try { plans = JSON.parse(env.PLANS || "{}"); } catch {}
  const plan = plans[String(id)] || {};
  return {
    valid: true,
    plan: plan.name || fallbackName || "abonnement",
    limitUsd: Number(plan.limit_usd ?? env.DEFAULT_LIMIT_USD ?? 10),
    hourly: Boolean(plan.hourly),
  };
}

/**
 * Licences vendues par Polar (abonnement). Polar révoque la clé quand l'abonnement prend fin.
 * Avec POLAR_ACCESS_TOKEN : point d'accès vendeur ; sinon point d'accès public du portail client.
 * POLAR_SERVER = "sandbox" pour tester avec le bac à sable de Polar.
 */
async function polarLicense(env, key) {
  if (!env.POLAR_ORGANIZATION_ID) return null;
  const base = env.POLAR_SERVER === "sandbox" ? "https://sandbox-api.polar.sh" : "https://api.polar.sh";
  const path = env.POLAR_ACCESS_TOKEN ? "/v1/license-keys/validate" : "/v1/customer-portal/license-keys/validate";
  const r = await fetch(base + path, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      ...(env.POLAR_ACCESS_TOKEN ? { authorization: `Bearer ${env.POLAR_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify({ key, organization_id: env.POLAR_ORGANIZATION_ID }),
  });
  if (r.status >= 500) throw new Error("Polar indisponible");
  if (!r.ok) return { valid: false, reason: "unknown" }; // clé inconnue (404) ou refusée
  const d = await r.json().catch(() => ({}));
  if (d.status !== "granted") return { valid: false, reason: "expired" };
  if (d.expires_at && Date.parse(d.expires_at) < Date.now()) return { valid: false, reason: "expired" };
  return planOf(env, d.benefit_id, null);
}

/** Licences vendues par Lemon Squeezy (ancienne option, gardée pour compatibilité). */
async function lemonSqueezyLicense(env, key) {
  if (!env.LEMONSQUEEZY_STORE_ID) return null;
  const r = await fetch("https://api.lemonsqueezy.com/v1/licenses/validate", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ license_key: key }),
  });
  if (!r.ok && r.status >= 500) throw new Error("Lemon Squeezy indisponible");
  const d = await r.json().catch(() => ({}));
  const meta = d.meta || {};
  const status = d.license_key?.status;
  if (!d.valid || String(meta.store_id) !== String(env.LEMONSQUEEZY_STORE_ID) || !["active", "inactive"].includes(status)) {
    return { valid: false, reason: status === "expired" || status === "disabled" ? "expired" : "unknown" };
  }
  return planOf(env, meta.variant_id, meta.variant_name);
}

export async function sellerLicense(env, key) {
  const polar = await polarLicense(env, key);
  if (polar?.valid) return polar;
  const lemon = await lemonSqueezyLicense(env, key);
  return lemon || polar || { valid: false, reason: "unknown" };
}

// ---------------------------------------------------------------- État par licence (consommation du mois)

export class LicenseState {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async fetch(req) {
    const url = new URL(req.url);
    const s = this.ctx.storage;
    const m = month();
    if ((await s.get("month")) !== m) {
      await s.put("month", m);
      await s.put("spent", 0);
      await s.put("requests", 0);
    }
    if (url.pathname === "/license") {
      const body = req.method === "POST" ? await req.json() : null;
      if (body) await s.put("license", { ...body, checkedAt: Date.now() });
      return json((await s.get("license")) || null);
    }
    if (url.pathname === "/add") {
      const { usd } = await req.json();
      await s.put("spent", ((await s.get("spent")) || 0) + usd);
      await s.put("requests", ((await s.get("requests")) || 0) + 1);
      return json({ ok: true });
    }
    return json({ month: m, spent: (await s.get("spent")) || 0, requests: (await s.get("requests")) || 0 });
  }
}

const stub = (env, key) => env.LICENSES.get(env.LICENSES.idFromName(key));

async function resolveLicense(env, key) {
  const manual = manualLicense(env, key);
  if (manual) return manual;
  const st = stub(env, key);
  const cached = await (await st.fetch("https://l/license")).json();
  if (cached && Date.now() - cached.checkedAt < LICENSE_CACHE_MS) return cached;
  try {
    const fresh = await sellerLicense(env, key);
    await st.fetch("https://l/license", { method: "POST", body: JSON.stringify(fresh) });
    return fresh;
  } catch {
    // vendeur injoignable : on garde la dernière réponse connue
    return cached || { valid: false, reason: "unavailable" };
  }
}

// ---------------------------------------------------------------- Relais vers Claude

function usageFromSse(text) {
  const u = {};
  for (const line of text.split("\n")) {
    if (!line.startsWith("data:")) continue;
    let ev;
    try { ev = JSON.parse(line.slice(5)); } catch { continue; }
    const part = ev.type === "message_start" ? ev.message?.usage : ev.type === "message_delta" ? ev.usage : null;
    if (part) for (const [k, v] of Object.entries(part)) if (v != null) u[k] = typeof v === "object" ? { ...(u[k] || {}), ...v } : v;
  }
  return u;
}

async function relay(req, env, ctx, key, license) {
  const url = new URL(req.url);
  const isMessages = url.pathname === "/v1/messages" || url.pathname === "/v1/messages/count_tokens";
  const isModels = req.method === "GET" && url.pathname.startsWith("/v1/models");
  if (!(isModels || (req.method === "POST" && isMessages))) return apiError(404, "not_found_error", "Adresse inconnue.");

  let body = null;
  let model = "";
  if (req.method === "POST") {
    body = await req.json().catch(() => null);
    if (!body) return apiError(400, "invalid_request_error", "Requête illisible.");
    model = String(body.model || "");
    if (!(model in PRICES)) return apiError(400, "invalid_request_error", `Modèle non disponible avec votre abonnement : ${model}.`);
    if (body.max_tokens > MAX_TOKENS_CAP) body.max_tokens = MAX_TOKENS_CAP;
  }

  const headers = new Headers({ "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": req.headers.get("anthropic-version") || "2023-06-01" });
  for (const h of ["anthropic-beta", "content-type", "accept"]) if (req.headers.get(h)) headers.set(h, req.headers.get(h));
  const upstream = await fetch((env.UPSTREAM_URL || ANTHROPIC) + url.pathname + url.search, {
    method: req.method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!isMessages || url.pathname.endsWith("count_tokens") || !upstream.ok) return passthrough(upstream);

  const st = stub(env, key);
  const record = (u) => st.fetch("https://l/add", { method: "POST", body: JSON.stringify({ usd: costOf(model, u) }) });
  if ((upstream.headers.get("content-type") || "").includes("text/event-stream")) {
    const [toClient, toMeter] = upstream.body.tee();
    ctx.waitUntil(new Response(toMeter).text().then((t) => record(usageFromSse(t))));
    return passthrough(upstream, toClient);
  }
  const text = await upstream.text();
  try { ctx.waitUntil(record(JSON.parse(text).usage || {})); } catch {}
  return passthrough(upstream, text);
}

function passthrough(upstream, body = upstream.body) {
  const h = new Headers();
  for (const k of ["content-type", "request-id", "retry-after", "anthropic-ratelimit-requests-remaining"]) {
    if (upstream.headers.get(k)) h.set(k, upstream.headers.get(k));
  }
  return new Response(body, { status: upstream.status, headers: h });
}

// ---------------------------------------------------------------- Point d'entrée

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === "/") return json({ service: "Équipia", ok: true });

    const key = licenseKeyOf(req);
    if (!key) return apiError(401, "authentication_error", "Clé de licence Équipia manquante.");
    const license = await resolveLicense(env, key);
    if (!license.valid) {
      const msg =
        license.reason === "expired"
          ? "Votre abonnement Équipia n'est plus actif. Renouvelez-le pour réactiver vos agents."
          : license.reason === "unavailable"
            ? "Vérification de la licence impossible pour le moment. Réessayez dans quelques minutes."
            : "Clé de licence Équipia inconnue. Vérifiez-la dans le mail reçu après votre achat.";
      return apiError(license.reason === "unavailable" ? 503 : 401, "authentication_error", msg);
    }

    const usage = await (await stub(env, key).fetch("https://l/usage")).json();
    // Tableau de bord du logiciel : formule et consommation du mois.
    if (url.pathname === "/equipia/license") {
      return json({
        plan: license.plan,
        limit_usd: license.limitUsd,
        spent_usd: Math.round(usage.spent * 100) / 100,
        month: usage.month,
        features: { hourly: Boolean(license.hourly) },
      });
    }
    if (usage.spent >= license.limitUsd) {
      return apiError(403, "permission_error", "Vous avez atteint la limite d'utilisation de votre formule pour ce mois. Elle se renouvelle le 1er du mois.");
    }
    return relay(req, env, ctx, key, license);
  },
};
