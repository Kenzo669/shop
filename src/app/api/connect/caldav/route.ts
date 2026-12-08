import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { caldavPreset, connectCaldav } from "@/lib/caldav";

/** Relie un agenda Apple iCloud (ou autre CalDAV) avec un mot de passe d'application, vérifié puis chiffré. */
async function POST_handler(req: Request) {
  const b = (await req.json()) as { email?: string; password?: string; serverUrl?: string };
  const email = b.email?.trim().toLowerCase() ?? "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !b.password?.trim()) {
    return NextResponse.json({ error: "Adresse et mot de passe d'application requis." }, { status: 400 });
  }
  if (b.serverUrl && !/^https:\/\//.test(b.serverUrl.trim())) return NextResponse.json({ error: "L'adresse du serveur doit commencer par https://" }, { status: 400 });
  try {
    await connectCaldav(email, b.password, b.serverUrl);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), known: Boolean(caldavPreset(email)) }, { status: 400 });
  }
}

export const POST = authed("POST", POST_handler, { ownerOnly: true });
