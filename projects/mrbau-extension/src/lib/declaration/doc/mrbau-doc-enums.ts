import type { ISelectFormOptions } from '../../services/mrbau-conventions.service';

export const enum EMRBauDocumentAssociations {
  DOCUMENT_REFERENCE,
  ARCHIVE_DOCUMENT_REFERENCE,
  OFFER_REFERENCE,
  ADDON_OFFER_REFERENCE,
  ORDER_REFERENCE,
  ADDON_ORDER_REFERENCE,
  FRAMEWORK_CONTRACT_REFERENCE,
  DELIVERY_NOTE_REFERENCE,
  INVOICE_REFERENCE,
  PARTIAL_INVOICE_REFERENCE,
  CONTRACT_REFERENCE,
  CANCELLED_CONTRACT_REFERENCE,
  PRICELIST_EXTERNAL_REFERENCE,
  PRICELIST_INTERNAL_REFERENCE,
}
interface IDocumentAssociations {
  category: EMRBauDocumentAssociations,
  aspectName: string,
  associationName: string,
  targetClass: string,
}
export const DocumentAssociations: Record<EMRBauDocumentAssociations, IDocumentAssociations> = {
  [EMRBauDocumentAssociations.DOCUMENT_REFERENCE]: { category: EMRBauDocumentAssociations.DOCUMENT_REFERENCE, aspectName: "mrba:documentReference", associationName: "mrba:document", targetClass: "cm:content" },
  [EMRBauDocumentAssociations.ARCHIVE_DOCUMENT_REFERENCE]: { category: EMRBauDocumentAssociations.ARCHIVE_DOCUMENT_REFERENCE, aspectName: "mrba:archiveDocumentReference", associationName: "mrba:archiveDocument", targetClass: "mrba:archiveDocument" },
  [EMRBauDocumentAssociations.OFFER_REFERENCE]: { category: EMRBauDocumentAssociations.OFFER_REFERENCE, aspectName: "mrba:offerReference", associationName: "mrba:offer", targetClass: "mrba:offer" },
  [EMRBauDocumentAssociations.ADDON_OFFER_REFERENCE]: { category: EMRBauDocumentAssociations.ADDON_OFFER_REFERENCE, aspectName: "mrba:addonOfferReference", associationName: "mrba:addonOffer", targetClass: "mrba:offer" },
  [EMRBauDocumentAssociations.ORDER_REFERENCE]: { category: EMRBauDocumentAssociations.ORDER_REFERENCE, aspectName: "mrba:orderReference", associationName: "mrba:order", targetClass: "mrba:order" },
  [EMRBauDocumentAssociations.ADDON_ORDER_REFERENCE]: { category: EMRBauDocumentAssociations.ADDON_ORDER_REFERENCE, aspectName: "mrba:addonOrderReference", associationName: "mrba:addonOrder", targetClass: "mrba:order" },
  [EMRBauDocumentAssociations.FRAMEWORK_CONTRACT_REFERENCE]: { category: EMRBauDocumentAssociations.FRAMEWORK_CONTRACT_REFERENCE, aspectName: "mrba:frameworkContractReference", associationName: "mrba:frameworkContract", targetClass: "mrba:frameworkContract" },
  [EMRBauDocumentAssociations.DELIVERY_NOTE_REFERENCE]: { category: EMRBauDocumentAssociations.DELIVERY_NOTE_REFERENCE, aspectName: "mrba:deliveryNoteReference", associationName: "mrba:deliveryNote", targetClass: "mrba:deliveryNote" },
  [EMRBauDocumentAssociations.INVOICE_REFERENCE]: { category: EMRBauDocumentAssociations.INVOICE_REFERENCE, aspectName: "mrba:invoiceReference", associationName: "mrba:invoice", targetClass: "mrba:invoice" },
  [EMRBauDocumentAssociations.PARTIAL_INVOICE_REFERENCE]: { category: EMRBauDocumentAssociations.PARTIAL_INVOICE_REFERENCE, aspectName: "mrba:partialInvoiceReference", associationName: "mrba:partialInvoice", targetClass: "mrba:invoice" },
  [EMRBauDocumentAssociations.CONTRACT_REFERENCE]: { category: EMRBauDocumentAssociations.CONTRACT_REFERENCE, aspectName: "mrba:contractDocumentReference", associationName: "mrba:contractDocument", targetClass: "mrba:contractDocument" },
  [EMRBauDocumentAssociations.CANCELLED_CONTRACT_REFERENCE]: { category: EMRBauDocumentAssociations.CANCELLED_CONTRACT_REFERENCE, aspectName: "mrba:cancelledContractReference", associationName: "mrba:cancelledContract", targetClass: "mrba:contractDocument" },
  [EMRBauDocumentAssociations.PRICELIST_EXTERNAL_REFERENCE]: { category: EMRBauDocumentAssociations.PRICELIST_EXTERNAL_REFERENCE, aspectName: "mrba:priceListExternalReference", associationName: "mrba:priceListExternal", targetClass: "mrba:priceListExternal" },
  [EMRBauDocumentAssociations.PRICELIST_INTERNAL_REFERENCE]: { category: EMRBauDocumentAssociations.PRICELIST_INTERNAL_REFERENCE, aspectName: "mrba:priceListInternalReference", associationName: "mrba:priceListInternal", targetClass: "mrba:priceListInternal" },
};

export const COPY_CHILD_NODE_TYPES : string[] = ["mrba:offer", "mrba:order", "mrba:orderNegotiationProtocol", "mrba:frameworkContract"];

export const enum EMRBauDocumentCategory {
  // BILLS
  ARCHIVE_DOCUMENT,
  OFFER, //"mrba:offer",
  ORDER, //"mrba:order",
  ORDER_NEGOTIATION_PROTOCOL, // "mrba:orderNegotiationProtocol",
  DELIVERY_NOTE,  //"mrba:deliveryNote",
  INVOICE, //"mrba:invoice",
  PAYMENT_TERMS,//"mrba:frameworkContract",
  INVOICE_REVIEW_SHEET, //mrba:invoiceReviewSheet
  OTHER_BILL, //"mrba:miscellaneousDocument",
  MONITION, // "mrba:monition"
  GUARANTEE, // "mrba:guarantee"
  LIABILITY_ESCROW, // "mrba:liabilityEscrow"
  FINANCIAL_RETENTION, // "mrba:financialRetention"
  CONTRACT_GUARANTEE, // "mrba:contractGuarantee"
  NOTE_DOCUMENT, // "mrba:noteDocument"
  PRICE_LIST_EXTERNAL, // "mrba:priceListExternal"
  PRICE_LIST_INTERNAL, // "mrba:priceListInternal"

  // CONTRACTS
  CONTRACT_DOCUMENT, //"mrba:contractDocument"
  RENT_CONTRACT, //"mrba:rentContract"
  CONTRACT_CANCELLATION_WAIVER, //"mrba:contractCancellationWaiver"
  MAINTENANCE_CONTRACT, //"mrba:maintenanceContract"
  ALL_IN_CONTRACT, //"mrba:allInContract"
  LICENSE_CONTRACT, //"mrba:licenseContract"
  FINANCING_CONTRACT, //"mrba:financingContract"
  WORK_CONTRACT, //"mrba:workContract"
  CONTRACT_CANCELLATION, //"mrba:contractCancellation"
  OTHER_CONTRACT, //"mrba:miscellaneousContractDocument"
}

export const DocumentTypeFormOptionsBase : ISelectFormOptions[] = [
  {value: 'mrba:archiveDocument', label: 'Beleg'},
]
export const DocumentTypeFormOptions : ISelectFormOptions[] = [
  {value: 'mrba:offer', label: 'Angebot'},
  {value: 'mrba:order', label: 'Auftrag'},
  {value: 'mrba:orderNegotiationProtocol', label: 'Vergabeverhandlungsprotokoll'},
  {value: 'mrba:frameworkContract', label: 'Zahlungskonditionen / Jahresauftrag'},
  {value: 'mrba:deliveryNote', label: 'Lieferschein'},
  {value: 'mrba:invoice', label: 'Rechnung'},
  {value: 'mrba:invoiceReviewSheet', label: 'Rechnungsprüfblatt'},
  {value: 'mrba:priceListExternal', label: 'Preisliste Extern'},
  {value: 'mrba:priceListInternal', label: 'Preisliste Intern'},
  {value: 'mrba:miscellaneousDocument', label: 'Sonstiger Beleg'},

  {value: 'mrba:contractDocument', label: 'Vertragsdokument'},
  {value: 'mrba:rentContract', label: 'Mietvertrag'},
  {value: 'mrba:contractCancellationWaiver', label: 'Kündigungsverzicht'},
  {value: 'mrba:maintenanceContract', label: 'Wartungsvertrag'},
  {value: 'mrba:allInContract', label: 'All-In Vertrag'},
  {value: 'mrba:licenseContract', label: 'Lizenzvertrag'},
  {value: 'mrba:financingContract', label: 'Finanzierungsvertrag'},
  {value: 'mrba:workContract', label: 'Werkvertrag'},
  {value: 'mrba:contractCancellation', label: 'Kündigung'},
  {value: 'mrba:miscellaneousContractDocument', label: 'Sonstiger Vertrag'},

  {value: 'mrba:monition', label: 'Mahnung'},
  {value: 'mrba:guarantee', label: 'Garantie'},
  {value: 'mrba:liabilityEscrow', label: 'Haftrücklass'},
  {value: 'mrba:financialRetention', label: 'Deckungsrücklass'},
  {value: 'mrba:contractGuarantee', label: 'Erfüllungsgarantie'},
  {value: 'mrba:noteDocument', label: 'Bescheid'},
];



export const enum EMRBauDocumentCategoryGroup {
  BILLS        = 0,
  CONTRACTS    = 1,
}
export interface IDocumentCategoryGroupData {
  category: EMRBauDocumentCategoryGroup,
  label: string,
  folder: string,
}
export const DocumentCategoryGroups = new Map<number, IDocumentCategoryGroupData>([
  [EMRBauDocumentCategoryGroup.BILLS, {category: EMRBauDocumentCategoryGroup.BILLS, label: "Belege", folder: "01 Belege"}],
  [EMRBauDocumentCategoryGroup.CONTRACTS, {category: EMRBauDocumentCategoryGroup.CONTRACTS, label: "Verträge", folder: "02 Verträge"}],
]);

export const enum EMRBauOfferTypes {
  ANGEBOT       = 0,
  NACHTRAGSANGEBOT = 1,
}

interface IDocumentOfferTypeData {
  category: EMRBauOfferTypes,
  label: string,
  value: string,
}
export const DocumentOfferTypes = new Map<number, IDocumentOfferTypeData>([
  [EMRBauOfferTypes.ANGEBOT, {category: EMRBauOfferTypes.ANGEBOT, label :"Angebot", value :"Angebot"}],
  [EMRBauOfferTypes.NACHTRAGSANGEBOT, {category: EMRBauOfferTypes.NACHTRAGSANGEBOT, label: "Nachtragsangebot", value:"Nachtragsangebot"}],
]);

export const enum EMRBauOrderTypes {
  AUFTRAG       = 0,
  ZUSATZAUFTRAG = 1,
}
interface IDocumentOrderTypeData {
  category: EMRBauOrderTypes,
  label: string,
  value: string,
  default?: boolean,
}
export const DocumentOrderTypes = new Map<number, IDocumentOrderTypeData>([
  [EMRBauOrderTypes.AUFTRAG, {category: EMRBauOrderTypes.AUFTRAG, label :"Auftrag", value :"Auftrag"}],
  [EMRBauOrderTypes.ZUSATZAUFTRAG, {category: EMRBauOrderTypes.ZUSATZAUFTRAG, label: "Zusatzauftrag", value:"Zusatzauftrag"}],
]);

export const enum EMRBauOrganisationPositionTypes {
  AUFTRAGGEBER = 0,
  AUFTRAGNEHMER = 1,
}
interface IOrganisationPositionTypeData {
  category: EMRBauOrganisationPositionTypes,
  label: string,
  value: string,
}
export const OrganisationPositionTypes = new Map<number, IOrganisationPositionTypeData>([
  [EMRBauOrganisationPositionTypes.AUFTRAGGEBER, {category: EMRBauOrganisationPositionTypes.AUFTRAGGEBER, label :"Auftraggeber", value :"Auftraggeber"}],
  [EMRBauOrganisationPositionTypes.AUFTRAGNEHMER, {category: EMRBauOrganisationPositionTypes.AUFTRAGNEHMER, label: "Auftragnehmer", value:"Auftragnehmer"}],
]);

export const enum EMRBauInvoiceTypes {
  EINZELRECHNUNG  = 0,
  SCHLUSSRECHNUNG = 1,
  TEILRECHNUNG = 2,
}
interface IDocumentInvoiceTypeData {
  category: EMRBauInvoiceTypes,
  label: string,
  value: string,
}
export const DocumentInvoiceTypes = new Map<number, IDocumentInvoiceTypeData>([
  [EMRBauInvoiceTypes.EINZELRECHNUNG, {category: EMRBauInvoiceTypes.EINZELRECHNUNG, label :"Einzelrechnung", value :"Einzelrechnung"}],
  [EMRBauInvoiceTypes.SCHLUSSRECHNUNG, {category: EMRBauInvoiceTypes.SCHLUSSRECHNUNG, label: "Schlussrechnung", value:"Schlussrechnung"}],
  [EMRBauInvoiceTypes.TEILRECHNUNG, {category: EMRBauInvoiceTypes.TEILRECHNUNG, label: "Teil-/Anzahlungsrechnung", value:"Teilrechnung"}],
]);

export const enum EMRBauInvoiceCategory {
  LIEFERANTENRECHNUNG = 0,
  SUBUNTERNEHMERRECHNUNG = 1,
  INTERNE_RECHNUNG = 2,
}
interface IDocumentInvoiceCategoryData {
  category: EMRBauInvoiceCategory,
  label: string,
  value: string,
}
export const DocumentInvoiceCategories = new Map<number, IDocumentInvoiceCategoryData>([
  [EMRBauInvoiceCategory.LIEFERANTENRECHNUNG, {category: EMRBauInvoiceCategory.LIEFERANTENRECHNUNG, label: "Lieferantenrechnung", value: "Lieferantenrechnung"}],
  [EMRBauInvoiceCategory.SUBUNTERNEHMERRECHNUNG, {category: EMRBauInvoiceCategory.SUBUNTERNEHMERRECHNUNG, label: "Subunternehmerrechnung", value: "Subunternehmerrechnung"}],
  [EMRBauInvoiceCategory.INTERNE_RECHNUNG, {category: EMRBauInvoiceCategory.INTERNE_RECHNUNG, label: "Interne Rechnung", value: "Interne Rechnung"}],
]);

export const enum EMRBauSigningStatusTypes {
  IN_ERSTELLUNG = 0,
  VERSENDET = 1,
  IN_PRUEFUNG = 2,
  FINAL = 3,
}
interface IMRBauSigningStatusTypeData {
  category: EMRBauSigningStatusTypes,
  label: string,
  value: string,
  default?: boolean,
}
export const MRBauSigningStatusTypes = new Map<number, IMRBauSigningStatusTypeData>([
  [EMRBauSigningStatusTypes.IN_ERSTELLUNG, {category: EMRBauSigningStatusTypes.IN_ERSTELLUNG, label :"In Erstellung", value :"In Erstellung"}],
  [EMRBauSigningStatusTypes.VERSENDET, {category: EMRBauSigningStatusTypes.VERSENDET, label: "Versendet", value:"Versendet"}],
  [EMRBauSigningStatusTypes.IN_PRUEFUNG, {category: EMRBauSigningStatusTypes.IN_PRUEFUNG, label: "In Prüfung", value:"In Prüfung"}],
  [EMRBauSigningStatusTypes.FINAL, {category: EMRBauSigningStatusTypes.FINAL, label: "Final", value:"Final"}],
]);

export const enum EMRBauVerifiedInboundInvoiceType {
  UEBERWEISUNG = 0,
  ABBUCHER = 1,
  INTERNE_RECHNUNG = 2,
  GUTSCHRIFT = 3,
}
interface IMRBauVerifiedInboundInvoiceTypeData {
  category: EMRBauVerifiedInboundInvoiceType,
  label: string,
  value: string,
}
export const MRBauVerifiedInboundInvoiceTypes = new Map<number, IMRBauVerifiedInboundInvoiceTypeData>([
  [EMRBauVerifiedInboundInvoiceType.UEBERWEISUNG, {category: EMRBauVerifiedInboundInvoiceType.UEBERWEISUNG, label :"Überweisung", value : "Überweisung"}],
  [EMRBauVerifiedInboundInvoiceType.ABBUCHER, {category: EMRBauVerifiedInboundInvoiceType.ABBUCHER, label :"Abbucher", value : "Abbucher"}],
  [EMRBauVerifiedInboundInvoiceType.INTERNE_RECHNUNG, {category: EMRBauVerifiedInboundInvoiceType.INTERNE_RECHNUNG, label :"Interne Rechnung", value : "Interne Rechnung"}],
  [EMRBauVerifiedInboundInvoiceType.GUTSCHRIFT, {category: EMRBauVerifiedInboundInvoiceType.GUTSCHRIFT, label :"Gutschrift", value : "Gutschrift"}],
]);

/**
 * True for internal invoices.
 * New invoices use mrba:invoiceCategory. Invoices created before its introduction used the value "Interne Rechnung"
 * of mrba:verifiedInboundInvoiceType - the value is kept for backwards compatibility, but can no longer be selected.
 */
export function isInternalInvoice(properties: { [key: string]: any } | null | undefined): boolean {
  return properties?.['mrba:invoiceCategory'] == DocumentInvoiceCategories.get(EMRBauInvoiceCategory.INTERNE_RECHNUNG)?.value
    || properties?.['mrba:verifiedInboundInvoiceType'] == MRBauVerifiedInboundInvoiceTypes.get(EMRBauVerifiedInboundInvoiceType.INTERNE_RECHNUNG)?.value;
}
