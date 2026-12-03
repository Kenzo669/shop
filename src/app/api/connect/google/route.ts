import crypto from "crypto";
import { NextResponse } from "next/server";
import { googleAuthUrl, googleConfigured, rememberDesktopState } from "@/lib/google";
import { authed } from "@/lib/auth";
import { currentTenant } from "@/lib/db";

/**
 * Étape 1 : page de consentement Google.
 * Dans l'application de bureau, Google refuse les connexions faites dans une fenêtre intégrée :
 * on renvoie l'adresse, que le logiciel ouvre dans le navigateur habituel de l'utilisateur.
 */
function GET_handler(req: Request) {
  if (!googleConfigured()) {
    return NextResponse.json({ error: "La connexion Google n'est pas encore disponible dans cette version d'Équipia." }, { status: 503 });
  }
  const state = crypto.randomBytes(16).toString("hex");
  if (new URL(req.url).searchParams.get("mode") === "external") {
    rememberDesktopState(state, currentTenant());
    return NextResponse.json({ url: googleAuthUrl(state) });
  }
  const res = NextResponse.redirect(googleAuthUrl(state));
  res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}

export const GET = authed("GET", GET_handler, { ownerOnly: true });
