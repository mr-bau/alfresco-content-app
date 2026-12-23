import { EMRBauTaskStatus } from '../mrbau-task-declarations';

// Invoice review workflow after the formal review (supplier and subcontractor invoices, liability escrows).
// Pure functions without Angular dependencies - the data is collected by MrbauWorkflowService.
//
// Steps in workflow order, each step is only performed if it is active:
//   1 central invoice review        (area role centralInvoiceReviewer)
//   2 technician review             (project auditor1)
//   3 site manager review           (project auditor2)            - skipped if the user already did the technician review
//   4 central control               (area role centralController) - skipped if the user already reviewed (1-3)
//   5 division manager approval     (area role divisionManager)   - skipped if the user already completed 1-4
//   6 managing director approval    (area role managingDirector)  - skipped if the user already completed 1-5
//   then accounting.
// Rules (stored in the mysql app, mrba_review_rules) decide per step: 'require', 'skip' or null (= default of the step).
// The mysql app only stores the configuration - resolving area roles and evaluating rules is done here.

export type MRBauReviewStepKey =
  'centralInvoiceReview' | 'technicianReview' | 'siteManagerReview' | 'centralControl' | 'divisionManagerApproval' | 'managingDirectorApproval';
export type MRBauReviewStepDecision = 'require' | 'skip' | null;
export type MRBauReviewStepKind = 'review' | 'control' | 'approval';

export interface IMRBauReviewStep {
  key: MRBauReviewStepKey;
  status: EMRBauTaskStatus;
  kind: MRBauReviewStepKind;
  label: string;
  defaultActive: boolean; // active if no rule makes a statement
  personRequired: boolean; // step is skipped if no responsible person is configured (project auditors)
}

export const MRBAU_REVIEW_STEPS: readonly IMRBauReviewStep[] = [
  { key: 'centralInvoiceReview', status: EMRBauTaskStatus.STATUS_CENTRAL_INVOICE_REVIEW, kind: 'review', label: 'Zentrale sachliche Rechnungsprüfung', defaultActive: false, personRequired: false },
  { key: 'technicianReview', status: EMRBauTaskStatus.STATUS_TECHNICIAN_REVIEW, kind: 'review', label: 'Sachliche Rechnungsprüfung Techniker', defaultActive: true, personRequired: true },
  { key: 'siteManagerReview', status: EMRBauTaskStatus.STATUS_SITE_MANAGER_REVIEW, kind: 'review', label: 'Sachliche Rechnungsprüfung Bauleiter', defaultActive: true, personRequired: true },
  { key: 'centralControl', status: EMRBauTaskStatus.STATUS_CENTRAL_CONTROL, kind: 'control', label: 'Zentrale Kontrolle', defaultActive: false, personRequired: false },
  { key: 'divisionManagerApproval', status: EMRBauTaskStatus.STATUS_DIVISION_MANAGER_APPROVAL, kind: 'approval', label: 'Freigabe Bereichsleiter', defaultActive: false, personRequired: false },
  { key: 'managingDirectorApproval', status: EMRBauTaskStatus.STATUS_MANAGING_DIRECTOR_APPROVAL, kind: 'approval', label: 'Freigabe GF', defaultActive: false, personRequired: false },
];

export interface IMRBauReviewContext {
  /** rule result per step */
  decisions: Partial<Record<MRBauReviewStepKey, MRBauReviewStepDecision>>;
  /** configured responsible user per step (area roles, project auditors), used as proposal */
  persons: Partial<Record<MRBauReviewStepKey, string | null | undefined>>;
}

export interface IMRBauReviewEntry {
  status: number;
  userName: string;
}

export function getReviewStep(status: number): IMRBauReviewStep | undefined {
  return MRBAU_REVIEW_STEPS.find((s) => s.status == status);
}

export function isReviewStatus(status: number): boolean {
  return getReviewStep(status) !== undefined;
}

function stepIndex(status: number): number {
  return MRBAU_REVIEW_STEPS.findIndex((s) => s.status == status);
}

const hasValue = (value: string | null | undefined): value is string => value !== undefined && value !== null && value.trim() !== '';
const sameUser = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// --- configuration: area roles and review rules (rows from the mysql app) ---

export type MRBauAreaRoleField = 'centralInvoiceReviewer' | 'centralController' | 'divisionManager' | 'managingDirector';
export const MRBAU_AREA_ROLE_FIELDS: readonly MRBauAreaRoleField[] = ['centralInvoiceReviewer', 'centralController', 'divisionManager', 'managingDirector'];

export interface IMRBauAreaRoleData extends Partial<Record<MRBauAreaRoleField, string | null>> {
  mrba_pattern: string; // prefix of cost centre / cost unit, '' = default
}

export interface IMRBauResolvedAreaRole {
  value: string | null;
  pattern: string | null; // matching pattern, '' = default, null = not set
}
export type MRBauResolvedAreaRoles = Record<MRBauAreaRoleField, IMRBauResolvedAreaRole>;

export interface IMRBauReviewRuleData extends Partial<Record<MRBauReviewStepKey, MRBauReviewStepDecision | undefined>> {
  mrba_reviewRuleId?: number;
  documentType?: string | null; // null = all document types
  mrba_pattern: string; // '' = default rule
  invoiceCategory?: string | null; // null = all
  invoiceType?: string | null; // null = all
  minNetAmountCents?: number | null; // "ab", inclusive
  maxNetAmountCents?: number | null; // "unter", exclusive
  active: boolean | number;
}

export interface IMRBauReviewRuleCase {
  documentType: string;
  kt: string;
  invoiceCategory?: string | null;
  invoiceType?: string | null;
  netAmountCents: number;
}

export type MRBauReviewRuleResult = Record<MRBauReviewStepKey, MRBauReviewStepDecision> & {
  /** 'area': at least one triggered rule with prefix, 'default': only rules without prefix, 'none': no rule triggered */
  source: 'area' | 'default' | 'none';
  /** all triggered rules */
  matchedRuleIds: number[];
  /** per step the rules that decided it (most specific rules with a statement for the step) */
  decidedBy: Partial<Record<MRBauReviewStepKey, number[]>>;
};

const isEmptyValue = (value: unknown) => value === undefined || value === null || value === '';

/**
 * Effective roles for a cost centre / cost unit: per role the longest matching prefix with a value,
 * the default (empty prefix) last.
 */
export function resolveAreaRoles(rows: IMRBauAreaRoleData[], kt: string): MRBauResolvedAreaRoles {
  const candidates = rows
    .filter((row) => isEmptyValue(row.mrba_pattern) || kt.startsWith(row.mrba_pattern))
    .sort((a, b) => (b.mrba_pattern || '').length - (a.mrba_pattern || '').length);
  const result = {} as MRBauResolvedAreaRoles;
  for (const field of MRBAU_AREA_ROLE_FIELDS) {
    const source = candidates.find((row) => !isEmptyValue(row[field]));
    result[field] = source ? { value: source[field] as string, pattern: source.mrba_pattern || '' } : { value: null, pattern: null };
  }
  return result;
}

const isRuleActive = (rule: IMRBauReviewRuleData) => rule.active === undefined || rule.active === null || Boolean(Number(rule.active));

const matchesCase = (rule: IMRBauReviewRuleData, c: IMRBauReviewRuleCase) =>
  (isEmptyValue(rule.documentType) || rule.documentType === c.documentType) &&
  (isEmptyValue(rule.invoiceCategory) || rule.invoiceCategory === c.invoiceCategory) &&
  (isEmptyValue(rule.invoiceType) || rule.invoiceType === c.invoiceType);

const matchesAmount = (rule: IMRBauReviewRuleData, netAmountCents: number) =>
  (isEmptyValue(rule.minNetAmountCents) || netAmountCents >= Number(rule.minNetAmountCents)) &&
  (isEmptyValue(rule.maxNetAmountCents) || netAmountCents < Number(rule.maxNetAmountCents));

/**
 * Specificity of a rule: first the length of the prefix (area rules before the default), then the number of
 * further conditions (document type, invoice category, invoice type, amount range).
 */
export function ruleSpecificity(rule: IMRBauReviewRuleData): [number, number] {
  const conditions = [
    !isEmptyValue(rule.documentType),
    !isEmptyValue(rule.invoiceCategory),
    !isEmptyValue(rule.invoiceType),
    !isEmptyValue(rule.minNetAmountCents) || !isEmptyValue(rule.maxNetAmountCents),
  ].filter(Boolean).length;
  return [(rule.mrba_pattern || '').length, conditions];
}

const compareSpecificity = (a: [number, number], b: [number, number]) => (a[0] - b[0]) || (a[1] - b[1]);

/**
 * Rule result per step for a document.
 * A rule triggers if it is active and matches the case: prefix of the cost centre / cost unit (empty = default),
 * document type, invoice category and invoice type (empty = all) and the amount range.
 * Per step only the triggered rules with a statement for the step ('require' or 'skip') count, of these the most
 * specific ones decide (ruleSpecificity); if several are equally specific, 'skip' wins. No statement -> null.
 */
export function evaluateReviewRules(rows: IMRBauReviewRuleData[], c: IMRBauReviewRuleCase): MRBauReviewRuleResult {
  const triggered = rows.filter((rule) => isRuleActive(rule)
    && (isEmptyValue(rule.mrba_pattern) || c.kt.startsWith(rule.mrba_pattern))
    && matchesCase(rule, c)
    && matchesAmount(rule, c.netAmountCents));
  const ids = (rules: IMRBauReviewRuleData[]) => rules.map((rule) => rule.mrba_reviewRuleId).filter((id): id is number => id !== undefined);
  const result = {
    source: triggered.some((rule) => !isEmptyValue(rule.mrba_pattern)) ? 'area' : (triggered.length > 0 ? 'default' : 'none'),
    matchedRuleIds: ids(triggered),
    decidedBy: {},
  } as MRBauReviewRuleResult;
  for (const step of MRBAU_REVIEW_STEPS) {
    const candidates = triggered.filter((rule) => rule[step.key] === 'require' || rule[step.key] === 'skip');
    if (candidates.length === 0) {
      result[step.key] = null;
      continue;
    }
    const best = candidates.map(ruleSpecificity).reduce((max, spec) => compareSpecificity(spec, max) > 0 ? spec : max);
    const winners = candidates.filter((rule) => compareSpecificity(ruleSpecificity(rule), best) === 0);
    result[step.key] = winners.some((rule) => rule[step.key] === 'skip') ? 'skip' : 'require';
    result.decidedBy[step.key] = ids(winners);
  }
  return result;
}

// --- reviewers ---

/** "<status>:<userName>" entries of mrbt:reviewedBy, in the order the steps were completed. */
export function parseReviewedBy(values: string[] | string | null | undefined): IMRBauReviewEntry[] {
  const list = Array.isArray(values) ? values : (hasValue(values) ? [values] : []);
  const result: IMRBauReviewEntry[] = [];
  for (const value of list) {
    const index = typeof value === 'string' ? value.indexOf(':') : -1;
    if (index > 0) {
      const status = Number(value.substring(0, index));
      const userName = value.substring(index + 1);
      if (Number.isInteger(status) && hasValue(userName)) {
        result.push({ status, userName });
      }
    }
  }
  return result;
}

export function formatReviewEntry(status: number, userName: string): string {
  return `${status}:${userName}`;
}

/** Step active according to the rules and defaults (without persons). */
export function isStepActiveByRules(step: IMRBauReviewStep, ctx: IMRBauReviewContext): boolean {
  const decision = ctx.decisions[step.key] ?? null;
  if (decision === 'skip') {
    return false;
  }
  return decision === 'require' ? true : step.defaultActive;
}

/** True if the rules skip all review steps (at least one review is still performed, see planReviewSteps). */
export function rulesSkipAllReviews(decisions: IMRBauReviewContext['decisions']): boolean {
  return MRBAU_REVIEW_STEPS.filter((s) => s.kind === 'review').every((s) => !isStepActiveByRules(s, { decisions, persons: {} }));
}

/**
 * Active steps in workflow order (without the same person check).
 * At least one review is performed: if no review step is active, the site manager review (auditor2) is used,
 * otherwise the technician review (auditor1) - the responsible user is then selected in the dialog if not configured.
 */
export function planReviewSteps(ctx: IMRBauReviewContext): IMRBauReviewStep[] {
  const active = MRBAU_REVIEW_STEPS.filter((s) => isStepActiveByRules(s, ctx) && (!s.personRequired || hasValue(ctx.persons[s.key])));
  if (!active.some((s) => s.kind === 'review')) {
    const fallbackKey: MRBauReviewStepKey = hasValue(ctx.persons.siteManagerReview) ? 'siteManagerReview' : 'technicianReview';
    const fallback = MRBAU_REVIEW_STEPS.find((s) => s.key === fallbackKey)!;
    active.push(fallback);
    active.sort((a, b) => stepIndex(a.status) - stepIndex(b.status));
  }
  return active;
}

/** Steps whose completion by the same user makes this step unnecessary. */
function previousStepsForSamePersonCheck(step: IMRBauReviewStep): IMRBauReviewStep[] {
  const index = stepIndex(step.status);
  switch (step.kind) {
    case 'control':
      return MRBAU_REVIEW_STEPS.filter((s) => s.kind === 'review');
    case 'approval':
      return MRBAU_REVIEW_STEPS.slice(0, index);
    default:
      // site manager review: not again if the technician review was done by the same user
      return step.key === 'siteManagerReview' ? MRBAU_REVIEW_STEPS.filter((s) => s.key === 'technicianReview') : [];
  }
}

/** True if userName already completed one of the steps that make this step unnecessary. */
export function isAlreadyReviewedBy(step: IMRBauReviewStep, userName: string | null | undefined, entries: IMRBauReviewEntry[]): boolean {
  if (!hasValue(userName)) {
    return false;
  }
  const statuses = previousStepsForSamePersonCheck(step).map((s) => s.status as number);
  return entries.some((e) => statuses.includes(e.status) && sameUser(e.userName, userName));
}

/**
 * Next step after currentStatus (STATUS_FORMAL_REVIEW or a review step), null = accounting.
 * Steps whose configured person already completed a relevant previous step are skipped.
 * The service additionally skips a step if the user selected in the dialog already completed one (isAlreadyReviewedBy).
 */
export function nextReviewStep(currentStatus: number, ctx: IMRBauReviewContext, entries: IMRBauReviewEntry[]): IMRBauReviewStep | null {
  const currentIndex = stepIndex(currentStatus); // -1 for the formal review
  for (const step of planReviewSteps(ctx)) {
    if (stepIndex(step.status) <= currentIndex) {
      continue;
    }
    if (isAlreadyReviewedBy(step, ctx.persons[step.key], entries)) {
      continue;
    }
    return step;
  }
  return null;
}

/**
 * Previous step for "Zurück", based on the completed steps (null = no completed step, caller decides):
 * - approvals: the last completed review step
 * - other review steps: the last completed step before the current one
 * - accounting (or any other status after the review steps): the last completed step
 */
export function previousReviewEntry(currentStatus: number, entries: IMRBauReviewEntry[]): IMRBauReviewEntry | null {
  const step = getReviewStep(currentStatus);
  const currentIndex = step ? stepIndex(step.status) : MRBAU_REVIEW_STEPS.length;
  for (let i = entries.length - 1; i >= 0; i--) {
    const entryStep = getReviewStep(entries[i].status);
    if (!entryStep || stepIndex(entryStep.status) >= currentIndex) {
      continue;
    }
    if (step?.kind === 'approval' && entryStep.kind !== 'review') {
      continue;
    }
    return entries[i];
  }
  return null;
}

// --- after accounting: booked (221) -> send invoice correction (223) -> workflow all set (207) ---
// The users who completed 206 / 221 / 223 are recorded in mrbt:reviewedBy as well (for "Zurück").

/** Fixed user for booked invoices (waiting for payment). */
export const MRBAU_BOOKED_TASK_USER = 'admin';

/** True if the task went through the invoice review workflow (tasks of the old workflow continue as before). */
export function hasInvoiceReviewEntries(entries: IMRBauReviewEntry[]): boolean {
  return entries.some((e) => isReviewStatus(e.status));
}

/** Last completed entry with one of the statuses, null if none. */
export function lastEntryOf(entries: IMRBauReviewEntry[], statuses: number[]): IMRBauReviewEntry | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    if (statuses.includes(entries[i].status)) {
      return entries[i];
    }
  }
  return null;
}

/** True if there is a completed step to go back to (otherwise "Zurück" leads to the formal review). */
export function hasPreviousReviewEntry(currentStatus: number, reviewedBy: string[] | null | undefined): boolean {
  return previousReviewEntry(currentStatus, parseReviewedBy(reviewedBy)) !== null;
}
