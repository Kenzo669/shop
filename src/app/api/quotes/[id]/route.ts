import { NextResponse } from "next/server";
import { quoteToInvoice, setQuoteStatus } from "@/lib/sales";
import { authed } from "@/lib/auth";

async function POST_handler(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { action } = (await req.json()) as { action?: "accept" | "refuse" | "invoice" };
  try {
    if (action === "accept") return NextResponse.json({ message: setQuoteStatus(Number(id), "accepté") });
    if (action === "refuse") return NextResponse.json({ message: setQuoteStatus(Number(id), "refusé") });
    if (action === "invoice") return NextResponse.json(quoteToInvoice(Number(id)));
    return NextResponse.json({ error: "action inconnue" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}

export const POST = authed("POST", POST_handler);
