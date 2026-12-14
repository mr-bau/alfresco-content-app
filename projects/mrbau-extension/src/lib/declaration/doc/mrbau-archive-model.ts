import type { MrbauWorkflowService } from '../../services/mrbau-workflow.service';
import { EMRBauTaskStatus } from '../mrbau-task-declarations';
import type { IMRBauTaskStatusAndUser } from '../mrbau-task-declarations';
import { EMRBauDocumentCategory, EMRBauOrganisationPositionTypes, OrganisationPositionTypes } from './mrbau-doc-enums';
import type { IMRBauDocumentType, IMRBauWorkflowState, MRBauWorkflowStateCallbackData } from './mrbau-doc-interfaces';
import { createStandardWorkflow } from './mrbau-standard-workflows';
import { createContractDocTypes } from './types/contracts.doc-types';
import { createArchiveDocumentDocType } from './types/archive-document.doc-type';
import { createOfferDocType } from './types/offer.doc-type';
import { createOrderDocType } from './types/order.doc-type';
import { createFrameworkContractDocType } from './types/framework-contract.doc-type';
import { createDeliveryNoteDocType } from './types/delivery-note.doc-type';
import { createInvoiceDocType } from './types/invoice.doc-type';
import { createInvoiceReviewSheetDocType } from './types/invoice-review-sheet.doc-type';
import { createOrderNegotiationProtocolDocType } from './types/order-negotiation-protocol.doc-type';
import { createPriceListExternalDocType } from './types/price-list-external.doc-type';
import { createPriceListInternalDocType } from './types/price-list-internal.doc-type';
import { createMiscellaneousDocumentDocType } from './types/miscellaneous-document.doc-type';
import { createMonitionDocType } from './types/monition.doc-type';
import { createLiabilityEscrowDocType } from './types/liability-escrow.doc-type';
import { createFinancialRetentionDocType } from './types/financial-retention.doc-type';
import { createContractGuaranteeDocType } from './types/contract-guarantee.doc-type';
import { createNoteDocumentDocType } from './types/note-document.doc-type';

// ARCHIVE MODEL
export class MrbauArchiveModel {
  constructor(
    readonly mrbauWorkflowService : MrbauWorkflowService,
    ){}

  isAuftraggeber( organisationPosition:string) : boolean {
    return organisationPosition == OrganisationPositionTypes.get(EMRBauOrganisationPositionTypes.AUFTRAGGEBER)?.value;
  }

  isAuftragnehmer( organisationPosition:string) : boolean {
    return organisationPosition == OrganisationPositionTypes.get(EMRBauOrganisationPositionTypes.AUFTRAGNEHMER)?.value;
  }

  isContractDocument(nodeType:string)
  {
    return this.mrbauContracts.map( d => d.name).indexOf(nodeType) >= 0;
  }

  // find first task state if status is new, otherwise do nothing
  initTaskStateFromNodeType(state : EMRBauTaskStatus, nodeType: string) : EMRBauTaskStatus {
    let currentState = state;
    if (state == EMRBauTaskStatus.STATUS_NEW)
    {
      // select first status
      let docModel = this.mrbauArchiveModelTypes.filter(doc => doc.name == nodeType);
      if (docModel.length > 0)
      {
        const workflowStates = docModel[0].mrbauWorkflowDefinition.states;
        if (workflowStates && workflowStates.length > 0)
        {
          currentState = workflowStates[0].state;
        }
      }
    }
    return currentState;
  }

  getDocumentCategoryFromName(name:string) : EMRBauDocumentCategory | null {
    let docModel = this.mrbauArchiveModelTypes.filter(doc => doc.name == name);
    if (docModel.length > 0)
    {
      return docModel[0].category
    }

    return null;
  }

  getWorkFlowStateFromNodeType(data:MRBauWorkflowStateCallbackData) : IMRBauWorkflowState | null {
    if (data.taskDetailNewDocument.task == null || data.taskDetailNewDocument.taskNode == null) {
      return null;
    }

    const state = data.taskDetailNewDocument.task.status;
    const nodeType = data.taskDetailNewDocument.taskNode.nodeType;
    let docModel = this.mrbauArchiveModelTypes.filter(doc => doc.name == nodeType);
    if (docModel.length > 0)
    {
      const workflowStates = docModel[0].mrbauWorkflowDefinition.states;
      if (workflowStates && workflowStates.length > 0)
      {
        for (let i = 0; i< workflowStates.length; i++ )
        {
          if (workflowStates[i].state == state)
          {
            return workflowStates[i];
          }
        }
      }
    }
    return null;
  }

  getNextTaskStateFromNodeType(data:MRBauWorkflowStateCallbackData) : Promise<IMRBauTaskStatusAndUser> {
    const workflowState = this.getWorkFlowStateFromNodeType(data);
    return (workflowState) ? workflowState.nextState(data) : new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:data.taskDetailNewDocument.task!.status}));
  }

  getPrevTaskStateFromNodeType(data:MRBauWorkflowStateCallbackData) : Promise<IMRBauTaskStatusAndUser> {
    const workflowState = this.getWorkFlowStateFromNodeType(data);
    return (workflowState) ? workflowState.prevState(data) : new Promise<IMRBauTaskStatusAndUser>(resolve => resolve({state:data.taskDetailNewDocument.task!.status}));
  }

  readonly mrbauBelege : IMRBauDocumentType[] = [
    createArchiveDocumentDocType(),
    createOfferDocType(this),
    createOrderDocType(this),
    createFrameworkContractDocType(this),
    createDeliveryNoteDocType(this),
    createInvoiceDocType(this),
    createInvoiceReviewSheetDocType(),
    createOrderNegotiationProtocolDocType(this),
    createPriceListExternalDocType(this),
    createPriceListInternalDocType(this),
    createMiscellaneousDocumentDocType(this),
    createMonitionDocType(this),
    createLiabilityEscrowDocType(this),
    createFinancialRetentionDocType(this),
    createContractGuaranteeDocType(this),
    createNoteDocumentDocType(this),
  ];

  readonly CONTRACT_DEFAULT_WORKFLOW_DEFINITION : {states: IMRBauWorkflowState[] | null} = createStandardWorkflow(this);

  readonly mrbauContracts : IMRBauDocumentType[] = createContractDocTypes(this);

  readonly mrbauArchiveModelTypes : IMRBauDocumentType[] = [...this.mrbauBelege, ...this.mrbauContracts];
}
