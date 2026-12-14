import { EMRBauDuplicateResolveResult } from '../../../form/mrbau-formly-duplicated-document.component';
import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { IMRBauTaskStatusAndUser } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { METADATA_EXTRACT_1_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType, MRBauWorkflowStateCallbackData } from '../mrbau-doc-interfaces';

export function createLiabilityEscrowDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return {
    title: "Haftrücklass",
    name : "mrba:liabilityEscrow",
    //parent : "mrba:guarantee",
    category: EMRBauDocumentCategory.LIABILITY_ESCROW,
    folder: "09 Garantien",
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
          let invoiceIsER = model.isAuftraggeber(data?.taskDetailNewDocument.taskNode!.properties['mrba:organisationPosition']);
          let nextState = invoiceIsER ? EMRBauTaskStatus.STATUS_FORMAL_REVIEW : EMRBauTaskStatus.STATUS_ALL_SET;
          model.mrbauWorkflowService.performDuplicateCheck(data as MRBauWorkflowStateCallbackData)
          .then( (duplicatedData) =>
          {
            resolve( duplicatedData ? {state:EMRBauTaskStatus.STATUS_DUPLICATE} : {state:nextState});
          })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_LINK_DOCUMENTS})),
        onEnterAction : (data) => model.mrbauWorkflowService.cloneMetadataFromLinkedDocuments(data as MRBauWorkflowStateCallbackData)
      },
      {state : EMRBauTaskStatus.STATUS_DUPLICATE,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          let invoiceIsER = model.isAuftraggeber(data?.taskDetailNewDocument.taskNode!.properties['mrba:organisationPosition']);
          let nextState = invoiceIsER ? EMRBauTaskStatus.STATUS_FORMAL_REVIEW : EMRBauTaskStatus.STATUS_ALL_SET
          model.mrbauWorkflowService.resolveDuplicateIssue(data as MRBauWorkflowStateCallbackData)
          .then( (result) =>
          {
            let newState = EMRBauTaskStatus.STATUS_DUPLICATE;
            result;nextState;
            switch (result)
            {
              case EMRBauDuplicateResolveResult.IGNORE: newState = nextState; break;
              case EMRBauDuplicateResolveResult.DELETE_SUCCESS: newState = EMRBauTaskStatus.STATUS_FINISHED;break
              case EMRBauDuplicateResolveResult.DELETE_CANCEL: newState = EMRBauTaskStatus.STATUS_DUPLICATE;break;
              case EMRBauDuplicateResolveResult.NEW_VERSION: newState = nextState;break;
            }
            resolve({state:newState});
          })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2})),
      },
      {state : EMRBauTaskStatus.STATUS_FORMAL_REVIEW,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.getNewUserWithDialog(data as MRBauWorkflowStateCallbackData, EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION)
          .then( (userName) => {
            resolve({state:EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION,userName:userName}); })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2})),
      },
      {state : EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_INVOICE_REVIEW})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FORMAL_REVIEW})),
        onEnterAction : (data) => model.mrbauWorkflowService.invoiceVerificationPrefillValues(data as MRBauWorkflowStateCallbackData)
      },
      {state : EMRBauTaskStatus.STATUS_INVOICE_REVIEW,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.getNewElevatedUserWithDialog(data as MRBauWorkflowStateCallbackData, EMRBauTaskStatus.STATUS_FINAL_APPROVAL)
          .then( (userName) => {resolve({state:EMRBauTaskStatus.STATUS_FINAL_APPROVAL, userName:userName}); })
          .catch( (error) => { reject(error)})
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION})),
      },
      {state : EMRBauTaskStatus.STATUS_FINAL_APPROVAL,
        nextState : (data) => new Promise<IMRBauTaskStatusAndUser>((resolve, reject) => {
          model.mrbauWorkflowService.getNewUserWithDialog(data as MRBauWorkflowStateCallbackData, EMRBauTaskStatus.STATUS_ACCOUNTING)
          .then( (userName) => { resolve({state:EMRBauTaskStatus.STATUS_ACCOUNTING, userName: userName}); })
          .catch( (error) => reject(error))
        }),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION})),
      },
      {state : EMRBauTaskStatus.STATUS_ACCOUNTING,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_ALL_SET})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION})),
      },
      {state : EMRBauTaskStatus.STATUS_ALL_SET,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FINISHED})),
        prevState : (data) => new Promise<IMRBauTaskStatusAndUser>(resolve => {
          let invoiceIsER = model.isAuftraggeber(data?.taskDetailNewDocument.taskNode!.properties['mrba:organisationPosition']);
          let prev = invoiceIsER ? EMRBauTaskStatus.STATUS_ACCOUNTING : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2
          resolve({state:prev})
          }
          )},
      {state : EMRBauTaskStatus.STATUS_FINISHED,
        nextState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_FINISHED})),
        prevState : () => new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:EMRBauTaskStatus.STATUS_ALL_SET}))},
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
      'STATUS_METADATA_EXTRACT_2' : {
        formlyFieldConfigs: [
          'title_mrba_invoiceType',
          'element_mrba_invoiceType',
          'title_mrba_documentIdentityDetails',
          'aspect_mrba_documentIdentityDetails',
          'title_mrba_amountDetails_mrba_taxRate',
          'aspect_mrba_amountDetails_mrba_taxRate',
          'title_mrba_verifiedInboundInvoiceType',
          'element_mrba_verifiedInboundInvoiceType',
          'title_mrba_paymentConditionDetails',
          'aspect_mrba_paymentConditionDetails',
        ],
        mandatoryRequiredProperties: [
          'mrba:invoiceType',
          'mrba:documentNumber',
          'mrba:documentDateValue',
          'mrba:netAmount',
          'mrba:grossAmount',
          'mrba:taxRate',
        ]
      },
      'STATUS_DUPLICATE' : {
        formlyFieldConfigs: [
          'duplicated_document_form'
        ],
        mandatoryRequiredProperties: [
        ]
      },
      'STATUS_FORMAL_REVIEW' : {
        formlyFieldConfigs: [
          'workflow_formal_review',
          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_mrba_verifiedInboundInvoiceType',
          'label_group_netgrossPayment',
          'label_group_reviewDays',
          'label_group_earlyPaymentDiscount1',
          'label_group_earlyPaymentDiscount2',
          'label_group_paymentTargetDays'
        ],
        mandatoryRequiredProperties: [
        ]
      },
      'STATUS_INVOICE_VERIFICATION' : {
        formlyFieldConfigs: [

          'title_mrba_verifyData',
          'aspect_mrba_verifyData',

          'title_mrba_verifyData2',
          'aspect_mrba_verifyData2',

          'title_mrba_documentSummary_large',
          'label_group_invoiceType_archiveDate',
          'label_group_netgrossPayment',
          'title_mrba_costCarrierDetails',
          'aspect_mrba_costCarrierDetails',
          'title_mrba_taxRate',
          'aspect_mrba_taxRate',
          'title_mrba_verifiedInboundInvoiceType',
          'element_mrba_verifiedInboundInvoiceType',
          'title_mrba_paymentConditionDetails',
          'aspect_mrba_paymentConditionDetails',
        ],
        mandatoryRequiredProperties: [
          'mrba:costCarrierNumber', //d:int
          'mrba:projectName',
          'mrba:grossAmountVerified',
          'mrba:verifyDateValue',
          'mrba:paymentDateNetValue',
          'mrba:taxRate',
        ]
      },
      'STATUS_INVOICE_REVIEW' : {
        formlyFieldConfigs: [
          'workflow_invoice_review',

          'title_mrba_verifyData',
          'label_group_paymentNetGrossVerified',
          'label_mrba_verifiedInboundInvoiceType',
          'label_group_paymentDiscount1',
          'label_group_paymentDiscount2',
          'label_group_paymentDateVerified',

          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_companyDetails',
          'label_group_costCarrierDetails',
          'label_group_reviewDays',
          'label_group_earlyPaymentDiscount1',
          'label_group_earlyPaymentDiscount2',
          'label_group_paymentTargetDays'
          ],
          mandatoryRequiredProperties: [
          ]
      },
      'STATUS_FINAL_APPROVAL' : {
        formlyFieldConfigs: [
          'workflow_invoice_approval',

          'title_mrba_verifyData',
          'label_group_paymentNetGrossVerified',
          'label_mrba_verifiedInboundInvoiceType',
          'label_group_paymentDiscount1',
          'label_group_paymentDiscount2',
          'label_group_paymentDateVerified',

          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_companyDetails',
          'label_group_costCarrierDetails',
          'label_group_reviewDays',
          'label_group_earlyPaymentDiscount1',
          'label_group_earlyPaymentDiscount2',
          'label_group_paymentTargetDays'
        ],
        mandatoryRequiredProperties: [
        ]
      },
      'STATUS_ACCOUNTING' : {
        formlyFieldConfigs: [
          'mrba_accountingId',

          'title_mrba_verifyData',
          'label_group_paymentNetGrossVerified',
          'label_mrba_verifiedInboundInvoiceType',
          'label_group_paymentDiscount1',
          'label_group_paymentDiscount2',
          'label_group_paymentDateVerified',

          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_companyDetails',
          'label_group_costCarrierDetails',
          'label_group_reviewDays',
          'label_group_earlyPaymentDiscount1',
          'label_group_earlyPaymentDiscount2',
          'label_group_paymentTargetDays'
        ],
        mandatoryRequiredProperties: [
          'mrba:accountingId',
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
