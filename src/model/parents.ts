/**
 * The parents who answer questionnaires on the Vprašalniki tab (plan P13):
 * up to two, each with the basic data that heads a paper form (who they are
 * to the person examined, name, date of birth, a code). One record serves
 * every questionnaire, so a parent's data are entered once.
 *
 * Every item is optional; as on the Preiskovanec tab, a code can stand in
 * for the name.
 *
 * Pure module: no DOM.
 */

export type ParentKey = "parent1" | "parent2";
export const PARENT_KEYS: ParentKey[] = ["parent1", "parent2"];
export const PARENT_LABELS: Record<ParentKey, string> = { parent1: "Starš 1", parent2: "Starš 2" };

export type ParentRelation = "mother" | "father" | "guardian" | "other";
export const PARENT_RELATION_LABELS: Record<ParentRelation, string> = { mother: "Mati", father: "Oče", guardian: "Skrbnik", other: "Drugo" };

export interface ParentInfo {
  relation: ParentRelation | null;
  name: string;
  surname: string;
  code: string;
  /** ISO date (yyyy-mm-dd) or "" */
  birthDate: string;
}

export type ParentsData = Record<ParentKey, ParentInfo>;

export function makeDefaultParent(): ParentInfo {
  return { relation: null, name: "", surname: "", code: "", birthDate: "" };
}

export function makeDefaultParents(): ParentsData {
  return { parent1: makeDefaultParent(), parent2: makeDefaultParent() };
}

const text = (v: unknown): string => (typeof v === "string" ? v : "");

function normalizeParent(v: unknown): ParentInfo {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const birth = text(x.birthDate);
  return {
    relation: typeof x.relation === "string" && x.relation in PARENT_RELATION_LABELS ? (x.relation as ParentRelation) : null,
    name: text(x.name),
    surname: text(x.surname),
    code: text(x.code),
    birthDate: /^\d{4}-\d{2}-\d{2}$/.test(birth) && !Number.isNaN(Date.parse(birth)) ? birth : "",
  };
}

export function normalizeParents(v: unknown): ParentsData {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return { parent1: normalizeParent(x.parent1), parent2: normalizeParent(x.parent2) };
}

/** True when anything is entered for the parent. */
export function hasParentInfo(p: ParentInfo | undefined): boolean {
  const x = normalizeParent(p);
  return x.relation !== null || [x.name, x.surname, x.code, x.birthDate].some((s) => s.trim() !== "");
}

/** The parent's data in one line ("mati, Ana Novak, roj. 1980-05-01, šifra S1"); "" when nothing is entered. */
export function parentLine(p: ParentInfo | undefined): string {
  const x = normalizeParent(p);
  const full = [x.name.trim(), x.surname.trim()].filter(Boolean).join(" ");
  return [
    x.relation ? PARENT_RELATION_LABELS[x.relation].toLowerCase() : "",
    full,
    x.birthDate ? `roj. ${x.birthDate}` : "",
    x.code.trim() ? `šifra ${x.code.trim()}` : "",
  ].filter(Boolean).join(", ");
}

/** "Starš 1 (mati)": the label with who the parent is, when known. */
export function parentTitle(key: ParentKey, d: ParentsData | undefined): string {
  const r = normalizeParents(d)[key].relation;
  return PARENT_LABELS[key] + (r ? ` (${PARENT_RELATION_LABELS[r].toLowerCase()})` : "");
}

// ── Workbook columns ──────────────────────────────────────────────

const FIELDS: [keyof ParentInfo, string][] = [["relation", "relation"], ["name", "name"], ["surname", "surname"], ["code", "code"], ["birthDate", "birth_date"]];
const column = (key: ParentKey, suffix: string) => `par${key === "parent1" ? 1 : 2}_${suffix}`;

/** All entered, all read back on load. */
export const PARENTS_COLUMNS = PARENT_KEYS.flatMap((k) => FIELDS.map(([, suffix]) => column(k, suffix)));

export function parentsRow(v: ParentsData | undefined): (string | null)[] {
  const d = normalizeParents(v);
  return PARENT_KEYS.flatMap((k) => FIELDS.map(([field]) => d[k][field] || ""));
}

/** Rebuild from the columns; `str` reads one cell by column name. */
export function parentsFromRow(str: (name: string) => string): ParentsData {
  const one = (k: ParentKey) => Object.fromEntries(FIELDS.map(([field, suffix]) => [field, str(column(k, suffix))]));
  return normalizeParents({ parent1: one("parent1"), parent2: one("parent2") });
}
