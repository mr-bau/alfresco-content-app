
// COMMONLY USED DEFINITIONS
export const METADATA_EXTRACT_1_FORM_DEFINITION = [
    'title_mrba_organisationPosition',
    'element_mrba_organisationPosition',
    'title_mrba_companyId',
    //'element_mrba_companyId',
    'element_mrba_companyId_wbtn',
    'title_mrba_costCarrierDetails',
    'aspect_mrba_costCarrierDetails_wbtn',
  ];

export const CONTRACT_DEFAULT_FORM_DEFINITION = {
  'STATUS_METADATA_EXTRACT_1' : {
    formlyFieldConfigs: [
      'title_mrba_organisationPosition',
      'element_mrba_organisationPosition',
      'title_mrba_companyId',
      'element_mrba_companyId',
      'title_mrba_costCarrierDetails',
      'aspect_mrba_costCarrierDetails',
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
      'title_mrba_contractCoreDetails',
      'aspect_mrba_contractCoreDetails',
    ],
    mandatoryRequiredProperties: [
      'mrba:documentTopic',
      'mrba:documentNumber',
      'mrba:documentDateValue',
      'mrba:contractStartValue'
    ]
  },
  'STATUS_DUPLICATE' : {
    formlyFieldConfigs: [
      'duplicated_document_form'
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
};


// Form definition shared by documents with the standard workflow (monition, guarantees, price lists, ...)
export const STANDARD_DOCUMENT_FORM_DEFINITION = {
  'STATUS_METADATA_EXTRACT_1' : {
    formlyFieldConfigs: METADATA_EXTRACT_1_FORM_DEFINITION,
    mandatoryRequiredProperties: [
      'mrba:companyId',
    ]
  },
  'STATUS_METADATA_EXTRACT_2' : {
    formlyFieldConfigs: [
      'title_mrba_documentIdentityDetails',
      'aspect_mrba_documentIdentityDetails',
    ],
    mandatoryRequiredProperties: [
      'mrba:documentDateValue',
    ]
  },
  'STATUS_DUPLICATE' : {
    formlyFieldConfigs: [
      'duplicated_document_form'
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
};

// FORMS OF THE INVOICE REVIEW WORKFLOW (see mrbau-invoice-review.ts)
const INVOICE_REVIEW_STEP_FORMS = ['STATUS_CENTRAL_INVOICE_REVIEW', 'STATUS_TECHNICIAN_REVIEW', 'STATUS_SITE_MANAGER_REVIEW'];
const INVOICE_APPROVAL_STEP_FORMS: Record<string, string> = {
  'STATUS_CENTRAL_CONTROL': 'workflow_central_control',
  'STATUS_DIVISION_MANAGER_APPROVAL': 'workflow_division_manager_approval',
  'STATUS_MANAGING_DIRECTOR_APPROVAL': 'workflow_managing_director_approval',
};

/**
 * Adds the forms of the invoice review workflow, derived from the forms of the old workflow:
 * - review steps: like STATUS_INVOICE_VERIFICATION (verification values are entered / corrected)
 * - central control and approvals: like STATUS_FINAL_APPROVAL (read only) with a step header and the
 *   "Prüfwerte korrigieren" dialog for exceptional cases
 * - booked (decision close / invoice correction) and send invoice correction: amounts read only
 */
export function addInvoiceReviewForms<T extends { mrbauFormDefinitions: { [key: string]: { formlyFieldConfigs: string[]; mandatoryRequiredProperties: string[] } } | null }>(docType: T): T {
  const forms = docType.mrbauFormDefinitions;
  const verification = forms?.['STATUS_INVOICE_VERIFICATION'];
  const approval = forms?.['STATUS_FINAL_APPROVAL'];
  if (!forms || !verification || !approval) {
    throw new Error('addInvoiceReviewForms: STATUS_INVOICE_VERIFICATION and STATUS_FINAL_APPROVAL forms required');
  }
  for (const name of INVOICE_REVIEW_STEP_FORMS) {
    forms[name] = { formlyFieldConfigs: [...verification.formlyFieldConfigs], mandatoryRequiredProperties: [...verification.mandatoryRequiredProperties] };
  }
  for (const [name, header] of Object.entries(INVOICE_APPROVAL_STEP_FORMS)) {
    const fields = approval.formlyFieldConfigs.filter((f) => f !== 'workflow_invoice_approval');
    const index = fields.indexOf('label_group_paymentDateVerified');
    fields.splice(index >= 0 ? index + 1 : fields.length, 0, 'button_correct_verify_data');
    forms[name] = { formlyFieldConfigs: [header, ...fields], mandatoryRequiredProperties: [...approval.mandatoryRequiredProperties] };
  }
  // after accounting: amounts read only (without the buttons of the approval form)
  const amounts = approval.formlyFieldConfigs.filter((f) => !['workflow_invoice_approval', 'button_recalc_deduction'].includes(f));
  forms['STATUS_BOOKED'] = {
    formlyFieldConfigs: ['workflow_booked', 'element_booked_decision', ...amounts],
    mandatoryRequiredProperties: ['ignore:bookedDecision'],
  };
  forms['STATUS_SEND_INVOICE_CORRECTION'] = {
    formlyFieldConfigs: ['workflow_send_invoice_correction', ...amounts],
    mandatoryRequiredProperties: [],
  };
  return docType;
}
