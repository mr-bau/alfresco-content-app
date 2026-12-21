// User groups of the ACA. The groups, their meaning and which groups include others are defined here,
// the members are stored in the mysql app (table mrba_group_members) and maintained in Administration -> Gruppen
// (super users only). Pure functions without Angular dependencies, data via MrbauGroupService.

export type MRBauGroupKey =
  'SUPER_USER' | 'SETTINGS_USER' | 'ORDER_POST_USER' | 'MR_SIGNING_USER' | 'FINISH_NOW_USER' |
  'TAGS_ALL' | 'TAGS_BAUHOF' | 'TAGS_WEITERVERRECHNUNG' |
  'ELEVATED_AUDITORS' | 'MANAGING_DIRECTORS';

// tags that may be set with the tag manager
export const MRBAU_TAG_ERLEDIGT = 'Erledigt';
export const MRBAU_TAG_ABFALLWIRTSCHAFT = 'Abfallwirtschaft';
export const MRBAU_TAG_BAUHOF = 'Bauhof';
export const MRBAU_TAG_WEITERVERRECHNUNG = 'Weiterverrechnung';
export const MRBAU_TAG_WEITERVERRECHNUNG_DONE = 'Weiterverrechnung Erledigt';
export const MRBAU_DEFAULT_TAGS = [MRBAU_TAG_ABFALLWIRTSCHAFT, MRBAU_TAG_BAUHOF, MRBAU_TAG_ERLEDIGT, MRBAU_TAG_WEITERVERRECHNUNG, MRBAU_TAG_WEITERVERRECHNUNG_DONE];

/** Always super user, also without database entry - nobody can lock themselves out. */
export const MRBAU_FIXED_SUPER_USERS: readonly string[] = ['admin'];

export interface IMRBauGroupDefinition {
  key: MRBauGroupKey;
  label: string;
  description: string;
  /** members of these groups are members of this group too */
  includes: MRBauGroupKey[];
  /** tag groups: tags the members may set */
  tags?: string[];
}

export const MRBAU_GROUPS: readonly IMRBauGroupDefinition[] = [
  { key: 'SUPER_USER', label: 'Super-User', includes: [],
    description: 'Tab „Admin“, Gruppen bearbeiten, Aufgaben löschen, Test-Menü, Konsistenzprüfung. „admin“ ist immer Super-User.' },
  { key: 'SETTINGS_USER', label: 'Einstellungen', includes: ['SUPER_USER'],
    description: 'Administration, Dokument verwerfen, Aufgabe wieder öffnen, Zusatzmenü bei Dokument-Aufgaben.' },
  { key: 'ORDER_POST_USER', label: 'Post', includes: ['SUPER_USER'],
    description: 'Zurück aus der ersten sachlichen Prüfung zur formalen Prüfung, Workflow abschließen.' },
  { key: 'MR_SIGNING_USER', label: 'MR-Signatur', includes: ['SUPER_USER'],
    description: 'Signieren und Paraphieren (Status 214), Auftrag abschließen, Signatur-Status ändern.' },
  { key: 'FINISH_NOW_USER', label: 'Ohne Freigabe beenden', includes: ['SETTINGS_USER'],
    description: 'Menüpunkt „Ohne Freigabe beenden“.' },
  { key: 'TAGS_ALL', label: 'Tags: alle', includes: [], tags: MRBAU_DEFAULT_TAGS,
    description: 'Tag-Manager mit allen Tags.' },
  { key: 'TAGS_BAUHOF', label: 'Tags: Bauhof', includes: [], tags: [MRBAU_TAG_ERLEDIGT, MRBAU_TAG_BAUHOF, MRBAU_TAG_ABFALLWIRTSCHAFT],
    description: 'Tag-Manager mit den Bauhof-Tags.' },
  { key: 'TAGS_WEITERVERRECHNUNG', label: 'Tags: Weiterverrechnung', includes: [], tags: [MRBAU_TAG_WEITERVERRECHNUNG, MRBAU_TAG_WEITERVERRECHNUNG_DONE],
    description: 'Tag-Manager mit den Weiterverrechnungs-Tags.' },
  { key: 'ELEVATED_AUDITORS', label: 'Elevated Auditors', includes: [],
    description: 'Auswahl bei der Freigabe (alter Ablauf) und bei der Freigabe durch den Bereichsleiter.' },
  { key: 'MANAGING_DIRECTORS', label: 'GF', includes: [],
    description: 'Auswahl bei der Freigabe durch die GF.' },
];

/** group key -> members (lower case) */
export type MRBauGroupMembers = Map<string, Set<string>>;

export const normalizeUserName = (userName: string | null | undefined): string => (userName ?? '').trim().toLowerCase();

export function getGroupDefinition(key: string): IMRBauGroupDefinition | undefined {
  return MRBAU_GROUPS.find((g) => g.key === key);
}

/** Builds the member map from the rows of the mysql app. */
export function buildGroupMembers(rows: { groupKey: string; userName: string }[]): MRBauGroupMembers {
  const result: MRBauGroupMembers = new Map();
  for (const row of rows) {
    const userName = normalizeUserName(row.userName);
    if (!userName) {
      continue;
    }
    if (!result.has(row.groupKey)) {
      result.set(row.groupKey, new Set());
    }
    result.get(row.groupKey)!.add(userName);
  }
  return result;
}

/** Membership including the included groups (and the fixed super users). */
export function isGroupMember(members: MRBauGroupMembers, group: MRBauGroupKey, userName: string | null | undefined, visited: Set<string> = new Set()): boolean {
  const user = normalizeUserName(userName);
  if (!user || visited.has(group)) {
    return false;
  }
  visited.add(group);
  if (group === 'SUPER_USER' && MRBAU_FIXED_SUPER_USERS.includes(user)) {
    return true;
  }
  if (members.get(group)?.has(user)) {
    return true;
  }
  return (getGroupDefinition(group)?.includes ?? []).some((g) => isGroupMember(members, g, user, visited));
}

const TAG_GROUPS = () => MRBAU_GROUPS.filter((g) => g.tags !== undefined);

/** Tags the user may set (union of the tag groups), undefined if the user is in no tag group. */
export function getTagsForUser(members: MRBauGroupMembers, userName: string | null | undefined): string[] | undefined {
  const groups = TAG_GROUPS().filter((g) => isGroupMember(members, g.key, userName));
  return groups.length > 0 ? [...new Set(groups.flatMap((g) => g.tags!))] : undefined;
}

/** Tag manager: member of a tag group or super user. */
export function isTagManager(members: MRBauGroupMembers, userName: string | null | undefined): boolean {
  return getTagsForUser(members, userName) !== undefined || isGroupMember(members, 'SUPER_USER', userName);
}
