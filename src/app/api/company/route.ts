import { NextResponse } from "next/server";
import { getCompanyProfile, setCompanyProfile } from "@/lib/db";
import { authed } from "@/lib/auth";
import { getCountry, setCountry } from "@/lib/company";
import { isCountryId } from "@/lib/country";

export const dynamic = "force-dynamic";

function GET_handler() {
  return NextResponse.json({ profile: getCompanyProfile(), country: getCountry() });
}

async function POST_handler(req: Request) {
  const { country } = (await req.json()) as { country?: string };
  if (!isCountryId(country)) return NextResponse.json({ error: "pays invalide" }, { status: 400 });
  setCountry(country);
  return NextResponse.json({ ok: true });
}

async function PUT_handler(req: Request) {
  const { profile } = (await req.json()) as { profile?: string };
  if (!profile?.trim()) return NextResponse.json({ error: "profil vide" }, { status: 400 });
  setCompanyProfile(profile.trim());
  return NextResponse.json({ ok: true });
}

export const GET = authed("GET", GET_handler);
export const PUT = authed("PUT", PUT_handler);
export const POST = authed("POST", POST_handler, { ownerOnly: true });
