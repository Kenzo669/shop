import { NextResponse, type NextRequest } from "next/server";
import { finishOAuth } from "@/lib/mcp";
import { authed } from "@/lib/auth";
import { runAsOrg } from "@/lib/db";
import { takeDesktopState } from "@/lib/google";
import { browserPage } from "@/lib/browser-page";

/** Retour de la page de consentement de l'éditeur, dans la fenêtre d'Équipia. */
async function GET_handler(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const back = (p: string) => NextResponse.redirect(new URL(`/?${p}`, req.url));
  const error = q.get("error");
  if (error) return back(`connect_error=${encodeURIComponent(q.get("error_description") ?? error)}`);
  const code = q.get("code");
  const state = q.get("state");
  if (!code || !state) return back("connect_error=etat_invalide");
  try {
    const name = await finishOAuth(state, code);
    return back(`connected=${encodeURIComponent(name)}`);
  } catch (err) {
    return back(`connect_error=${encodeURIComponent(err instanceof Error ? err.message : String(err))}`);
  }
}

const authedFlow = authed("GET", GET_handler);

export async function GET(req: NextRequest) {
  // Connexion terminée dans le navigateur : il n'a pas la session, l'état mémorisé indique l'entreprise.
  const q = req.nextUrl.searchParams;
  const tenant = takeDesktopState(q.get("state") ?? "");
  if (!tenant) return authedFlow(req);
  const fail = (m: string) => browserPage(false, "Connexion interrompue", m);
  if (q.get("error")) return fail(q.get("error_description") ?? "Vous pouvez fermer cet onglet et réessayer depuis Équipia.");
  const code = q.get("code");
  if (!code) return fail("L'outil n'a pas renvoyé d'autorisation. Réessayez depuis Équipia.");
  try {
    const name = await runAsOrg(tenant, () => finishOAuth(q.get("state")!, code));
    return browserPage(true, `${name} est connecté`, "Vous pouvez fermer cet onglet et revenir dans Équipia.");
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err));
  }
}
