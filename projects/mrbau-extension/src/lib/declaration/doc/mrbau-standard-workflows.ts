import { EMRBauTaskStatus } from '../mrbau-task-declarations';
import type { MrbauArchiveModel } from './mrbau-archive-model';
import type { IMRBauWorkflowState } from './mrbau-doc-interfaces';
import { cloneMetadataOnEnter, duplicateCheckStep, duplicateResolveStep, finishedStep, step } from './mrbau-workflow-steps';

/**
 * Standard workflow: metadata 1 -> metadata 2 (duplicate check) -> [duplicate] -> all set -> finished.
 * Used by most documents and all contracts. Creates a new instance on every call.
 */
export function createStandardWorkflow(model: MrbauArchiveModel): { states: IMRBauWorkflowState[] } {
  return { states: [
    step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
    duplicateCheckStep(model, EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
    duplicateResolveStep(model, EMRBauTaskStatus.STATUS_ALL_SET),
    step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2),
    finishedStep(),
  ]};
}

/**
 * Workflow with deduction rates: metadata 1 -> metadata 2 (duplicate check) -> [duplicate] -> deduction rates -> all set -> finished.
 * Used by offer and order negotiation protocol. Creates a new instance on every call.
 */
export function createDeductionRatesWorkflow(model: MrbauArchiveModel): { states: IMRBauWorkflowState[] } {
  return { states: [
    step(EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
    duplicateCheckStep(model, EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_1),
    duplicateResolveStep(model, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
    step(EMRBauTaskStatus.STATUS_DEDUCTION_RATES, EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_METADATA_EXTRACT_2, cloneMetadataOnEnter(model)),
    step(EMRBauTaskStatus.STATUS_ALL_SET, EMRBauTaskStatus.STATUS_FINISHED, EMRBauTaskStatus.STATUS_DEDUCTION_RATES),
    finishedStep(),
  ]};
}
