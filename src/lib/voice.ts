import { getSetting, setSetting } from "./db";
import { decrypt, encrypt } from "./crypto";

// Voix off avec ElevenLabs : chaque entreprise utilise sa propre clé (son compte, ses crédits).
const API = "https://api.elevenlabs.io/v1";
const MODEL = "eleven_multilingual_v2"; // parle français, allemand, italien, anglais, espagnol…

const key = () => {
  const v = getSetting<string | null>("elevenlabs_key", null);
  return v ? decrypt(v) : null;
};
export const voiceConfigured = () => Boolean(getSetting<string | null>("elevenlabs_key", null));

type Voice = { voice_id: string; name: string; labels?: Record<string, string> };

async function listVoices(k: string): Promise<Voice[]> {
  const r = await fetch(`${API}/voices`, { headers: { "xi-api-key": k }, signal: AbortSignal.timeout(15_000) });
  if (r.status === 401) throw new Error("Clé ElevenLabs refusée : vérifiez-la dans le menu Connexions.");
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}`);
  return ((await r.json()) as { voices: Voice[] }).voices;
}

/** Vérifie puis enregistre la clé (chiffrée). */
export async function saveVoiceKey(k: string) {
  const voices = await listVoices(k);
  setSetting("elevenlabs_key", encrypt(k));
  return voices.length;
}
export const removeVoiceKey = () => setSetting("elevenlabs_key", null);

export async function textToSpeech(text: string, voiceName?: string) {
  const k = key();
  if (!k) throw new Error("ElevenLabs n'est pas connecté : ajoutez la clé dans le menu Connexions.");
  const voices = await listVoices(k);
  if (!voices.length) throw new Error("Aucune voix dans ce compte ElevenLabs.");
  const wanted = voiceName?.trim().toLowerCase();
  const voice = (wanted && voices.find((v) => v.name.toLowerCase().includes(wanted))) || voices[0];
  const r = await fetch(`${API}/text-to-speech/${encodeURIComponent(voice.voice_id)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": k, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: MODEL }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!r.ok) {
    const t = await r.text();
    if (r.status === 401 || r.status === 402) throw new Error("Crédits ou clé ElevenLabs insuffisants : vérifiez votre compte ElevenLabs.");
    throw new Error(`ElevenLabs ${r.status} : ${t.slice(0, 200)}`);
  }
  return { audio: Buffer.from(await r.arrayBuffer()), voice: voice.name };
}
