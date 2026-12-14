import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';

export function createInvoiceReviewSheetDocType(): IMRBauDocumentType {
  return {
    title: "Rechnungs-Prüfblatt",
    name : "mrba:invoiceReviewSheet",
    //parent : "mrba:archiveDocument",
    //mandatoryAspects : [
    //  "mrba:companyIdentifiers"
    //  "mrba:costCarrierDetails"
    //  "mrba:documentIdentityDetails"
    //  "mrba:invoiceReference"
    //],
    category: EMRBauDocumentCategory.INVOICE_REVIEW_SHEET,
    folder: "08 Rechnungsprüfblätter",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauFormDefinitions : null,
    mrbauWorkflowDefinition: {states : null},
  };
}
