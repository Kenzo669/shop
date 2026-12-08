import crypto from "crypto";
import { getConnection, saveConnection, updateAccessToken, type Provider } from "./connections";
import type { Tenant } from "./db";

/**
 * Connexions OAuth « application publique » (PKCE, sans secret) : Microsoft et Dropbox.
 * La connexion s'ouvre dans le navigateur habituel ; l'état mémorisé dit à quelle entreprise rattacher le compte.
 */
export type OAuthProvider = {
  id: Extract<Provider, "microsoft" | "dropbox">;
  name: string;
  clientId: () => string | undefined;
  authUrl: string;
  tokenUrl: string;
  scopes: string;
  extraAuth?: Record<string, string>;
  /** Adresse du compte, lue avec le jeton tout neuf. */
  whoami: (token: string) => Promise<string>;
};

const g = globalThis as unknown as { __oauthStates?: Map<string, { tenant: Tenant; verifier: string; until: number }> };
const states = (g.__oauthStates ??= new Map());

export const redirectUri = (p: OAuthProvider) => `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/connect/${p.id}/callback`;

export function startOAuth(p: OAuthProvider, tenant: Tenant) {
  const now = Date.now();
  for (const [k, v] of states) if (v.until < now) states.delete(k);
  const state = crypto.randomBytes(16).toString("hex");
  const verifier = crypto.randomBytes(32).toString("base64url");
  states.set(state, { tenant, verifier, until: now + 10 * 60_000 });
  const q = new URLSearchParams({
    client_id: p.clientId()!,
    response_type: "code",
    redirect_uri: redirectUri(p),
    scope: p.scopes,
    state,
    code_challenge: crypto.createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    ...p.extraAuth,
  });
  return `${p.authUrl}?${q}`;
}

export function takeState(state: string) {
  const v = states.get(state);
  states.delete(state);
  return v && v.until >= Date.now() ? v : null;
}

type Tokens = { access_token: string; refresh_token?: string; expires_in: number; scope?: string; error?: string; error_description?: string };

async function token(p: OAuthProvider, body: Record<string, string>): Promise<Tokens> {
  const r = await fetch(p.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: p.clientId()!, ...body }),
  });
  const d = (await r.json()) as Tokens;
  if (!r.ok || d.error) throw new Error(`${p.name} : ${d.error_description ?? d.error ?? r.status}`);
  return d;
}

/** Fin de connexion : code → jetons, enregistrés chiffrés pour l'entreprise en cours. */
export async function finishOAuth(p: OAuthProvider, code: string, verifier: string) {
  const t = await token(p, { code, grant_type: "authorization_code", redirect_uri: redirectUri(p), code_verifier: verifier });
  const email = await p.whoami(t.access_token);
  saveConnection({
    provider: p.id,
    accountEmail: email,
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? null,
    scopes: t.scope ?? p.scopes,
    expiresAt: Date.now() + t.expires_in * 1000,
  });
  return email;
}

/** Jeton valide (rafraîchi si besoin). */
export async function accessTokenFor(p: OAuthProvider) {
  const c = getConnection(p.id);
  if (!c) throw new Error(`Aucun compte ${p.name} connecté.`);
  if (c.expires_at > Date.now() + 60_000) return c.accessToken;
  if (!c.refreshToken) throw new Error(`Accès ${p.name} expiré : reconnectez-le depuis le menu Connexions.`);
  const t = await token(p, { grant_type: "refresh_token", refresh_token: c.refreshToken });
  // Microsoft renvoie un nouveau refresh_token à chaque fois : on le garde.
  if (!t.refresh_token) updateAccessToken(c.id, t.access_token, Date.now() + t.expires_in * 1000);
  else saveConnection({ provider: p.id, accountEmail: c.account_email, accessToken: t.access_token, refreshToken: t.refresh_token, scopes: c.scopes, expiresAt: Date.now() + t.expires_in * 1000 });
  return t.access_token;
}
