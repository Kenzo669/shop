import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { removeVoiceKey, saveVoiceKey, voiceConfigured } from "@/lib/voice";

async function GET_handler() {
  return NextResponse.json({ connected: voiceConfigured() });
}

/** Enregistre la clé ElevenLabs de l'entreprise (vérifiée auprès d'ElevenLabs avant d'être gardée). */
async function POST_handler(req: Request) {
  const { key } = (await req.json().catch(() => ({}))) as { key?: string };
  const k = (key ?? "").trim();
  if (!k) return NextResponse.json({ error: "Collez la clé ElevenLabs." }, { status: 400 });
  try {
    const voices = await saveVoiceKey(k);
    return NextResponse.json({ ok: true, voices });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}

async function DELETE_handler() {
  removeVoiceKey();
  return NextResponse.json({ ok: true });
}

export const GET = authed("GET", GET_handler);
export const POST = authed("POST", POST_handler, { ownerOnly: true });
export const DELETE = authed("DELETE", DELETE_handler, { ownerOnly: true });
