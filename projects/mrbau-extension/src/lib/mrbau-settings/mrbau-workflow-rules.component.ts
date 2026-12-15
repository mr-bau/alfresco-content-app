import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog } from '@angular/material/dialog';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { firstValueFrom } from 'rxjs';
import {
  IMrbauDbService_mrba_area_role,
  IMrbauDbService_mrba_invoice_rule,
  IMrbauInvoiceRuleRequirements,
  IMrbauResolvedAreaRoles,
  MrbauDbService,
} from '../services/mrbau-db.service';
import { MrbauCommonService } from '../services/mrbau-common.service';
import { ISelectFormOptions, MrbauConventionsService } from '../services/mrbau-conventions.service';
import { MrbauConfirmTaskDialogComponent } from '../dialogs/mrbau-confirm-task-dialog/mrbau-confirm-task-dialog.component';

type AreaRoleField = 'centralInvoiceReviewer' | 'centralController' | 'divisionManager' | 'managingDirector';

const PATTERN_REGEX = /^([0-9][0-9-]{0,63})?$/;

/**
 * Maintenance of the workflow configuration in the mysql app:
 * - responsible persons per area (central invoice review, central control, division manager, managing director)
 * - invoice rules (which roles are required depending on area, invoice category/type and net amount)
 * The evaluation itself is done by the mysql app (src/rules.js).
 */
@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, MatTooltipModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'mrbau-workflow-rules',
  template: `
    <p class="mrbau-rules-hint">
      Zugeordnet wird über den Anfang der Kostenstelle bzw. des Kostenträgers. Der Bereich sind die ersten zwei Ziffern:
      „93“ trifft 93-9000 und 93125001. Längere Präfixe sind Ausnahmen, ein leerer Präfix ist der Default.
      Präfixe sind reine Zeichenanfänge: „12-210“ trifft auch „12-2105“. Soll nur ein Abschnitt passen, mit „-“ abschließen.
    </p>

    <h2>Zuständige je Bereich</h2>
    <p class="mrbau-rules-hint">Je Rolle gilt der längste passende Präfix, bei dem die Rolle gesetzt ist, zuletzt der Default.</p>
    <button mat-raised-button color="primary" type="button" (click)="editAreaRole()">Neuer Eintrag</button>
    <table class="mrbau-rules-table">
      <tr><th>Präfix</th><th>Beschreibung</th><th>Zentrale Rechnungsprüfung</th><th>Zentrale Kontrolle</th><th>Bereichsleiter</th><th>GF</th><th></th></tr>
      <tr *ngFor="let row of areaRoles">
        <td><b>{{ patternLabel(row.mrba_pattern) }}</b></td>
        <td>{{ row.description }}</td>
        <td>{{ userLabel(row.centralInvoiceReviewer) }}</td>
        <td>{{ userLabel(row.centralController) }}</td>
        <td>{{ userLabel(row.divisionManager) }}</td>
        <td>{{ userLabel(row.managingDirector) }}</td>
        <td class="mrbau-rules-actions">
          <button mat-icon-button type="button" matTooltip="Ändern" (click)="editAreaRole(row)"><mat-icon>edit</mat-icon></button>
          <button mat-icon-button type="button" matTooltip="Löschen" (click)="deleteAreaRole(row)"><mat-icon>delete</mat-icon></button>
        </td>
      </tr>
      <tr *ngIf="areaRoles.length === 0"><td colspan="7">Keine Einträge</td></tr>
    </table>

    <h2>Rechnungsregeln</h2>
    <p class="mrbau-rules-hint">
      Gibt es für einen Fall (Präfix, Kategorie, Typ) mindestens eine aktive Bereichsregel, gelten nur die Bereichsregeln, sonst die Default-Regeln.
      Alle zutreffenden Regeln werden addiert. Die Betragsgrenze bezieht sich auf den Netto-Betrag („ab“).
      Achtung: Hat ein Bereich eine eigene Regel für einen Fall, muss er für diesen Fall alle nötigen Grenzen selbst anlegen.
    </p>
    <button mat-raised-button color="primary" type="button" (click)="editInvoiceRule()">Neue Regel</button>
    <table class="mrbau-rules-table">
      <tr><th>Aktiv</th><th>Präfix</th><th>Kategorie</th><th>Typ</th><th>ab Netto</th><th>verlangt</th><th>Beschreibung</th><th></th></tr>
      <tr *ngFor="let rule of invoiceRules" [class.mrbau-rules-inactive]="!rule.active">
        <td><mat-icon>{{ rule.active ? 'check_box' : 'check_box_outline_blank' }}</mat-icon></td>
        <td><b>{{ patternLabel(rule.mrba_pattern) }}</b></td>
        <td>{{ rule.invoiceCategory || 'alle' }}</td>
        <td>{{ rule.invoiceType || 'alle' }}</td>
        <td>{{ rule.minNetAmountCents != null ? (rule.minNetAmountCents / 100 | currency: 'EUR') : '–' }}</td>
        <td>{{ requirementLabel(rule) }}</td>
        <td>{{ rule.description }}</td>
        <td class="mrbau-rules-actions">
          <button mat-icon-button type="button" matTooltip="Ändern" (click)="editInvoiceRule(rule)"><mat-icon>edit</mat-icon></button>
          <button mat-icon-button type="button" matTooltip="Löschen" (click)="deleteInvoiceRule(rule)"><mat-icon>delete</mat-icon></button>
        </td>
      </tr>
      <tr *ngIf="invoiceRules.length === 0"><td colspan="8">Keine Regeln</td></tr>
    </table>

    <h2>Regeln testen</h2>
    <div class="mrbau-rules-test">
      <mat-form-field><mat-label>Kostenstelle / Kostenträger</mat-label><input matInput [(ngModel)]="testKt" placeholder="z. B. 93-9000" /></mat-form-field>
      <mat-form-field>
        <mat-label>Rechnungskategorie</mat-label>
        <mat-select [(ngModel)]="testCategory"><mat-option [value]="null">–</mat-option><mat-option *ngFor="let o of categoryOptions" [value]="o.value">{{ o.label }}</mat-option></mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Rechnungstyp</mat-label>
        <mat-select [(ngModel)]="testType"><mat-option [value]="null">–</mat-option><mat-option *ngFor="let o of typeOptions" [value]="o.value">{{ o.label }}</mat-option></mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>Netto-Betrag [€]</mat-label><input matInput type="number" min="0" step="0.01" [(ngModel)]="testNetAmount" /></mat-form-field>
      <button mat-raised-button color="primary" type="button" [disabled]="!testKt" (click)="test()">Prüfen</button>
    </div>
    <div *ngIf="testRoles" class="mrbau-rules-result">
      <div *ngFor="let f of roleFields">
        {{ roleLabels[f] }}: <b>{{ userLabel(testRoles[f].value) || 'nicht gesetzt' }}</b>
        <span *ngIf="testRoles[f].pattern !== null"> (aus {{ patternLabel(testRoles[f].pattern) }})</span>
      </div>
      <div *ngIf="testRequirements">
        Verlangt: <b>{{ requirementLabel(testRequirements) }}</b>
        ({{ sourceLabels[testRequirements.source] }}<span *ngIf="testRequirements.matchedRuleIds.length">, ausgelöst durch {{ testRequirements.matchedRuleIds.length }} Regel(n)</span>)
      </div>
    </div>
  `,
  styleUrls: ['./mrbau-settings.component.scss'],
})
export class MrbauWorkflowRulesComponent implements OnInit {
  areaRoles: IMrbauDbService_mrba_area_role[] = [];
  invoiceRules: IMrbauDbService_mrba_invoice_rule[] = [];
  categoryOptions: ISelectFormOptions[] = [];
  typeOptions: ISelectFormOptions[] = [];

  readonly roleFields: AreaRoleField[] = ['centralInvoiceReviewer', 'centralController', 'divisionManager', 'managingDirector'];
  readonly roleLabels: Record<AreaRoleField, string> = {
    centralInvoiceReviewer: 'Zentrale Rechnungsprüfung',
    centralController: 'Zentrale Kontrolle',
    divisionManager: 'Bereichsleiter',
    managingDirector: 'GF',
  };
  readonly sourceLabels: Record<IMrbauInvoiceRuleRequirements['source'], string> = {
    area: 'Bereichsregeln',
    default: 'Default-Regeln',
    none: 'keine Regel für diesen Fall',
  };

  testKt = '';
  testCategory: string | null = null;
  testType: string | null = null;
  testNetAmount: number | null = null;
  testRoles: IMrbauResolvedAreaRoles | null = null;
  testRequirements: IMrbauInvoiceRuleRequirements | null = null;

  private userDisplayNames = new Map<string, string>();

  constructor(
    private mrbauDbService: MrbauDbService,
    private mrbauCommonService: MrbauCommonService,
    private mrbauConventionsService: MrbauConventionsService,
    private dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.categoryOptions = this.mrbauConventionsService.getInvoiceCategoryFormOptions();
    this.typeOptions = this.mrbauConventionsService.getInvoiceTypeFormOptions();
    this.mrbauCommonService.getPeopleObservable().subscribe({
      next: (people) => people.forEach((p) => this.userDisplayNames.set(p.id, p.displayName || p.id)),
      error: (error) => this.mrbauCommonService.showError(error),
    });
    this.reload();
  }

  async reload() {
    try {
      this.areaRoles = await firstValueFrom(this.mrbauDbService.getAreaRoles());
      this.invoiceRules = await firstValueFrom(this.mrbauDbService.getInvoiceRules());
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
  }

  patternLabel(pattern: string | null | undefined): string {
    return pattern ? pattern : 'Default';
  }

  userLabel(userName: string | null | undefined): string {
    return userName ? this.userDisplayNames.get(userName) || userName : '';
  }

  requirementLabel(r: { requireCentralInvoiceReview: boolean; requireCentralControl: boolean; requireDivisionManager: boolean; requireManagingDirector: boolean }): string {
    const labels: string[] = [];
    if (r.requireCentralInvoiceReview) labels.push(this.roleLabels.centralInvoiceReviewer);
    if (r.requireCentralControl) labels.push(this.roleLabels.centralController);
    if (r.requireDivisionManager) labels.push(this.roleLabels.divisionManager);
    if (r.requireManagingDirector) labels.push(this.roleLabels.managingDirector);
    return labels.length > 0 ? labels.join(', ') : 'nichts';
  }

  // --- dialogs ---

  private patternField(): FormlyFieldConfig {
    return {
      className: 'flex-4',
      key: 'mrba_pattern',
      type: 'input',
      props: {
        label: 'Präfix (leer = Default)',
        description: 'Kostenstelle / Kostenträger oder Anfang davon, z. B. 93, 93-9000, 93125001',
        pattern: PATTERN_REGEX,
        maxLength: 64,
      },
    };
  }

  private userField(key: AreaRoleField): FormlyFieldConfig {
    return {
      fieldGroupClassName: 'flex-container-min-width',
      fieldGroup: [
        {
          className: 'flex-4',
          key,
          type: 'select',
          props: {
            label: this.roleLabels[key],
            description: 'leer = vom kürzeren Präfix bzw. vom Default übernehmen',
            options: this.mrbauCommonService.getPeopleObservable(),
            valueProp: 'id',
            labelProp: 'displayName',
          },
        },
        {
          className: 'flex-1',
          key: 'ignore:reset_' + key,
          type: 'mrbauFormlyButton',
          props: { text: 'Reset', btnType: 'default', onClick: (field: FormlyFieldConfig) => field.form?.get(key)?.setValue(null) },
        },
      ],
    };
  }

  private openDialog(title: string, buttonOK: string, fields: FormlyFieldConfig[], model: any): Promise<any> {
    const dialogRef = this.dialog.open(MrbauConfirmTaskDialogComponent, {
      data: { dialogTitle: title, dialogMsg: '', dialogButtonOK: buttonOK, callQueryData: false, fieldsMain: fields, model, payload: null },
    });
    return firstValueFrom(dialogRef.afterClosed());
  }

  private async confirmDelete(text: string): Promise<boolean> {
    const dialogRef = this.dialog.open(MrbauConfirmTaskDialogComponent, {
      data: { dialogTitle: 'Löschen', dialogMsg: text, dialogButtonOK: 'LÖSCHEN', callQueryData: false, fieldsMain: [], payload: null },
    });
    return Boolean(await firstValueFrom(dialogRef.afterClosed()));
  }

  async editAreaRole(row?: IMrbauDbService_mrba_area_role) {
    const model = row ? { ...row } : { mrba_pattern: '' };
    const fields: FormlyFieldConfig[] = [
      {
        fieldGroupClassName: 'flex-container-min-width',
        fieldGroup: [
          { fieldGroupClassName: 'flex-container-min-width', fieldGroup: [this.patternField()] },
          { fieldGroupClassName: 'flex-container-min-width', fieldGroup: [{ className: 'flex-4', key: 'description', type: 'input', props: { label: 'Beschreibung', maxLength: 256 } }] },
          ...this.roleFields.map((f) => this.userField(f)),
        ],
      },
    ];
    const result = await this.openDialog(row ? 'Zuständige ändern' : 'Zuständige anlegen', row ? 'ÄNDERN' : 'ANLEGEN', fields, model);
    if (!result) {
      return;
    }
    const data: IMrbauDbService_mrba_area_role = {
      mrba_pattern: (result.mrba_pattern || '').trim(),
      description: result.description || null,
      centralInvoiceReviewer: result.centralInvoiceReviewer || null,
      centralController: result.centralController || null,
      divisionManager: result.divisionManager || null,
      managingDirector: result.managingDirector || null,
    };
    try {
      if (row) {
        await firstValueFrom(this.mrbauDbService.updateAreaRole({ ...data, mrba_areaRoleId: row.mrba_areaRoleId }));
      } else {
        await firstValueFrom(this.mrbauDbService.addAreaRole(data));
      }
      this.mrbauCommonService.showInfo('Änderungen erfolgreich gespeichert');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
    this.reload();
  }

  async deleteAreaRole(row: IMrbauDbService_mrba_area_role) {
    if (!(await this.confirmDelete(`Zuständige für „${this.patternLabel(row.mrba_pattern)}“ löschen?`))) {
      return;
    }
    try {
      await firstValueFrom(this.mrbauDbService.deleteAreaRole(row.mrba_areaRoleId!));
      this.mrbauCommonService.showInfo('Eintrag gelöscht');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
    this.reload();
  }

  async editInvoiceRule(rule?: IMrbauDbService_mrba_invoice_rule) {
    const model = rule
      ? { ...rule, minNetAmountEuro: rule.minNetAmountCents != null ? rule.minNetAmountCents / 100 : null }
      : { mrba_pattern: '', invoiceCategory: null, invoiceType: null, minNetAmountEuro: null, active: true,
          requireCentralInvoiceReview: false, requireCentralControl: false, requireDivisionManager: false, requireManagingDirector: false };
    const all = [{ value: null, label: 'alle' }];
    const row = (field: FormlyFieldConfig): FormlyFieldConfig => ({ fieldGroupClassName: 'flex-container-min-width', fieldGroup: [field] });
    const checkbox = (key: string, label: string): FormlyFieldConfig => row({ className: 'flex-4', key, type: 'checkbox', props: { label } });
    const fields: FormlyFieldConfig[] = [
      {
        fieldGroupClassName: 'flex-container-min-width',
        fieldGroup: [
          row(this.patternField()),
          row({ className: 'flex-4', key: 'invoiceCategory', type: 'select', props: { label: 'Rechnungskategorie', options: [...all, ...this.categoryOptions] } }),
          row({ className: 'flex-4', key: 'invoiceType', type: 'select', props: { label: 'Rechnungstyp', options: [...all, ...this.typeOptions] } }),
          row({ className: 'flex-4', key: 'minNetAmountEuro', type: 'input',
                props: { label: 'ab Netto-Betrag [€]', description: 'leer = ohne Betragsgrenze', type: 'number', min: 0 } }),
          checkbox('requireCentralInvoiceReview', 'verlangt Zentrale Rechnungsprüfung'),
          checkbox('requireCentralControl', 'verlangt Zentrale Kontrolle'),
          checkbox('requireDivisionManager', 'verlangt Bereichsleiter'),
          checkbox('requireManagingDirector', 'verlangt GF'),
          row({ className: 'flex-4', key: 'description', type: 'input', props: { label: 'Beschreibung', maxLength: 256 } }),
          checkbox('active', 'aktiv'),
        ],
      },
    ];
    const result = await this.openDialog(rule ? 'Rechnungsregel ändern' : 'Rechnungsregel anlegen', rule ? 'ÄNDERN' : 'ANLEGEN', fields, model);
    if (!result) {
      return;
    }
    const amount = result.minNetAmountEuro;
    const data: IMrbauDbService_mrba_invoice_rule = {
      mrba_pattern: (result.mrba_pattern || '').trim(),
      invoiceCategory: result.invoiceCategory || null,
      invoiceType: result.invoiceType || null,
      minNetAmountCents: amount === null || amount === undefined || amount === '' ? null : Math.round(Number(amount) * 100),
      requireCentralInvoiceReview: Boolean(result.requireCentralInvoiceReview),
      requireCentralControl: Boolean(result.requireCentralControl),
      requireDivisionManager: Boolean(result.requireDivisionManager),
      requireManagingDirector: Boolean(result.requireManagingDirector),
      description: result.description || null,
      active: Boolean(result.active),
    };
    try {
      if (rule) {
        await firstValueFrom(this.mrbauDbService.updateInvoiceRule({ ...data, mrba_invoiceRuleId: rule.mrba_invoiceRuleId }));
      } else {
        await firstValueFrom(this.mrbauDbService.addInvoiceRule(data));
      }
      this.mrbauCommonService.showInfo('Änderungen erfolgreich gespeichert');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
    this.reload();
  }

  async deleteInvoiceRule(rule: IMrbauDbService_mrba_invoice_rule) {
    if (!(await this.confirmDelete(`Rechnungsregel für „${this.patternLabel(rule.mrba_pattern)}“ löschen?`))) {
      return;
    }
    try {
      await firstValueFrom(this.mrbauDbService.deleteInvoiceRule(rule.mrba_invoiceRuleId!));
      this.mrbauCommonService.showInfo('Regel gelöscht');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
    this.reload();
  }

  async test() {
    const kt = this.testKt.trim();
    try {
      this.testRoles = await firstValueFrom(this.mrbauDbService.resolveAreaRoles(kt));
      const netAmountCents = Math.round(Number(this.testNetAmount || 0) * 100);
      this.testRequirements = await firstValueFrom(this.mrbauDbService.evaluateInvoiceRules(kt, this.testCategory, this.testType, netAmountCents));
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
  }
}
