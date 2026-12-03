import { NextResponse, type NextRequest } from "next/server";
import { finishGoogleConnect, takeDesktopState } from "@/lib/google";
import { authed } from "@/lib/auth";
import { runAsOrg } from "@/lib/db";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Page affichée dans le navigateur à la fin d'une connexion lancée depuis le logiciel. */
function browserPage(ok: boolean, message: string) {
  return new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Équipia</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.6 system-ui,sans-serif;background:#f7f6fb;color:#1b1530}
@media (prefers-color-scheme:dark){body{background:#121019;color:#f1eef8}}main{max-width:460px;padding:24px;text-align:center}h1{font-size:26px;margin:12px 0}</style></head>
<body><main><div style="font-size:48px">${ok ? "✅" : "⚠️"}</div><h1>${ok ? "Compte Google connecté" : "Connexion interrompue"}</h1><p>${esc(message)}</p></main></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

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
  if (error) return browserPage(false, "Vous pouvez fermer cet onglet et réessayer depuis Équipia.");
  const code = req.nextUrl.searchParams.get("code");
  if (!code) return browserPage(false, "Google n'a pas renvoyé d'autorisation. Réessayez depuis Équipia.");
  try {
    const email = await runAsOrg(tenant, () => finishGoogleConnect(code));
    return browserPage(true, `${email} est relié à Équipia. Vous pouvez fermer cet onglet et revenir dans le logiciel.`);
  } catch (err) {
    return browserPage(false, err instanceof Error ? err.message : String(err));
  }
}
