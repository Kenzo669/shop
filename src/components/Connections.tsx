"use client";

import { useCallback, useEffect, useState } from "react";
import { AGENTS } from "@/lib/agents";
import { CATALOG, CATALOG_BY_ID, type CatalogEntry } from "@/lib/catalog";
import { Modal, postJson } from "./shared";

type GoogleData = {
  connections: { id: number; provider: string; account_email: string; created_at: string }[];
  available: { google: boolean; microsoft: boolean; dropbox: boolean };
};
type McpTool = { name: string; description: string; readOnly: boolean; destructive: boolean };
type McpConnection = {
  id: number;
  catalog_id: string;
  name: string;
  url: string;
  auth: "oauth" | "token" | "none";
  agents: string[];
  tools: McpTool[] | null;
  disabled_tools: string[];
  last_error: string | null;
};

const CATEGORIES = ["Création & documents"] as const;

export default function ConnectionsModal({ notice, onClose }: { notice: { ok: boolean; text: string } | null; onClose: () => void }) {
  const [google, setGoogle] = useState<GoogleData | null>(null);
  const [mcp, setMcp] = useState<McpConnection[]>([]);
  const [open, setOpen] = useState<string | null>(null); // entrée du catalogue en cours de connexion
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleMsg, setGoogleMsg] = useState<string | null>(null);
  /** Recharge les connexions ; renvoie la liste à jour. */
  const load = useCallback(async () => {
    fetch("/api/mcp").then((r) => r.json()).then((d) => setMcp(d.connections));
    const d = (await fetch("/api/connections").then((r) => r.json())) as GoogleData;
    setGoogle(d);
    return d.connections;
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const accounts = google?.connections.filter((c) => c.provider in PROVIDER_LABEL) ?? [];
  const has = (p: string) => accounts.some((c) => c.provider === p);
  const [mailOpen, setMailOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);

  /** Connexion OAuth dans le navigateur habituel (exigé par Google et Microsoft), puis on attend le retour. */
  const connectOAuth = async (provider: "google" | "microsoft" | "dropbox", name: string) => {
    setGoogleBusy(true);
    setGoogleMsg(null);
    try {
      const r = await fetch(`/api/connect/${provider}${provider === "google" ? "?mode=external" : ""}`);
      const d = await r.json();
      if (!r.ok || !d.url) throw new Error(d.error ?? "Connexion impossible");
      window.open(d.url, "_blank");
      setGoogleMsg("Terminez la connexion dans votre navigateur, puis revenez ici.");
      const before = accounts.filter((c) => c.provider === provider).length;
      for (let i = 0; i < 60; i++) {
        await new Promise((ok) => setTimeout(ok, 3000));
        if ((await load()).filter((c) => c.provider === provider).length > before) {
          setGoogleMsg(`Compte ${name} connecté ✓`);
          break;
        }
      }
    } catch (e) {
      setGoogleMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setGoogleBusy(false);
    }
  };
  const oauthButton = (provider: "google" | "microsoft" | "dropbox", name: string) => {
    const ok = Boolean(google?.available[provider]);
    return (
      <button
        disabled={!ok || googleBusy}
        title={ok ? undefined : "Disponible dans une prochaine mise à jour"}
        onClick={() => connectOAuth(provider, name)}
        className={`rounded-md px-3 py-1.5 text-sm font-semibold ${ok ? "bg-slate-800 text-white hover:bg-slate-700" : "border text-gray-400"} disabled:opacity-60`}
      >
        {!ok ? "Bientôt" : googleBusy ? "En attente…" : has(provider) ? "Ajouter" : "Connecter"}
      </button>
    );
  };

  return (
    <Modal title="Connexions" subtitle="Reliez vos outils : vos agents travaillent directement dedans." onClose={onClose} wide>
      {notice && (
        <div className={`mb-3 rounded-md p-2 text-sm ${notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</div>
      )}

      {mcp.length + accounts.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Connectés ({mcp.length + accounts.length})</h3>
          <ul className="space-y-2">
            {accounts.map((a) => {
              const l = PROVIDER_LABEL[a.provider];
              return (
                <li key={a.id} className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-sm">
                  <Logo text={l.logo} color={l.color} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{l.name}</div>
                    <div className="truncate text-xs text-gray-500">{a.account_email} · {l.agents}</div>
                  </div>
                  <button
                    className="text-xs text-red-600 hover:underline"
                    onClick={async () => {
                      if (!confirm(`Déconnecter ${a.account_email} ?`)) return;
                      await fetch(`/api/connections/${a.id}`, { method: "DELETE" });
                      load();
                    }}
                  >
                    Déconnecter
                  </button>
                </li>
              );
            })}
            {mcp.map((c) => (
              <ConnectedTool key={c.id} c={c} onChange={load} />
            ))}
          </ul>
        </section>
      )}

      <h3 className="mb-2 text-sm font-semibold">Messagerie, agenda & cloud</h3>
      <div className="mb-2">
        <Card logo="M" color="#0078d4" name="Microsoft — Outlook, Hotmail, 365" desc="Mails, agenda Outlook et OneDrive : Léa répond dans le bon fil, Nora gère vos rendez-vous, vos documents vont dans OneDrive." connected={has("microsoft")}>
          {oauthButton("microsoft", "Microsoft")}
        </Card>
      </div>
      <div className="mb-2">
        <Card
          logo="@"
          color="#0ea5e9"
          name="Ma boîte mail"
          desc="Gmail, iCloud, Infomaniak, Yahoo, Orange, Free… Léa lit vos mails et prépare les réponses ; les mails que vous validez partent de votre adresse."
          connected={has("mail")}
        >
          <button className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-700" onClick={() => setMailOpen((v) => !v)}>
            {has("mail") ? "Changer" : "Connecter"}
          </button>
        </Card>
        {mailOpen && <MailboxForm onDone={() => { setMailOpen(false); load(); }} />}
      </div>
      <div className="mb-2">
        <Card logo="A" color="#111827" name="Agenda Apple (iCloud)" desc="Nora lit et ajoute vos rendez-vous dans votre Calendrier iPhone et Mac. Marche aussi avec Infomaniak, Fastmail, Nextcloud." connected={has("caldav")}>
          <button className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-700" onClick={() => setCalOpen((v) => !v)}>
            {has("caldav") ? "Changer" : "Connecter"}
          </button>
        </Card>
        {calOpen && <CaldavForm onDone={() => { setCalOpen(false); load(); }} />}
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        <Card logo="G" color="#4285f4" name="Google Agenda et Drive" desc="Nora gère vos rendez-vous, vos documents vont dans Drive" connected={has("google")}>
          {oauthButton("google", "Google")}
        </Card>
        <Card logo="D" color="#0061ff" name="Dropbox" desc="Vos devis, factures et documents déposés dans Dropbox › Applications › Équipia" connected={has("dropbox")}>
          {oauthButton("dropbox", "Dropbox")}
        </Card>
      </div>
      {googleMsg && <p className="-mt-2 mb-4 text-xs text-slate-600">{googleMsg}</p>}

      <h3 className="mb-2 text-sm font-semibold">Voix</h3>
      <div className="mb-4">
        <VoiceCard />
      </div>

      {CATEGORIES.map((cat) => (
        <section key={cat} className="mb-4">
          <h3 className="mb-2 text-sm font-semibold">
            {cat}
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {CATALOG.filter((e) => e.category === cat).map((e) => {
              const count = mcp.filter((c) => c.catalog_id === e.id).length;
              return (
                <div key={e.id} className={open === e.id ? "sm:col-span-2" : ""}>
                  <Card logo={e.logo} color={e.color} name={e.name} desc={e.desc} connected={count > 0}>
                    <button
                      className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-700"
                      onClick={() => setOpen(open === e.id ? null : e.id)}
                    >
                      {count ? "Ajouter" : "Connecter"}
                    </button>
                  </Card>
                  {open === e.id && <ConnectForm entry={e} onDone={() => { setOpen(null); load(); }} />}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className="mb-2">
        <h3 className="mb-2 text-sm font-semibold">Autre outil</h3>
        <Card logo="+" color="#64748b" name="N'importe quel outil compatible MCP" desc="Collez l'adresse du serveur MCP fournie par l'éditeur">
          <button className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50" onClick={() => setOpen(open === "custom" ? null : "custom")}>
            Ajouter
          </button>
        </Card>
        {open === "custom" && <ConnectForm onDone={() => { setOpen(null); load(); }} />}
      </section>

      <p className="mt-4 text-xs text-gray-500">
        🔒 Les accès sont chiffrés et jamais montrés à l&apos;IA. Pour chaque outil, vous choisissez quels agents l&apos;utilisent et
        quelles actions sont permises ; les actions destructrices (supprimer, rembourser…) sont désactivées par défaut.
      </p>
    </Modal>
  );
}

function Logo({ text, color }: { text: string; color: string }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-sm font-bold ring-1 ring-gray-300" style={{ background: color, color: "#fff" }}>
      {text}
    </span>
  );
}

function MailboxForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adv, setAdv] = useState(false);
  const [srv, setSrv] = useState({ imapHost: "", imapPort: 993, smtpHost: "", smtpPort: 465 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return (
    <div className="mt-2 space-y-2 rounded-lg border bg-slate-50 p-3 text-sm">
      <input className="w-full rounded border p-2" type="email" placeholder="Votre adresse (ex. contact@monsalon.ch)" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input
        className="w-full rounded border p-2"
        type="password"
        placeholder="Mot de passe d'application (pas votre mot de passe habituel)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <MailTutorial domain={domain} />
      <button type="button" className="block text-xs text-gray-500 underline" onClick={() => setAdv((v) => !v)}>
        Réglages avancés (serveurs IMAP et SMTP)
      </button>
      {adv && (
        <div className="grid grid-cols-[1fr_5rem] gap-2">
          <input className="rounded border p-2" placeholder="Serveur IMAP (ex. imap.monhebergeur.com)" value={srv.imapHost} onChange={(e) => setSrv({ ...srv, imapHost: e.target.value })} />
          <input className="rounded border p-2" type="number" value={srv.imapPort} onChange={(e) => setSrv({ ...srv, imapPort: Number(e.target.value) })} />
          <input className="rounded border p-2" placeholder="Serveur SMTP (ex. smtp.monhebergeur.com)" value={srv.smtpHost} onChange={(e) => setSrv({ ...srv, smtpHost: e.target.value })} />
          <input className="rounded border p-2" type="number" value={srv.smtpPort} onChange={(e) => setSrv({ ...srv, smtpPort: Number(e.target.value) })} />
        </div>
      )}
      {err && <p className="text-xs text-red-600">{err}</p>}
      <button
        disabled={busy || !email || !password}
        className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const r = await fetch("/api/connect/mail", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, ...(adv ? srv : {}) }),
          });
          setBusy(false);
          if (r.ok) return onDone();
          const d = await r.json().catch(() => ({}));
          setErr(d.error ?? "Connexion impossible.");
          if (d.known === false) setAdv(true);
        }}
      >
        {busy ? "Vérification…" : "Vérifier et connecter"}
      </button>
    </div>
  );
}

function Card({
  logo,
  color,
  name,
  desc,
  connected,
  children,
}: {
  logo: string;
  color: string;
  name: string;
  desc: string;
  connected?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <Logo text={logo} color={color} />
      <div className="min-w-0 flex-1">
        <div className="font-medium">
          {name} {connected && <span className="text-xs font-normal text-emerald-700">● connecté</span>}
        </div>
        <div className="text-xs text-gray-500">{desc}</div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function AgentPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {AGENTS.map((a) => {
        const on = value.includes(a.id);
        return (
          <button
            key={a.id}
            type="button"
            onClick={() => onChange(on ? value.filter((x) => x !== a.id) : [...value, a.id])}
            className={`rounded-full px-2 py-0.5 text-xs ${on ? "text-white" : "bg-slate-100 text-gray-500"}`}
            style={on ? { background: a.color } : undefined}
            title={a.role}
          >
            {a.name}
          </button>
        );
      })}
    </div>
  );
}

function ConnectForm({ entry, onDone }: { entry?: CatalogEntry; onDone: () => void }) {
  const methods = entry?.auth ?? ["oauth", "token"];
  const [method, setMethod] = useState<"oauth" | "token">(methods[0]);
  const [url, setUrl] = useState(entry?.url ?? "");
  const [name, setName] = useState(entry?.name ?? "");
  const [token, setToken] = useState("");
  const [agents, setAgents] = useState<string[]>(entry?.agents ?? ["direction"]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const urlFromToken = entry?.urlFromToken && method === "token";

  return (
    <div className="mt-2 space-y-3 rounded-lg border bg-slate-50 p-3 text-sm">
      {!entry && (
        <input className="w-full rounded border p-2" placeholder="Nom de l'outil (ex. Pipedrive)" value={name} onChange={(e) => setName(e.target.value)} />
      )}
      {methods.length > 1 && (
        <div className="flex gap-4">
          <label className="flex items-center gap-1">
            <input type="radio" checked={method === "oauth"} onChange={() => setMethod("oauth")} /> Se connecter avec mon compte
            {methods[0] === "oauth" && <span className="text-xs text-gray-400">(recommandé)</span>}
          </label>
          <label className="flex items-center gap-1">
            <input type="radio" checked={method === "token"} onChange={() => setMethod("token")} /> Utiliser une clé d&apos;accès
          </label>
        </div>
      )}
      {!urlFromToken && (
        <label className="block text-xs text-gray-600">
          Adresse du serveur MCP
          <input className="mt-1 w-full rounded border p-2 font-mono text-xs" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </label>
      )}
      {method === "token" && (
        <label className="block text-xs text-gray-600">
          {urlFromToken ? "Votre adresse personnelle" : "Clé d'accès"}
          <input
            type="password"
            autoComplete="off"
            className="mt-1 w-full rounded border p-2 font-mono text-xs"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={urlFromToken ? "https://…" : "Collez la clé ici"}
          />
          {entry?.tokenHelp && <span className="mt-1 block text-gray-500">{entry.tokenHelp}</span>}
        </label>
      )}
      <div>
        <div className="mb-1 text-xs text-gray-600">Agents qui peuvent l&apos;utiliser</div>
        <AgentPicker value={agents} onChange={setAgents} />
      </div>
      <div className="flex items-center gap-3">
        <button
          disabled={busy || !agents.length}
          className="rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              const d = await postJson("/api/connect/mcp", { catalogId: entry?.id, name, url, method, token, agents });
              if (!d.authorizeUrl) return onDone();
              // La page de l'éditeur s'ouvre dans le navigateur habituel ; on attend le retour de la connexion.
              const count = async () => ((await fetch("/api/mcp").then((r) => r.json())) as { connections: unknown[] }).connections.length;
              const before = await count();
              window.open(d.authorizeUrl, "_blank");
              setErr(`Terminez la connexion dans votre navigateur, puis revenez ici.`);
              for (let i = 0; i < 100; i++) {
                await new Promise((ok) => setTimeout(ok, 3000));
                if ((await count()) > before) return onDone();
              }
              setErr("Connexion non terminée. Réessayez.");
              setBusy(false);
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
              setBusy(false);
            }
          }}
        >
          {busy ? "En attente…" : method === "oauth" ? `Continuer chez ${entry?.name ?? "l'éditeur"}` : "Connecter"}
        </button>
        {err && <span className={`text-xs ${busy ? "text-slate-600" : "text-red-600"}`}>{err}</span>}
      </div>
    </div>
  );
}

function ConnectedTool({ c, onChange }: { c: McpConnection; onChange: () => void }) {
  const entry = CATALOG_BY_ID[c.catalog_id];
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const patch = async (body: object) => {
    await postJson("/api/mcp", { id: c.id, ...body }, "PATCH");
    onChange();
  };
  const tools = c.tools ?? [];
  const enabled = tools.filter((t) => !c.disabled_tools.includes(t.name)).length;
  return (
    <li className={`rounded-lg border p-3 text-sm ${c.last_error ? "border-red-200 bg-red-50/40" : "border-emerald-200 bg-emerald-50/50"}`}>
      <div className="flex items-center gap-3">
        <Logo text={entry?.logo ?? "+"} color={entry?.color ?? "#64748b"} />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{c.name}</div>
          <div className="text-xs text-gray-500">
            {c.last_error ? <span className="text-red-600">⚠️ {c.last_error}</span> : c.tools ? `${enabled} action(s) autorisée(s) sur ${tools.length}` : "Actions non listées"}
          </div>
        </div>
        <button className="text-xs text-slate-600 hover:underline" onClick={() => setExpanded((v) => !v)}>
          {expanded ? "Fermer" : "Régler"}
        </button>
        <button
          className="text-xs text-red-600 hover:underline"
          onClick={async () => {
            if (!confirm(`Déconnecter ${c.name} ?`)) return;
            await postJson("/api/mcp", { id: c.id }, "DELETE");
            onChange();
          }}
        >
          Déconnecter
        </button>
      </div>
      {expanded && (
        <div className="mt-3 space-y-3 border-t pt-3">
          <div>
            <div className="mb-1 text-xs text-gray-600">Agents qui peuvent l&apos;utiliser</div>
            <AgentPicker value={c.agents} onChange={(agents) => patch({ agents })} />
          </div>
          <div>
            <div className="mb-1 flex items-center text-xs text-gray-600">
              Actions permises
              <button
                disabled={busy}
                className="ml-auto text-slate-600 hover:underline"
                onClick={async () => {
                  setBusy(true);
                  await postJson("/api/mcp", { id: c.id });
                  setBusy(false);
                  onChange();
                }}
              >
                {busy ? "Test…" : "↻ Tester et actualiser"}
              </button>
            </div>
            {!tools.length && <p className="text-xs text-gray-500">Aucune action listée. Testez la connexion pour actualiser.</p>}
            <ul className="max-h-56 space-y-1 overflow-y-auto">
              {tools.map((t) => {
                const on = !c.disabled_tools.includes(t.name);
                return (
                  <li key={t.name}>
                    <label className="flex cursor-pointer items-start gap-2 rounded px-1 py-0.5 hover:bg-white">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={on}
                        onChange={() =>
                          patch({ disabled_tools: on ? [...c.disabled_tools, t.name] : c.disabled_tools.filter((x) => x !== t.name) })
                        }
                      />
                      <span className="min-w-0">
                        <span className="font-mono text-xs">{t.name}</span>{" "}
                        {t.readOnly ? (
                          <span className="rounded bg-sky-100 px-1 text-[10px] text-sky-800">lecture</span>
                        ) : t.destructive ? (
                          <span className="rounded bg-red-100 px-1 text-[10px] text-red-700">destructive</span>
                        ) : (
                          <span className="rounded bg-amber-100 px-1 text-[10px] text-amber-800">modifie</span>
                        )}
                        {t.description && <span className="block truncate text-xs text-gray-500">{t.description}</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </li>
  );
}

/** ElevenLabs : voix off pour vidéos, reels, publicités et répondeur. Clé du compte ElevenLabs de l'entreprise. */
function VoiceCard() {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    fetch("/api/settings/elevenlabs").then((r) => r.json()).then((d) => setConnected(d.connected));
  }, []);
  useEffect(load, [load]);
  return (
    <div>
      <Card
        logo="11"
        color="#000000"
        name="ElevenLabs"
        desc="Voix off réalistes pour vos vidéos, reels, publicités et message de répondeur"
        connected={Boolean(connected)}
      >
        {connected ? (
          <button
            className="text-xs text-red-600 hover:underline"
            onClick={async () => {
              if (!confirm("Déconnecter ElevenLabs ?")) return;
              await fetch("/api/settings/elevenlabs", { method: "DELETE" });
              load();
            }}
          >
            Déconnecter
          </button>
        ) : (
          <button className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-700" onClick={() => setOpen(!open)}>
            Connecter
          </button>
        )}
      </Card>
      {open && !connected && (
        <div className="mt-2 space-y-2 rounded-lg border bg-slate-50 p-3 text-sm">
          <p className="text-xs text-gray-600">
            Sur elevenlabs.io, ouvrez votre profil → <b>API Keys</b> → <b>Create API key</b>, puis collez la clé ici. Les voix off utilisent les
            crédits de votre compte ElevenLabs (une offre gratuite existe).
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Clé ElevenLabs"
              className="min-w-0 flex-1 rounded-md border p-2"
              autoComplete="off"
            />
            <button
              disabled={busy || !key.trim()}
              className="rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                setErr(null);
                try {
                  await postJson("/api/settings/elevenlabs", { key });
                  setKey("");
                  setOpen(false);
                  load();
                } catch (e) {
                  setErr(e instanceof Error ? e.message : String(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Vérification…" : "Connecter"}
            </button>
          </div>
          {err && <p className="text-xs text-red-600">{err}</p>}
        </div>
      )}
    </div>
  );
}

const PROVIDER_LABEL: Record<string, { name: string; logo: string; color: string; agents: string }> = {
  microsoft: { name: "Microsoft — mails, agenda et OneDrive", logo: "M", color: "#0078d4", agents: "Léa, Nora, Marc, Sami" },
  mail: { name: "Boîte mail — lecture et envoi", logo: "@", color: "#0ea5e9", agents: "Léa, Marc, Sami" },
  caldav: { name: "Agenda Apple / CalDAV", logo: "A", color: "#111827", agents: "Nora" },
  google: { name: "Google — Agenda et Drive", logo: "G", color: "#4285f4", agents: "Nora, Léa" },
  dropbox: { name: "Dropbox — dépôt de documents", logo: "D", color: "#0061ff", agents: "tous" },
};

function CaldavForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [serverUrl, setServerUrl] = useState("");
  const [adv, setAdv] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="mt-2 space-y-2 rounded-lg border bg-slate-50 p-3 text-sm">
      <input className="w-full rounded border p-2" type="email" placeholder="Identifiant Apple (ex. prenom@icloud.com)" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="w-full rounded border p-2" type="password" placeholder="Mot de passe d'application" value={password} onChange={(e) => setPassword(e.target.value)} />
      <p className="text-xs text-gray-600">
        Apple : sur{" "}
        <a className="underline" href="https://account.apple.com" target="_blank" rel="noreferrer">
          account.apple.com
        </a>{" "}
        → Connexion et sécurité → Mots de passe pour applications → créez « Équipia » et collez le code ici.
      </p>
      <button type="button" className="block text-xs text-gray-500 underline" onClick={() => setAdv((v) => !v)}>
        Autre fournisseur (adresse du serveur CalDAV)
      </button>
      {adv && <input className="block w-full rounded border p-2" placeholder="https://… (adresse CalDAV donnée par votre fournisseur)" value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} />}
      {err && <p className="text-xs text-red-600">{err}</p>}
      <button
        disabled={busy || !email || !password}
        className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const r = await fetch("/api/connect/caldav", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, serverUrl: adv ? serverUrl : undefined }) });
          setBusy(false);
          if (r.ok) return onDone();
          const d = await r.json().catch(() => ({}));
          setErr(d.error ?? "Connexion impossible.");
          if (d.known === false) setAdv(true);
        }}
      >
        {busy ? "Vérification…" : "Vérifier et connecter"}
      </button>
    </div>
  );
}

/** Tuto pas à pas, avec les liens directs, selon l'adresse tapée par le client. */
const TUTOS: [RegExp, { name: string; steps: [string, string?][] }][] = [
  [/^(gmail|googlemail)\.com$/, { name: "Gmail", steps: [
    ["Activez la validation en deux étapes (si ce n'est pas déjà fait)", "https://myaccount.google.com/signinoptions/twosv"],
    ["Créez un mot de passe d'application : nom « Equipia », puis Créer", "https://myaccount.google.com/apppasswords"],
    ["Copiez les 16 lettres de la case jaune et collez-les ci-dessus"],
  ] }],
  [/^(icloud|me|mac)\.com$/, { name: "iCloud", steps: [
    ["Ouvrez « Connexion et sécurité » de votre compte Apple", "https://account.apple.com/account/manage/section/security"],
    ["Mots de passe pour applications → + → nom « Equipia »"],
    ["Copiez le code (xxxx-xxxx-xxxx-xxxx) et collez-le ci-dessus"],
  ] }],
  [/^(yahoo|ymail)\./, { name: "Yahoo", steps: [
    ["Ouvrez la page des mots de passe d'application", "https://login.yahoo.com/myaccount/security/app-password"],
    ["Nom « Equipia », puis Générer"],
    ["Copiez le code et collez-le ci-dessus"],
  ] }],
  [/^(outlook|hotmail|live|msn)\./, { name: "Outlook", steps: [["Outlook et Hotmail n'acceptent pas cette méthode : utilisez la carte « Microsoft » ci-dessus."]] }],
];

function MailTutorial({ domain }: { domain: string }) {
  if (!domain.includes(".")) return <p className="text-xs text-gray-500">Tapez votre adresse : le tuto pour votre messagerie s&apos;affiche ici.</p>;
  const t = TUTOS.find(([re]) => re.test(domain))?.[1] ?? {
    name: "votre messagerie",
    steps: [["Infomaniak, OVH, Orange, Free, adresse pro : le mot de passe habituel de la boîte marche en général. S'il est refusé, cherchez « mot de passe d'application » dans les réglages de sécurité de votre compte."]] as [string, string?][],
  };
  return (
    <div className="rounded-md border border-sky-200 bg-sky-50 p-2 text-xs text-slate-700">
      <div className="mb-1 font-semibold">Tuto {t.name} (1 minute)</div>
      <ol className="list-decimal space-y-1 pl-4">
        {t.steps.map(([txt, url]) => (
          <li key={txt}>
            {txt}
            {url && (
              <>
                {" "}
                <a className="font-semibold text-sky-700 underline" href={url} target="_blank" rel="noreferrer">
                  Ouvrir →
                </a>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
