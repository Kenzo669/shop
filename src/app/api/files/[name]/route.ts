import fs from "fs";
import path from "path";
import { filesDir } from "@/lib/db";
import { safeFileName } from "@/lib/tools";
import { authed } from "@/lib/auth";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
};

async function GET_handler(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name: raw } = await params;
  const name = safeFileName(decodeURIComponent(raw));
  const p = name && path.join(filesDir(), name);
  if (!p || !fs.existsSync(p)) return new Response("Introuvable", { status: 404 });
  const ext = path.extname(p).toLowerCase();
  let body = fs.readFileSync(p);
  // Excel n'affiche les accents d'un CSV que s'il commence par la marque UTF-8.
  if (ext === ".csv" && !(body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf)) body = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), body]);
  return new Response(body, {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      // Les fichiers HTML écrits par l'IA s'affichent sans pouvoir exécuter de script.
      "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src * data:",
    },
  });
}

export const GET = authed("GET", GET_handler);
