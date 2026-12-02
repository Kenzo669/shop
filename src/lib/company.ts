import { getSetting, setSetting } from "./db";
import { COUNTRIES, LANG_LABEL, isCountryId, isDocLang, type CountryId, type CountryInfo, type DocLang } from "./country";

/** Pays de l'entreprise en cours (France par défaut pour les bureaux créés avant ce réglage). */
export function getCountry(): CountryId {
  const c = getSetting<string>("country", "FR");
  return isCountryId(c) ? c : "FR";
}

export const getCountryInfo = (): CountryInfo => COUNTRIES[getCountry()];

export function setCountry(c: CountryId) {
  setSetting("country", c);
}

/** Langue des documents et messages envoyés aux clients (par défaut celle du pays). */
export function getDocLang(): DocLang {
  const l = getSetting<string>("doc_lang", "");
  return isDocLang(l) ? l : getCountryInfo().lang;
}

export function setDocLang(l: DocLang | null) {
  setSetting("doc_lang", l ?? "");
}

/** Consigne commune aux agents : pays, règles locales et langue des clients. */
export function countryGuidance() {
  const c = getCountryInfo();
  const lang = LANG_LABEL[getDocLang()];
  return `Pays de l'entreprise : ${c.label}. ${c.guidance} Si une consigne de métier cite des règles d'un autre pays (taux de taxe, formulaires, droit du travail), applique celles de ce pays. Langue des clients : rédige en ${lang} tout ce qui part vers l'extérieur (mails, devis, factures, relances, publications), sauf si le client écrit dans une autre langue ; tu réponds toujours à ton patron en français.`;
}
