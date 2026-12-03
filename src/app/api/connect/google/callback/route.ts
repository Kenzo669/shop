import { NextResponse, type NextRequest } from "next/server";
import { finishGoogleConnect, takeDesktopState } from "@/lib/google";
import { authed } from "@/lib/auth";
import { runAsOrg } from "@/lib/db";
import { browserPage } from "@/lib/browser-page";

/** Étape 2 : Google renvoie ici avec un code, qu'on échange contre l'accès au compte. */
async function cookieFlow(req: NextRequest) {
  const url = req.nextUrl;
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/?${q}`, req.url));
    res.cookies.delete("oauth_state");
    return res;
  };
  const error = url.searchParams.get("error");
  if (error) return back(`connect_error=${encodeURIComponent(error)}`);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("oauth_state")?.value) {
    return back("connect_error=etat_invalide");
  }
  try {
    const email = await finishGoogleConnect(code);
    return back(`connected=${encodeURIComponent(email)}`);
  } catch (err) {
    return back(`connect_error=${encodeURIComponent(err instanceof Error ? err.message : String(err))}`);
  }
}

const authedFlow = authed("GET", cookieFlow);

export async function GET(req: NextRequest) {
  // Connexion lancée depuis le logiciel : le navigateur n'a pas la session, l'état mémorisé indique l'entreprise.
  const state = req.nextUrl.searchParams.get("state") ?? "";
  const tenant = takeDesktopState(state);
  if (!tenant) return authedFlow(req);
  const error = req.nextUrl.searchParams.get("error");
  if (error) return browserPage(false, "Connexion interrompue", "Vous pouvez fermer cet onglet et réessayer depuis Équipia.");
  const code = req.nextUrl.searchParams.get("code");
  if (!code) return browserPage(false, "Connexion interrompue", "Google n'a pas renvoyé d'autorisation. Réessayez depuis Équipia.");
  try {
    const email = await runAsOrg(tenant, () => finishGoogleConnect(code));
    return browserPage(true, "Compte Google connecté", `${email} est relié à Équipia. Vous pouvez fermer cet onglet et revenir dans le logiciel.`);
  } catch (err) {
    return browserPage(false, "Connexion interrompue", err instanceof Error ? err.message : String(err));
  }
}
