import { getSetting, setSetting } from "./db";
import { decrypt, encrypt } from "./crypto";

// Voix off avec ElevenLabs : chaque entreprise utilise sa propre clé (son compte, ses crédits).
const API = "https://api.elevenlabs.io/v1";
const MODEL = "eleven_multilingual_v2"; // parle français, allemand, italien, anglais, espagnol…
const FAST_MODEL = "eleven_flash_v2_5";

const key = () => {
  const v = getSetting<string | null>("elevenlabs_key", null);
  return v ? decrypt(v) : null;
};
export const voiceConfigured = () => Boolean(getSetting<string | null>("elevenlabs_key", null));

type Voice = { voice_id: string; name: string; labels?: Record<string, string> };

// Liste des voix gardée quelques minutes : en conversation, chaque réponse lue en aurait besoin.
let voiceCache: { k: string; at: number; voices: Voice[] } | null = null;

async function listVoices(k: string): Promise<Voice[]> {
  if (voiceCache && voiceCache.k === k && Date.now() - voiceCache.at < 10 * 60_000) return voiceCache.voices;
  const r = await fetch(`${API}/voices`, { headers: { "xi-api-key": k }, signal: AbortSignal.timeout(15_000) });
  if (r.status === 401) throw new Error("Clé ElevenLabs refusée : vérifiez-la dans le menu Connexions.");
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}`);
  const voices = ((await r.json()) as { voices: Voice[] }).voices;
  voiceCache = { k, at: Date.now(), voices };
  return voices;
}

/** Vérifie puis enregistre la clé (chiffrée). */
export async function saveVoiceKey(k: string) {
  const voices = await listVoices(k);
  setSetting("elevenlabs_key", encrypt(k));
  return voices.length;
}
export const removeVoiceKey = () => setSetting("elevenlabs_key", null);

/** fast : modèle rapide pour lire les réponses du conseiller en conversation (moins d'attente, moins de crédits). */
export async function textToSpeech(text: string, voiceName?: string, fast = false) {
  const k = key();
  if (!k) throw new Error("ElevenLabs n'est pas connecté : ajoutez la clé dans le menu Connexions.");
  const voices = await listVoices(k);
  if (!voices.length) throw new Error("Aucune voix dans ce compte ElevenLabs.");
  const wanted = voiceName?.trim().toLowerCase();
  const voice = (wanted && voices.find((v) => v.name.toLowerCase().includes(wanted))) || voices[0];
  const r = await fetch(`${API}/text-to-speech/${encodeURIComponent(voice.voice_id)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": k, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: fast ? FAST_MODEL : MODEL }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!r.ok) {
    const t = await r.text();
    if (r.status === 401 || r.status === 402) throw new Error("Crédits ou clé ElevenLabs insuffisants : vérifiez votre compte ElevenLabs.");
    throw new Error(`ElevenLabs ${r.status} : ${t.slice(0, 200)}`);
  }
  return { audio: Buffer.from(await r.arrayBuffer()), voice: voice.name };
}

/** Transcrit un enregistrement du micro (la langue est détectée automatiquement). */
export async function speechToText(audio: Blob) {
  const k = key();
  if (!k) throw new Error("ElevenLabs n'est pas connecté : ajoutez la clé dans le menu Connexions.");
  const form = new FormData();
  form.append("model_id", "scribe_v1");
  form.append("file", audio, "micro.webm");
  const r = await fetch(`${API}/speech-to-text`, {
    method: "POST",
    headers: { "xi-api-key": k },
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) {
    if (r.status === 401 || r.status === 402) throw new Error("Crédits ou clé ElevenLabs insuffisants : vérifiez votre compte ElevenLabs.");
    throw new Error(`ElevenLabs ${r.status} : ${(await r.text()).slice(0, 200)}`);
  }
  return (((await r.json()) as { text?: string }).text ?? "").trim();
}
