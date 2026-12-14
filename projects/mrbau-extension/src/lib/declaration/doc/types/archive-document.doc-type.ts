import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';

export function createArchiveDocumentDocType(): IMRBauDocumentType {
  return {
    title: "doc",
    name : "mrba:archiveDocument",
    //parent : "cm:content",
    //mandatoryAspects : [
    //  "mrba:archiveDates",
    //  "mrba:archiveIdentifiers",
    //  "cm:versionable"
    //],
    category: EMRBauDocumentCategory.ARCHIVE_DOCUMENT,
    folder: "-",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauFormDefinitions : null,
    mrbauWorkflowDefinition: {states : null},
  };
}
