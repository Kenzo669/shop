import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { getConnection, saveConnection } from "./connections";
import { getCompanyProfile } from "./db";
import { buildIcs } from "./caldav";
import type { Attachment } from "./mailer";

/** Boîte mail reliée par IMAP/SMTP avec un mot de passe d'application (sans passer par Google Cloud). */
export type MailServer = { imapHost: string; imapPort: number; smtpHost: string; smtpPort: number };
type Secret = MailServer & { password: string };

// Réglages des fournisseurs courants, d'après le domaine de l'adresse.
// Outlook / Hotmail n'acceptent plus les mots de passe d'application en IMAP : pas dans la liste.
const PRESETS: [RegExp, MailServer][] = [
  [/^(gmail|googlemail)\.com$/, { imapHost: "imap.gmail.com", imapPort: 993, smtpHost: "smtp.gmail.com", smtpPort: 465 }],
  [/^(icloud|me|mac)\.com$/, { imapHost: "imap.mail.me.com", imapPort: 993, smtpHost: "smtp.mail.me.com", smtpPort: 587 }],
  [/^(ik\.me|infomaniak\.ch|etik\.com)$/, { imapHost: "mail.infomaniak.com", imapPort: 993, smtpHost: "mail.infomaniak.com", smtpPort: 465 }],
  [/^yahoo\.(com|fr)$/, { imapHost: "imap.mail.yahoo.com", imapPort: 993, smtpHost: "smtp.mail.yahoo.com", smtpPort: 465 }],
  [/^(orange|wanadoo)\.fr$/, { imapHost: "imap.orange.fr", imapPort: 993, smtpHost: "smtp.orange.fr", smtpPort: 465 }],
  [/^free\.fr$/, { imapHost: "imap.free.fr", imapPort: 993, smtpHost: "smtp.free.fr", smtpPort: 465 }],
  [/^(gmx\.(fr|ch|de|net|com))$/, { imapHost: "imap.gmx.net", imapPort: 993, smtpHost: "mail.gmx.net", smtpPort: 465 }],
];

export function presetFor(email: string): MailServer | null {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return PRESETS.find(([re]) => re.test(domain))?.[1] ?? null;
}

function secret(): (Secret & { email: string }) | null {
  const c = getConnection("mail");
  return c ? { ...(JSON.parse(c.accessToken) as Secret), email: c.account_email } : null;
}

export function mailboxConnected() {
  return Boolean(getConnection("mail"));
}

const transport = (s: Secret & { email: string }) =>
  nodemailer.createTransport({ host: s.smtpHost, port: s.smtpPort, secure: s.smtpPort === 465, auth: { user: s.email, pass: s.password } });

const imap = (s: Secret & { email: string }) =>
  new ImapFlow({ host: s.imapHost, port: s.imapPort, secure: true, auth: { user: s.email, pass: s.password }, logger: false });

/** Vérifie l'envoi ET la lecture avant d'enregistrer : un mauvais mot de passe est refusé tout de suite. */
export async function connectMailbox(email: string, password: string, server?: Partial<MailServer>) {
  const base = presetFor(email);
  const s = { ...base, ...Object.fromEntries(Object.entries(server ?? {}).filter(([, v]) => v)), password: password.replace(/\s+/g, ""), email } as Secret & { email: string };
  if (!s.imapHost || !s.smtpHost) throw new Error("Fournisseur inconnu : indiquez les serveurs IMAP et SMTP (réglages avancés).");
  try {
    await transport(s).verify();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Erreur la plus fréquente : le mot de passe habituel au lieu d'un mot de passe d'application.
    if (/535|Invalid login|authentication failed/i.test(msg))
      throw new Error(
        `Mot de passe refusé. Il faut un mot de passe d'application (16 lettres), pas votre mot de passe habituel${s.smtpHost.includes("gmail") ? " : créez-le sur myaccount.google.com/apppasswords" : ""}.`,
      );
    throw new Error(`Envoi refusé par ${s.smtpHost} : vérifiez l'adresse et le mot de passe d'application. (${msg})`);
  }
  const c = imap(s);
  try {
    await c.connect();
  } catch (e) {
    throw new Error(`Lecture refusée par ${s.imapHost} : l'accès IMAP est-il activé ? (${e instanceof Error ? e.message : e})`);
  } finally {
    await c.logout().catch(() => {});
  }
  const { email: _e, ...stored } = s;
  saveConnection({ provider: "mail", accountEmail: email, accessToken: JSON.stringify(stored), refreshToken: null, scopes: "imap smtp", expiresAt: 0 });
}

/** Envoie un mail validé depuis la vraie boîte du client, dans le bon fil si c'est une réponse. */
export async function mailboxSend(to: string, subject: string, text: string, inReplyTo?: string | null, attachments: Attachment[] = []) {
  const s = secret();
  if (!s) throw new Error("Aucune boîte mail connectée.");
  const headers = inReplyTo ? { inReplyTo, references: inReplyTo } : {};
  // Un nom d'expéditeur (celui de l'entreprise) au lieu d'une adresse nue : moins de chances de finir en spam.
  const name = /^Nom\s*:\s*(.+)$/m.exec(getCompanyProfile())?.[1]?.trim();
  const from = name && name !== "Mon Entreprise" ? { name, address: s.email } : s.email;
  const info = await transport(s).sendMail({ from, to, subject, text, attachments, ...headers });
  // Copie dans « Envoyés » : beaucoup de fournisseurs (hors Gmail) ne le font pas pour le SMTP.
  if (!/gmail\.com$/.test(s.smtpHost)) {
    const c = imap(s);
    try {
      await c.connect();
      const sent = (await c.list()).find((b) => b.specialUse === "\\Sent");
      if (sent) {
        const raw = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail({
          from, to, subject, text, attachments, messageId: info.messageId, ...headers,
        });
        await c.append(sent.path, raw.message as Buffer, ["\\Seen"]);
      }
    } catch {
      // la copie dans « Envoyés » est un confort : le mail est déjà parti
    } finally {
      await c.logout().catch(() => {});
    }
  }
}

/** Sans agenda relié : le rendez-vous arrive dans la boîte du client, qui l'ajoute à son agenda d'un clic (Gmail, iPhone, Outlook). */
export async function mailboxInvite(ev: { summary: string; start: string; end: string; description?: string; location?: string }) {
  const s = secret();
  if (!s) throw new Error("Aucune boîte mail connectée.");
  const { uid, ics } = buildIcs(ev, "PUBLISH");
  const quand = new Date(ev.start).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" });
  await transport(s).sendMail({
    from: { name: "Équipia", address: s.email },
    to: s.email,
    subject: `📅 ${ev.summary} — ${quand}`,
    text: `Rendez-vous à ajouter à votre agenda : ${ev.summary}\n${quand}${ev.location ? `\nLieu : ${ev.location}` : ""}${ev.description ? `\n\n${ev.description}` : ""}\n\nOuvrez la pièce jointe ou cliquez sur « Ajouter à l'agenda ».`,
    icalEvent: { method: "PUBLISH", filename: "rendez-vous.ics", content: ics },
  });
  return { id: uid, lien: undefined as string | undefined, parMail: s.email };
}

export type MailSummary = { uid: number; from: string; subject: string; date: string; unread: boolean; message_id: string | null };

/** Cherche dans la boîte de réception (critères simples, sans syntaxe à connaître). */
export async function mailboxSearch(q: { unread?: boolean; from?: string; subject?: string; since_days?: number; max?: number }) {
  const s = secret();
  if (!s) throw new Error("Aucune boîte mail connectée.");
  const c = imap(s);
  await c.connect();
  const lock = await c.getMailboxLock("INBOX");
  try {
    const crit: Record<string, unknown> = {};
    if (q.unread) crit.seen = false;
    if (q.from) crit.from = q.from;
    if (q.subject) crit.subject = q.subject;
    crit.since = new Date(Date.now() - (q.since_days ?? 7) * 86_400_000);
    const uids = ((await c.search(crit, { uid: true })) || []).slice(-(q.max ?? 15)).reverse();
    const out: MailSummary[] = [];
    if (!uids.length) return out;
    for await (const m of c.fetch(uids, { envelope: true, flags: true }, { uid: true })) {
      const f = m.envelope?.from?.[0];
      out.push({
        uid: m.uid,
        from: f ? `${f.name ?? ""} <${f.address ?? ""}>`.trim() : "",
        subject: m.envelope?.subject ?? "",
        date: m.envelope?.date ? new Date(m.envelope.date).toISOString() : "",
        unread: !m.flags?.has("\\Seen"),
        message_id: m.envelope?.messageId ?? null,
      });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  } finally {
    lock.release();
    await c.logout().catch(() => {});
  }
}

/** Lit un mail complet (texte brut, 8 000 caractères au plus) sans le marquer comme lu. */
export async function mailboxRead(uid: number) {
  const s = secret();
  if (!s) throw new Error("Aucune boîte mail connectée.");
  const c = imap(s);
  await c.connect();
  const lock = await c.getMailboxLock("INBOX");
  try {
    const m = await c.fetchOne(String(uid), { source: true }, { uid: true });
    if (!m || !m.source) return null;
    const p = await simpleParser(m.source);
    return {
      uid,
      message_id: p.messageId ?? null,
      from: p.from?.text ?? "",
      to: Array.isArray(p.to) ? p.to.map((t) => t.text).join(", ") : (p.to?.text ?? ""),
      subject: p.subject ?? "",
      date: p.date?.toISOString() ?? "",
      text: (p.text ?? "").slice(0, 8000),
    };
  } finally {
    lock.release();
    await c.logout().catch(() => {});
  }
}
