import { calendarCreate, calendarList, driveUpload, googleConnected } from "./google";
import { MICROSOFT, microsoftConnected, onedriveUpload, outlookCalendarCreate, outlookCalendarList, outlookRead, outlookSearch, outlookSend } from "./microsoft";
import { mailboxConnected, mailboxInvite, mailboxRead, mailboxSearch, mailboxSend } from "./mailbox";
import { caldavConnected, caldavCreate, caldavList } from "./caldav";
import { DROPBOX, dropboxConnected, dropboxUpload } from "./dropbox";
import { sendMail, type Attachment } from "./mailer";

/**
 * Un seul point d'entrée pour les agents : la boîte mail, l'agenda et le cloud du client,
 * quel que soit le fournisseur connecté (Outlook, Gmail/iCloud en IMAP, Google, Apple, Dropbox…).
 */
type Search = { unread?: boolean; from?: string; subject?: string; since_days?: number; max?: number };

export const mailSource = () => (microsoftConnected() ? "Outlook" : mailboxConnected() ? "imap" : null);
export const calendarSource = () => (googleConnected() ? "Google Agenda" : microsoftConnected() ? "Outlook" : caldavConnected() ? "iCloud / CalDAV" : null);
export const cloudSource = () => (googleConnected() ? "Google Drive" : microsoftConnected() ? "OneDrive" : dropboxConnected() ? "Dropbox" : null);

export async function mailSearch(q: Search) {
  if (microsoftConnected()) return outlookSearch(q);
  return (await mailboxSearch(q)).map(({ uid, message_id, ...m }) => ({ id: String(uid), reply_id: message_id, ...m }));
}

export async function mailRead(id: string) {
  if (microsoftConnected()) return outlookRead(id);
  const m = await mailboxRead(Number(id));
  return m && { ...m, reply_id: m.message_id };
}

/** Envoi d'un brouillon validé par un humain. */
export async function mailSend(to: string, subject: string, body: string, replyTo?: string | null, files: Attachment[] = []) {
  if (microsoftConnected()) return outlookSend(to, subject, body, replyTo, files);
  if (mailboxConnected()) return mailboxSend(to, subject, body, replyTo, files);
  return sendMail(to, subject, body, files);
}

export function agendaList(from: string, to: string) {
  if (googleConnected()) return calendarList(from, to);
  if (microsoftConnected()) return outlookCalendarList(from, to);
  return caldavList(from, to);
}

export function agendaCreate(ev: { summary: string; start: string; end: string; description?: string; location?: string }) {
  if (googleConnected()) return calendarCreate(ev);
  if (microsoftConnected()) return outlookCalendarCreate(ev);
  if (caldavConnected()) return caldavCreate(ev);
  return mailboxInvite(ev);
}

export async function cloudSave(name: string, content: Buffer, mime: string) {
  if (googleConnected()) return { lien: (await driveUpload(name, content, mime)).webViewLink };
  if (microsoftConnected()) return onedriveUpload(name, content, mime);
  return dropboxUpload(name, content);
}

/** Services reliés par une connexion OAuth publique (routes /api/connect/[provider]). */
export const OAUTH_PROVIDERS = { microsoft: MICROSOFT, dropbox: DROPBOX };
