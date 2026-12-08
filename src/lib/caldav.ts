import crypto from "crypto";
import { createDAVClient } from "tsdav";
import { getConnection, saveConnection } from "./connections";

/** Agenda CalDAV (Apple iCloud, Infomaniak, Fastmail, Nextcloud…) avec un mot de passe d'application. */
const PRESETS: [RegExp, string][] = [
  [/^(icloud|me|mac)\.com$/, "https://caldav.icloud.com"],
  [/^(ik\.me|infomaniak\.ch|etik\.com)$/, "https://sync.infomaniak.com"],
  [/^fastmail\.(com|fm)$/, "https://caldav.fastmail.com"],
];

export const caldavPreset = (email: string) => PRESETS.find(([re]) => re.test(email.split("@")[1]?.toLowerCase() ?? ""))?.[1] ?? null;
export const caldavConnected = () => getConnection("caldav") !== null;

async function client(serverUrl: string, username: string, password: string) {
  const c = await createDAVClient({ serverUrl, credentials: { username, password }, authMethod: "Basic", defaultAccountType: "caldav" });
  const cals = await c.fetchCalendars();
  // Premier agenda qui accepte des rendez-vous (pas une liste de rappels).
  const cal = cals.find((k) => !k.components || k.components.includes("VEVENT"));
  if (!cal) throw new Error("Aucun agenda trouvé sur ce compte.");
  return { c, cal };
}

async function open() {
  const k = getConnection("caldav");
  if (!k) throw new Error("Aucun agenda CalDAV connecté.");
  const s = JSON.parse(k.accessToken) as { serverUrl: string; password: string };
  return client(s.serverUrl, k.account_email, s.password);
}

/** Vérifie l'accès puis enregistre (mot de passe chiffré). */
export async function connectCaldav(email: string, password: string, serverUrl?: string) {
  const url = serverUrl?.trim() || caldavPreset(email);
  if (!url) throw new Error("Fournisseur inconnu : indiquez l'adresse du serveur CalDAV.");
  const pass = password.replace(/\s+/g, "");
  try {
    await client(url, email, pass);
  } catch (e) {
    throw new Error(`Agenda refusé : vérifiez l'adresse et le mot de passe d'application. (${e instanceof Error ? e.message : e})`);
  }
  saveConnection({ provider: "caldav", accountEmail: email, accessToken: JSON.stringify({ serverUrl: url, password: pass }), refreshToken: null, scopes: "caldav", expiresAt: 0 });
}

const ical = (d: string) => d.replace(/[-:]/g, "").replace(/\.\d+/, "").slice(0, 15); // 2026-11-20T14:00:00 → 20261120T140000
const iso = (v: string) => (v.length >= 15 ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T${v.slice(9, 11)}:${v.slice(11, 13)}` : `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`) + (v.endsWith("Z") ? "Z" : "");
const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/** Lit les VEVENT d'un fichier .ics (lignes repliées comprises). */
export function parseEvents(ics: string) {
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: { titre: string; debut: string; fin: string; lieu?: string }[] = [];
  let ev: Record<string, string> | null = null;
  for (const l of lines) {
    if (l === "BEGIN:VEVENT") ev = {};
    else if (l === "END:VEVENT" && ev) {
      out.push({ titre: ev.SUMMARY ?? "(sans titre)", debut: iso(ev.DTSTART ?? ""), fin: iso(ev.DTEND ?? ev.DTSTART ?? ""), lieu: ev.LOCATION });
      ev = null;
    } else if (ev) {
      const m = /^([A-Z-]+)(?:;[^:]*)?:(.*)$/.exec(l);
      if (m && !(m[1] in ev)) ev[m[1]] = m[2].replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, "\n");
    }
  }
  return out;
}

export async function caldavList(from: string, to: string) {
  const { c, cal } = await open();
  // shortcut: les rendez-vous récurrents ne sont montrés qu'à leur première date ; développer RRULE si les clients en ont beaucoup.
  const objs = await c.fetchCalendarObjects({ calendar: cal, timeRange: { start: new Date(from).toISOString(), end: new Date(to).toISOString() } });
  return objs.flatMap((o) => parseEvents(String(o.data ?? ""))).sort((a, b) => a.debut.localeCompare(b.debut));
}

type NewEvent = { summary: string; start: string; end: string; description?: string; location?: string };

/** Fichier .ics d'un rendez-vous (heure « flottante » : affichée à l'heure locale du client, comme il l'a demandée). */
export function buildIcs(ev: NewEvent, method?: string) {
  const uid = crypto.randomUUID();
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Equipia//FR", method && `METHOD:${method}`, "BEGIN:VEVENT",
    `UID:${uid}`, `DTSTAMP:${ical(new Date().toISOString())}Z`, `DTSTART:${ical(ev.start)}`, `DTEND:${ical(ev.end)}`,
    `SUMMARY:${esc(ev.summary)}`, ev.description && `DESCRIPTION:${esc(ev.description)}`, ev.location && `LOCATION:${esc(ev.location)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
  return { uid, ics };
}

export async function caldavCreate(ev: NewEvent) {
  const { c, cal } = await open();
  const { uid, ics } = buildIcs(ev);
  const r = await c.createCalendarObject({ calendar: cal, filename: `${uid}.ics`, iCalString: ics });
  if (!r.ok) throw new Error(`Agenda : création refusée (${r.status}).`);
  return { id: uid, lien: undefined as string | undefined };
}
