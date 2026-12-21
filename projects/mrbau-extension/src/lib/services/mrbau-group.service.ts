import { Injectable, OnDestroy } from '@angular/core';
import { AuthenticationService } from '@alfresco/adf-core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { MrbauDbService } from './mrbau-db.service';
import { buildGroupMembers, getTagsForUser, isGroupMember, isTagManager, MRBauGroupKey, MRBauGroupMembers, normalizeUserName } from '../declaration/mrbau-groups';

/**
 * Members of the user groups (declaration/mrbau-groups.ts), stored in the mysql app.
 * Loaded on first use and reloaded every hour; the checks are synchronous (templates, form expressions) and
 * answer from the cache - code that evaluates a group only once has to await ensureLoaded() first.
 */
@Injectable({
  providedIn: 'root'
})
export class MrbauGroupService implements OnDestroy {
  static readonly RELOAD_INTERVAL_MS = 60 * 60 * 1000;
  private static readonly RETRY_AFTER_ERROR_MS = 60 * 1000;

  private members: MRBauGroupMembers = new Map();
  private loadedAt = 0;
  private lastErrorAt = 0;
  private loading: Promise<void> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  /** true as soon as the members have been loaded once */
  readonly loaded$ = new BehaviorSubject<boolean>(false);

  constructor(
    private mrbauDbService: MrbauDbService,
    private authenticationService: AuthenticationService,
  ) {}

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private isStale(): boolean {
    return Date.now() - this.loadedAt >= MrbauGroupService.RELOAD_INTERVAL_MS;
  }

  /** Loads the members if not loaded yet or older than one hour. */
  ensureLoaded(): Promise<void> {
    return this.isStale() ? this.reload() : Promise.resolve();
  }

  /** Reloads the members (parallel calls share one request). On error the previous members stay in use. */
  reload(): Promise<void> {
    if (!this.loading) {
      this.loading = firstValueFrom(this.mrbauDbService.getGroupMembers())
        .then((rows) => {
          this.members = buildGroupMembers(rows);
          this.loadedAt = Date.now();
          this.loaded$.next(true);
          this.startTimer();
        })
        .catch((error) => {
          this.lastErrorAt = Date.now();
          throw error;
        })
        .finally(() => {
          this.loading = null;
        });
    }
    return this.loading;
  }

  private startTimer() {
    if (!this.timer) {
      this.timer = setInterval(() => {
        if (this.authenticationService.isLoggedIn()) {
          this.reload().catch((error) => console.error('Reloading the user groups failed', error));
        }
      }, MrbauGroupService.RELOAD_INTERVAL_MS);
    }
  }

  /** Called by the synchronous checks: load in the background if needed (not more than once a minute after an error). */
  private loadInBackground() {
    if (this.isStale() && !this.loading && Date.now() - this.lastErrorAt >= MrbauGroupService.RETRY_AFTER_ERROR_MS) {
      this.reload().catch((error) => console.error('Loading the user groups failed', error));
    }
  }

  private currentUser(): string {
    return normalizeUserName(this.authenticationService.getEcmUsername());
  }

  /** Membership of the current user (or userName), including the included groups. */
  isMember(group: MRBauGroupKey, userName?: string): boolean {
    this.loadInBackground();
    return isGroupMember(this.members, group, userName ?? this.currentUser());
  }

  /** Tags the current user may set, undefined if the user is in no tag group. */
  getTagsForCurrentUser(): string[] | undefined {
    this.loadInBackground();
    return getTagsForUser(this.members, this.currentUser());
  }

  isTagManager(): boolean {
    this.loadInBackground();
    return isTagManager(this.members, this.currentUser());
  }

  /** Direct members of a group (without included groups), sorted. */
  getMembers(group: MRBauGroupKey): string[] {
    return [...(this.members.get(group) ?? [])].sort();
  }

  /** Replaces the members of a group (super users only, checked by the mysql app with MRBAU_AUTH_MODE log/enforce). */
  async setMembers(group: MRBauGroupKey, userNames: string[]): Promise<void> {
    await firstValueFrom(this.mrbauDbService.setGroupMembers(group, userNames));
    await this.reload();
  }
}
