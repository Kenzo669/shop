import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { currentTenant } from "@/lib/db";
import { startOAuth } from "@/lib/oauth";
import { OAUTH_PROVIDERS as PROVIDERS } from "@/lib/accounts";

/** Étape 1 (Microsoft, Dropbox) : adresse de connexion, ouverte par le logiciel dans le navigateur habituel. */
async function GET_handler(_req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const p = PROVIDERS[(await ctx.params).provider as keyof typeof PROVIDERS];
  if (!p) return NextResponse.json({ error: "Service inconnu." }, { status: 404 });
  if (!p.clientId()) return NextResponse.json({ error: `La connexion ${p.name} n'est pas encore disponible dans cette version d'Équipia.` }, { status: 503 });
  return NextResponse.json({ url: startOAuth(p, currentTenant()) });
}

export const GET = authed("GET", GET_handler, { ownerOnly: true });
