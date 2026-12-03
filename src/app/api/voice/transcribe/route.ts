import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { speechToText } from "@/lib/voice";

/** Transcrit ce que l'utilisateur a dit au micro. */
async function POST_handler(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof Blob) || !file.size) return NextResponse.json({ error: "Aucun son reçu." }, { status: 400 });
  if (file.size > 10_000_000) return NextResponse.json({ error: "Enregistrement trop long." }, { status: 400 });
  try {
    return NextResponse.json({ text: await speechToText(file) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}

export const POST = authed("POST", POST_handler);
