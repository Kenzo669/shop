import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { textToSpeech } from "@/lib/voice";

/** Lit une réponse du conseiller à voix haute avec la voix ElevenLabs de l'entreprise. */
async function POST_handler(req: Request) {
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  const t = (text ?? "").trim().slice(0, 2500);
  if (!t) return NextResponse.json({ error: "Texte vide." }, { status: 400 });
  try {
    const { audio } = await textToSpeech(t, undefined, true);
    return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}

export const POST = authed("POST", POST_handler);
