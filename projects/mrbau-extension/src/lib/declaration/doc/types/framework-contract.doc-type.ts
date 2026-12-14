import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';
import { cloneMetadataOnEnter, duplicateCheckStep, duplicateResolveStep, finishedStep, linkDocumentsStep, pausedStep, step } from '../mrbau-workflow-steps';

export function createFrameworkContractDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return {
    title: "Zahlungsvereinbarungen",
    name : "mrba:frameworkContract",
    //parent : "mrba:archiveDocument",
    //mandatoryAspects : [
    //  "mrba:companyIdentifiers",
    //  "mrba:documentIdentityDetails",
    //  "mrba:paymentConditionDetails",
    //  "mrba:invoiceReference",
    //  "mrba:partialInvoiceReference",
    //],
    category: EMRBauDocumentCategory.PAYMENT_TERMS,
    folder: "03 Zahlungsvereinbarungen",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauWorkflowDefinition: {states : [
      step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      linkDocumentsStep(model, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      duplicateCheckStep(model, EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS),
      duplicateResolveStep(model, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
      step(EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_SIGNING, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, cloneMetadataOnEnter(model)),
      step(EMRBauTaskStatus.STATUS_SIGNING, EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
      step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, EMRBauTaskStatus.STATUS_SIGNING),
      finishedStep(),
      pausedStep(),
    ]},
    mrbauFormDefinitions : {
      'STATUS_METADATA_EXTRACT_1' : {
        formlyFieldConfigs: [
          'title_mrba_organisationPosition',
          'element_mrba_organisationPosition',
          'title_mrba_companyId',
          'element_mrba_companyId',
        ],
        mandatoryRequiredProperties: [
          'mrba:companyId',
          'mrba:organisationPosition',
        ]
      },
      'STATUS_METADATA_EXTRACT_2' : {
        formlyFieldConfigs: [
          'title_mrba_documentIdentityDetails',
          'aspect_mrba_documentIdentityDetails',
          'title_mrba_paymentConditionDetails',
          'aspect_mrba_paymentConditionDetails',
        ],
        mandatoryRequiredProperties: [
          'mrba:documentDateValue',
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
          'title_mrba_signingStatus',
          'element_mrba_signingStatus',
          ],
          mandatoryRequiredProperties: [
            'mrba:signingStatus'
          ]
      },
      'STATUS_ALL_SET' : {
        formlyFieldConfigs: [
          'workflow_all_set_form'
          ],
          mandatoryRequiredProperties: [
          ]
      }
    },
  };
}
