import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AGENT_BY_ID } from "@/lib/agents";
import { authed } from "@/lib/auth";
import { hourlyAllowed } from "@/lib/apikey";
import { autopilotStatus, setAutopilot } from "@/lib/autopilot";

export const dynamic = "force-dynamic";

function GET_handler() {
  return NextResponse.json({ recurring: db.prepare("SELECT * FROM recurring ORDER BY id").all(), autopilot: autopilotStatus() });
}

async function POST_handler(req: Request) {
  const raw = (await req.json()) as { autopilot?: boolean };
  if (typeof raw.autopilot === "boolean") {
    setAutopilot(raw.autopilot);
    return NextResponse.json({ ok: true, autopilot: autopilotStatus() });
  }
  const b = raw as unknown as {
    agent_id: string;
    instruction: string;
    frequency: "hourly" | "daily" | "weekly" | "monthly";
    weekday?: number;
    monthday?: number;
    hour: number;
  };
  if (!AGENT_BY_ID[b.agent_id] || !b.instruction?.trim() || !["hourly", "daily", "weekly", "monthly"].includes(b.frequency)) {
    return NextResponse.json({ error: "champs invalides" }, { status: 400 });
  }
  if (b.frequency === "hourly" && !(await hourlyAllowed())) {
    return NextResponse.json(
      { error: "La veille 24h/24 (toutes les heures) est incluse dans la formule Non-stop 24/7." },
      { status: 403 },
    );
  }
  const hour = Math.min(23, Math.max(0, Math.round(b.hour ?? 0)));
  db.prepare(
    "INSERT INTO recurring (agent_id, instruction, frequency, weekday, monthday, hour) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    b.agent_id,
    b.instruction.trim(),
    b.frequency,
    b.frequency === "weekly" ? Math.min(7, Math.max(1, b.weekday ?? 1)) : null,
    b.frequency === "monthly" ? Math.min(28, Math.max(1, b.monthday ?? 1)) : null,
    hour,
  );
  return NextResponse.json({ ok: true });
}

async function PATCH_handler(req: Request) {
  const { id, enabled } = (await req.json()) as { id: number; enabled: boolean };
  db.prepare("UPDATE recurring SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, id);
  return NextResponse.json({ ok: true });
}

async function DELETE_handler(req: Request) {
  const { id } = (await req.json()) as { id: number };
  db.prepare("DELETE FROM recurring WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}

export const GET = authed("GET", GET_handler);
export const POST = authed("POST", POST_handler);
export const PATCH = authed("PATCH", PATCH_handler);
export const DELETE = authed("DELETE", DELETE_handler);
