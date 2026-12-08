import { getConnection } from "./connections";
import { accessTokenFor, type OAuthProvider } from "./oauth";
import type { Attachment } from "./mailer";

/** Compte Microsoft (Outlook, Hotmail, Microsoft 365) : mails, agenda et OneDrive via Microsoft Graph. */
const GRAPH = "https://graph.microsoft.com/v1.0/me";

export const MICROSOFT: OAuthProvider = {
  id: "microsoft",
  name: "Microsoft",
  clientId: () => process.env.MICROSOFT_CLIENT_ID,
  authUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
  tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
  scopes: "offline_access User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Files.ReadWrite",
  extraAuth: { prompt: "select_account" },
  whoami: async (t) => {
    const me = (await fetch(GRAPH, { headers: { Authorization: `Bearer ${t}` } }).then((r) => r.json())) as { mail?: string; userPrincipalName?: string };
    const email = me.mail ?? me.userPrincipalName;
    if (!email) throw new Error("Impossible de lire l'adresse du compte Microsoft.");
    return email;
  },
};

export const microsoftConfigured = () => Boolean(process.env.MICROSOFT_CLIENT_ID);
export const microsoftConnected = () => getConnection("microsoft") !== null;

async function graph<T>(path: string, init: RequestInit = {}): Promise<T> {
  const t = await accessTokenFor(MICROSOFT);
  const r = await fetch(path.startsWith("http") ? path : GRAPH + path, {
    ...init,
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Microsoft ${r.status} : ${(await r.text()).slice(0, 300)}`);
  return (r.status === 202 || r.status === 204 ? null : await r.json()) as T;
}

type Msg = { id: string; subject: string; receivedDateTime: string; isRead: boolean; from?: { emailAddress: { name: string; address: string } }; body?: { content: string }; toRecipients?: { emailAddress: { address: string } }[] };
const who = (m: Msg) => (m.from ? `${m.from.emailAddress.name} <${m.from.emailAddress.address}>` : "");

export async function outlookSearch(q: { unread?: boolean; from?: string; subject?: string; since_days?: number; max?: number }) {
  const since = new Date(Date.now() - (q.since_days ?? 7) * 86_400_000).toISOString();
  const f = [`receivedDateTime ge ${since}`, q.unread && "isRead eq false", q.from && `from/emailAddress/address eq '${q.from.replace(/'/g, "''")}'`].filter(Boolean).join(" and ");
  const d = await graph<{ value: Msg[] }>(
    `/mailFolders/inbox/messages?${new URLSearchParams({ $filter: f, $top: String(q.max ?? 15), $orderby: "receivedDateTime desc", $select: "id,subject,receivedDateTime,isRead,from" })}`,
  );
  const rows = q.subject ? d.value.filter((m) => m.subject?.toLowerCase().includes(q.subject!.toLowerCase())) : d.value;
  return rows.map((m) => ({ id: m.id, from: who(m), subject: m.subject, date: m.receivedDateTime, unread: !m.isRead }));
}

export async function outlookRead(id: string) {
  const m = await graph<Msg>(`/messages/${encodeURIComponent(id)}?$select=id,subject,receivedDateTime,from,toRecipients,body`, { headers: { Prefer: 'outlook.body-content-type="text"' } });
  return { id: m.id, from: who(m), to: m.toRecipients?.map((t) => t.emailAddress.address).join(", "), subject: m.subject, date: m.receivedDateTime, text: (m.body?.content ?? "").slice(0, 8000) };
}

/** Envoi d'un mail validé ; une réponse reste dans le fil d'origine. */
export async function outlookSend(to: string, subject: string, text: string, replyToId?: string | null, files: Attachment[] = []) {
  const toRecipients = to.split(/[,;]/).map((a) => ({ emailAddress: { address: a.trim() } })).filter((r) => r.emailAddress.address);
  // shortcut: pièces jointes envoyées dans la requête, limite 3 Mo au total ; passer par une session d'envoi au-delà.
  const attachments = files.map((f) => ({ "@odata.type": "#microsoft.graph.fileAttachment", name: f.filename, contentType: f.contentType, contentBytes: f.content.toString("base64") }));
  if (replyToId) {
    await graph(`/messages/${encodeURIComponent(replyToId)}/reply`, { method: "POST", body: JSON.stringify({ message: { toRecipients, attachments }, comment: text }) });
    return;
  }
  await graph("/sendMail", { method: "POST", body: JSON.stringify({ message: { subject, body: { contentType: "Text", content: text }, toRecipients, attachments }, saveToSentItems: true }) });
}

type Ev = { id: string; subject: string; webLink?: string; start: { dateTime: string }; end: { dateTime: string }; location?: { displayName?: string }; attendees?: { emailAddress: { address: string } }[] };
const tz = () => process.env.TIMEZONE ?? "Europe/Paris";

export async function outlookCalendarList(from: string, to: string) {
  const d = await graph<{ value: Ev[] }>(
    `/calendarView?${new URLSearchParams({ startDateTime: new Date(from).toISOString(), endDateTime: new Date(to).toISOString(), $top: "50", $orderby: "start/dateTime" })}`,
    { headers: { Prefer: `outlook.timezone="${tz()}"` } },
  );
  return d.value.map((e) => ({ id: e.id, titre: e.subject, debut: e.start.dateTime, fin: e.end.dateTime, lieu: e.location?.displayName || undefined, participants: e.attendees?.map((a) => a.emailAddress.address) }));
}

export async function outlookCalendarCreate(ev: { summary: string; start: string; end: string; description?: string; location?: string }) {
  // Aucun participant : aucune invitation n'est envoyée à des tiers par l'IA.
  const e = await graph<Ev>("/events", {
    method: "POST",
    body: JSON.stringify({
      subject: ev.summary,
      body: { contentType: "Text", content: ev.description ?? "" },
      start: { dateTime: ev.start, timeZone: tz() },
      end: { dateTime: ev.end, timeZone: tz() },
      location: ev.location ? { displayName: ev.location } : undefined,
    }),
  });
  return { id: e.id, lien: e.webLink };
}

/** Dépose un fichier dans OneDrive, dossier « Équipia ». */
export async function onedriveUpload(name: string, content: Buffer, mimeType: string) {
  // shortcut: envoi simple limité à 4 Mo par fichier ; passer à une session d'envoi si des fichiers plus gros arrivent.
  const t = await accessTokenFor(MICROSOFT);
  const r = await fetch(`${GRAPH}/drive/root:/${encodeURIComponent("Équipia")}/${encodeURIComponent(name)}:/content`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": mimeType },
    body: new Uint8Array(content),
  });
  if (!r.ok) throw new Error(`OneDrive ${r.status} : ${(await r.text()).slice(0, 300)}`);
  const d = (await r.json()) as { webUrl?: string };
  return { lien: d.webUrl };
}
