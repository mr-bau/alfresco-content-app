import { EMRBauDuplicateResolveResult } from '../../../form/mrbau-formly-duplicated-document.component';
import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { IMRBauTaskStatusAndUser } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { METADATA_EXTRACT_1_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType, MRBauWorkflowStateCallbackData } from '../mrbau-doc-interfaces';

export function createOrderDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return {
    title: "Auftrag",
    name : "mrba:order",
    //parent : "mrba:archiveDocument",
    //mandatoryAspects : [
    //  "mrba:companyIdentifiers",
    //  "mrba:documentIdentityDetails",
    //  "mrba:costCarrierDetails",
    //  "mrba:orderDetails",
    //  "mrba:amountDetails",
    //  "mrba:taxRate",
    //  "mrba:paymentConditionDetails",

    //  "mrba:offerReference",
    //  "mrba:frameworkContractReference",
    //],
    category: EMRBauDocumentCategory.ORDER,
    folder: "02 Aufträge",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauWorkflowDefinition: {states : [
      {state : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_LINK_DOCUMENTS})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1}))},
      {state : EMRBauTaskStatus.STATUS_LINK_DOCUMENTS,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.createAssociationsForProposedDocuments(data as MRBauWorkflowStateCallbackData)
          .then( () =>
          {
            resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2});
          })
          .catch( (error) => reject(error))
          }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1})),},

      {state : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.performDuplicateCheck(data as MRBauWorkflowStateCallbackData)
          .then( (duplicatedData) =>
          {
            resolve( duplicatedData ? {state:EMRBauTaskStatus.STATUS_DUPLICATE} : {state:EMRBauTaskStatus.STATUS_DEDUCTION_RATES});
          })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_LINK_DOCUMENTS})),
        onEnterAction : (data) => model.mrbauWorkflowService.cloneMetadataFromLinkedDocuments(data as MRBauWorkflowStateCallbackData)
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
              case EMRBauDuplicateResolveResult.IGNORE: newState = EMRBauTaskStatus.STATUS_DEDUCTION_RATES; break;
              case EMRBauDuplicateResolveResult.DELETE_SUCCESS: newState = EMRBauTaskStatus.STATUS_FINISHED;break
              case EMRBauDuplicateResolveResult.DELETE_CANCEL: newState = EMRBauTaskStatus.STATUS_DUPLICATE;break;
              case EMRBauDuplicateResolveResult.NEW_VERSION: newState = EMRBauTaskStatus.STATUS_DEDUCTION_RATES;break;
            }
            resolve({state:newState});
          })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2})),
      },
      {state : EMRBauTaskStatus.STATUS_DEDUCTION_RATES,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_MR_SIGNING})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2})),
        onEnterAction : (data) => model.mrbauWorkflowService.cloneMetadataFromLinkedDocuments(data as MRBauWorkflowStateCallbackData)
      },
      {state : EMRBauTaskStatus.STATUS_MR_SIGNING,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_SIGNING})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_DEDUCTION_RATES})),
      },
      {state : EMRBauTaskStatus.STATUS_SIGNING,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_ALL_SET})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_MR_SIGNING}))},
      {state : EMRBauTaskStatus.STATUS_ALL_SET,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FINISHED})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_SIGNING}))},
      {state : EMRBauTaskStatus.STATUS_FINISHED,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FINISHED})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_ALL_SET}))},
      {state : EMRBauTaskStatus.STATUS_PAUSED,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_PAUSED})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_PAUSED}))},
    ]},
    mrbauFormDefinitions : {
      'STATUS_METADATA_EXTRACT_1' : {
        formlyFieldConfigs: METADATA_EXTRACT_1_FORM_DEFINITION,
        mandatoryRequiredProperties: [
          'mrba:companyId',
          'mrba:organisationPosition',
          'mrba:costCarrierNumber', //d:int
          'mrba:projectName'
        ]
      },
      'STATUS_LINK_DOCUMENTS' : {
        formlyFieldConfigs: [],
        mandatoryRequiredProperties: []
      },
      'STATUS_MR_SIGNING' : {
        formlyFieldConfigs: [
          'workflow_internal_signing'
        ],
        mandatoryRequiredProperties: []
      },
      'STATUS_METADATA_EXTRACT_2' : {
        formlyFieldConfigs: [
          'title_mrba_orderType',
          'element_mrba_orderType',
          'title_mrba_documentIdentityDetails',
          'aspect_mrba_documentIdentityDetails',
          'title_mrba_amountDetails_mrba_taxRate',
          'aspect_mrba_amountDetails_mrba_taxRate',
          'title_mrba_paymentConditionDetails',
          'aspect_mrba_paymentConditionDetails',
        ],
        mandatoryRequiredProperties: [
          'mrba:orderType',
          'mrba:documentNumber',
          'mrba:documentDateValue',
          /*'mrba:netAmount',
          'mrba:grossAmount',
          'mrba:taxRate',*/
          'mrba:reviewDaysFinalInvoice',
          'mrba:paymentTargetDays',
        ]
      },
      'STATUS_DUPLICATE' : {
        formlyFieldConfigs: [
          'duplicated_document_form'
        ],
        mandatoryRequiredProperties: [
        ]
      },
      'STATUS_DEDUCTION_RATES' :{
        formlyFieldConfigs: [
          'title_mrba_deductions1',
          'element_mrba_deductionDetails1',
          'title_mrba_deductions2',
          'element_mrba_deductionDetails2',
          'title_mrba_deductions3',
          'element_mrba_deductionDetails3',
          'title_mrba_retentions',
          'element_mrba_retentionDetails',
          ],
          mandatoryRequiredProperties: [
          ]
      },
      'STATUS_SIGNING' : {
        formlyFieldConfigs: [
          'title_mrba_signingStatus',
          'element_mrba_signingStatus',
          ],
          mandatoryRequiredProperties: [
            'mrba:signingStatus'
          ]
      },
      'STATUS_PAUSED' : {
        formlyFieldConfigs: [
          //'title_mrba_signingStatus',
          //'element_mrba_signingStatus',
          ],
          mandatoryRequiredProperties: [
            //'mrba:signingStatus'
          ]
      },
      'STATUS_ALL_SET' : {
        formlyFieldConfigs: [
          'workflow_all_set_form'
          ],
          mandatoryRequiredProperties: [
          ]
      }
    }
  };
}
