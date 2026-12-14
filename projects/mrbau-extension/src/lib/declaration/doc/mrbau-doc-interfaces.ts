import type { TasksDetailNewDocumentComponent } from '../../tasks/task-detail/task-detail-new-document/tasks-detail-new-document.component';
import { EMRBauTaskStatus } from '../mrbau-task-declarations';
import type { IMRBauTaskStatusAndUser } from '../mrbau-task-declarations';
import { EMRBauDocumentCategory } from './mrbau-doc-enums';
import type { IDocumentCategoryGroupData } from './mrbau-doc-enums';

export interface IMRBauFormDefinition {
  formlyFieldConfigs : string[]; // name maps to this.mrbauFormLibraryService.name
  mandatoryRequiredProperties: string[];
}
export interface IMRBauDocumentType {
  title:string,
  name: string,
  parent?: string,
  mandatoryAspects?: string[],
  category: EMRBauDocumentCategory,
  folder: string,
  group: IDocumentCategoryGroupData,
  mrbauFormDefinitions: {
    [key: string]: IMRBauFormDefinition;
  } | null ,
  mrbauWorkflowDefinition: {
    states: IMRBauWorkflowState[] | null
  }
}

export interface MRBauWorkflowStateCallbackData {
  taskDetailNewDocument : TasksDetailNewDocumentComponent,
  /*task: MRBauTask,
  node: Node,
  nodeAssociations: NodeAssociationEntry[],
  model: any,
  form: FormGroup,*/
}
export type MRBauWorkflowStateCallback = (data:MRBauWorkflowStateCallbackData) => Promise<IMRBauTaskStatusAndUser>;
export interface IMRBauWorkflowState {
  state: EMRBauTaskStatus;
  nextState : MRBauWorkflowStateCallback; // get next State
  prevState : MRBauWorkflowStateCallback; // get previous State
  onEnterAction? : MRBauWorkflowStateCallback; // perform on enter action
}
