import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { connectMailbox, presetFor } from "@/lib/mailbox";

/** Relie une boîte mail par IMAP/SMTP (mot de passe d'application). Le mot de passe est vérifié puis chiffré. */
async function POST_handler(req: Request) {
  const b = (await req.json()) as { email?: string; password?: string; imapHost?: string; imapPort?: number; smtpHost?: string; smtpPort?: number };
  const email = b.email?.trim().toLowerCase() ?? "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !b.password?.trim()) {
    return NextResponse.json({ error: "Adresse mail et mot de passe d'application requis." }, { status: 400 });
  }
  try {
    await connectMailbox(email, b.password, { imapHost: b.imapHost, imapPort: b.imapPort, smtpHost: b.smtpHost, smtpPort: b.smtpPort });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), known: Boolean(presetFor(email)) }, { status: 400 });
  }
}

export const POST = authed("POST", POST_handler, { ownerOnly: true });
