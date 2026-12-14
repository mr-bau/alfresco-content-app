import { Component, Inject, OnInit, ViewEncapsulation } from '@angular/core';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { MrbauConventionsService } from '../../services/mrbau-conventions.service';
import { MrbauBaseDialogComponent } from '../mrbau-base-dialog/mrbau-base-dialog.component';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { SelectionState } from '@alfresco/adf-extensions';
import { Node, NodeBodyUpdate } from '@alfresco/js-api';
import { EMRBauTaskCategory, EMRBauTaskStatus, MRBauTask } from '../../declaration/mrbau-task-declarations';
import { NotificationService } from '@alfresco/adf-core';
import { MrbauFormLibraryService } from '../../services/mrbau-form-library.service';
import { MrbauCommonService } from '../../services/mrbau-common.service';
import { EMRBauDocumentCategory } from '../../declaration/mrbau-doc-declarations';
import { MrbauArchiveModelService } from '../../services/mrbau-archive-model.service';
//import { AppStore, ReloadDocumentListAction } from '../../../../../../projects/aca-shared/store/src/public-api';
import { Store } from '@ngrx/store';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { NodesApiService } from '@alfresco/adf-content-services';
import { AppStore, ReloadDocumentListAction } from '@alfresco/aca-shared/store';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormlyMaterialModule } from '@ngx-formly/material';
import { MatIconModule } from '@angular/material/icon';
import { FormlyMatDatepickerModule } from '@ngx-formly/material/datepicker';

@Component({
  standalone:true,
  imports:[
    CommonModule,

    MatDialogModule,
    MatButtonModule, MatIconModule,
    MatSelectModule,
    MatInputModule, MatFormFieldModule,
    ReactiveFormsModule,
    FormlyModule,
    FormlyMaterialModule,
    FormlyMatDatepickerModule
  ],
  selector: 'mrbau-inbox-assign-dialog',
  template: `
  <h2 mat-dialog-title>Dokumente kategorisieren</h2>
  <mat-dialog-content>
    <form [formGroup]="form" class="addPaddingTop">
      <formly-form [form]="form" [fields]="fields" [options]="options" [model]="model" (modelChange)="modelChangeEvent()"></formly-form>
    </form>
  </mat-dialog-content>
  <mat-dialog-actions align="end">
    <!-- The mat-dialog-close directive optionally accepts a value as a result for the dialog. -->
    <button mat-button color="primary" [mat-dialog-close]="true" [disabled]="formIsInValid()">ZUORDNEN</button>
    <button mat-button mat-dialog-close>ABBRECHEN</button>
  </mat-dialog-actions>
  `,
  styleUrls: ['../mrbau-dialog-global.scss', '../../form/mrbau-form-global.scss',],
  encapsulation: ViewEncapsulation.None
})
export class MrbauInboxAssignDialogComponent extends MrbauBaseDialogComponent implements OnInit {

  fieldsMain: FormlyFieldConfig[] = [
    {
      props: { label: 'Kategorisieren' },
      fieldGroupClassName: 'flex-container-min-width',
      fieldGroup: [
        this.mrbauFormLibraryService.mrba_organisationUnit,
        this.mrbauFormLibraryService.common_archiveModelTypes,
      ]
    },
    {
      props: { label: 'Datum' },
      fieldGroupClassName: 'flex-container-min-width',
      fieldGroup: [
        this.mrbauFormLibraryService.mrba_archivedDateValue,
        this.mrbauFormLibraryService.mrba_fiscalYear
      ]
    }
  ];

  constructor(
    private mrbauConventionsService : MrbauConventionsService,
    private mrbauCommonService : MrbauCommonService,
    private mrbauArchiveModelService: MrbauArchiveModelService,
    private notificationService: NotificationService,
    private nodesApiService: NodesApiService,
    private mrbauFormLibraryService: MrbauFormLibraryService,
    private dialogRef: MatDialogRef<MrbauInboxAssignDialogComponent>,
    private store: Store<AppStore>,
    @Inject(MAT_DIALOG_DATA) public data: {payload: any}
    )
  {
    super();
    this.fields = this.fieldsMain;

    // make all fields mandatory
    for (const f of this.fields)
    {
      if (f.fieldGroup) {
        for (const fg of f.fieldGroup)
        {
          if (fg.props) {
            fg.props.required = true;
          }
        }
      }
    }
    const date = new Date();
    this.model['mrba:archivedDateValue'] = this.mrbauCommonService.getFormDateValue(date);
    this.model['mrba:organisationUnit'] = this.mrbauConventionsService.getDefaultOrganisationUnit();
    this.model['mrba:fiscalYear'] = date.getFullYear();
  }

  override ngOnInit(): void {
    // reset touched attribute for each FormlyFieldConfig control to avoid validation message on dialog open
    this.fields.forEach((val) => {val.fieldGroup?.forEach((x)=> x.formControl?.markAsUntouched())});

    this.dialogRef.afterClosed().subscribe(result => {
      this.onDialogClose(result);
    });
  }

  onDialogClose(result : boolean)
  {
    if (result)
    {
      const selection = this.data.payload as SelectionState;
      selection.nodes.forEach((node) => {
        this.categorizeNode(node.entry);
      });
    }
  }

  categorizeNode(node:Node) {
    const docCategory : EMRBauDocumentCategory = this.model.archiveModelTypes;
    const nodeType = this.mrbauArchiveModelService.getArchiveModelNodeTye(docCategory);
    const taskCategory = MRBauTask.getCategoryForArchiveDocument(docCategory);
    //console.log(nodeType);
    if (!nodeType)
    {
      this.notificationService.showError('Fehler: NodeType nicht gefunden!');
      return;
    }

    // execute sequentially !
    this.changeDocumentType(node, nodeType) // adapt document type and set receive time stamp and fiscal year
    .then(() => {return this.doCreateTask(node, taskCategory, docCategory, EMRBauTaskStatus.STATUS_NEW);}) // create and assign a new task
    .then(() => this.doNotify())
    .catch((error) => {
      //console.log(error);
      this.notificationService.showError('Fehler: '+this.mrbauCommonService.getErrorMessage(error));
    });
  }

  changeDocumentType(node :Node, nodeType : string) : Promise<any>
  {
    let nodeBody : NodeBodyUpdate =  {
      nodeType: nodeType,
      properties: {
        //"mrba:mrBauId"
        "mrba:fiscalYear"        : this.model['mrba:fiscalYear'],
        "mrba:archivedDateValue" : this.model['mrba:archivedDateValue'],
        "mrba:organisationUnit"  : this.model['mrba:organisationUnit'],
      }
    };
    return this.nodesApiService.nodesApi.updateNode(node.id, nodeBody, {});
  }

  doCreateTask(node :Node, taskCategory : EMRBauTaskCategory, docCategory? : EMRBauDocumentCategory, status?: EMRBauTaskStatus) : Promise<any>
  {
    return new Promise((resolve, reject) => {
      this.mrbauCommonService.getCurrentUser()
      .then((user) => {
        let currentUser = user.entry.id;
        let defaultAssignedUser = this.mrbauConventionsService.getNewTaskDefaultAssignedUserId(taskCategory);
        if (!defaultAssignedUser) {
          defaultAssignedUser = currentUser;
        }
        const contentTypes = ['application/json'];
        const pathParams = {'nodeId': '-root-' };
        const accepts = ['application/json'];
        const postBody = `
        {
          "name": "-",
          "nodeType": "${MRBauTask.MRBT_TASK}",
          "relativePath": "${MRBauTask.TASK_RELATIVE_ROOT_PATH}",
          "properties":{
            "mrbt:category": ${taskCategory},
            "mrbt:status": ${status ? status : EMRBauTaskStatus.STATUS_NEW},
            "mrbt:priority": 2,
            "mrbt:description": "${this.mrbauArchiveModelService.getTaskDescription(taskCategory, docCategory)}",
            "mrbt:assignedUserName": "${defaultAssignedUser}",
            "mrbt:dueDateValue": "${this.mrbauConventionsService.getTaskDueDateValue(taskCategory)}"
          },
          "targets": [{"targetId":"${node.id}","assocType":"mrbt:associatedDocument"}]
        }`;
        //console.log(postBody);
         return this.nodesApiService.nodesApi.apiClient.callApi("/nodes/{nodeId}/children", "POST", pathParams, {}, {}, {}, postBody, contentTypes, accepts);
      })
      .then((data) => resolve(data))
      .catch(error => reject(error))
    });
  }

  doNotify()
  {
    this.notificationService.showInfo('Aufgabe erfolgreich erstellt');
    this.store.dispatch(new ReloadDocumentListAction());
  }
}
