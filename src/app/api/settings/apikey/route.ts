import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { checkLicense, currentLicense, desktopMode, looksLikeApiKey, looksLikeLicense, saveApiKey } from "@/lib/apikey";

export const dynamic = "force-dynamic";

/** Formule et consommation du mois (licence Équipia). */
async function GET_handler() {
  const license = await currentLicense();
  if (!license) return NextResponse.json({ license: null });
  const used = license.limit_usd > 0 ? Math.min(100, Math.round((license.spent_usd / license.limit_usd) * 100)) : 0;
  return NextResponse.json({ license: { plan: license.plan, usedPercent: used, month: license.month } });
}

async function POST_handler(req: Request) {
  if (!desktopMode()) {
    return NextResponse.json({ error: "La clé se règle sur le serveur (variable ANTHROPIC_API_KEY)." }, { status: 403 });
  }
  const { key } = (await req.json().catch(() => ({}))) as { key?: string };
  const k = (key ?? "").trim();

  // Seules les clés de licence Équipia sont acceptées : l'IA passe toujours par la passerelle Équipia.
  if (looksLikeApiKey(k)) {
    return NextResponse.json({ error: "Collez la clé de licence Équipia reçue après votre abonnement (elle commence par EQP-)." }, { status: 400 });
  }

  if (!looksLikeLicense(k)) {
    return NextResponse.json({ error: "Ce n'est pas une clé de licence Équipia : copiez-la depuis le mail reçu après votre abonnement." }, { status: 400 });
  }
  const r = await checkLicense(k);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  saveApiKey(k);
  return NextResponse.json({ ok: true, plan: r.info.plan });
}

export const GET = authed("GET", GET_handler);
export const POST = authed("POST", POST_handler, { ownerOnly: true });
