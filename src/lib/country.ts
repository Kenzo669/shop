// Pays de l'entreprise : devise, TVA, mentions des factures, règles indicatives du travail.
// Données seulement : utilisées côté serveur (calculs, agents) et côté interface (affichage).

export type CountryId = "FR" | "CH" | "BE";
export type VatRegime = "mensuel" | "trimestriel" | "semestriel" | "franchise";

export type CountryInfo = {
  id: CountryId;
  label: string;
  flag: string;
  currency: "EUR" | "CHF";
  locale: string;
  /** Taux de TVA proposés, du plus courant au plus rare ; 0 = sans TVA. */
  vatRates: number[];
  standardRate: number;
  vatRateHelp: string;
  regimes: { id: VatRegime; label: string }[];
  defaultRegime: VatRegime;
  vatFormName: string;
  vatPortal: string;
  companyIdLabel: string;
  franchiseMention: string;
  latePaymentMention: string;
  /** Seuils indicatifs de contrôle du planning. */
  work: { dayMax: number; weekMax: number; restMin: number; source: string };
  /** Consignes données aux agents. */
  guidance: string;
};

export const COUNTRIES: Record<CountryId, CountryInfo> = {
  FR: {
    id: "FR",
    label: "France",
    flag: "🇫🇷",
    currency: "EUR",
    locale: "fr-FR",
    vatRates: [20, 10, 5.5, 2.1, 0],
    standardRate: 20,
    vatRateHelp: "20 (normal), 10, 5,5, 2,1 ou 0",
    regimes: [
      { id: "mensuel", label: "Réel normal — mensuel" },
      { id: "trimestriel", label: "Trimestriel" },
      { id: "franchise", label: "Franchise en base (pas de TVA)" },
    ],
    defaultRegime: "mensuel",
    vatFormName: "formulaire CA3",
    vatPortal: "impots.gouv.fr (espace professionnel)",
    companyIdLabel: "SIRET",
    franchiseMention: "TVA non applicable, art. 293 B du CGI.",
    latePaymentMention:
      "En cas de retard : pénalités au taux de 3 fois le taux d'intérêt légal, et indemnité forfaitaire pour frais de recouvrement de 40 € (art. L441-10 du Code de commerce).",
    work: { dayMax: 10, weekMax: 48, restMin: 11, source: "cas général du Code du travail" },
    guidance:
      "L'entreprise est en France. Montants en euros. TVA française : 20 % normal, 10 % et 5,5 % réduits, 2,1 % particulier. Déclaration de TVA sur le formulaire CA3 (impots.gouv.fr). Droit du travail français.",
  },
  CH: {
    id: "CH",
    label: "Suisse",
    flag: "🇨🇭",
    currency: "CHF",
    locale: "fr-CH",
    vatRates: [8.1, 2.6, 3.8, 0],
    standardRate: 8.1,
    vatRateHelp: "8,1 (normal), 2,6 (réduit), 3,8 (hébergement) ou 0",
    regimes: [
      { id: "trimestriel", label: "Méthode effective — trimestriel" },
      { id: "semestriel", label: "Semestriel (taux de la dette fiscale nette)" },
      { id: "franchise", label: "Non assujetti (pas de TVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "décompte TVA de l'AFC",
    vatPortal: "l'ePortal de l'Administration fédérale des contributions (AFC)",
    companyIdLabel: "IDE / N° TVA (CHE-…)",
    franchiseMention: "Entreprise non assujettie à la TVA.",
    latePaymentMention: "Paiement à 30 jours net. En cas de retard, un intérêt moratoire de 5 % l'an peut être exigé (art. 104 CO).",
    work: { dayMax: 12, weekMax: 45, restMin: 11, source: "seuils indicatifs de la loi sur le travail (LTr)" },
    guidance:
      "L'entreprise est en Suisse. Montants en francs suisses (CHF). TVA suisse : 8,1 % taux normal, 2,6 % taux réduit (denrées alimentaires, vente à l'emporter, livres…), 3,8 % hébergement ; la restauration sur place est au taux normal. Décompte de TVA auprès de l'AFC (trimestriel en méthode effective, semestriel au taux de la dette fiscale nette) ; assujettissement obligatoire à partir de 100 000 CHF de chiffre d'affaires par an. Droit du travail suisse (loi sur le travail, convention collective éventuelle). N'applique pas les règles françaises (SIREN, CA3, URSSAF).",
  },
  BE: {
    id: "BE",
    label: "Belgique",
    flag: "🇧🇪",
    currency: "EUR",
    locale: "fr-BE",
    vatRates: [21, 12, 6, 0],
    standardRate: 21,
    vatRateHelp: "21 (normal), 12, 6 ou 0",
    regimes: [
      { id: "mensuel", label: "Mensuel" },
      { id: "trimestriel", label: "Trimestriel" },
      { id: "franchise", label: "Régime de franchise (pas de TVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "déclaration périodique de TVA (grilles)",
    vatPortal: "MyMinfin / Intervat",
    companyIdLabel: "N° d'entreprise (BCE)",
    franchiseMention: "Régime particulier de franchise des petites entreprises : TVA non applicable.",
    latePaymentMention:
      "En cas de retard : intérêts de retard au taux légal et indemnité forfaitaire de 40 € (loi du 2 août 2002 concernant la lutte contre le retard de paiement).",
    work: { dayMax: 9, weekMax: 40, restMin: 11, source: "seuils indicatifs du droit du travail belge" },
    guidance:
      "L'entreprise est en Belgique. Montants en euros. TVA belge : 21 % normal, 12 % et 6 % réduits (la restauration sur place est à 12 %, hors boissons). Déclaration périodique de TVA via Intervat (grilles). Droit du travail belge. N'applique pas les règles françaises (SIREN, CA3, URSSAF).",
  },
};

export const COUNTRY_LIST = Object.values(COUNTRIES);

export const isCountryId = (c: unknown): c is CountryId => typeof c === "string" && c in COUNTRIES;

export function formatMoney(n: number, country: CountryId = "FR") {
  const c = COUNTRIES[country];
  return n.toLocaleString(c.locale, { style: "currency", currency: c.currency });
}

export const currencySymbol = (country: CountryId = "FR") => (COUNTRIES[country].currency === "CHF" ? "CHF" : "€");
