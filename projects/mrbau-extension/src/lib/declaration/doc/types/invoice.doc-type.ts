import { EMRBauTaskStatus } from '../../mrbau-task-declarations';
import type { MrbauArchiveModel } from '../mrbau-archive-model';
import { DocumentCategoryGroups, EMRBauDocumentCategory, EMRBauDocumentCategoryGroup, isInternalInvoice } from '../mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from '../mrbau-doc-enums';
import { addInvoiceReviewForms, METADATA_EXTRACT_1_FORM_DEFINITION } from '../mrbau-doc-form-definitions';
import type { IMRBauDocumentType } from '../mrbau-doc-interfaces';
import { cloneMetadataOnEnter, duplicateCheckStep, duplicateResolveStep, finishedStep, invoiceReviewSteps, isAuftraggeberDocument, linkDocumentsStep, step, toNextInvoiceReviewStep, toPrevInvoiceReviewStep, withNewElevatedUser, withNewUser } from '../mrbau-workflow-steps';
import type { IInvoiceReviewOptions } from '../mrbau-workflow-steps';

const INVOICE_REVIEW_OPTIONS: IInvoiceReviewOptions = { recalculateDueDate: true };

export function createInvoiceDocType(model: MrbauArchiveModel): IMRBauDocumentType {
  return addInvoiceReviewForms({
    title: "Rechnung",
    name : "mrba:invoice",
    //parent : "mrba:archiveDocument",
    //mandatoryAspects : [
    //  "mrba:companyIdentifiers",
    //  "mrba:documentIdentityDetails",
    //  "mrba:fiscalYearDetails", ?
    //  "mrba:invoiceDetails",
    //  "mrba:taxRate",
    //  "mrba:paymentConditionDetails",
    //  "mrba:costCarrierDetails",
    //  "mrba:orderReference",
    //  "mrba:deliveryNoteReference",
    //  "mrba:invoiceReference",
    //  "mrba:partialInvoiceReference",
    //],
    category: EMRBauDocumentCategory.INVOICE,
    folder: "05 Rechnungen", // ER AR
    group : DocumentCategoryGroups.get(EMRBauDocumentCategoryGroup.BILLS) as IDocumentCategoryGroupData,
    mrbauWorkflowDefinition: {states : [
      step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      linkDocumentsStep(model, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
      // Auftraggeber invoices (ER) continue with the review workflow
      duplicateCheckStep(model, (data) => isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_DEDUCTION_RATES : EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_LINK_DOCUMENTS),
      duplicateResolveStep(model, (data) => isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_DEDUCTION_RATES : EMRBauTaskStatus.STATUS_ALL_SET),
      step(EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_FORMAL_REVIEW, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, cloneMetadataOnEnter(model)),
      step(EMRBauTaskStatus.STATUS_FORMAL_REVIEW, async (data) => {
        // Interne Rechnung has a different workflow (mrba:invoiceCategory or legacy value of mrba:verifiedInboundInvoiceType)
        const internalInvoice = isInternalInvoice(data?.taskDetailNewDocument.taskNode!.properties);
        await model.mrbauWorkflowService.recalculateDueDate(data, EMRBauTaskStatus.STATUS_FORMAL_REVIEW);
        if (!internalInvoice) {
          // supplier / subcontractor invoices: invoice review workflow
          return toNextInvoiceReviewStep(model, EMRBauTaskStatus.STATUS_FORMAL_REVIEW, INVOICE_REVIEW_OPTIONS)(data);
        }
        const userName = await model.mrbauWorkflowService.getNewUserWithDialog(data, EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION);
        return { state: EMRBauTaskStatus.STATUS_INTERNAL_INVOICE_VIEW, userName: userName };
      }, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
      // old workflow (204 -> 208 -> 205): only for tasks that were started before the invoice review workflow
      step(EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION, async (data) => {
        await model.mrbauWorkflowService.recalculateDueDate(data, EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION);
        return { state: EMRBauTaskStatus.STATUS_INVOICE_REVIEW };
      }, EMRBauTaskStatus.STATUS_FORMAL_REVIEW, (data) => model.mrbauWorkflowService.invoiceVerificationPrefillValues(data)),
      step(EMRBauTaskStatus.STATUS_INVOICE_REVIEW, withNewElevatedUser(model, EMRBauTaskStatus.STATUS_FINAL_APPROVAL), EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION),
      step(EMRBauTaskStatus.STATUS_FINAL_APPROVAL, withNewUser(model, EMRBauTaskStatus.STATUS_ACCOUNTING), EMRBauTaskStatus.STATUS_INVOICE_VERIFICATION),
      ...invoiceReviewSteps(model, INVOICE_REVIEW_OPTIONS),
      step(EMRBauTaskStatus.STATUS_ACCOUNTING, EMRBauTaskStatus.STATUS_ALL_SET, toPrevInvoiceReviewStep(model, EMRBauTaskStatus.STATUS_ACCOUNTING)),
      step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, async (data) => ({ state: isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_ACCOUNTING : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2 })),
      step(EMRBauTaskStatus.STATUS_INTERNAL_INVOICE_VIEW, EMRBauTaskStatus.STATUS_FINISHED, EMRBauTaskStatus.STATUS_FORMAL_REVIEW),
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
          'title_mrba_invoiceCategory',
          'element_mrba_invoiceCategory',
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
          'mrba:invoiceCategory',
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
      'STATUS_FORMAL_REVIEW' : {
        formlyFieldConfigs: [
          'workflow_formal_review',
          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_invoiceCategory',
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
          //'title_mrba_calc_deductions',
          //'element_calc_deduction',
          'title_mrba_verifyData',
          'aspect_mrba_verifyData',

          'title_mrba_verifyData2',
          'aspect_mrba_verifyData2',

          'title_mrba_documentSummary_large',
          'label_group_invoiceType_archiveDate',
          'label_group_invoiceCategory',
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
          'label_group_invoiceCategory',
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

          'button_recalc_deduction',

          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_invoiceCategory',
          'label_group_companyDetails',
          'label_group_costCarrierDetails',
          'label_group_reviewDays',
          'label_group_earlyPaymentDiscount1',
          'label_group_earlyPaymentDiscount2',
          'label_group_paymentTargetDays',

        ],
        mandatoryRequiredProperties: [
        ]
      },
      'STATUS_ACCOUNTING' : {
        formlyFieldConfigs: [
          'mrba_accountingId',
          'label_ignore_warning_rk',

          'title_mrba_verifyData',
          'label_group_paymentNetGrossVerified',
          'label_mrba_verifiedInboundInvoiceType',
          'label_group_paymentDiscount1',
          'label_group_paymentDiscount2',
          'label_group_paymentDateVerified',

          'button_recalc_deduction',

          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_invoiceCategory',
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
      'STATUS_INTERNAL_INVOICE_VIEW' : {
        formlyFieldConfigs: [
          'workflow_internal_invoice_view_form',
          'title_mrba_verifyData',
          'label_group_paymentNetGrossVerified',
          'label_mrba_verifiedInboundInvoiceType',
          'title_mrba_documentSummary',
          'label_group_invoiceType_archiveDate',
          'label_group_invoiceCategory',
          'label_group_companyDetails',
          'label_group_costCarrierDetails',
        ],
        mandatoryRequiredProperties: [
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
