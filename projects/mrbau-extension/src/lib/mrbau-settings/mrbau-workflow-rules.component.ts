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
  IMrbauDbService_mrba_review_rule,
  MrbauDbService,
  MrbauReviewStepDecision,
} from '../services/mrbau-db.service';
import { evaluateReviewRules, IMRBauReviewContext, MRBAU_REVIEW_STEPS, MRBauResolvedAreaRoles, MRBauReviewRuleResult, MRBauReviewStepKey, planReviewSteps, resolveAreaRoles, rulesSkipAllReviews } from '../declaration/doc/mrbau-invoice-review';
import { MrbauCommonService } from '../services/mrbau-common.service';
import { ISelectFormOptions, MrbauConventionsService } from '../services/mrbau-conventions.service';
import { MrbauConfirmTaskDialogComponent } from '../dialogs/mrbau-confirm-task-dialog/mrbau-confirm-task-dialog.component';

type AreaRoleField = 'centralInvoiceReviewer' | 'centralController' | 'divisionManager' | 'managingDirector';

const PATTERN_REGEX = /^([0-9][0-9-]{0,63})?$/;

// document types with the invoice review workflow (the mysql app accepts any document type)
const REVIEW_DOCUMENT_TYPES: { value: string; label: string }[] = [
  { value: 'mrba:invoice', label: 'Rechnung' },
  { value: 'mrba:liabilityEscrow', label: 'Haftrücklass' },
];

const DECISION_OPTIONS = [
  { value: null, label: 'keine Angabe' },
  { value: 'require', label: 'verlangen' },
  { value: 'skip', label: 'überspringen' },
];

interface ITestStep { label: string; user: string; }

/**
 * Maintenance of the workflow configuration in the mysql app:
 * - responsible persons per area (central invoice review, central control, division manager, managing director)
 * - review rules (which steps of the invoice review workflow are required or skipped depending on
 *   document type, area, invoice category/type and net amount)
 * The mysql app only stores the configuration, it is evaluated in declaration/doc/mrbau-invoice-review.ts
 * (the same code as in the workflow).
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

    <h2>Prüfregeln (Rechnung, Haftrücklass)</h2>
    <p class="mrbau-rules-hint">
      Nach der formalen Prüfung: Zentrale sachliche Rechnungsprüfung, Prüfung Techniker, Prüfung Bauleiter, Zentrale Kontrolle,
      Freigabe Bereichsleiter, Freigabe GF, Buchen. Ohne Regel sind nur die Prüfungen durch Techniker und Bauleiter aktiv
      (sofern im Projekt gesetzt). Je Schritt kann eine Regel ihn verlangen oder überspringen („keine Angabe“ überlässt es den anderen Regeln).
      Regeln mit Dokument „alle“ gelten für Rechnung und Haftrücklass gleichermaßen (ebenso Kategorie und Typ „alle“).
      Je Schritt entscheidet die spezifischste zutreffende Regel: zuerst der längere Präfix (Bereich vor Default),
      dann die Zahl der gesetzten Bedingungen (Dokument, Kategorie, Typ, Betragsgrenze). Bei gleich spezifischen Regeln hat Überspringen Vorrang.
      Betragsgrenzen beziehen sich auf den Netto-Betrag (geprüft, sonst laut Dokument): „ab“ einschließlich, „unter“ ausschließlich.
      Mindestens eine sachliche Prüfung erfolgt immer (Bauleiter, sonst Techniker, sonst Auswahl im Dialog).
      Die Prüfung durch den Bauleiter entfällt, wenn er schon als Techniker geprüft hat. Kontrolle und Freigaben entfallen, wenn die Person einen vorherigen Schritt schon bearbeitet hat.
    </p>
    <button mat-raised-button color="primary" type="button" (click)="editReviewRule()">Neue Regel</button>
    <table class="mrbau-rules-table">
      <tr><th>Aktiv</th><th>Dokument</th><th>Präfix</th><th>Kategorie</th><th>Typ</th><th>Netto</th><th>verlangt</th><th>übersprungen</th><th>Beschreibung</th><th></th></tr>
      <tr *ngFor="let rule of reviewRules" [class.mrbau-rules-inactive]="!rule.active">
        <td><mat-icon>{{ rule.active ? 'check_box' : 'check_box_outline_blank' }}</mat-icon></td>
        <td>{{ documentTypeLabel(rule.documentType) }}</td>
        <td><b>{{ patternLabel(rule.mrba_pattern) }}</b></td>
        <td>{{ rule.invoiceCategory || 'alle' }}</td>
        <td>{{ rule.invoiceType || 'alle' }}</td>
        <td>{{ amountLabel(rule) }}</td>
        <td>{{ stepsLabel(rule, 'require') }}</td>
        <td>
          {{ stepsLabel(rule, 'skip') }}
          <mat-icon *ngIf="skipsAllReviews(rule)" class="mrbau-rules-warning"
            matTooltip="Überspringt alle sachlichen Prüfungen - es wird trotzdem durch den Bauleiter bzw. Techniker geprüft">warning</mat-icon>
        </td>
        <td>{{ rule.description }}</td>
        <td class="mrbau-rules-actions">
          <button mat-icon-button type="button" matTooltip="Ändern" (click)="editReviewRule(rule)"><mat-icon>edit</mat-icon></button>
          <button mat-icon-button type="button" matTooltip="Löschen" (click)="deleteReviewRule(rule)"><mat-icon>delete</mat-icon></button>
        </td>
      </tr>
      <tr *ngIf="reviewRules.length === 0"><td colspan="10">Keine Regeln</td></tr>
    </table>

    <h2>Regeln testen</h2>
    <div class="mrbau-rules-test">
      <mat-form-field>
        <mat-label>Dokument</mat-label>
        <mat-select [(ngModel)]="testDocumentType"><mat-option *ngFor="let o of documentTypes" [value]="o.value">{{ o.label }}</mat-option></mat-select>
      </mat-form-field>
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
      <div *ngIf="testProjectInfo">{{ testProjectInfo }}</div>
      <div *ngIf="testResult">
        Regeln: verlangt <b>{{ stepsLabel(testResult, 'require') }}</b>, übersprungen <b>{{ stepsLabel(testResult, 'skip') }}</b>
        ({{ sourceLabels[testResult.source] }}<span *ngIf="testResult.matchedRuleIds.length">, {{ testResult.matchedRuleIds.length }} Regel(n) treffen zu</span>)
        <ul class="mrbau-rules-steps">
          <li *ngFor="let d of decisions(testResult)">{{ d }}</li>
        </ul>
      </div>
      <div *ngIf="testSteps">
        Ablauf (ohne Überspringen wegen gleicher Person):
        <ol class="mrbau-rules-steps">
          <li *ngFor="let step of testSteps">{{ step.label }}: <b>{{ step.user }}</b></li>
          <li>Buchen</li>
        </ol>
      </div>
    </div>
  `,
  styleUrls: ['./mrbau-settings.component.scss'],
})
export class MrbauWorkflowRulesComponent implements OnInit {
  areaRoles: IMrbauDbService_mrba_area_role[] = [];
  reviewRules: IMrbauDbService_mrba_review_rule[] = [];
  readonly documentTypes = REVIEW_DOCUMENT_TYPES;
  categoryOptions: ISelectFormOptions[] = [];
  typeOptions: ISelectFormOptions[] = [];

  readonly roleFields: AreaRoleField[] = ['centralInvoiceReviewer', 'centralController', 'divisionManager', 'managingDirector'];
  readonly roleLabels: Record<AreaRoleField, string> = {
    centralInvoiceReviewer: 'Zentrale Rechnungsprüfung',
    centralController: 'Zentrale Kontrolle',
    divisionManager: 'Bereichsleiter',
    managingDirector: 'GF',
  };
  readonly sourceLabels: Record<MRBauReviewRuleResult['source'], string> = {
    area: 'mit Bereichsregeln',
    default: 'nur Default-Regeln',
    none: 'keine Regel trifft zu',
  };

  testDocumentType = REVIEW_DOCUMENT_TYPES[0].value;
  testKt = '';
  testCategory: string | null = null;
  testType: string | null = null;
  testNetAmount: number | null = null;
  testRoles: MRBauResolvedAreaRoles | null = null;
  testResult: MRBauReviewRuleResult | null = null;
  testSteps: ITestStep[] | null = null;
  testProjectInfo: string | null = null;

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
      this.reviewRules = await firstValueFrom(this.mrbauDbService.getReviewRules());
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

  documentTypeLabel(documentType: string | null | undefined): string {
    if (!documentType) {
      return 'alle';
    }
    return REVIEW_DOCUMENT_TYPES.find((d) => d.value === documentType)?.label || documentType;
  }

  amountLabel(rule: IMrbauDbService_mrba_review_rule): string {
    const euro = (cents: number) => (cents / 100).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' });
    const parts: string[] = [];
    if (rule.minNetAmountCents != null) parts.push('ab ' + euro(rule.minNetAmountCents));
    if (rule.maxNetAmountCents != null) parts.push('unter ' + euro(rule.maxNetAmountCents));
    return parts.length > 0 ? parts.join(', ') : '–';
  }

  stepsLabel(r: Partial<Record<MRBauReviewStepKey, MrbauReviewStepDecision | undefined>>, decision: 'require' | 'skip'): string {
    const labels = MRBAU_REVIEW_STEPS.filter((s) => r[s.key] === decision).map((s) => s.label);
    return labels.length > 0 ? labels.join(', ') : '–';
  }

  /** test area: which rule decided which step */
  decisions(result: MRBauReviewRuleResult): string[] {
    const ruleLabel = (id: number) => {
      const rule = this.reviewRules.find((r) => r.mrba_reviewRuleId === id);
      if (!rule) {
        return '#' + id;
      }
      const parts = [this.documentTypeLabel(rule.documentType), this.patternLabel(rule.mrba_pattern), rule.invoiceCategory || 'alle Kategorien', rule.invoiceType || 'alle Typen'];
      const amount = this.amountLabel(rule);
      return (rule.description ? rule.description + ': ' : '') + parts.join(' / ') + (amount !== '–' ? ' / ' + amount : '');
    };
    return MRBAU_REVIEW_STEPS.filter((s) => result[s.key] !== null).map((s) =>
      `${s.label}: ${result[s.key] === 'skip' ? 'überspringen' : 'verlangen'} – entschieden durch ${(result.decidedBy[s.key] ?? []).map(ruleLabel).join('; ')}`);
  }

  skipsAllReviews(rule: IMrbauDbService_mrba_review_rule): boolean {
    return rulesSkipAllReviews(rule);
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

  async editReviewRule(rule?: IMrbauDbService_mrba_review_rule) {
    const euro = (cents: number | null | undefined) => (cents != null ? cents / 100 : null);
    const model: any = rule
      ? { ...rule, minNetAmountEuro: euro(rule.minNetAmountCents), maxNetAmountEuro: euro(rule.maxNetAmountCents) }
      : { documentType: REVIEW_DOCUMENT_TYPES[0].value, mrba_pattern: '', invoiceCategory: null, invoiceType: null, minNetAmountEuro: null, maxNetAmountEuro: null, active: true };
    for (const step of MRBAU_REVIEW_STEPS) {
      model[step.key] = model[step.key] ?? null;
    }
    const all = [{ value: null, label: 'alle' }];
    // rules for other document types (created elsewhere) stay editable
    model.documentType = model.documentType || null;
    const documentTypes: { value: string | null; label: string }[] = [{ value: null, label: 'alle (Rechnung und Haftrücklass)' }, ...REVIEW_DOCUMENT_TYPES];
    if (model.documentType && !REVIEW_DOCUMENT_TYPES.some((d) => d.value === model.documentType)) {
      documentTypes.push({ value: model.documentType, label: model.documentType });
    }
    const row = (...fields: FormlyFieldConfig[]): FormlyFieldConfig => ({ fieldGroupClassName: 'flex-container-min-width', fieldGroup: fields });
    const amountField = (key: string, label: string): FormlyFieldConfig =>
      ({ className: 'flex-2', key, type: 'input', props: { label, description: 'leer = ohne Grenze', type: 'number', min: 0 } });
    const fields: FormlyFieldConfig[] = [
      {
        fieldGroupClassName: 'flex-container-min-width',
        fieldGroup: [
          row({ className: 'flex-4', key: 'documentType', type: 'select', props: { label: 'Dokument', options: documentTypes } }),
          row(this.patternField()),
          row({ className: 'flex-4', key: 'invoiceCategory', type: 'select', props: { label: 'Rechnungskategorie', description: 'nur Rechnungen', options: [...all, ...this.categoryOptions] } }),
          row({ className: 'flex-4', key: 'invoiceType', type: 'select', props: { label: 'Rechnungstyp', options: [...all, ...this.typeOptions] } }),
          row(amountField('minNetAmountEuro', 'ab Netto-Betrag [€]'), amountField('maxNetAmountEuro', 'unter Netto-Betrag [€]')),
          ...MRBAU_REVIEW_STEPS.map((step) => row({ className: 'flex-4', key: step.key, type: 'select', props: { label: step.label, options: DECISION_OPTIONS } })),
          row({ className: 'flex-4', key: 'description', type: 'input', props: { label: 'Beschreibung', maxLength: 256 } }),
          row({ className: 'flex-4', key: 'active', type: 'checkbox', props: { label: 'aktiv' } }),
        ],
      },
    ];
    const result = await this.openDialog(rule ? 'Prüfregel ändern' : 'Prüfregel anlegen', rule ? 'ÄNDERN' : 'ANLEGEN', fields, model);
    if (!result) {
      return;
    }
    const cents = (amount: any) => (amount === null || amount === undefined || amount === '' ? null : Math.round(Number(amount) * 100));
    const data: IMrbauDbService_mrba_review_rule = {
      documentType: result.documentType || null,
      mrba_pattern: (result.mrba_pattern || '').trim(),
      invoiceCategory: result.invoiceCategory || null,
      invoiceType: result.invoiceType || null,
      minNetAmountCents: cents(result.minNetAmountEuro),
      maxNetAmountCents: cents(result.maxNetAmountEuro),
      description: result.description || null,
      active: Boolean(result.active),
    };
    for (const step of MRBAU_REVIEW_STEPS) {
      data[step.key] = result[step.key] || null;
    }
    if (data.minNetAmountCents != null && data.maxNetAmountCents != null && data.maxNetAmountCents <= data.minNetAmountCents) {
      this.mrbauCommonService.showError('„unter“ muss größer als „ab“ sein - Regel nicht gespeichert.');
      return;
    }
    if (rulesSkipAllReviews(data)) {
      this.mrbauCommonService.showInfo('Hinweis: Die Regel überspringt alle sachlichen Prüfungen - es wird trotzdem durch den Bauleiter bzw. Techniker geprüft.');
    }
    try {
      if (rule) {
        await firstValueFrom(this.mrbauDbService.updateReviewRule({ ...data, mrba_reviewRuleId: rule.mrba_reviewRuleId }));
      } else {
        await firstValueFrom(this.mrbauDbService.addReviewRule(data));
      }
      this.mrbauCommonService.showInfo('Änderungen erfolgreich gespeichert');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
    this.reload();
  }

  async deleteReviewRule(rule: IMrbauDbService_mrba_review_rule) {
    if (!(await this.confirmDelete(`Prüfregel für „${this.documentTypeLabel(rule.documentType)} / ${this.patternLabel(rule.mrba_pattern)}“ löschen?`))) {
      return;
    }
    try {
      await firstValueFrom(this.mrbauDbService.deleteReviewRule(rule.mrba_reviewRuleId!));
      this.mrbauCommonService.showInfo('Regel gelöscht');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
    this.reload();
  }

  async test() {
    const kt = this.testKt.trim();
    this.testSteps = null;
    this.testProjectInfo = null;
    try {
      // same evaluation as the workflow, with the current configuration from the mysql app
      await this.reload();
      this.testRoles = resolveAreaRoles(this.areaRoles, kt);
      const netAmountCents = Math.round(Number(this.testNetAmount || 0) * 100);
      this.testResult = evaluateReviewRules(this.reviewRules, { documentType: this.testDocumentType, kt, invoiceCategory: this.testCategory, invoiceType: this.testType, netAmountCents });
      const project = await firstValueFrom(this.mrbauDbService.getProject(kt));
      if (typeof project === 'string') {
        throw new Error(project);
      }
      this.testProjectInfo = project
        ? `Projekt: Techniker ${this.userLabel(project.auditor1) || 'nicht gesetzt'}, Bauleiter ${this.userLabel(project.auditor2) || 'nicht gesetzt'}`
        : 'Kein Projekt zu dieser Kostenstelle / diesem Kostenträger gefunden.';
      const ctx: IMRBauReviewContext = {
        decisions: this.testResult,
        persons: {
          centralInvoiceReview: this.testRoles.centralInvoiceReviewer?.value,
          technicianReview: project?.auditor1,
          siteManagerReview: project?.auditor2,
          centralControl: this.testRoles.centralController?.value,
          divisionManagerApproval: this.testRoles.divisionManager?.value,
          managingDirectorApproval: this.testRoles.managingDirector?.value,
        },
      };
      this.testSteps = planReviewSteps(ctx).map((step) => ({ label: step.label, user: this.userLabel(ctx.persons[step.key]) || 'Auswahl im Dialog' }));
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
  }
}
