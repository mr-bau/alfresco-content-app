import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { STANDARD_DOCUMENT_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';
import { createStandardWorkflow } from '../mrbau-standard-workflows';

export function createFinancialRetentionDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return {
    title: "Deckungsrücklass",
    name : "mrba:financialRetention",
    //parent : "mrba:guarantee",
    category: EMRBauDocumentCategory.FINANCIAL_RETENTION,
    folder: "09 Garantien",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauWorkflowDefinition: createStandardWorkflow(model),
    mrbauFormDefinitions : STANDARD_DOCUMENT_FORM_DEFINITION,
  };
}
