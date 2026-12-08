import type { NextRequest } from "next/server";
import { runAsOrg } from "@/lib/db";
import { browserPage } from "@/lib/browser-page";
import { finishOAuth, takeState } from "@/lib/oauth";
import { OAUTH_PROVIDERS as PROVIDERS } from "@/lib/accounts";

/** Étape 2 : le service renvoie ici avec un code ; l'état mémorisé dit à quelle entreprise relier le compte. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const p = PROVIDERS[(await ctx.params).provider as keyof typeof PROVIDERS];
  const q = req.nextUrl.searchParams;
  const s = takeState(q.get("state") ?? "");
  if (!p || !s) return browserPage(false, "Connexion expirée", "Relancez la connexion depuis Équipia.");
  const code = q.get("code");
  if (q.get("error") || !code) return browserPage(false, "Connexion interrompue", q.get("error_description") ?? "Vous pouvez fermer cet onglet et réessayer depuis Équipia.");
  try {
    const email = await runAsOrg(s.tenant, () => finishOAuth(p, code, s.verifier));
    return browserPage(true, `Compte ${p.name} connecté`, `${email} est relié à Équipia. Vous pouvez fermer cet onglet et revenir dans le logiciel.`);
  } catch (err) {
    return browserPage(false, "Connexion interrompue", err instanceof Error ? err.message : String(err));
  }
}
