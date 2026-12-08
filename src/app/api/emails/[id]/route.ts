import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { db, filesDir } from "@/lib/db";
import { safeFileName } from "@/lib/tools";
import { mailSend } from "@/lib/accounts";
import { authed } from "@/lib/auth";

type Email = { id: number; status: string; to_addr: string; subject: string; body: string; reply_to_gmail_id: string | null; attachments: string | null };

const MIME: Record<string, string> = { ".html": "text/html", ".csv": "text/csv", ".md": "text/markdown", ".txt": "text/plain", ".json": "application/json", ".mp3": "audio/mpeg" };

/** Valide et envoie un brouillon (action humaine), avec modifications éventuelles. */
async function POST_handler(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const email = db.prepare("SELECT * FROM emails WHERE id = ?").get(Number(id)) as Email | undefined;
  if (!email || email.status !== "draft") return NextResponse.json({ error: "brouillon introuvable" }, { status: 404 });
  const edits = (await req.json().catch(() => ({}))) as Partial<{ to: string; subject: string; body: string }>;
  const to = edits.to ?? email.to_addr;
  const subject = edits.subject ?? email.subject;
  const body = edits.body ?? email.body;
  if (!to) return NextResponse.json({ error: "destinataire manquant" }, { status: 400 });
  try {
    // Envoi depuis la vraie boîte du client (Outlook ou IMAP), dans le bon fil de discussion.
    const files = (JSON.parse(email.attachments ?? "[]") as string[]).map((n) => {
      const name = safeFileName(n);
      const p = name && path.join(filesDir(), name);
      if (!p || !fs.existsSync(p)) throw new Error(`Pièce jointe introuvable : ${n}`);
      return { filename: name!, content: fs.readFileSync(p), contentType: MIME[path.extname(p).toLowerCase()] ?? "application/octet-stream" };
    });
    await mailSend(to, subject, body, email.reply_to_gmail_id, files);
    db.prepare("UPDATE emails SET status = 'sent', to_addr = ?, subject = ?, body = ? WHERE id = ?").run(to, subject, body, email.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

async function DELETE_handler(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  db.prepare("DELETE FROM emails WHERE id = ? AND status = 'draft'").run(Number(id));
  return NextResponse.json({ ok: true });
}

export const POST = authed("POST", POST_handler);
export const DELETE = authed("DELETE", DELETE_handler);
