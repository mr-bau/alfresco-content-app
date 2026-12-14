import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { METADATA_EXTRACT_1_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';
import { cloneMetadataOnEnter, duplicateCheckStep, duplicateResolveStep, finishedStep, linkDocumentsStep, pausedStep, step } from '../mrbau-workflow-steps';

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
      step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      linkDocumentsStep(model, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      duplicateCheckStep(model, EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS),
      duplicateResolveStep(model, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
      step(EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_MR_SIGNING, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, cloneMetadataOnEnter(model)),
      step(EMRBauTaskStatus.STATUS_MR_SIGNING, EMRBauTaskStatus.STATUS_SIGNING, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
      step(EMRBauTaskStatus.STATUS_SIGNING, EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_MR_SIGNING),
      step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, EMRBauTaskStatus.STATUS_SIGNING),
      finishedStep(),
      pausedStep(),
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
