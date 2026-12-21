import { SelectionState } from '@alfresco/adf-extensions';
import { Node } from '@alfresco/js-api';
import { Component, Inject, OnInit, ViewEncapsulation } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { MrbauBaseDialogComponent } from '../mrbau-base-dialog/mrbau-base-dialog.component';
import { MrbauNewTaskDialogComponent } from '../mrbau-new-task-dialog/mrbau-new-task-dialog.component';
import { CONST } from '../../declaration/mrbau-global-declarations';
import { MrbauCommonService } from '../../services/mrbau-common.service';
import { NodesApiService } from '@alfresco/adf-content-services';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormlyMaterialModule } from '@ngx-formly/material';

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
  ],
  selector: 'mrbau-tag-done-docs-dialog',
  template: `
  <h2 mat-dialog-title>Verknüpfte Dokumente mit "Erledigt" markieren</h2>
  <p class="mat-dialog-text">Alle mit dem Haupt-Dokument verknüpften Dokumente erhalten den Tag "Erledigt".</p>
  <mat-dialog-content>
    <form [formGroup]="form">
      <formly-form [form]="form" [fields]="fields" [options]="options" [model]="model" (modelChange)="modelChangeEvent()"></formly-form>
    </form>
  </mat-dialog-content>
  <mat-dialog-actions align="end">
    <!-- The mat-dialog-close directive optionally accepts a value as a result for the dialog. -->
    <button mat-button color="primary" [mat-dialog-close]="true" [disabled]="formIsInValid()">Tag Anwenden</button>
    <button mat-button mat-dialog-close>ABBRECHEN</button>
  </mat-dialog-actions>
  `,
  styleUrls: ['../mrbau-dialog-global.scss', '../../form/mrbau-form-global.scss',],
  encapsulation: ViewEncapsulation.None
})
export class MrbauTagDoneLinkedDocsDialogComponent extends MrbauBaseDialogComponent implements OnInit {
  nodes : Node[] = [];

  override fields : FormlyFieldConfig[] = [
    {
      fieldGroupClassName: 'flex-container-min-width',
      fieldGroup: [
        {
          className: 'flex-4',
          key: 'selectDocTypes',
          type: 'select',
          props: {
            label: 'Dokument-Art Filter',
            placeholder: 'Tag für alle Dokument erstellen',
            description: 'Einschränken auf die ausgewählte Dokument-Art (optional)',
            required: false,
            multiple: true,
            selectAllOption: 'Alles Auswählen',
            options: [
              { label: "Lieferschein",       value : "mrba:deliveryNote"},
              { label: "Rechnung",           value : "mrba:invoice"},
              { label: "Rechnungsprüfblatt", value : "mrba:invoiceReviewSheet"},
            ],
          },

          hooks: {},
          validators: { },
        },
      ]
    }
  ];

  constructor(
              private nodesApiService : NodesApiService,
              private mrbauCommonService : MrbauCommonService,
              private dialogRef: MatDialogRef<MrbauNewTaskDialogComponent>, @Inject(MAT_DIALOG_DATA) public data: {payload: any}
  ) {
    super();

    if (data && data.payload)
    {
      const selection = data.payload as SelectionState;
      selection.nodes.forEach(nodeEntry => {
        this.nodes.push(nodeEntry.entry);
      });
    }
  }

  override ngOnInit(): void {
    this.dialogRef.afterClosed().subscribe(result => {
      this.onDialogClose(result);
    });
  }

  async onDialogClose(result : boolean)
  {
    if (result)
    {
      await this.mrbauCommonService.ensureGroupsLoaded().catch(() => undefined);
      if (!this.mrbauCommonService.isTagManagerUser())
      {
        this.mrbauCommonService.showError("Keine ausreichende Berechtigung für Benutzer!");
        return;
      }

      try {
        for (let i=0; i< this.nodes.length; i++)
        {
          let docs : Node[] = [];

          // add document
          const node = this.nodes[i];
          docs.push(node);

          // get linked documents
          const targestAssociations = await this.nodesApiService.nodesApi.listTargetAssociations(node.id, {skipCount:0, maxItems: 999, include: CONST.GET_NODE_DEFAULT_INCLUDE});
          if (targestAssociations?.list?.entries) {
            for (let k=0; k<targestAssociations.list.entries.length; k++) {
              const targetDoc = targestAssociations.list.entries[k];
              docs.push(targetDoc.entry);
            }
          }
          // filter documents
          const selectedDocTypes : string[] = this.model.selectDocTypes;
          if (selectedDocTypes && selectedDocTypes.length > 0) {
            docs = docs.filter((doc) => selectedDocTypes.indexOf(doc.nodeType) >= 0)
          }

          // tag documents
          for (let i=0; i<docs.length; i++) {
            await this.mrbauCommonService.addTag(docs[i].id, this.mrbauCommonService.DEFAULT_TAG_ERLEDIGT.toLowerCase());
          }
        }
        this.mrbauCommonService.showInfo("Tags wurden erfolgreich angewendet");
      } catch(error : any) {
        console.log(error);
        this.mrbauCommonService.showError(error);
      }
    }
  }

  override modelChangeEvent()
  {
  }
}

