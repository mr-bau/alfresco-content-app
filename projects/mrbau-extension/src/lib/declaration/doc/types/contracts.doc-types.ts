import { EMRBauDuplicateResolveResult } from '../../../form/mrbau-formly-duplicated-document.component';
import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { IMRBauTaskStatusAndUser } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { CONTRACT_DEFAULT_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType, IMRBauWorkflowState, MRBauWorkflowStateCallbackData } from '../mrbau-doc-interfaces';

export function createContractDefaultWorkflowDefinition(model: MrbauArchiveModel): {states: IMRBauWorkflowState[] | null} {
  return {
    states : [
      {state : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1}))},
      {state : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2,
        onEnterAction : (data) => model.mrbauWorkflowService.cloneMetadataFromLinkedDocuments(data as MRBauWorkflowStateCallbackData),
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.performDuplicateCheck(data as MRBauWorkflowStateCallbackData)
          .then( (duplicatedData) =>
          {
            resolve( duplicatedData ? {state:EMRBauTaskStatus.STATUS_DUPLICATE} : {state:EMRBauTaskStatus.STATUS_ALL_SET});
          })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1})),
      },
      {state : EMRBauTaskStatus.STATUS_DUPLICATE,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.resolveDuplicateIssue(data as MRBauWorkflowStateCallbackData)
          .then( (result) =>
          {
            let newState = EMRBauTaskStatus.STATUS_DUPLICATE;
            result;
            switch (result)
            {
              case EMRBauDuplicateResolveResult.IGNORE: newState = EMRBauTaskStatus.STATUS_ALL_SET; break;
              case EMRBauDuplicateResolveResult.DELETE_SUCCESS: newState = EMRBauTaskStatus.STATUS_FINISHED;break
              case EMRBauDuplicateResolveResult.DELETE_CANCEL: newState = EMRBauTaskStatus.STATUS_DUPLICATE;break;
              case EMRBauDuplicateResolveResult.NEW_VERSION: newState = EMRBauTaskStatus.STATUS_ALL_SET;break;
            }
            resolve({state:newState});
          })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2})),
      },
      {state : EMRBauTaskStatus.STATUS_ALL_SET,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FINISHED})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2}))},
      {state : EMRBauTaskStatus.STATUS_FINISHED,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FINISHED})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_ALL_SET}))},
    ]
  };
}

export function createContractDocTypes(model: MrbauArchiveModel): IMRBauDocumentType[] {
  return [
    {
      title: "contract",
      name : "mrba:contractDocument",
      //parent : "mrba:archiveDocument",
      //mandatoryAspects : [
          //<aspect>mrba:companyIdentifiers</aspect>
          //<aspect>mrba:documentIdentityDetails</aspect>
          //<aspect>mrba:contractCoreDetails</aspect>
      //],
      category: EMRBauDocumentCategory.CONTRACT_DOCUMENT,
      folder: "-",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauFormDefinitions : null,
      mrbauWorkflowDefinition: {states : null},
    },
    {
      title: "Mietvertrag",
      name : "mrba:rentContract",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.RENT_CONTRACT,
      folder: "01 Mietvertrag",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "Kündigungsverzicht",
      name : "mrba:contractCancellationWaiver",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.CONTRACT_CANCELLATION_WAIVER,
      folder: "02 Kündigungsverzicht",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "Wartungsvertrag",
      name : "mrba:maintenanceContract",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.MAINTENANCE_CONTRACT,
      folder: "03 Wartungsverträge",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "All-In-Vertrag",
      name : "mrba:allInContract",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.ALL_IN_CONTRACT,
      folder: "04 All-In",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "Lizenzvertrag",
      name : "mrba:licenseContract",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.LICENSE_CONTRACT,
      folder: "05 Lizenzverträge",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "Finanzierungsvertrag",
      name : "mrba:financingContract",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.FINANCING_CONTRACT,
      folder: "06 Finanzierungsverträge",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "Werkvertrag",
      name : "mrba:workContract",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.WORK_CONTRACT,
      folder: "07 Werkverträge",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauFormDefinitions : null,
      mrbauWorkflowDefinition: {states : null},
    },
    {
      title:"Kündigung",
      name: "mrba:contractCancellation",
      //<parent>mrba:archiveDocument</parent>
      //mandatoryAspects : [
      //  <aspect>mrba:contractCancellationDetails</aspect>
      //  <aspect>mrba:cancelledContractReference</aspect>
      // ],
      category: EMRBauDocumentCategory.CONTRACT_CANCELLATION,
      folder: "08 Kündigungen",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    },
    {
      title: "Sonstiger Vertrag",
      name : "mrba:miscellaneousContractDocument",
      //parent : "mrba:contractDocument",
      //mandatoryAspects : [],
      category: EMRBauDocumentCategory.OTHER_CONTRACT,
      folder: "08 Sonstige Verträge",
      group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.CONTRACTS) as IDocumentCategoryGroupData,
      mrbauWorkflowDefinition: model.CONTRACT_DEFAULT_WORKFLOW_DEFINITION,
      mrbauFormDefinitions : CONTRACT_DEFAULT_FORM_DEFINITION,
    }
  ];
}
