import { NextResponse } from "next/server";
import { getCompanyProfile, setCompanyProfile } from "@/lib/db";
import { authed } from "@/lib/auth";
import { getCountry, getDocLang, setCountry, setDocLang } from "@/lib/company";
import { isCountryId, isDocLang } from "@/lib/country";

export const dynamic = "force-dynamic";

function GET_handler() {
  return NextResponse.json({ profile: getCompanyProfile(), country: getCountry(), docLang: getDocLang() });
}

async function POST_handler(req: Request) {
  const { country, docLang } = (await req.json()) as { country?: string; docLang?: string };
  if (country !== undefined) {
    if (!isCountryId(country)) return NextResponse.json({ error: "pays invalide" }, { status: 400 });
    setCountry(country);
    setDocLang(null); // la langue des clients suit le nouveau pays
  }
  if (docLang !== undefined) {
    if (!isDocLang(docLang)) return NextResponse.json({ error: "langue invalide" }, { status: 400 });
    setDocLang(docLang);
  }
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
