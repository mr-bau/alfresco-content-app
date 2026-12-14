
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
