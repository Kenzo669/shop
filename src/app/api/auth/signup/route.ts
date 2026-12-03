import { NextResponse } from "next/server";
import { setStage } from "@/lib/onboarding";
import { createAccount, findUserByEmail, startSession, validEmail, validatePassword } from "@/lib/auth";
import { runAsOrg, setCompanyProfile } from "@/lib/db";
import { setSector } from "@/lib/sectors";
import { SECTOR_BY_ID, type SectorId } from "@/lib/sector-info";
import { COUNTRIES, isCountryId } from "@/lib/country";
import { setCountry } from "@/lib/company";

/** Inscription : crée le compte, l'entreprise et la session. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { name?: string; email?: string; password?: string; orgName?: string; sector?: SectorId; country?: string; stage?: string };
  const name = b.name?.trim() ?? "";
  const email = b.email?.trim() ?? "";
  const orgName = b.orgName?.trim() ?? "";
  if (!name || !orgName) return NextResponse.json({ error: "Nom et entreprise requis." }, { status: 400 });
  if (!validEmail(email)) return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  const pwErr = validatePassword(b.password ?? "");
  if (pwErr) return NextResponse.json({ error: pwErr }, { status: 400 });
  if (findUserByEmail(email)) return NextResponse.json({ error: "Un compte existe déjà avec cette adresse : connectez-vous." }, { status: 409 });
  const { userId, orgId } = await createAccount({ name, email, password: b.password!, orgName });
  // Profil de départ : les agents connaissent au moins le nom de l'entreprise.
  const sector = b.sector && SECTOR_BY_ID[b.sector] ? b.sector : "general";
  const country = isCountryId(b.country) ? b.country : "FR";
  runAsOrg({ orgId, userId, role: "owner" }, () => {
    setCountry(country);
    setSector(sector);
    setStage(b.stage === "creating" ? "creating" : "existing");
    setCompanyProfile(`Nom : ${orgName}
Activité : ${SECTOR_BY_ID[sector].label} — (précisez vos produits ou services)
Ville / pays : (votre ville), ${COUNTRIES[country].label}
Identifiant d'entreprise (${COUNTRIES[country].companyIdLabel}) : (à compléter, il apparaît sur vos factures)
Clients cibles : (qui sont vos clients ?)
Ton de communication : professionnel et chaleureux
Signature des mails : ${name}, ${orgName}`);
  });
  await startSession(userId, orgId);
  return NextResponse.json({ ok: true });
}
