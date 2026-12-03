"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Conversation à la voix avec le conseiller, comme avec un secrétaire :
 * on parle → transcription → réponse du conseiller → lue à voix haute → on réécoute.
 * - Micro : ElevenLabs (si l'entreprise l'a connecté), sinon la reconnaissance vocale du navigateur.
 * - Voix : ElevenLabs, sinon la voix de l'ordinateur (gratuite).
 */
export type VoicePhase = "off" | "listening" | "transcribing" | "thinking" | "speaking";

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};

const recognitionClass = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Texte de la réponse tel qu'il doit être dit (sans mise en forme, liens ni boutons). */
export function spokenText(md: string) {
  return md
    .replace(/\[\[studio:[^\]]+\]\]/g, "")
    .replace(/```[\s\S]*?```/g, "")
    .split("\n")
    .filter((l) => !/^\s*\|/.test(l))
    .join("\n")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>~]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\n{2,}/g, ".\n")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2500);
}

const lang = () => (typeof navigator !== "undefined" && navigator.language) || "fr-FR";

export function useVoiceChat(ask: (text: string) => Promise<string>) {
  const [phase, setPhaseState] = useState<VoicePhase>("off");
  const [notice, setNotice] = useState<string | null>(null);
  const [eleven, setEleven] = useState(false);
  const phaseRef = useRef<VoicePhase>("off");
  const stopCurrent = useRef<() => void>(() => {});
  const askRef = useRef(ask);
  askRef.current = ask;

  const setPhase = (p: VoicePhase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const active = () => phaseRef.current !== "off";

  useEffect(() => {
    fetch("/api/settings/elevenlabs")
      .then((r) => r.json())
      .then((d) => setEleven(Boolean(d.connected)))
      .catch(() => {});
  }, []);

  // ------------------------------------------------------------ Écoute

  /** Enregistre jusqu'à un silence après la phrase, puis transcrit avec ElevenLabs. */
  const recordWithEleven = useCallback(async (): Promise<string | null> => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((res) => (rec.onstop = () => res()));
    rec.start(250);

    let spoke = false;
    let cancelled = false;
    await new Promise<void>((done) => {
      const buf = new Uint8Array(analyser.fftSize);
      const t0 = Date.now();
      let lastVoice = Date.now();
      const timer = setInterval(() => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        const level = Math.sqrt(sum / buf.length);
        if (level > 0.035) {
          spoke = true;
          lastVoice = Date.now();
        }
        const now = Date.now();
        if ((spoke && now - lastVoice > 1400) || now - t0 > 45_000 || (!spoke && now - t0 > 9000)) finish();
      }, 100);
      const finish = () => {
        clearInterval(timer);
        done();
      };
      stopCurrent.current = () => {
        cancelled = true;
        finish();
      };
    });
    rec.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
    if (cancelled || !spoke || !active()) return null;

    setPhase("transcribing");
    const form = new FormData();
    form.append("audio", new Blob(chunks, { type: rec.mimeType || "audio/webm" }), "micro.webm");
    const r = await fetch("/api/voice/transcribe", { method: "POST", body: form });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error ?? "Transcription impossible.");
    return (d.text as string) || null;
  }, []);

  /** Reconnaissance vocale intégrée au navigateur (sans clé). */
  const recordWithBrowser = useCallback(
    (Cls: new () => Recognition) =>
      new Promise<string | null>((resolve, reject) => {
        const rec = new Cls();
        rec.lang = lang();
        rec.interimResults = false;
        rec.continuous = false;
        let text = "";
        rec.onresult = (e) => {
          text = Array.from(e.results)
            .map((r) => r[0].transcript)
            .join(" ");
        };
        rec.onerror = (e) => {
          if (e.error === "no-speech" || e.error === "aborted") return;
          reject(new Error(e.error === "not-allowed" ? "MICRO_REFUSE" : "NAVIGATEUR"));
        };
        rec.onend = () => resolve(text.trim() || null);
        stopCurrent.current = () => rec.abort();
        rec.start();
      }),
    [],
  );

  // ------------------------------------------------------------ Parole

  const speak = useCallback(
    async (md: string) => {
      const text = spokenText(md);
      if (!text) return;
      if (eleven) {
        try {
          const r = await fetch("/api/voice/speak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
          if (r.ok) {
            const url = URL.createObjectURL(await r.blob());
            const audio = new Audio(url);
            await new Promise<void>((done) => {
              audio.onended = audio.onerror = () => done();
              stopCurrent.current = () => {
                audio.pause();
                done();
              };
              audio.play().catch(() => done());
            });
            URL.revokeObjectURL(url);
            return;
          }
        } catch {
          /* on retombe sur la voix de l'ordinateur */
        }
      }
      if (!("speechSynthesis" in window)) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const l = lang();
      u.lang = l;
      const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(l.slice(0, 2).toLowerCase()));
      u.voice = voices.find((v) => /premium|enhanced|natural|google/i.test(v.name)) ?? voices[0] ?? null;
      u.rate = 1.05;
      await new Promise<void>((done) => {
        u.onend = u.onerror = () => done();
        stopCurrent.current = () => {
          synth.cancel();
          done();
        };
        synth.speak(u);
      });
    },
    [eleven],
  );

  // ------------------------------------------------------------ Boucle de conversation

  const stop = useCallback(() => {
    setPhase("off");
    stopCurrent.current();
    stopCurrent.current = () => {};
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const start = useCallback(async () => {
    setNotice(null);
    const Cls = recognitionClass();
    const canRecord = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
    if (!(eleven && canRecord) && !Cls) {
      setNotice(
        "Pour parler au conseiller, connectez ElevenLabs dans le menu Connexions (compte gratuit possible). En attendant, la dictée de votre ordinateur marche dans la zone de texte : sur Mac, appuyez deux fois sur la touche Fn (ou 🎤) ; sur Windows, Windows + H.",
      );
      return;
    }
    setPhase("listening");
    let silentRounds = 0;
    while (active()) {
      setPhase("listening");
      let heard: string | null = null;
      try {
        heard = eleven && canRecord ? await recordWithEleven() : await recordWithBrowser(Cls!);
      } catch (err) {
        const m = err instanceof Error ? err.message : String(err);
        setNotice(
          m === "MICRO_REFUSE" || /NotAllowed|Permission/i.test(m)
            ? "Le micro est bloqué : autorisez Équipia à utiliser le micro (sur Mac : Réglages Système › Confidentialité et sécurité › Micro)."
            : m === "NAVIGATEUR"
              ? "La reconnaissance vocale intégrée n'est pas disponible ici. Connectez ElevenLabs dans le menu Connexions (compte gratuit possible) pour parler au conseiller."
              : m,
        );
        break;
      }
      if (!active()) break;
      if (!heard) {
        // Personne ne parle : on raccroche après deux silences.
        if (++silentRounds >= 2) break;
        continue;
      }
      silentRounds = 0;
      setPhase("thinking");
      const answer = await askRef.current(heard);
      if (!active()) break;
      setPhase("speaking");
      await speak(answer);
      if (/\b(au revoir|merci c'est tout|c'est tout pour moi|bonne journée)\b/i.test(heard)) break;
    }
    setPhase("off");
    stopCurrent.current = () => {};
  }, [eleven, recordWithEleven, recordWithBrowser, speak]);

  useEffect(() => stop, [stop]);

  const readAloud = useCallback(
    async (md: string) => {
      stop();
      setPhase("speaking");
      await speak(md);
      if (phaseRef.current === "speaking") setPhase("off");
    },
    [speak, stop],
  );

  return { phase, notice, setNotice, start, stop, readAloud, eleven };
}
