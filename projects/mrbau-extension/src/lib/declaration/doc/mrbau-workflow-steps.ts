import { EMRBauDuplicateResolveResult } from '../../form/mrbau-formly-duplicated-document.component';
import { EMRBauTaskStatus } from '../mrbau-task-declarations';
import type { MrbauArchiveModel } from './mrbau-archive-model';
import type { IMRBauWorkflowState, MRBauWorkflowStateCallback, MRBauWorkflowStateCallbackData } from './mrbau-doc-interfaces';
import { MRBAU_REVIEW_STEPS } from './mrbau-invoice-review';

// Building blocks for the document workflow definitions (see ./types/*.doc-type.ts).

/** A fixed target state or a callback that computes the transition. */
export type MRBauWorkflowTransition = EMRBauTaskStatus | MRBauWorkflowStateCallback;

/** A fixed target state or a function that selects the target state from the callback data. */
export type MRBauWorkflowStateSelector = EMRBauTaskStatus | ((data: MRBauWorkflowStateCallbackData) => EMRBauTaskStatus);

function toCallback(transition: MRBauWorkflowTransition): MRBauWorkflowStateCallback {
  return typeof transition === 'function' ? transition : () => Promise.resolve({ state: transition });
}

function selectState(selector: MRBauWorkflowStateSelector, data: MRBauWorkflowStateCallbackData): EMRBauTaskStatus {
  return typeof selector === 'function' ? selector(data) : selector;
}

/** True if the organisation position of the task document is "Auftraggeber". */
export function isAuftraggeberDocument(model: MrbauArchiveModel, data: MRBauWorkflowStateCallbackData): boolean {
  return model.isAuftraggeber(data?.taskDetailNewDocument.taskNode!.properties['mrba:organisationPosition']);
}

/** Generic workflow state. */
export function step(state: EMRBauTaskStatus, next: MRBauWorkflowTransition, prev: MRBauWorkflowTransition, onEnterAction?: MRBauWorkflowStateCallback): IMRBauWorkflowState {
  const workflowState: IMRBauWorkflowState = { state, nextState: toCallback(next), prevState: toCallback(prev) };
  if (onEnterAction) {
    workflowState.onEnterAction = onEnterAction;
  }
  return workflowState;
}

/** onEnterAction: copy metadata from linked documents. */
export function cloneMetadataOnEnter(model: MrbauArchiveModel): MRBauWorkflowStateCallback {
  return (data) => model.mrbauWorkflowService.cloneMetadataFromLinkedDocuments(data);
}

/** Transition to next, the responsible user for next is selected with a dialog. */
export function withNewUser(model: MrbauArchiveModel, next: EMRBauTaskStatus): MRBauWorkflowStateCallback {
  return async (data) => ({ state: next, userName: await model.mrbauWorkflowService.getNewUserWithDialog(data, next) });
}

/** Transition to next, a user with elevated rights for next is selected with a dialog. */
export function withNewElevatedUser(model: MrbauArchiveModel, next: EMRBauTaskStatus): MRBauWorkflowStateCallback {
  return async (data) => ({ state: next, userName: await model.mrbauWorkflowService.getNewElevatedUserWithDialog(data, next) });
}

/** STATUS_LINK_DOCUMENTS: create the associations to the proposed documents, then continue with next. */
export function linkDocumentsStep(model: MrbauArchiveModel, next: EMRBauTaskStatus, prev: MRBauWorkflowTransition): IMRBauWorkflowState {
  return step(EMRBauTaskStatus.STATUS_LINK_DOCUMENTS, async (data) => {
    await model.mrbauWorkflowService.createAssociationsForProposedDocuments(data);
    return { state: next };
  }, prev);
}

/** STATUS_METADATA_EXTRACT_2: duplicate check, continue with STATUS_DUPLICATE or nextIfNoDuplicate. Clones metadata on enter. */
export function duplicateCheckStep(model: MrbauArchiveModel, nextIfNoDuplicate: MRBauWorkflowStateSelector, prev: MRBauWorkflowTransition): IMRBauWorkflowState {
  return step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, async (data) => {
    const next = selectState(nextIfNoDuplicate, data);
    const duplicatedData = await model.mrbauWorkflowService.performDuplicateCheck(data);
    return duplicatedData ? { state: EMRBauTaskStatus.STATUS_DUPLICATE } : { state: next };
  }, prev, cloneMetadataOnEnter(model));
}

/** STATUS_DUPLICATE: let the user resolve the duplicate. Ignore / new version continue with nextOnIgnore, delete finishes the task. */
export function duplicateResolveStep(model: MrbauArchiveModel, nextOnIgnore: MRBauWorkflowStateSelector, prev: MRBauWorkflowTransition = EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2): IMRBauWorkflowState {
  return step(EMRBauTaskStatus.STATUS_DUPLICATE, async (data) => {
    const next = selectState(nextOnIgnore, data);
    const result = await model.mrbauWorkflowService.resolveDuplicateIssue(data);
    switch (result) {
      case EMRBauDuplicateResolveResult.IGNORE:
      case EMRBauDuplicateResolveResult.NEW_VERSION:
        return { state: next };
      case EMRBauDuplicateResolveResult.DELETE_SUCCESS:
        return { state: EMRBauTaskStatus.STATUS_FINISHED };
      default:
        return { state: EMRBauTaskStatus.STATUS_DUPLICATE };
    }
  }, prev);
}

/** STATUS_FINISHED: end state. */
export function finishedStep(prev: MRBauWorkflowTransition = EMRBauTaskStatus.STATUS_ALL_SET): IMRBauWorkflowState {
  return step(EMRBauTaskStatus.STATUS_FINISHED, EMRBauTaskStatus.STATUS_FINISHED, prev);
}

export interface IInvoiceReviewOptions {
  /** recalculate the task due date when a review step is completed (invoices) */
  recalculateDueDate: boolean;
}

/** Transition from the formal review (or a review step) into the next active step of the invoice review workflow. */
export function toNextInvoiceReviewStep(model: MrbauArchiveModel, currentStatus: EMRBauTaskStatus, options: IInvoiceReviewOptions): MRBauWorkflowStateCallback {
  return (data) => model.mrbauWorkflowService.getNextInvoiceReviewState(data, currentStatus, options);
}

/** Transition back to the last completed step of the invoice review workflow. */
export function toPrevInvoiceReviewStep(model: MrbauArchiveModel, currentStatus: EMRBauTaskStatus): MRBauWorkflowStateCallback {
  return (data) => model.mrbauWorkflowService.getPrevInvoiceReviewState(data, currentStatus);
}

/**
 * States of the invoice review workflow (central review, technician, site manager, central control,
 * division manager and managing director approval), see mrbau-invoice-review.ts.
 * Review steps prefill the verification values on enter.
 */
export function invoiceReviewSteps(model: MrbauArchiveModel, options: IInvoiceReviewOptions): IMRBauWorkflowState[] {
  return MRBAU_REVIEW_STEPS.map((s) => step(s.status,
    toNextInvoiceReviewStep(model, s.status, options),
    toPrevInvoiceReviewStep(model, s.status),
    s.kind === 'review' ? (data) => model.mrbauWorkflowService.invoiceVerificationPrefillValues(data) : undefined));
}

/**
 * After the invoice review workflow: accounting (206) -> booked (221, admin) -> send invoice correction (223,
 * creator of the task, optional) -> workflow all set (207). Tasks of the old workflow go from 206 to 207 as before.
 * Replaces the steps STATUS_ACCOUNTING and STATUS_ALL_SET of the document type.
 */
export function paymentSteps(model: MrbauArchiveModel): IMRBauWorkflowState[] {
  // read the service lazily: the document types are created before model.mrbauWorkflowService is assigned
  const svc = () => model.mrbauWorkflowService;
  return [
    step(EMRBauTaskStatus.STATUS_ACCOUNTING, (data) => svc().getNextStateFromAccounting(data), toPrevInvoiceReviewStep(model, EMRBauTaskStatus.STATUS_ACCOUNTING)),
    step(EMRBauTaskStatus.STATUS_BOOKED, (data) => svc().getNextStateFromBooked(data), (data) => svc().getPrevStateFromBooked(data)),
    // no "Zurück" - the invoice has already been paid
    step(EMRBauTaskStatus.STATUS_SEND_INVOICE_CORRECTION, (data) => svc().getNextStateFromInvoiceCorrection(data), EMRBauTaskStatus.STATUS_SEND_INVOICE_CORRECTION),
    step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, async (data) => {
      const prev = isAuftraggeberDocument(model, data) ? await svc().getPrevStateFromAllSet(data) : null;
      return prev ?? { state: isAuftraggeberDocument(model, data) ? EMRBauTaskStatus.STATUS_ACCOUNTING : EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2 };
    }),
  ];
}

/** STATUS_PAUSED: the task stays paused. */
export function pausedStep(): IMRBauWorkflowState {
  return step(EMRBauTaskStatus.STATUS_PAUSED, EMRBauTaskStatus.STATUS_PAUSED, EMRBauTaskStatus.STATUS_PAUSED);
}
