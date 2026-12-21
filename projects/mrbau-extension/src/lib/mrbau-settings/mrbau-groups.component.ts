import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { firstValueFrom } from 'rxjs';
import { MrbauCommonService } from '../services/mrbau-common.service';
import { MrbauGroupService } from '../services/mrbau-group.service';
import { getGroupDefinition, IMRBauGroupDefinition, MRBAU_FIXED_SUPER_USERS, MRBAU_GROUPS, normalizeUserName } from '../declaration/mrbau-groups';
import { MrbauConfirmTaskDialogComponent } from '../dialogs/mrbau-confirm-task-dialog/mrbau-confirm-task-dialog.component';

/**
 * Members of the user groups (definitions in declaration/mrbau-groups.ts, members in the mysql app).
 * Everybody with access to the administration sees the groups, only super users may change them.
 */
@Component({
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatTooltipModule],
  selector: 'mrbau-groups',
  template: `
    <p class="mrbau-rules-hint">
      Die Gruppen und ihre Bedeutung sind im Code festgelegt, gepflegt werden nur die Mitglieder.
      Mitglieder einer eingeschlossenen Gruppe gehören automatisch dazu. „{{ fixedSuperUsers }}“ ist immer Super-User.
      Änderungen gelten bei den anderen Benutzern spätestens nach einer Stunde oder nach dem Neuladen der Seite.
    </p>
    <table class="mrbau-rules-table">
      <tr><th>Gruppe</th><th>Beschreibung</th><th>schließt ein</th><th>Mitglieder</th><th></th></tr>
      <tr *ngFor="let group of groups">
        <td><b>{{ group.label }}</b></td>
        <td>{{ group.description }}<span *ngIf="group.tags"><br/>Tags: {{ group.tags.join(', ') }}</span></td>
        <td>{{ includesLabel(group) }}</td>
        <td>{{ membersLabel(group) }}</td>
        <td class="mrbau-rules-actions">
          <button *ngIf="canEdit" mat-icon-button type="button" matTooltip="Mitglieder ändern" (click)="editMembers(group)"><mat-icon>edit</mat-icon></button>
        </td>
      </tr>
    </table>
  `,
  styleUrls: ['./mrbau-settings.component.scss'],
})
export class MrbauGroupsComponent implements OnInit {
  /** super users only */
  @Input() canEdit = false;

  readonly groups = MRBAU_GROUPS;
  readonly fixedSuperUsers = MRBAU_FIXED_SUPER_USERS.join(', ');
  private userDisplayNames = new Map<string, string>(); // lower case id -> display name
  private people: { id: string; displayName: string }[] = [];

  constructor(
    private mrbauCommonService: MrbauCommonService,
    private mrbauGroupService: MrbauGroupService,
    private dialog: MatDialog,
  ) {}

  async ngOnInit() {
    try {
      await this.mrbauGroupService.reload();
      const people = await firstValueFrom(this.mrbauCommonService.getPeopleObservable());
      this.people = people.map((p) => ({ id: p.id, displayName: p.displayName || p.id }));
      this.people.forEach((p) => this.userDisplayNames.set(normalizeUserName(p.id), p.displayName));
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
  }

  includesLabel(group: IMRBauGroupDefinition): string {
    return group.includes.map((key) => getGroupDefinition(key)?.label ?? key).join(', ') || '–';
  }

  private userLabel(userName: string): string {
    return this.userDisplayNames.get(userName) || userName;
  }

  membersLabel(group: IMRBauGroupDefinition): string {
    const members = this.mrbauGroupService.getMembers(group.key).map((u) => this.userLabel(u));
    return members.length > 0 ? members.join(', ') : '–';
  }

  async editMembers(group: IMRBauGroupDefinition) {
    const members = this.mrbauGroupService.getMembers(group.key);
    // ids of the people list (case may differ), members unknown to Alfresco stay selectable
    const known = new Map(this.people.map((p) => [normalizeUserName(p.id), p]));
    const options = [
      ...this.people.map((p) => ({ value: p.id, label: p.displayName })),
      ...members.filter((u) => !known.has(u)).map((u) => ({ value: u, label: `${u} (unbekannt)` })),
    ];
    const model = { userNames: members.map((u) => known.get(u)?.id ?? u) };
    const fields: FormlyFieldConfig[] = [{
      fieldGroupClassName: 'flex-container-min-width',
      fieldGroup: [{ className: 'flex-4', key: 'userNames', type: 'select', props: { label: 'Mitglieder', multiple: true, options } }],
    }];
    const dialogRef = this.dialog.open(MrbauConfirmTaskDialogComponent, {
      data: { dialogTitle: `Gruppe „${group.label}“`, dialogMsg: group.description, dialogButtonOK: 'SPEICHERN', callQueryData: false, fieldsMain: fields, model, payload: null },
    });
    const result = await firstValueFrom(dialogRef.afterClosed());
    if (!result) {
      return;
    }
    try {
      await this.mrbauGroupService.setMembers(group.key, (result.userNames || []).map(normalizeUserName));
      this.mrbauCommonService.showInfo('Änderungen erfolgreich gespeichert');
    } catch (error) {
      this.mrbauCommonService.showError(error);
    }
  }
}
