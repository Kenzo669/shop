import { NextResponse, type NextRequest } from "next/server";
import { authed } from "@/lib/auth";
import { setSetting } from "@/lib/db";
import { cleanDomain, websiteInfo, websiteZip } from "@/lib/website";

export const dynamic = "force-dynamic";

/** Infos du site, ou ?download=zip pour le dossier prêt à publier. */
function GET_handler(req: NextRequest) {
  if (req.nextUrl.searchParams.get("download") === "zip") {
    const z = websiteZip();
    if (!z) return NextResponse.json({ error: "Aucun site pour l'instant." }, { status: 404 });
    return new Response(new Uint8Array(z), {
      headers: { "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="mon-site.zip"' },
    });
  }
  return NextResponse.json(websiteInfo());
}

async function POST_handler(req: Request) {
  const { domain } = (await req.json()) as { domain?: string };
  const d = cleanDomain(domain ?? "");
  if (domain && !d) return NextResponse.json({ error: "Nom de domaine invalide (ex. mon-salon.ch)." }, { status: 400 });
  setSetting("site_domain", d);
  return NextResponse.json({ ok: true, domain: d });
}

export const GET = authed("GET", GET_handler);
export const POST = authed("POST", POST_handler);
