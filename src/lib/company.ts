import { getSetting, setSetting } from "./db";
import { COUNTRIES, isCountryId, type CountryId, type CountryInfo } from "./country";

/** Pays de l'entreprise en cours (France par défaut pour les bureaux créés avant ce réglage). */
export function getCountry(): CountryId {
  const c = getSetting<string>("country", "FR");
  return isCountryId(c) ? c : "FR";
}

export const getCountryInfo = (): CountryInfo => COUNTRIES[getCountry()];

export function setCountry(c: CountryId) {
  setSetting("country", c);
}
