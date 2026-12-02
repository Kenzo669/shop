// Libellés des documents envoyés aux clients (factures, devis), dans leur langue.
import type { DocLang } from "./country";

export type DocLabels = {
  invoice: string;
  quote: string;
  number: string;
  date: string;
  due: string;
  validUntil: string;
  billedTo: string;
  quotedFor: string;
  item: string;
  qty: string;
  unitPrice: string;
  tax: string;
  totalNet: string;
  totalTax: string;
  totalGross: string;
  payBy: string;
  acceptQuote: string;
  noDiscount: string;
};

export const DOC_LABELS: Record<DocLang, DocLabels> = {
  fr: {
    invoice: "Facture", quote: "Devis", number: "N°", date: "Date", due: "Échéance", validUntil: "Valable jusqu'au",
    billedTo: "Facturé à", quotedFor: "Devis pour", item: "Désignation", qty: "Qté", unitPrice: "Prix unitaire HT",
    tax: "TVA", totalNet: "Total HT", totalTax: "TVA", totalGross: "Total TTC", payBy: "Paiement au plus tard le",
    acceptQuote: "Bon pour accord (date et signature) :", noDiscount: "Pas d'escompte pour paiement anticipé.",
  },
  de: {
    invoice: "Rechnung", quote: "Angebot", number: "Nr.", date: "Datum", due: "Fällig am", validUntil: "Gültig bis",
    billedTo: "Rechnung an", quotedFor: "Angebot für", item: "Beschreibung", qty: "Menge", unitPrice: "Einzelpreis netto",
    tax: "MwSt", totalNet: "Summe netto", totalTax: "MwSt", totalGross: "Gesamtbetrag brutto", payBy: "Zahlbar bis",
    acceptQuote: "Auftrag erteilt (Datum und Unterschrift):", noDiscount: "",
  },
  en: {
    invoice: "Invoice", quote: "Quote", number: "No.", date: "Date", due: "Due date", validUntil: "Valid until",
    billedTo: "Bill to", quotedFor: "Quote for", item: "Description", qty: "Qty", unitPrice: "Unit price (excl. tax)",
    tax: "Tax", totalNet: "Subtotal", totalTax: "Tax", totalGross: "Total", payBy: "Please pay by",
    acceptQuote: "Accepted (date and signature):", noDiscount: "",
  },
  es: {
    invoice: "Factura", quote: "Presupuesto", number: "N.º", date: "Fecha", due: "Vencimiento", validUntil: "Válido hasta",
    billedTo: "Facturar a", quotedFor: "Presupuesto para", item: "Concepto", qty: "Cant.", unitPrice: "Precio unitario (sin IVA)",
    tax: "IVA", totalNet: "Base imponible", totalTax: "IVA", totalGross: "Total", payBy: "Pago antes del",
    acceptQuote: "Conforme (fecha y firma):", noDiscount: "",
  },
  it: {
    invoice: "Fattura", quote: "Preventivo", number: "N.", date: "Data", due: "Scadenza", validUntil: "Valido fino al",
    billedTo: "Intestata a", quotedFor: "Preventivo per", item: "Descrizione", qty: "Q.tà", unitPrice: "Prezzo unitario (IVA esclusa)",
    tax: "IVA", totalNet: "Imponibile", totalTax: "IVA", totalGross: "Totale", payBy: "Pagamento entro il",
    acceptQuote: "Per accettazione (data e firma):", noDiscount: "",
  },
  pt: {
    invoice: "Fatura", quote: "Orçamento", number: "N.º", date: "Data", due: "Vencimento", validUntil: "Válido até",
    billedTo: "Faturado a", quotedFor: "Orçamento para", item: "Descrição", qty: "Qtd.", unitPrice: "Preço unitário (s/ IVA)",
    tax: "IVA", totalNet: "Total s/ IVA", totalTax: "IVA", totalGross: "Total", payBy: "Pagamento até",
    acceptQuote: "Aceite (data e assinatura):", noDiscount: "",
  },
  nl: {
    invoice: "Factuur", quote: "Offerte", number: "Nr.", date: "Datum", due: "Vervaldatum", validUntil: "Geldig tot",
    billedTo: "Factuur aan", quotedFor: "Offerte voor", item: "Omschrijving", qty: "Aantal", unitPrice: "Prijs per stuk (excl. btw)",
    tax: "btw", totalNet: "Subtotaal", totalTax: "btw", totalGross: "Totaal", payBy: "Te betalen vóór",
    acceptQuote: "Voor akkoord (datum en handtekening):", noDiscount: "",
  },
};

const LOCALE: Record<DocLang, string> = { fr: "fr-FR", de: "de-DE", en: "en-GB", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL" };

/** Date au format du pays si sa langue correspond, sinon au format de la langue du document. */
export function docDate(iso: string, lang: DocLang, countryLocale: string) {
  const locale = countryLocale.startsWith(lang) ? countryLocale : LOCALE[lang];
  return new Date(iso + "T12:00:00Z").toLocaleDateString(locale, { timeZone: "UTC" });
}
