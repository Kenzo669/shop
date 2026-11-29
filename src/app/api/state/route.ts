import { NextResponse } from "next/server";
import { db, type Task } from "@/lib/db";
import { aiConfigured } from "@/lib/runner";
import { smtpConfigured } from "@/lib/mailer";
import { listConnections } from "@/lib/connections";
import { listMcp } from "@/lib/mcp";
import { getSector } from "@/lib/sectors";
import { getBudget, monthSpend } from "@/lib/billing";
import { authed } from "@/lib/auth";
import { desktopMode } from "@/lib/apikey";
import { getCountry } from "@/lib/company";

export const dynamic = "force-dynamic";

function GET_handler() {
  const tasks = db.prepare("SELECT * FROM tasks ORDER BY id DESC LIMIT 100").all() as Task[];
  const working = db
    .prepare("SELECT DISTINCT agent_id FROM tasks WHERE status IN ('queued', 'running')")
    .all() as { agent_id: string }[];
  return NextResponse.json({
    tasks,
    working: working.map((w) => w.agent_id),
    aiConfigured: aiConfigured(),
    desktop: desktopMode(),
    country: getCountry(),
    shopUrl: process.env.EQUIPIA_SHOP_URL ?? "",
    smtpConfigured: smtpConfigured(),
    mcpCount: listMcp().length,
    sector: getSector(),
    monthSpend: monthSpend(),
    budget: getBudget(),
    connections: listConnections().map((c) => ({ provider: c.provider, account_email: c.account_email })),
  });
}

export const GET = authed("GET", GET_handler);
