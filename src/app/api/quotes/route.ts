import { NextResponse } from "next/server";
import { createQuote, listQuotes } from "@/lib/sales";
import type { InvoiceLine } from "@/lib/business";
import { authed } from "@/lib/auth";
import { getCountryInfo } from "@/lib/company";

export const dynamic = "force-dynamic";

function GET_handler() {
  return NextResponse.json({ quotes: listQuotes() });
}

/** Création d'un devis depuis le formulaire (sans IA). */
async function POST_handler(req: Request) {
  const b = (await req.json()) as {
    client?: string;
    client_email?: string;
    client_address?: string;
    valid_days?: number;
    notes?: string;
    lines?: InvoiceLine[];
  };
  const lines = (b.lines ?? []).filter((l) => l.label?.trim() && l.qty > 0);
  if (!b.client?.trim() || !lines.length) {
    return NextResponse.json({ error: "client et au moins une ligne requis" }, { status: 400 });
  }
  if (lines.some((l) => !getCountryInfo().vatRates.includes(l.vat_rate) || !(l.unit_price_ht >= 0))) {
    return NextResponse.json({ error: "taux de taxe ou prix invalide" }, { status: 400 });
  }
  return NextResponse.json(
    createQuote({
      client: b.client.trim(),
      client_email: b.client_email || undefined,
      client_address: b.client_address || undefined,
      valid_days: b.valid_days || 30,
      notes: b.notes || undefined,
      lines,
    }),
  );
}

export const GET = authed("GET", GET_handler);
export const POST = authed("POST", POST_handler);
