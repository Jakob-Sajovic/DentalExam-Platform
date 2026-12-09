/**
 * KEP / DMFT and the simplified caries chart (plan P6; plan §3 "DMFT / KEP ↔
 * ICDAS", Jakob's answers Q-4 and Q-5).
 *
 * One chart serves both: per tooth K (decayed), E (missing because of caries),
 * P (filled) or Z (sound), with the totals for the permanent teeth (KEP /
 * DMFT) and the primary teeth (kep / dmft) counted separately.
 *
 * Where a tooth's value comes from:
 *   1. ICDAS, when the tooth has an ICDAS entry (computed, locked on the chart):
 *      - special code 97 / 91 / 93 (lost to caries, also under an implant or
 *        a pontic) → E;
 *      - special code 06 (retained root) → K (the crown was lost to caries);
 *      - 90 / 92 / 98 (lost for another reason), 99 (not erupted) and 96
 *        (cannot be examined) → not counted;
 *      - surface codes: caries code at or above DMFT_D_THRESHOLD on any surface
 *        → K; else a restoration code 3–8 on any surface → P (code 7, a lost or
 *        defective filling, is P unless the caries code makes it K); else any
 *        code → Z (sealants 1 / 2 are sound).
 *   2. Tooth presence from another tab when ICDAS says nothing (older data):
 *      missing with the loss cause "caries" → E, other missing → not counted.
 *   3. The simplified entry (this record), only where 1 and 2 give nothing.
 *      Entries are never written into ICDAS surfaces: that would invent codes
 *      the examiner never gave. Marking E / missing / not erupted goes through
 *      the shared tooth presence (the tab calls setToothPresence), so it is
 *      ICDAS code 97 / 98 / 99 and two-way like everywhere else.
 *
 * Caries activity (+ active / − inactive) is kept per tooth and counts only
 * while the tooth is K, whichever source made it K.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber, ICDASToothData, SpecialCaseCode } from "./types";
import { STORED_TEETH, chartJaws, isPrimaryTooth, sessionDentition, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";
import { causeAfterCodeChange, getLossCause, setLossCause } from "./tooth-loss";

/** ICDAS caries code from which a surface makes the tooth decayed (Jakob, Q-5: "probably 3"; checklist V-01). */
export const DMFT_D_THRESHOLD = 3;

/** Restoration codes that make a tooth filled: tooth-coloured, amalgam, crowns, defective (7), temporary (8). */
export const FILLED_RESTORATION_CODES = [3, 4, 5, 6, 7, 8];

/** Simplified entry per tooth (the missing kinds are tooth presence, not entries). */
export type KepEntry = "decayed" | "filled" | "sound";
export const KEP_ENTRIES: KepEntry[] = ["sound", "decayed", "filled"];

/** Effective class of a tooth: D decayed, M missing because of caries, F filled, S sound, X not counted. */
export type KepClass = "D" | "M" | "F" | "S" | "X";

export type KepActivity = "active" | "inactive";
export const KEP_ACTIVITIES: KepActivity[] = ["active", "inactive"];
export const KEP_ACTIVITY_LABELS: Record<KepActivity, string> = { active: "aktiven", inactive: "neaktiven" };

/** Missing kinds the simplified chart can set, with their ICDAS code. */
export type KepMissing = "caries" | "other" | "unerupted";
export const KEP_MISSING: KepMissing[] = ["caries", "other", "unerupted"];
export const KEP_MISSING_CODE: Record<KepMissing, SpecialCaseCode> = { caries: "97", other: "98", unerupted: "99" };
export const KEP_MISSING_LABELS: Record<KepMissing, string> = {
  caries: "Manjka zaradi kariesa (E)",
  other: "Manjka, drug vzrok",
  unerupted: "Ni izrasel",
};

export type CariesMode = "full" | "simple";
export const CARIES_MODE_LABELS: Record<CariesMode, string> = { full: "Polni ICDAS", simple: "Poenostavljeno (KEP)" };

/** Letters on the chart: Slovenian KEP letters (K, E, P, Z), "–" for a tooth not counted. */
export const KEP_CLASS_SHORT: Record<KepClass, string> = { D: "K", M: "E", F: "P", S: "Z", X: "–" };
export const KEP_CLASS_LABELS: Record<KepClass, string> = {
  D: "kariozen (K)", M: "manjka zaradi kariesa (E)", F: "zalit (P)", S: "zdrav (Z)", X: "se ne šteje",
};

export interface CariesSimpleData {
  /** How the ICDAS tab is used for this exam; the profile's ICDAS mode (P16) will set the default. */
  mode: CariesMode;
  teeth: Partial<Record<FdiToothNumber, KepEntry>>;
  activity: Partial<Record<FdiToothNumber, KepActivity>>;
}

export function makeDefaultCaries(): CariesSimpleData {
  return { mode: "full", teeth: {}, activity: {} };
}

/** Clean a stored record: known teeth and values only; activity dropped where the entry says not decayed. */
export function normalizeCaries(x: unknown): CariesSimpleData {
  const out = makeDefaultCaries();
  if (!x || typeof x !== "object") return out;
  const o = x as Record<string, unknown>;
  if (o.mode === "simple") out.mode = "simple";
  const teeth = (o.teeth && typeof o.teeth === "object" ? o.teeth : {}) as Record<string, unknown>;
  const act = (o.activity && typeof o.activity === "object" ? o.activity : {}) as Record<string, unknown>;
  for (const t of STORED_TEETH) {
    const e = teeth[t];
    if (KEP_ENTRIES.includes(e as KepEntry)) out.teeth[t] = e as KepEntry;
    const a = act[t];
    if (KEP_ACTIVITIES.includes(a as KepActivity) && (out.teeth[t] === undefined || out.teeth[t] === "decayed")) out.activity[t] = a as KepActivity;
  }
  return out;
}

export function hasCaries(d: CariesSimpleData | undefined): boolean {
  return !!d && (d.mode === "simple" || Object.keys(d.teeth).length > 0 || Object.keys(d.activity).length > 0);
}

// ── Per-tooth value ────────────────────────────────────────────────

const CARIES_LOSS: (string | null)[] = ["97", "91", "93"];

/** The class ICDAS gives a tooth, or null when its ICDAS entry is empty. */
export function icdasKepClass(td: ICDASToothData | undefined): { cls: KepClass; code: SpecialCaseCode | null } | null {
  if (!td) return null;
  if (td.status === "special") {
    const c = td.specialCode;
    if (!c) return null;
    if (CARIES_LOSS.includes(c)) return { cls: "M", code: c };
    if (c === "06") return { cls: "D", code: c };
    if (c === "60") return { cls: "F", code: c };
    return { cls: "X", code: c };
  }
  const surf = Object.values(td.surfaces || {});
  if (surf.some((x) => x && x.caries !== null && x.caries >= DMFT_D_THRESHOLD)) return { cls: "D", code: null };
  if (surf.some((x) => x && x.restoration !== null && FILLED_RESTORATION_CODES.includes(x.restoration))) return { cls: "F", code: null };
  if (surf.some((x) => x && (x.restoration !== null || x.caries !== null))) return { cls: "S", code: null };
  return null;
}

export interface KepTooth {
  cls: KepClass | null;
  /** icdas = computed from ICDAS (locked); presence = missing on another tab; simple = this chart's entry */
  from: "icdas" | "presence" | "simple" | null;
  /** ICDAS special code behind the value, if any */
  code: SpecialCaseCode | null;
  /** Caries activity, only for a decayed tooth */
  activity: KepActivity | null;
}

export function kepTooth(s: ExaminationSession, t: FdiToothNumber): KepTooth {
  const act = (cls: KepClass | null) => (cls === "D" ? s.caries?.activity?.[t] ?? null : null);
  const ic = icdasKepClass(s.icdas?.[t]);
  if (ic) return { cls: ic.cls, from: "icdas", code: ic.code, activity: act(ic.cls) };
  if (isToothMissing(s, t)) {
    const cls: KepClass = getLossCause(s, t) === "caries" ? "M" : "X";
    return { cls, from: "presence", code: null, activity: null };
  }
  const e = s.caries?.teeth?.[t];
  if (e) {
    const cls: KepClass = e === "decayed" ? "D" : e === "filled" ? "F" : "S";
    return { cls, from: "simple", code: null, activity: act(cls) };
  }
  return { cls: null, from: null, code: null, activity: null };
}

/** The simplified K / P / Z entry can be set: ICDAS gives nothing and the tooth is present. */
export function canEnterKep(s: ExaminationSession, t: FdiToothNumber): boolean {
  return !icdasKepClass(s.icdas?.[t]) && !isToothMissing(s, t);
}

/** Which missing kind the tooth's ICDAS code is (97 / 98 / 99), else null. */
export function kepMissingKind(s: ExaminationSession, t: FdiToothNumber): KepMissing | null {
  const td = s.icdas?.[t];
  if (!td || td.status !== "special") return null;
  return KEP_MISSING.find((k) => KEP_MISSING_CODE[k] === td.specialCode) ?? null;
}

/**
 * The chart's missing buttons work on a present tooth and on a tooth whose code
 * is 97 / 98 / 99; implants, pontics, retained roots and 96 are changed on ICDAS.
 */
export function canSetKepMissing(s: ExaminationSession, t: FdiToothNumber): boolean {
  const td = s.icdas?.[t];
  if (!td || td.status !== "special" || !td.specialCode) return true;
  return kepMissingKind(s, t) !== null;
}

/** After setToothPresence(t, false): put the kind's code and keep the cause of loss in step. */
export function applyKepMissingCode(s: ExaminationSession, t: FdiToothNumber, kind: KepMissing): void {
  const td = s.icdas[t];
  td.status = "special";
  td.specialCode = KEP_MISSING_CODE[kind];
  setLossCause(s, t, causeAfterCodeChange(td.specialCode, getLossCause(s, t)));
}

function rec(s: ExaminationSession): CariesSimpleData {
  if (!s.caries) s.caries = makeDefaultCaries();
  return s.caries;
}

/** Set or clear the simplified entry (ignored where ICDAS or presence decides); activity goes with "decayed". */
export function setKepEntry(s: ExaminationSession, t: FdiToothNumber, v: KepEntry | null): void {
  if (v !== null && !canEnterKep(s, t)) return;
  const r = rec(s);
  if (v === null) {
    delete r.teeth[t];
    delete r.activity[t];
    return;
  }
  r.teeth[t] = v;
  if (v !== "decayed") delete r.activity[t];
}

/** Set or clear the activity of a decayed tooth. */
export function setKepActivity(s: ExaminationSession, t: FdiToothNumber, a: KepActivity | null): void {
  const r = rec(s);
  if (a === null || kepTooth(s, t).cls !== "D") delete r.activity[t];
  else r.activity[t] = a;
}

/** A tooth that became missing (any tab) loses its simplified entry and activity. */
export function syncToothCaries(s: ExaminationSession, t: FdiToothNumber): void {
  if (!s.caries) return;
  if (isToothMissing(s, t)) {
    delete s.caries.teeth[t];
    delete s.caries.activity[t];
  } else if (kepTooth(s, t).cls !== "D") delete s.caries.activity[t];
}

/** "Ostali zobje zdravi": every charted present tooth without a value becomes sound. Returns how many. */
export function fillRemainingSound(s: ExaminationSession): number {
  let n = 0;
  for (const t of sessionTeeth(s)) {
    if (kepTooth(s, t).cls === null && canEnterKep(s, t)) {
      rec(s).teeth[t] = "sound";
      n++;
    }
  }
  return n;
}

/** Charted teeth in the chart's reading order (rows top to bottom, left to right), for auto-advance. */
export function kepChartOrder(s: ExaminationSession): FdiToothNumber[] {
  return chartJaws(sessionDentition(s)).flatMap((j) => j.slots.filter((x): x is FdiToothNumber => x !== null));
}

// ── Totals ─────────────────────────────────────────────────────────

export interface KepTotals {
  d: number;
  m: number;
  f: number;
  dmft: number;
  /** Teeth with a counted value (K, E, P or Z) */
  assessed: number;
  teeth: Record<"D" | "M" | "F", FdiToothNumber[]>;
}

/** Totals over the charted permanent (primary = false) or primary teeth; null when none has a value. */
export function kepTotals(s: ExaminationSession, primary: boolean): KepTotals | null {
  const out: KepTotals = { d: 0, m: 0, f: 0, dmft: 0, assessed: 0, teeth: { D: [], M: [], F: [] } };
  for (const t of sessionTeeth(s)) {
    if (isPrimaryTooth(t) !== primary) continue;
    const c = kepTooth(s, t).cls;
    if (c === null || c === "X") continue;
    out.assessed++;
    if (c === "S") continue;
    out.teeth[c].push(t);
  }
  if (!out.assessed) return null;
  out.d = out.teeth.D.length;
  out.m = out.teeth.M.length;
  out.f = out.teeth.F.length;
  out.dmft = out.d + out.m + out.f;
  return out;
}

/** Decayed teeth by activity (only teeth that are K now). */
export function kepActivityTeeth(s: ExaminationSession): Record<KepActivity, FdiToothNumber[]> {
  const out: Record<KepActivity, FdiToothNumber[]> = { active: [], inactive: [] };
  for (const t of sessionTeeth(s)) {
    const k = kepTooth(s, t);
    if (k.activity) out[k.activity].push(t);
  }
  return out;
}

// ── Workbook ───────────────────────────────────────────────────────

const ENTRY_LETTER: Record<KepEntry, string> = { decayed: "D", filled: "F", sound: "S" };
const LETTER_ENTRY: Record<string, KepEntry> = { D: "decayed", F: "filled", S: "sound" };
const LIST_SEP = ", ";

export const DMFT_INPUT_COLUMNS = ["kep_mode", "kep_entered", "kep_activity"];
export const DMFT_COMPUTED_COLUMNS = [
  "kep_chart",
  "kep_perm_d", "kep_perm_m", "kep_perm_f", "kep_perm_dmft", "kep_perm_assessed_n",
  "kep_prim_d", "kep_prim_m", "kep_prim_f", "kep_prim_dmft", "kep_prim_assessed_n",
  "kep_active_n", "kep_inactive_n", "kep_d_threshold",
];
export const DMFT_COLUMNS = [...DMFT_INPUT_COLUMNS, ...DMFT_COMPUTED_COLUMNS];

export function dmftRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeCaries(s.caries);
  const perm = kepTotals(s, false), prim = kepTotals(s, true);
  const act = kepActivityTeeth(s);
  const anyAct = act.active.length + act.inactive.length > 0;
  const chart = kepChartOrder(s).map((t) => [t, kepTooth(s, t).cls] as const).filter(([, c]) => c !== null);
  const v: Record<string, number | string | null> = {
    kep_mode: d.mode,
    kep_entered: STORED_TEETH.filter((t) => d.teeth[t]).map((t) => `${t}:${ENTRY_LETTER[d.teeth[t] as KepEntry]}`).join(LIST_SEP),
    // Only the activity of teeth that are decayed now
    kep_activity: STORED_TEETH.map((t) => [t, kepTooth(s, t).activity] as const).filter(([, a]) => a).map(([t, a]) => `${t}:${a}`).join(LIST_SEP),
    kep_chart: chart.map(([t, c]) => `${t}:${c}`).join(LIST_SEP),
    kep_perm_d: perm?.d ?? null, kep_perm_m: perm?.m ?? null, kep_perm_f: perm?.f ?? null,
    kep_perm_dmft: perm?.dmft ?? null, kep_perm_assessed_n: perm?.assessed ?? null,
    kep_prim_d: prim?.d ?? null, kep_prim_m: prim?.m ?? null, kep_prim_f: prim?.f ?? null,
    kep_prim_dmft: prim?.dmft ?? null, kep_prim_assessed_n: prim?.assessed ?? null,
    kep_active_n: anyAct ? act.active.length : null, kep_inactive_n: anyAct ? act.inactive.length : null,
    kep_d_threshold: DMFT_D_THRESHOLD,
  };
  return DMFT_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns. */
export function dmftFromRow(str: (name: string) => string): CariesSimpleData {
  const pairs = (cell: string) => cell.split(",").map((p) => /^\s*(\d{2})\s*:\s*(\S+)\s*$/.exec(p)).filter((m): m is RegExpExecArray => !!m);
  const teeth: Record<string, string> = {};
  for (const m of pairs(str("kep_entered"))) if (LETTER_ENTRY[m[2]]) teeth[m[1]] = LETTER_ENTRY[m[2]];
  const activity: Record<string, string> = {};
  for (const m of pairs(str("kep_activity"))) activity[m[1]] = m[2];
  return normalizeCaries({ mode: str("kep_mode"), teeth, activity });
}
