import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { addInvoiceReviewForms, METADATA_EXTRACT_1_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';
import { duplicateCheckStep, duplicateResolveStep, finishedStep, invoiceReviewSteps, isAuftraggeberDocument, linkDocumentsStep, step, toNextInvoiceReviewStep, toPrevInvoiceReviewStep, withNewElevatedUser, withNewUser } from '../mrbau-workflow-steps';
import type { IInvoiceReviewOptions } from '../mrbau-workflow-steps';

// liability escrows are reviewed like invoices (own rules with document type mrba:liabilityEscrow), due date unchanged
const INVOICE_REVIEW_OPTIONS: IInvoiceReviewOptions = { recalculateDueDate: false };

export function createLiabilityEscrowDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return addInvoiceReviewForms({
    title: "Haftrücklass",
    name : "mrba:liabilityEscrow",
    //parent : "mrba:guarantee",
    category: EMRBauDocumentCategory.LIABILITY_ESCROW,
    folder: "09 Garantien",
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauWorkflowDefinition: {states : [
      step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      linkDocumentsStep(model, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      // Auftraggeber documents continue with the review workflow
      duplicateCheckStep(model, (data) => isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_FORMAL_REVIEW : EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS),
      duplicateResolveStep(model, (data) => isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_FORMAL_REVIEW : EMRBauTaskStatus.STATUS_ALL_SET),
      step(EMRBauTaskStatus.STATUS_FORMAL_REVIEW, toNextInvoiceReviewStep(model, EMRBauTaskStatus.STATUS_FORMAL_REVIEW, INVOICE_REVIEW_OPTIONS), EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2),
      // old workflow (204 -> 208 -> 205): only for tasks that were started before the invoice review workflow
      step(EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION, EMRBauTaskStatus.STATUS_INVOICE_REVIEW, EMRBauTaskStatus.STATUS_FORMAL_REVIEW, (data) => model.mrbauWorkflowService.invoiceVerificationPrefillValues(data)),
      step(EMRBauTaskStatus.STATUS_INVOICE_REVIEW, withNewElevatedUser(model, EMRBauTaskStatus.STATUS_FINAL_APPROVAL), EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION),
      step(EMRBauTaskStatus.STATUS_FINAL_APPROVAL, withNewUser(model, EMRBauTaskStatus.STATUS_ACCOUNTING), EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION),
      ...invoiceReviewSteps(model, INVOICE_REVIEW_OPTIONS),
      step(EMRBauTaskStatus.STATUS_ACCOUNTING, EMRBauTaskStatus.STATUS_ALL_SET, toPrevInvoiceReviewStep(model, EMRBauTaskStatus.STATUS_ACCOUNTING)),
      step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, async (data) => ({ state: isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_ACCOUNTING : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2 })),
      finishedStep(),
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
  });
}
