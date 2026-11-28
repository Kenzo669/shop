import { appDb } from "./auth";
import { decrypt, encrypt } from "./crypto";

/**
 * Activation de l'IA dans l'application de bureau (EQUIPIA_DESKTOP=1).
 * - Clé de licence Équipia (cas normal) : les requêtes passent par la passerelle Équipia
 *   (EQUIPIA_GATEWAY_URL), qui détient la clé Claude de l'éditeur et compte la consommation.
 * - Clé API Claude personnelle (sk-ant-…) : appels directs à Claude, pour les utilisateurs avancés.
 * En hébergement partagé, rien ne se règle ici : la clé reste dans les variables d'environnement.
 */
export const desktopMode = () => process.env.EQUIPIA_DESKTOP === "1";
export const gatewayUrl = () => (process.env.EQUIPIA_GATEWAY_URL ?? "").replace(/\/$/, "");

let loaded = false;

function ensureTable() {
  appDb.exec("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
}

export function looksLikeApiKey(key: string) {
  return /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key);
}

export function looksLikeLicense(key: string) {
  return /^[A-Za-z0-9][A-Za-z0-9-]{7,79}$/.test(key) && !key.startsWith("sk-");
}

function applyKey(key: string) {
  process.env.ANTHROPIC_API_KEY = key;
  if (looksLikeApiKey(key)) delete process.env.ANTHROPIC_BASE_URL;
  else process.env.ANTHROPIC_BASE_URL = gatewayUrl();
}

/** Charge la clé enregistrée dans l'environnement du serveur (une seule fois). */
export function loadStoredApiKey() {
  if (loaded) return;
  loaded = true;
  if (!desktopMode() || process.env.ANTHROPIC_API_KEY) return;
  ensureTable();
  const row = appDb.prepare("SELECT value FROM app_settings WHERE key = 'anthropic_api_key'").get() as
    | { value: string }
    | undefined;
  if (!row) return;
  try {
    applyKey(decrypt(row.value));
  } catch {
    // clé illisible (fichier secret.key remplacé) : on la redemandera
  }
}

export function saveApiKey(key: string) {
  ensureTable();
  appDb
    .prepare(
      "INSERT INTO app_settings (key, value) VALUES ('anthropic_api_key', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .run(encrypt(key));
  applyKey(key);
  loaded = true;
}

export type LicenseInfo = { plan: string; limit_usd: number; spent_usd: number; month: string; features?: { hourly?: boolean } };

/** Vérifie une clé de licence auprès de la passerelle. */
export async function checkLicense(key: string): Promise<{ ok: true; info: LicenseInfo } | { ok: false; error: string; network?: boolean }> {
  const base = gatewayUrl();
  if (!base) return { ok: false, error: "Service Équipia non configuré dans ce logiciel." };
  try {
    const r = await fetch(`${base}/equipia/license`, { headers: { "x-api-key": key }, cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: d?.error?.message ?? "Licence refusée." };
    return { ok: true, info: d as LicenseInfo };
  } catch {
    return { ok: false, error: "Impossible de joindre le service Équipia. Vérifiez votre connexion internet.", network: true };
  }
}

/** Formule et consommation du mois de la licence en cours, si le logiciel fonctionne avec une licence. */
export async function currentLicense(): Promise<LicenseInfo | null> {
  loadStoredApiKey();
  const key = process.env.ANTHROPIC_API_KEY;
  if (!desktopMode() || !key || looksLikeApiKey(key)) return null;
  const r = await checkLicense(key);
  return r.ok ? r.info : null;
}

/**
 * Veille toutes les heures : réservée à la formule Non-stop 24/7 quand le logiciel fonctionne avec une licence.
 * Avec une clé API Claude personnelle ou en hébergement propre, chacun paie sa consommation : pas de restriction.
 */
export async function hourlyAllowed() {
  loadStoredApiKey();
  const key = process.env.ANTHROPIC_API_KEY;
  if (!desktopMode() || !key || looksLikeApiKey(key)) return true;
  const r = await checkLicense(key);
  return r.ok && Boolean(r.info.features?.hourly);
}
