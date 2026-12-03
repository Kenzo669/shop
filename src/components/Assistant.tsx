"use client";

import { useEffect, useRef, useState } from "react";
import { useVoiceChat, type VoicePhase } from "./voice-chat";
import { SECTOR_BY_ID, type SectorId } from "@/lib/sector-info";
import { FOUNDER_STEPS } from "./FounderStudio";
import { askAdvisor } from "./shared";
import { SKILL_INDEX } from "@/lib/skill-library-index.generated";

const FOUNDER_TITLES: Record<string, string> = Object.fromEntries([
  ...FOUNDER_STEPS.map((s) => [s.id, `🚀 Studio fondateur · ${s.title}`]),
  ...SKILL_INDEX.map((s) => [s.id, `📚 ${s.title}`]),
]);
const LIB_CATEGORIES = [...new Set(SKILL_INDEX.map((s) => s.category))];

/** Bibliothèque de méthodes : chaque méthode ouvre une conversation qui la suit pas à pas. */
function Library({ onPick }: { onPick: (id: string, title: string) => void }) {
  const [q, setQ] = useState("");
  const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const list = SKILL_INDEX.filter((s) => !q || norm(`${s.title} ${s.job} ${s.category}`).includes(norm(q)));
  return (
    <div className="space-y-3">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Chercher une méthode : pub, Google, prix, emails…"
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fuchsia-200"
      />
      {LIB_CATEGORIES.map((cat) => {
        const items = list.filter((s) => s.category === cat);
        if (!items.length) return null;
        return (
          <div key={cat}>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{cat}</div>
            <div className="space-y-1.5">
              {items.map((s) => (
                <button
                  key={s.id}
                  onClick={() => onPick(s.id, s.title)}
                  className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-fuchsia-300"
                >
                  <span className="block text-sm font-medium text-slate-800">{s.title}</span>
                  <span className="block text-xs text-slate-500">{s.job}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <p className="text-[10px] text-slate-400">Méthodes libres (licence MIT) de Corey Haines, Daniel Agrici, Zubair Trabzada et d&apos;autres, adaptées pour Équipia.</p>
    </div>
  );
}

type Msg = { role: "user" | "assistant"; content: string; tools?: string[]; error?: boolean; image?: string };
type Img = { media_type: "image/jpeg"; data: string; preview: string };

/** Réduit la photo (1280 px max, JPEG) : envoi plus rapide et moins coûteux en IA. */
async function shrink(file: File): Promise<Img> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("Image illisible"));
      i.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const preview = c.toDataURL("image/jpeg", 0.85);
    return { media_type: "image/jpeg", data: preview.split(",")[1], preview };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const UNIVERSAL_PROMPTS = [
  "Que dois-je faire en priorité pour gagner plus cette semaine ?",
  "📷 Trouve le meilleur fournisseur pour un produit (joignez une photo)",
];

/** Rendu Markdown minimal et sûr (pas de HTML injecté) : gras, listes, titres courts, liens. */
function Rich({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    out.push(
      <Tag key={out.length} className={`my-1.5 space-y-0.5 pl-5 ${list.ordered ? "list-decimal" : "list-disc"}`}>
        {list.items.map((it, i) => (
          <li key={i}>{inline(it)}</li>
        ))}
      </Tag>,
    );
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ul || ol) {
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((ul ?? ol)![1]);
      continue;
    }
    flush();
    // Bouton proposé par le conseiller : lance une étape du Studio fondateur.
    const studio = /^\[\[studio:([\w-]+)\]\]$/.exec(line.trim());
    if (studio) {
      const step = FOUNDER_STEPS.find((x) => x.id === studio[1]);
      if (step)
        out.push(
          <button
            key={out.length}
            onClick={() => askAdvisor(step.ask, step.id)}
            className="my-2 flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-3 py-2.5 text-left text-white shadow-sm transition hover:brightness-110"
          >
            <span className="text-lg">{step.emoji}</span>
            <span>
              <span className="block text-sm font-semibold">Lancer le Studio fondateur : {step.title}</span>
              <span className="block text-xs text-white/85">{step.job}</span>
            </span>
          </button>,
        );
      continue;
    }
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    if (h) out.push(<p key={out.length} className="mt-2 font-semibold">{inline(h[1])}</p>);
    else if (line.trim() === "") out.push(<div key={out.length} className="h-2" />);
    else out.push(<p key={out.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="text-sm leading-relaxed">{out}</div>;
}

function inline(s: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) parts.push(s.slice(last, m.index));
    if (m[1]) parts.push(<strong key={m.index}>{m[1]}</strong>);
    else
      parts.push(
        <a key={m.index} href={m[3]} target="_blank" rel="noreferrer noopener" className="underline decoration-slate-300 underline-offset-2">
          {m[2]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push(s.slice(last));
  return parts;
}

export default function Assistant({ sector }: { sector: SectorId }) {
  const info = SECTOR_BY_ID[sector] ?? SECTOR_BY_ID.general;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [conv, setConv] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [cost, setCost] = useState<number | null>(null);
  const [img, setImg] = useState<Img | null>(null);
  // Méthode du Studio fondateur suivie dans cette conversation (vide = conseiller normal).
  const [mode, setMode] = useState<string | null>(null);
  const [showLib, setShowLib] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => {
        if (d.conversationId) setConv(d.conversationId);
        setMsgs((d.messages ?? []).map((m: Msg) => ({ role: m.role, content: m.content })));
      })
      .catch(() => {});
  }, [open]);

  // Questions envoyées depuis les autres écrans (bouton « Demander au conseiller »).
  const sendRef = useRef<(t: string) => void>(() => {});
  useEffect(() => {
    const onAsk = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string; mode?: string }>).detail;
      const text = detail?.text;
      if (!text) return;
      setMode(detail.mode ?? null);
      // Nouvelle conversation dédiée à cette question (l'historique n'écrase pas l'envoi).
      loaded.current = true;
      setConv(null);
      setMsgs([]);
      setOpen(true);
      setTimeout(() => sendRef.current(text), 50);
    };
    window.addEventListener("equipia:ask", onAsk);
    return () => window.removeEventListener("equipia:ask", onAsk);
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);

  /** Envoie la question ; renvoie la réponse complète (lue à voix haute en conversation vocale). */
  const send = async (text: string, voice = false): Promise<string> => {
    if (text.startsWith("📷")) {
      fileInput.current?.click();
      return "";
    }
    const photo = img;
    const q = text.trim() || (photo ? "Trouve-moi le meilleur fournisseur pour ce produit." : "");
    if (!q || busy) return "";
    let full = "";
    setInput("");
    setImg(null);
    setBusy(true);
    setCost(null);
    setMsgs((m) => [...m, { role: "user", content: q, image: photo?.preview }, { role: "assistant", content: "", tools: [] }]);
    const patchLast = (f: (m: Msg) => Msg) => setMsgs((all) => [...all.slice(0, -1), f(all[all.length - 1])]);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q,
          conversationId: conv,
          image: photo ? { media_type: photo.media_type, data: photo.data } : undefined,
          mode: mode ?? undefined,
          voice: voice || undefined,
        }),
      });
      if (!r.ok || !r.body) {
        const d = await r.json().catch(() => ({}));
        patchLast((m) => ({ ...m, content: d.error ?? "Erreur", error: true }));
        return d.error ?? "Erreur";
      }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const events = buf.split("\n\n");
        buf = events.pop() ?? "";
        for (const ev of events) {
          const line = ev.replace(/^data: /, "");
          if (!line) continue;
          const e = JSON.parse(line);
          if (e.type === "text") {
            full += e.delta;
            patchLast((m) => ({ ...m, content: m.content + e.delta }));
          }
          else if (e.type === "tool") patchLast((m) => ({ ...m, tools: [...(m.tools ?? []), e.label] }));
          else if (e.type === "error") {
            full += (full ? "\n\n" : "") + e.message;
            patchLast((m) => ({ ...m, content: (m.content ? m.content + "\n\n" : "") + e.message, error: !m.content }));
          }
          else if (e.type === "done") {
            setConv(e.conversationId);
            setCost(e.cost);
          }
        }
      }
    } catch {
      patchLast((m) => ({ ...m, content: m.content || "Connexion interrompue.", error: !m.content }));
    } finally {
      setBusy(false);
    }
    return full;
  };

  sendRef.current = send;
  const voice = useVoiceChat((t) => send(t, true));
  const talking = voice.phase !== "off";

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-amber-500 py-3 pl-3 pr-5 text-sm font-semibold text-white shadow-xl shadow-fuchsia-500/30 transition hover:scale-[1.03]"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20 text-base">✦</span>
          Assistant
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(680px,calc(100vh-40px))] sm:w-[420px] sm:rounded-2xl sm:shadow-2xl sm:ring-1 sm:ring-black/10">
          <div className="flex items-center gap-3 rounded-t-2xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-amber-500 px-4 py-3 text-white">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-lg">{info.emoji}</span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="font-semibold">{info.assistant.title}</div>
              <div className="truncate text-xs text-white/80">
                {mode ? (FOUNDER_TITLES[mode] ?? mode) : "Répond à toutes vos questions · dit quoi faire et comment"}
              </div>
            </div>
            <button
              title="Nouvelle conversation"
              onClick={() => {
                setConv(null);
                setMsgs([]);
                setCost(null);
                setMode(null);
                setShowLib(false);
              }}
              className="rounded-lg px-2 py-1 text-sm hover:bg-white/15"
            >
              ＋
            </button>
            <button
              onClick={() => {
                voice.stop();
                setOpen(false);
              }}
              className="rounded-lg px-2 py-1 text-sm hover:bg-white/15" aria-label="Fermer">
              ✕
            </button>
          </div>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {msgs.length === 0 && showLib && (
              <Library
                onPick={(id, title) => {
                  setShowLib(false);
                  setMode(id);
                  setTimeout(() => sendRef.current(`Applique la méthode « ${title} » à mon entreprise : commence par me poser les questions nécessaires, une à la fois.`), 50);
                }}
              />
            )}
            {msgs.length === 0 && !showLib && (
              <div>
                <p className="text-sm text-slate-600">{info.assistant.desc}</p>
                <button
                  onClick={() => voice.start()}
                  className="mt-3 flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-sky-50 to-violet-50 px-3 py-2.5 text-left text-sm ring-1 ring-violet-200 transition hover:ring-violet-300"
                >
                  <span className="text-lg">🎙️</span>
                  <span>
                    <span className="block font-medium text-slate-800">Parler à voix haute, comme à un secrétaire</span>
                    <span className="block text-xs text-slate-500">
                      « Combien j&apos;ai facturé ce mois ? », « Qui ne m&apos;a pas encore payé ? »… Il vous répond à l&apos;oral.
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => setShowLib(true)}
                  className="mt-2 flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-violet-50 to-fuchsia-50 px-3 py-2.5 text-left text-sm ring-1 ring-fuchsia-200 transition hover:ring-fuchsia-300"
                >
                  <span className="text-lg">📚</span>
                  <span>
                    <span className="block font-medium text-slate-800">Bibliothèque de méthodes ({SKILL_INDEX.length})</span>
                    <span className="block text-xs text-slate-500">Pub, Google, ChatGPT, réseaux, prospection, prix… : une méthode d&apos;expert, pas à pas</span>
                  </span>
                </button>
                <button
                  onClick={() => askAdvisor(FOUNDER_STEPS[0].ask, FOUNDER_STEPS[0].id)}
                  className="mt-2 flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-amber-50 to-rose-50 px-3 py-2.5 text-left text-sm ring-1 ring-amber-200 transition hover:ring-amber-300"
                >
                  <span className="text-lg">🚀</span>
                  <span>
                    <span className="block font-medium text-slate-800">Tester une idée avant d&apos;y mettre de l&apos;argent</span>
                    <span className="block text-xs text-slate-500">
                      Studio fondateur : 11 experts jugent votre idée (prix, concurrents, chiffres, lancement). Commence par le conseil d&apos;administration.
                    </span>
                  </span>
                </button>
                <p className="mt-2 text-[11px] text-slate-400">
                  Posez simplement votre question : le conseiller choisit lui-même la méthode d&apos;expert adaptée.
                </p>
                <div className="mt-3 space-y-2">
                  {[...info.assistant.prompts, ...UNIVERSAL_PROMPTS].map((p) => (
                    <button
                      key={p}
                      onClick={() => send(p)}
                      className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-slate-700 shadow-sm transition hover:border-fuchsia-300 hover:shadow"
                    >
                      ✨ {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="ml-10 rounded-2xl rounded-br-md bg-slate-900 px-3.5 py-2.5 text-sm text-white">
                  {m.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.image} alt="Photo jointe" className="mb-2 max-h-40 rounded-lg" />
                  )}
                  {m.content}
                </div>
              ) : (
                <div key={i} className="mr-6">
                  {(m.tools ?? []).length > 0 && (
                    <div className="mb-1.5 flex flex-wrap gap-1">
                      {[...new Set(m.tools)].map((t) => (
                        <span key={t} className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    className={`rounded-2xl rounded-bl-md px-3.5 py-2.5 shadow-sm ring-1 ${
                      m.error ? "bg-red-50 text-red-700 ring-red-100" : "bg-white text-slate-800 ring-slate-200"
                    }`}
                  >
                    {m.content ? (
                      <Rich text={m.content} />
                    ) : (
                      <span className="inline-flex gap-1 py-1">
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${d * 0.15}s` }} />
                        ))}
                      </span>
                    )}
                  </div>
                  {m.content && !m.error && !(busy && i === msgs.length - 1) && (
                    <button
                      onClick={() => voice.readAloud(m.content)}
                      className="mt-1 text-[11px] text-slate-400 hover:text-fuchsia-600"
                      title="Lire cette réponse à voix haute"
                    >
                      🔊 Écouter
                    </button>
                  )}
                </div>
              ),
            )}
            {cost !== null && !busy && (
              <div className="text-center text-[10px] text-slate-400">Coût de cette réponse : {cost.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} $</div>
            )}
          </div>

          {img && (
            <div className="flex items-center gap-2 border-t border-slate-100 bg-white px-3 pt-2 text-xs text-slate-500">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.preview} alt="Photo à envoyer" className="h-12 w-12 rounded-md object-cover" />
              Photo prête : précisez votre besoin ou envoyez directement.
              <button className="ml-auto underline" onClick={() => setImg(null)}>
                retirer
              </button>
            </div>
          )}
          {(talking || voice.notice) && (
            <VoiceBar phase={voice.phase} notice={voice.notice} onStop={voice.stop} onClose={() => voice.setNotice(null)} />
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 border-t border-slate-100 bg-white p-3 sm:rounded-b-2xl"
          >
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setImg(await shrink(f));
                } catch {
                  /* image illisible : on ignore */
                }
              }}
            />
            <button
              type="button"
              title="Joindre une photo (produit, facture, document…)"
              onClick={() => fileInput.current?.click()}
              className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-lg hover:bg-slate-50"
            >
              📷
            </button>
            <button
              type="button"
              title={talking ? "Arrêter la conversation vocale" : "Parler au conseiller (il vous répond à voix haute)"}
              onClick={() => (talking ? voice.stop() : voice.start())}
              disabled={busy && !talking}
              className={`grid h-10 w-10 place-items-center rounded-xl border text-lg disabled:opacity-40 ${
                talking ? "animate-pulse border-fuchsia-400 bg-fuchsia-50" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              🎙️
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder={talking ? "On vous écoute…" : "Écrivez ou cliquez sur 🎙️"}
              className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fuchsia-200"
            />
            <button
              disabled={busy || (!input.trim() && !img)}
              className="h-10 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-40"
            >
              {busy ? "…" : "Envoyer"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}

const PHASES: Record<Exclude<VoicePhase, "off">, string> = {
  listening: "🎙️ Je vous écoute… parlez normalement",
  transcribing: "✍️ Je note ce que vous avez dit…",
  thinking: "💭 Je regarde vos chiffres et je réfléchis…",
  speaking: "🔊 Je vous réponds…",
};

function VoiceBar({ phase, notice, onStop, onClose }: { phase: VoicePhase; notice: string | null; onStop: () => void; onClose: () => void }) {
  if (phase === "off" && notice) {
    return (
      <div className="flex items-start gap-2 border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <span className="flex-1">{notice}</span>
        <button className="underline" onClick={onClose}>
          ok
        </button>
      </div>
    );
  }
  if (phase === "off") return null;
  return (
    <div className="flex items-center gap-2 border-t border-fuchsia-100 bg-fuchsia-50 px-3 py-2 text-xs text-fuchsia-900">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fuchsia-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-fuchsia-500" />
      </span>
      <span className="flex-1">{PHASES[phase]}</span>
      <span className="hidden text-fuchsia-700/70 sm:inline">dites « au revoir » pour finir</span>
      <button onClick={onStop} className="rounded-lg bg-white px-2 py-1 font-semibold ring-1 ring-fuchsia-200 hover:bg-fuchsia-100">
        Arrêter
      </button>
    </div>
  );
}
