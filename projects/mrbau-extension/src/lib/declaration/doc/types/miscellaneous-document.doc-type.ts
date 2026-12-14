import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { STANDARD_DOCUMENT_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';
import { createStandardWorkflow } from '../mrbau-standard-workflows';

export function createMiscellaneousDocumentDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return {
    title: "Sonstiger Beleg",
    name : "mrba:miscellaneousDocument",
    //parent : "mrba:archiveDocument",
    //mandatoryAspects : [
    //  "mrba:companyIdentifiers",
    //  "mrba:documentIdentityDetails",
    //  "mrba:costCarrierDetails",
    //],
    category: EMRBauDocumentCategory.OTHER_BILL,
    folder: "99 Sonstige Belege",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauWorkflowDefinition: createStandardWorkflow(model),
    mrbauFormDefinitions : STANDARD_DOCUMENT_FORM_DEFINITION,
  };
}
