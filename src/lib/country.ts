// Pays de l'entreprise : devise, TVA, mentions des factures, règles indicatives du travail.
// Données seulement : utilisées côté serveur (calculs, agents) et côté interface (affichage).

export type CountryId = "FR" | "CH" | "BE" | "LU" | "DE" | "AT" | "ES" | "IT" | "PT" | "NL" | "GB" | "IE" | "US" | "CA";
export type DocLang = "fr" | "de" | "en" | "es" | "it" | "pt" | "nl";
export type VatRegime = "mensuel" | "trimestriel" | "semestriel" | "franchise";

export type CountryInfo = {
  id: CountryId;
  label: string;
  flag: string;
  currency: "EUR" | "CHF" | "GBP" | "USD" | "CAD";
  locale: string;
  /** Langue par défaut des documents envoyés aux clients. */
  lang: DocLang;
  /** Nom de la taxe sur les ventes (TVA, MwSt, VAT, IVA, sales tax…). */
  taxName: string;
  /** Échéance indicative de la déclaration : jour du mois, N mois après la fin de la période. */
  deadline: { monthsAfter: number; day: number | "last" } | null;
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
    lang: "fr",
    taxName: "TVA",
    deadline: null,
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
    lang: "fr",
    taxName: "TVA",
    deadline: null,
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
    lang: "fr",
    taxName: "TVA",
    deadline: { monthsAfter: 1, day: 20 },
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
  LU: {
    id: "LU", label: "Luxembourg", flag: "🇱🇺", currency: "EUR", locale: "fr-LU", lang: "fr", taxName: "TVA",
    deadline: { monthsAfter: 1, day: 15 },
    vatRates: [17, 14, 8, 3, 0], standardRate: 17, vatRateHelp: "17 (normal), 14, 8, 3 ou 0",
    regimes: [
      { id: "mensuel", label: "Mensuel" },
      { id: "trimestriel", label: "Trimestriel" },
      { id: "franchise", label: "Franchise (pas de TVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "déclaration de TVA (AED)",
    vatPortal: "eCDF (Administration de l'enregistrement, des domaines et de la TVA)",
    companyIdLabel: "N° RCS / matricule TVA (LU…)",
    franchiseMention: "Régime de franchise de TVA : TVA non applicable.",
    latePaymentMention: "En cas de retard : intérêts de retard au taux légal et indemnité forfaitaire de 40 € pour frais de recouvrement.",
    work: { dayMax: 10, weekMax: 48, restMin: 11, source: "seuils indicatifs du Code du travail luxembourgeois" },
    guidance: "L'entreprise est au Luxembourg. Montants en euros. TVA luxembourgeoise : 17 % normal, 14 %, 8 % et 3 % réduits. Déclarations via eCDF (AED). Droit du travail luxembourgeois. N'applique pas les règles françaises.",
  },
  DE: {
    id: "DE", label: "Allemagne", flag: "🇩🇪", currency: "EUR", locale: "de-DE", lang: "de", taxName: "MwSt (Umsatzsteuer)",
    deadline: { monthsAfter: 1, day: 10 },
    vatRates: [19, 7, 0], standardRate: 19, vatRateHelp: "19 (normal), 7 (réduit) ou 0",
    regimes: [
      { id: "mensuel", label: "Umsatzsteuer-Voranmeldung mensuelle" },
      { id: "trimestriel", label: "Umsatzsteuer-Voranmeldung trimestrielle" },
      { id: "franchise", label: "Kleinunternehmer (§ 19 UStG, pas de TVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "Umsatzsteuer-Voranmeldung",
    vatPortal: "ELSTER",
    companyIdLabel: "Steuernummer / USt-IdNr. (DE…)",
    franchiseMention: "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
    latePaymentMention: "Zahlbar ohne Abzug bis zum Fälligkeitsdatum. Bei Zahlungsverzug werden Verzugszinsen gemäß § 288 BGB berechnet.",
    work: { dayMax: 10, weekMax: 48, restMin: 11, source: "seuils indicatifs de l'Arbeitszeitgesetz (ArbZG)" },
    guidance: "L'entreprise est en Allemagne. Montants en euros. Umsatzsteuer : 19 % normal, 7 % réduit (alimentation, livres…). Umsatzsteuer-Voranmeldung via ELSTER, en principe le 10 du mois suivant la période. Régime Kleinunternehmer possible (§ 19 UStG). Droit du travail allemand (ArbZG, Mindestlohn). Les documents destinés aux clients sont en allemand, sauf indication contraire.",
  },
  AT: {
    id: "AT", label: "Autriche", flag: "🇦🇹", currency: "EUR", locale: "de-AT", lang: "de", taxName: "USt",
    deadline: { monthsAfter: 2, day: 15 },
    vatRates: [20, 13, 10, 0], standardRate: 20, vatRateHelp: "20 (normal), 13, 10 ou 0",
    regimes: [
      { id: "mensuel", label: "UVA mensuelle" },
      { id: "trimestriel", label: "UVA trimestrielle" },
      { id: "franchise", label: "Kleinunternehmer (pas de TVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "Umsatzsteuervoranmeldung (UVA)",
    vatPortal: "FinanzOnline",
    companyIdLabel: "UID-Nummer (ATU…)",
    franchiseMention: "Umsatzsteuerfrei aufgrund der Kleinunternehmerregelung.",
    latePaymentMention: "Zahlbar bis zum Fälligkeitsdatum. Bei Zahlungsverzug werden gesetzliche Verzugszinsen verrechnet.",
    work: { dayMax: 10, weekMax: 48, restMin: 11, source: "seuils indicatifs de l'Arbeitszeitgesetz autrichien" },
    guidance: "L'entreprise est en Autriche. Montants en euros. USt : 20 % normal, 13 % et 10 % réduits. UVA via FinanzOnline, le 15 du 2e mois suivant la période. Droit du travail autrichien. Documents clients en allemand.",
  },
  ES: {
    id: "ES", label: "Espagne", flag: "🇪🇸", currency: "EUR", locale: "es-ES", lang: "es", taxName: "IVA",
    deadline: { monthsAfter: 1, day: 20 },
    vatRates: [21, 10, 4, 0], standardRate: 21, vatRateHelp: "21 (général), 10, 4 ou 0",
    regimes: [
      { id: "trimestriel", label: "Modelo 303 trimestriel" },
      { id: "mensuel", label: "Modelo 303 mensuel (grandes entreprises, SII)" },
      { id: "franchise", label: "Exonéré d'IVA" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "modelo 303",
    vatPortal: "la sede electrónica de la Agencia Tributaria (AEAT)",
    companyIdLabel: "NIF / CIF",
    franchiseMention: "Operación exenta de IVA.",
    latePaymentMention: "En caso de impago se aplicarán los intereses de demora previstos en la Ley 3/2004 y una indemnización de 40 € por costes de cobro.",
    work: { dayMax: 9, weekMax: 40, restMin: 12, source: "seuils indicatifs de l'Estatuto de los Trabajadores" },
    guidance: "L'entreprise est en Espagne. Montants en euros. IVA : 21 % général, 10 % réduit, 4 % super-réduit. Modelo 303 trimestriel (jusqu'au 20 du mois suivant le trimestre, 30 janvier pour le 4e), cotisations d'autónomo à la Seguridad Social. Droit du travail espagnol. Documents clients en espagnol.",
  },
  IT: {
    id: "IT", label: "Italie", flag: "🇮🇹", currency: "EUR", locale: "it-IT", lang: "it", taxName: "IVA",
    deadline: { monthsAfter: 2, day: 16 },
    vatRates: [22, 10, 5, 4, 0], standardRate: 22, vatRateHelp: "22 (ordinaire), 10, 5, 4 ou 0",
    regimes: [
      { id: "trimestriel", label: "Liquidation trimestrielle" },
      { id: "mensuel", label: "Liquidation mensuelle" },
      { id: "franchise", label: "Regime forfettario (pas d'IVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "liquidazione periodica IVA (F24) et dichiarazione annuale",
    vatPortal: "l'Agenzia delle Entrate et le Sistema di Interscambio (SdI)",
    companyIdLabel: "Partita IVA / Codice fiscale",
    franchiseMention: "Operazione effettuata ai sensi dell'art. 1, commi 54-89, Legge n. 190/2014 (regime forfettario): IVA non applicata.",
    latePaymentMention: "In caso di ritardato pagamento saranno applicati gli interessi di mora ai sensi del D.Lgs. 231/2002.",
    work: { dayMax: 13, weekMax: 48, restMin: 11, source: "seuils indicatifs du D.Lgs. 66/2003" },
    guidance: "L'entreprise est en Italie. Montants en euros. IVA : 22 % ordinaire, 10 %, 5 % et 4 % réduits. La facture électronique passe obligatoirement par le Sistema di Interscambio (SdI) : les factures produites ici sont des brouillons à transmettre via SdI. Regime forfettario possible. Documents clients en italien.",
  },
  PT: {
    id: "PT", label: "Portugal", flag: "🇵🇹", currency: "EUR", locale: "pt-PT", lang: "pt", taxName: "IVA",
    deadline: { monthsAfter: 2, day: 20 },
    vatRates: [23, 13, 6, 0], standardRate: 23, vatRateHelp: "23 (normal), 13, 6 ou 0",
    regimes: [
      { id: "trimestriel", label: "Déclaration trimestrielle" },
      { id: "mensuel", label: "Déclaration mensuelle" },
      { id: "franchise", label: "Isento (art. 53.º CIVA)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "declaração periódica de IVA",
    vatPortal: "le Portal das Finanças",
    companyIdLabel: "NIF",
    franchiseMention: "IVA - regime de isenção (art. 53.º do CIVA).",
    latePaymentMention: "Em caso de atraso no pagamento são devidos juros de mora à taxa legal.",
    work: { dayMax: 10, weekMax: 48, restMin: 11, source: "seuils indicatifs du Código do Trabalho" },
    guidance: "L'entreprise est au Portugal (continent). Montants en euros. IVA : 23 % normal, 13 % intermédiaire, 6 % réduit (taux différents aux Açores et à Madère). Factures certifiées obligatoires (logiciel certifié AT) : ce qui est produit ici sert de brouillon. Documents clients en portugais.",
  },
  NL: {
    id: "NL", label: "Pays-Bas", flag: "🇳🇱", currency: "EUR", locale: "nl-NL", lang: "nl", taxName: "btw",
    deadline: { monthsAfter: 1, day: "last" },
    vatRates: [21, 9, 0], standardRate: 21, vatRateHelp: "21 (normal), 9 (réduit) ou 0",
    regimes: [
      { id: "trimestriel", label: "Aangifte trimestrielle" },
      { id: "mensuel", label: "Aangifte mensuelle" },
      { id: "franchise", label: "Kleineondernemersregeling (KOR, pas de btw)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "btw-aangifte",
    vatPortal: "Mijn Belastingdienst Zakelijk",
    companyIdLabel: "KvK-nummer / btw-id (NL…)",
    franchiseMention: "Vrijgesteld van btw op grond van de kleineondernemersregeling.",
    latePaymentMention: "Bij te late betaling is de wettelijke handelsrente verschuldigd, vermeerderd met incassokosten.",
    work: { dayMax: 12, weekMax: 60, restMin: 11, source: "seuils indicatifs de l'Arbeidstijdenwet (48 h en moyenne sur 16 semaines)" },
    guidance: "L'entreprise est aux Pays-Bas. Montants en euros. btw : 21 % normal, 9 % réduit. Aangifte trimestrielle avant la fin du mois suivant. Kleineondernemersregeling possible. Documents clients en néerlandais.",
  },
  GB: {
    id: "GB", label: "Royaume-Uni", flag: "🇬🇧", currency: "GBP", locale: "en-GB", lang: "en", taxName: "VAT",
    deadline: { monthsAfter: 1, day: 7 },
    vatRates: [20, 5, 0], standardRate: 20, vatRateHelp: "20 (standard), 5 (reduced) ou 0",
    regimes: [
      { id: "trimestriel", label: "VAT return trimestriel (Making Tax Digital)" },
      { id: "mensuel", label: "VAT return mensuel" },
      { id: "franchise", label: "Non immatriculé à la VAT" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "VAT return (boxes 1 à 9)",
    vatPortal: "HMRC via un logiciel compatible Making Tax Digital",
    companyIdLabel: "Company number / VAT number (GB…)",
    franchiseMention: "Not registered for VAT.",
    latePaymentMention: "Payment due by the date above. Late payments may incur statutory interest and compensation under the Late Payment of Commercial Debts (Interest) Act 1998.",
    work: { dayMax: 13, weekMax: 48, restMin: 11, source: "seuils indicatifs des Working Time Regulations (48 h en moyenne)" },
    guidance: "L'entreprise est au Royaume-Uni. Montants en livres sterling (GBP). VAT : 20 % standard, 5 % reduced, 0 % zero-rated ; immatriculation obligatoire au-delà du seuil HMRC. VAT return trimestriel, 1 mois et 7 jours après la fin de la période, via Making Tax Digital. Self Assessment pour les sole traders. Droit du travail britannique. Documents clients en anglais.",
  },
  IE: {
    id: "IE", label: "Irlande", flag: "🇮🇪", currency: "EUR", locale: "en-IE", lang: "en", taxName: "VAT",
    deadline: { monthsAfter: 1, day: 19 },
    vatRates: [23, 13.5, 9, 0], standardRate: 23, vatRateHelp: "23 (standard), 13,5, 9 ou 0",
    regimes: [
      { id: "mensuel", label: "VAT3 bimestriel (déclarer ici en mensuel)" },
      { id: "trimestriel", label: "Trimestriel (si autorisé)" },
      { id: "franchise", label: "Sous le seuil (pas de VAT)" },
    ],
    defaultRegime: "mensuel",
    vatFormName: "VAT3 return",
    vatPortal: "ROS (Revenue Online Service)",
    companyIdLabel: "CRO number / VAT number (IE…)",
    franchiseMention: "Not registered for VAT.",
    latePaymentMention: "Payment due by the date above. Late payment interest may be charged under the European Communities (Late Payment in Commercial Transactions) Regulations 2012.",
    work: { dayMax: 13, weekMax: 48, restMin: 11, source: "seuils indicatifs de l'Organisation of Working Time Act" },
    guidance: "L'entreprise est en Irlande. Montants en euros. VAT : 23 % standard, 13,5 % et 9 % réduits. VAT3 en général tous les 2 mois, le 19 du mois suivant (23 via ROS). Documents clients en anglais.",
  },
  US: {
    id: "US", label: "États-Unis", flag: "🇺🇸", currency: "USD", locale: "en-US", lang: "en", taxName: "sales tax",
    deadline: { monthsAfter: 1, day: 20 },
    vatRates: [0, 4, 5, 6, 7, 8, 9, 10], standardRate: 0, vatRateHelp: "taux de sales tax de l'État et de la ville (souvent 0 pour les services)",
    regimes: [
      { id: "trimestriel", label: "Sales tax trimestrielle" },
      { id: "mensuel", label: "Sales tax mensuelle" },
      { id: "franchise", label: "Pas de sales tax collectée" },
    ],
    defaultRegime: "franchise",
    vatFormName: "déclaration de sales tax de l'État",
    vatPortal: "le site du Department of Revenue de votre État",
    companyIdLabel: "EIN",
    franchiseMention: "",
    latePaymentMention: "Payment due by the date above. A late fee may apply to overdue balances as agreed.",
    work: { dayMax: 16, weekMax: 40, restMin: 8, source: "seuil fédéral des heures supplémentaires (FLSA, au-delà de 40 h payées 1,5×) ; règles d'État en plus" },
    guidance: "L'entreprise est aux États-Unis. Montants en dollars (USD). Il n'y a pas de TVA : la sales tax dépend de l'État (et de la ville), et beaucoup de services n'y sont pas soumis ; demande l'État si besoin. Impôt fédéral : estimated taxes trimestrielles (avril, juin, septembre, janvier), self-employment tax, formulaires 1099 pour les prestataires. Heures supplémentaires au-delà de 40 h/semaine (FLSA). Documents clients en anglais américain, dates au format MM/DD/YYYY.",
  },
  CA: {
    id: "CA", label: "Canada", flag: "🇨🇦", currency: "CAD", locale: "fr-CA", lang: "fr", taxName: "taxes de vente (TPS/TVQ/TVH)",
    deadline: { monthsAfter: 1, day: "last" },
    vatRates: [5, 14.975, 13, 15, 0], standardRate: 5, vatRateHelp: "5 (TPS), 14,975 (TPS+TVQ Québec), 13 ou 15 (TVH) ou 0",
    regimes: [
      { id: "trimestriel", label: "Déclaration trimestrielle" },
      { id: "mensuel", label: "Déclaration mensuelle" },
      { id: "franchise", label: "Petit fournisseur (pas de taxes)" },
    ],
    defaultRegime: "trimestriel",
    vatFormName: "déclaration de TPS/TVH (et TVQ au Québec)",
    vatPortal: "Mon dossier d'entreprise (ARC) et Mon dossier (Revenu Québec)",
    companyIdLabel: "Numéro d'entreprise (NE) / numéros de TPS et TVQ",
    franchiseMention: "Petit fournisseur : taxes de vente non perçues.",
    latePaymentMention: "Paiement exigible à la date d'échéance. Des intérêts peuvent s'appliquer aux montants en retard.",
    work: { dayMax: 12, weekMax: 40, restMin: 8, source: "seuils indicatifs des normes du travail (au Québec, heures supplémentaires au-delà de 40 h)" },
    guidance: "L'entreprise est au Canada. Montants en dollars canadiens (CAD). Taxes de vente : TPS 5 % ; au Québec TVQ 9,975 % en plus ; TVH 13 % ou 15 % dans certaines provinces. Petit fournisseur sous 30 000 $ de ventes sur 4 trimestres. Déclarations à l'ARC (et à Revenu Québec). Normes du travail de la province. Demande la province si besoin.",
  },
};

export const COUNTRY_LIST = Object.values(COUNTRIES);

export const isCountryId = (c: unknown): c is CountryId => typeof c === "string" && c in COUNTRIES;

export function formatMoney(n: number, country: CountryId = "FR") {
  const c = COUNTRIES[country];
  return n.toLocaleString(c.locale, { style: "currency", currency: c.currency });
}

const SYMBOL = { EUR: "€", CHF: "CHF", GBP: "£", USD: "$", CAD: "$ CA" } as const;
export const currencySymbol = (country: CountryId = "FR") => SYMBOL[COUNTRIES[country].currency];

export const LANG_LABEL: Record<DocLang, string> = {
  fr: "français",
  de: "allemand",
  en: "anglais",
  es: "espagnol",
  it: "italien",
  pt: "portugais",
  nl: "néerlandais",
};
export const isDocLang = (l: unknown): l is DocLang => typeof l === "string" && l in LANG_LABEL;
