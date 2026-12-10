/**
 * Protetika (plan P9), beside the per-tooth "inadequate prosthetics" flag,
 * which stays in FindingsData.
 *
 * - Kennedy class per jaw, computed from the shared tooth presence (the same
 *   missing teeth as every chart) with Applegate's rules where the chart can
 *   apply them: a missing third molar is not considered, a present one is (it
 *   can be an abutment); the most posterior edentulous area decides the
 *   class; every further area is a modification; class IV (one area crossing
 *   the midline) has none. Implants (ICDAS 90 / 91) and pontics (92 / 93)
 *   count as teeth, since fixed work closes the gap. Computed only for a
 *   permanent dentition. The examiner's override is kept separately and wins.
 * - Existing removable dentures per jaw: type, age, retention, denture hygiene.
 * - The edentulous ridge per jaw: mucosa, form, undercuts, resorption
 *   (removable prosthodontics protocol "Brezzobi del").
 * - Freeway space (interocclusal rest space) in mm.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber } from "./types";
import { LOWER_LEFT, LOWER_RIGHT, UPPER_LEFT, UPPER_RIGHT } from "./constants";
import { sessionDentition } from "./dentition";
import { isImplantTooth, isToothMissing } from "./tooth-status";

export type Jaw = "upper" | "lower";
export const JAWS: Jaw[] = ["upper", "lower"];
export const JAW_LABELS: Record<Jaw, string> = { upper: "Zgornja čeljust", lower: "Spodnja čeljust" };
export const JAW_SHORT: Record<Jaw, string> = { upper: "zgoraj", lower: "spodaj" };

// ── Kennedy ───────────────────────────────────────────────────────

export type KennedyClass = "I" | "II" | "III" | "IV";
/** A class, a jaw without teeth, or a jaw without an edentulous area. */
export type KennedyValue = KennedyClass | "edentulous" | "none";
export const KENNEDY_VALUES: KennedyValue[] = ["I", "II", "III", "IV", "edentulous", "none"];
export const KENNEDY_VALUE_LABELS: Record<KennedyValue, string> = {
  I: "I", II: "II", III: "III", IV: "IV", edentulous: "Brezzoba", none: "Ni vrzeli",
};
/** Highest modification number offered as a button (the model accepts up to 9). */
export const KENNEDY_MOD_BUTTONS = [0, 1, 2, 3, 4, 5];

export interface Kennedy {
  cls: KennedyValue;
  /** Number of modification areas; only for classes I–III, else null */
  mod: number | null;
}

export interface KennedyResult extends Kennedy {
  /** Edentulous areas in arch order (patient's right to left), teeth as on the chart */
  areas: FdiToothNumber[][];
}

export interface KennedyOverride {
  cls: KennedyValue | null;
  mod: number | null;
}

export const hasModifications = (cls: KennedyValue | null): boolean => cls === "I" || cls === "II" || cls === "III";

/** The jaw's teeth from the patient's right to left. */
export function jawArch(jaw: Jaw): FdiToothNumber[] {
  return jaw === "upper" ? [...UPPER_RIGHT, ...UPPER_LEFT] : [...LOWER_RIGHT].reverse().concat([...LOWER_LEFT].reverse());
}

/** A pontic (ICDAS 92 / 93): a missing tooth replaced by a bridge. */
function isPonticTooth(s: ExaminationSession, t: FdiToothNumber): boolean {
  const td = s.icdas[t];
  return !!td && td.status === "special" && (td.specialCode === "92" || td.specialCode === "93");
}

/** A tooth for the Kennedy class: present, or replaced by an implant or a pontic. */
export function kennedyToothPresent(s: ExaminationSession, t: FdiToothNumber): boolean {
  return !isToothMissing(s, t) || isImplantTooth(s.icdas[t]) || isPonticTooth(s, t);
}

/** Kennedy applies to the permanent dentition only. */
export function kennedyApplies(s: ExaminationSession): boolean {
  return sessionDentition(s) === "permanent";
}

/** The class computed from the tooth chart; null when it does not apply. */
export function computeKennedy(s: ExaminationSession, jaw: Jaw): KennedyResult | null {
  if (!kennedyApplies(s)) return null;
  // Applegate: a missing third molar is not considered, a present one is
  const teeth = jawArch(jaw).filter((t) => t % 10 !== 8 || kennedyToothPresent(s, t));
  const present = teeth.map((t) => kennedyToothPresent(s, t));
  const areas: FdiToothNumber[][] = [];
  teeth.forEach((t, i) => {
    if (present[i]) return;
    if (i > 0 && !present[i - 1]) areas[areas.length - 1].push(t);
    else areas.push([t]);
  });
  if (!areas.length) return { cls: "none", mod: null, areas };
  if (!present.some(Boolean)) return { cls: "edentulous", mod: null, areas };
  const freeRight = !present[0];
  const freeLeft = !present[present.length - 1];
  if (freeRight && freeLeft) return { cls: "I", mod: areas.length - 2, areas };
  if (freeRight || freeLeft) return { cls: "II", mod: areas.length - 1, areas };
  const mid = jaw === "upper" ? [11, 21] : [41, 31];
  if (areas.length === 1 && mid.every((m) => areas[0].includes(m as FdiToothNumber))) return { cls: "IV", mod: null, areas };
  return { cls: "III", mod: areas.length - 1, areas };
}

export interface EffectiveKennedy {
  kennedy: Kennedy | null;
  source: "override" | "computed" | null;
  computed: KennedyResult | null;
}

export function effectiveKennedy(s: ExaminationSession, jaw: Jaw): EffectiveKennedy {
  const computed = computeKennedy(s, jaw);
  const o = normalizeProstho(s.prostho).kennedyOverride[jaw];
  if (o.cls) return { kennedy: { cls: o.cls, mod: hasModifications(o.cls) ? o.mod ?? 0 : null }, source: "override", computed };
  if (computed) return { kennedy: { cls: computed.cls, mod: computed.mod }, source: "computed", computed };
  return { kennedy: null, source: null, computed };
}

/** "K III/2", "K I", "K IV", "brezzoba čeljust", "ni vrzeli" (protocols write "KIII/2"). */
export function kennedyLabel(k: Kennedy): string {
  if (k.cls === "edentulous") return "brezzoba čeljust";
  if (k.cls === "none") return "ni vrzeli";
  return `K ${k.cls}${k.mod ? `/${k.mod}` : ""}`;
}

/** The workbook cell: "III/2", "I", "IV", "edentulous", "none". */
export function kennedyCell(k: Kennedy | null): string {
  if (!k) return "";
  return hasModifications(k.cls) && k.mod ? `${k.cls}/${k.mod}` : k.cls;
}

export function parseKennedyCell(v: string): KennedyOverride {
  const m = /^\s*(I|II|III|IV|edentulous|none)\s*(?:\/\s*(\d))?\s*$/.exec(v || "");
  if (!m) return { cls: null, mod: null };
  const cls = m[1] as KennedyValue;
  return { cls, mod: hasModifications(cls) ? (m[2] ? parseInt(m[2], 10) : 0) : null };
}

/** An edentulous area as "16–14" or "22" (chart numbers, arch order). */
export function areaText(a: FdiToothNumber[]): string {
  return a.length === 1 ? String(a[0]) : `${a[0]}–${a[a.length - 1]}`;
}

export function areasText(areas: FdiToothNumber[][]): string {
  return areas.map(areaText).join(", ");
}

// ── Dentures and ridge ────────────────────────────────────────────

export type DentureType = "none" | "complete" | "implantComplete" | "castPartial" | "acrylicPartial" | "other";
export const DENTURE_TYPE_LABELS: Record<DentureType, string> = {
  none: "Brez proteze",
  complete: "Totalna proteza",
  implantComplete: "Totalna na vsadkih",
  castPartial: "Delna z ulito kovinsko bazo",
  acrylicPartial: "Delna akrilatna",
  other: "Drugo",
};
export const DENTURE_TYPES = Object.keys(DENTURE_TYPE_LABELS) as DentureType[];
export const isDenture = (t: DentureType | null): boolean => t !== null && t !== "none";

export type Rating = "good" | "fair" | "poor";
export const RATING_LABELS: Record<Rating, string> = { good: "Dobra", fair: "Zadovoljiva", poor: "Slaba" };

export type RidgeMucosa = "normal" | "resilient" | "firm" | "inflamed";
export const RIDGE_MUCOSA_LABELS: Record<RidgeMucosa, string> = { normal: "Normalna", resilient: "Podajna", firm: "Nepodajna", inflamed: "Vneta" };

export type RidgeForm = "adhesive" | "retentive" | "intermediate";
export const RIDGE_FORM_LABELS: Record<RidgeForm, string> = { adhesive: "Adhezijska", retentive: "Retencijska", intermediate: "Vmesna" };

export type Resorption = "minimal" | "moderate" | "severe";
export const RESORPTION_LABELS: Record<Resorption, string> = { minimal: "Minimalna", moderate: "Zmerna", severe: "Močna" };

export interface DentureJaw {
  type: DentureType | null;
  /** What "Drugo" is */
  typeText: string;
  ageYears: number | null;
  retention: Rating | null;
  hygiene: Rating | null;
}

export interface RidgeJaw {
  mucosa: RidgeMucosa | null;
  form: RidgeForm | null;
  undercuts: boolean | null;
  /** Where the undercuts are */
  undercutsText: string;
  resorption: Resorption | null;
}

export interface ProsthoData {
  kennedyOverride: Record<Jaw, KennedyOverride>;
  denture: Record<Jaw, DentureJaw>;
  ridge: Record<Jaw, RidgeJaw>;
  /** Interocclusal rest space, mm */
  freewayMm: number | null;
}

const blankDenture = (): DentureJaw => ({ type: null, typeText: "", ageYears: null, retention: null, hygiene: null });
const blankRidge = (): RidgeJaw => ({ mucosa: null, form: null, undercuts: null, undercutsText: "", resorption: null });

export function makeDefaultProstho(): ProsthoData {
  return {
    kennedyOverride: { upper: { cls: null, mod: null }, lower: { cls: null, mod: null } },
    denture: { upper: blankDenture(), lower: blankDenture() },
    ridge: { upper: blankRidge(), lower: blankRidge() },
    freewayMm: null,
  };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const pick = <T extends string>(v: unknown, labels: Record<T, string>): T | null =>
  typeof v === "string" && v in labels ? (v as T) : null;
const numIn = (v: unknown, max: number): number | null => {
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};

export function normalizeKennedyOverride(v: unknown): KennedyOverride {
  const x = obj(v);
  const cls = KENNEDY_VALUES.includes(x.cls as KennedyValue) ? (x.cls as KennedyValue) : null;
  const m = numIn(x.mod, 9);
  return { cls, mod: hasModifications(cls) ? (m === null ? 0 : Math.round(m)) : null };
}

function normalizeDenture(v: unknown): DentureJaw {
  const x = obj(v);
  const out = blankDenture();
  out.type = pick(x.type, DENTURE_TYPE_LABELS);
  if (!isDenture(out.type)) return out;
  out.typeText = out.type === "other" ? text(x.typeText) : "";
  const age = numIn(x.ageYears, 80);
  out.ageYears = age === null ? null : Math.round(age);
  out.retention = pick(x.retention, RATING_LABELS);
  out.hygiene = pick(x.hygiene, RATING_LABELS);
  return out;
}

function normalizeRidge(v: unknown): RidgeJaw {
  const x = obj(v);
  const undercuts = bool(x.undercuts);
  return {
    mucosa: pick(x.mucosa, RIDGE_MUCOSA_LABELS),
    form: pick(x.form, RIDGE_FORM_LABELS),
    undercuts,
    undercutsText: undercuts === true ? text(x.undercutsText) : "",
    resorption: pick(x.resorption, RESORPTION_LABELS),
  };
}

export function normalizeProstho(v: unknown): ProsthoData {
  const x = obj(v);
  const fw = numIn(x.freewayMm, 20);
  return {
    kennedyOverride: { upper: normalizeKennedyOverride(obj(x.kennedyOverride).upper), lower: normalizeKennedyOverride(obj(x.kennedyOverride).lower) },
    denture: { upper: normalizeDenture(obj(x.denture).upper), lower: normalizeDenture(obj(x.denture).lower) },
    ridge: { upper: normalizeRidge(obj(x.ridge).upper), lower: normalizeRidge(obj(x.ridge).lower) },
    freewayMm: fw === null ? null : Math.round(fw * 10) / 10,
  };
}

/** True when anything at all was entered. */
export function hasProstho(d: ProsthoData | undefined): boolean {
  return JSON.stringify(normalizeProstho(d)) !== JSON.stringify(makeDefaultProstho());
}

export function hasRidge(r: RidgeJaw): boolean {
  return JSON.stringify(normalizeRidge(r)) !== JSON.stringify(blankRidge());
}

/**
 * Whether the ridge of a jaw is asked about: it has an edentulous area (the
 * class in force is not "ni vrzeli"), a denture is recorded, or ridge
 * findings already exist.
 */
export function ridgeRelevant(s: ExaminationSession, jaw: Jaw): boolean {
  const d = normalizeProstho(s.prostho);
  const k = effectiveKennedy(s, jaw).kennedy;
  return (k !== null && k.cls !== "none") || isDenture(d.denture[jaw].type) || hasRidge(d.ridge[jaw]);
}

/**
 * A non-blocking hint when the denture type and the tooth chart disagree:
 * a complete denture over natural teeth, a partial denture on a jaw without
 * teeth or without a gap. Implant-supported dentures are not checked.
 */
export function dentureHint(s: ExaminationSession, jaw: Jaw): string {
  const type = normalizeProstho(s.prostho).denture[jaw].type;
  const c = computeKennedy(s, jaw);
  if (!c || !isDenture(type)) return "";
  if (type === "complete") {
    const natural = jawArch(jaw).filter((t) => !isToothMissing(s, t));
    return natural.length ? `Na zobni karti so v tej čeljusti zobje (${natural.join(", ")}); preverite vrsto proteze ali zobno karto.` : "";
  }
  if (type === "castPartial" || type === "acrylicPartial") {
    if (c.cls === "edentulous") return "Na zobni karti je čeljust brezzoba; preverite vrsto proteze ali zobno karto.";
    if (c.cls === "none") return "Na zobni karti v tej čeljusti ni vrzeli; preverite vrsto proteze ali zobno karto.";
  }
  return "";
}

// ── Text for the report ───────────────────────────────────────────

/** Denture types written out for the report. */
const DENTURE_TEXT: Record<DentureType, string> = {
  none: "brez proteze",
  complete: "totalna proteza",
  implantComplete: "totalna proteza na vsadkih",
  castPartial: "delna proteza z ulito kovinsko bazo",
  acrylicPartial: "delna akrilatna proteza",
  other: "drugo",
};

export function dentureText(d: DentureJaw): string {
  if (!d.type) return "";
  const parts = [d.type === "other" ? d.typeText.trim() || DENTURE_TEXT.other : DENTURE_TEXT[d.type]];
  if (d.type === "none") return parts[0];
  if (d.ageYears !== null) parts.push(`stara ${d.ageYears} ${yearsWord(d.ageYears)}`);
  if (d.retention) parts.push(`retencija ${RATING_LABELS[d.retention].toLowerCase()}`);
  if (d.hygiene) parts.push(`higiena proteze ${RATING_LABELS[d.hygiene].toLowerCase()}`);
  return parts.join("; ");
}

export function ridgeText(r: RidgeJaw): string {
  const parts: string[] = [];
  if (r.mucosa) parts.push(`sluznica ${RIDGE_MUCOSA_LABELS[r.mucosa].toLowerCase()}`);
  if (r.form) parts.push(`oblika ${RIDGE_FORM_LABELS[r.form].toLowerCase()}`);
  if (r.undercuts !== null) parts.push(`podvisi ${r.undercuts ? `da${r.undercutsText.trim() ? ` (${r.undercutsText.trim()})` : ""}` : "ne"}`);
  if (r.resorption) parts.push(`resorpcija ${RESORPTION_LABELS[r.resorption].toLowerCase()}`);
  return parts.join("; ");
}

/** "1 leto, 2 leti, 3 leta, 5 let" */
export function yearsWord(n: number): string {
  const h = n % 100;
  return h === 1 ? "leto" : h === 2 ? "leti" : h === 3 || h === 4 ? "leta" : "let";
}

/** The Kennedy line of one jaw for the report and the tab, or "". */
export function kennedyText(s: ExaminationSession, jaw: Jaw): string {
  const e = effectiveKennedy(s, jaw);
  if (!e.kennedy) return "";
  const gaps = e.computed && e.computed.areas.length && e.computed.cls !== "edentulous" ? `vrzeli ${areasText(e.computed.areas)}` : "";
  if (e.source === "computed") return `${kennedyLabel(e.kennedy)} (iz zobne karte${gaps ? `; ${gaps}` : ""})`;
  const calc = e.computed ? `izračun iz zobne karte: ${kennedyLabel(e.computed)}${gaps ? `, ${gaps}` : ""}` : "brez izračuna";
  return `${kennedyLabel(e.kennedy)} (popravek izvajalca; ${calc})`;
}


// ── Workbook columns ──────────────────────────────────────────────

const DENTURE_COLS = (j: Jaw) => [`prost_denture_${j}_type`, `prost_denture_${j}_type_text`, `prost_denture_${j}_age_years`, `prost_denture_${j}_retention`, `prost_denture_${j}_hygiene`];
const RIDGE_COLS = (j: Jaw) => [`prost_ridge_${j}_mucosa`, `prost_ridge_${j}_form`, `prost_ridge_${j}_undercuts`, `prost_ridge_${j}_undercuts_text`, `prost_ridge_${j}_resorption`];

/** Entered items, read back on load. */
export const PROSTHO_INPUT_COLUMNS = [
  "prost_kennedy_upper_override", "prost_kennedy_lower_override",
  ...DENTURE_COLS("upper"), ...DENTURE_COLS("lower"),
  ...RIDGE_COLS("upper"), ...RIDGE_COLS("lower"),
  "prost_freeway_mm",
];

/** Derived, never read back. */
export const PROSTHO_COMPUTED_COLUMNS = JAWS.flatMap((j) => [
  `prost_kennedy_${j}_computed`, `prost_kennedy_${j}_class`, `prost_kennedy_${j}_mod`, `prost_kennedy_${j}_source`, `prost_kennedy_${j}_gaps`,
]);

export const PROSTHO_COLUMNS = [...PROSTHO_INPUT_COLUMNS, ...PROSTHO_COMPUTED_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);

export function prosthoRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeProstho(s.prostho);
  const v: Record<string, number | string | null> = { prost_freeway_mm: d.freewayMm };
  for (const j of JAWS) {
    const o = d.kennedyOverride[j];
    v[`prost_kennedy_${j}_override`] = o.cls ? kennedyCell({ cls: o.cls, mod: o.mod }) : "";
    const dj = d.denture[j];
    v[`prost_denture_${j}_type`] = dj.type || "";
    v[`prost_denture_${j}_type_text`] = dj.typeText;
    v[`prost_denture_${j}_age_years`] = dj.ageYears;
    v[`prost_denture_${j}_retention`] = dj.retention || "";
    v[`prost_denture_${j}_hygiene`] = dj.hygiene || "";
    const r = d.ridge[j];
    v[`prost_ridge_${j}_mucosa`] = r.mucosa || "";
    v[`prost_ridge_${j}_form`] = r.form || "";
    v[`prost_ridge_${j}_undercuts`] = flag(r.undercuts);
    v[`prost_ridge_${j}_undercuts_text`] = r.undercutsText;
    v[`prost_ridge_${j}_resorption`] = r.resorption || "";
    const e = effectiveKennedy(s, j);
    v[`prost_kennedy_${j}_computed`] = kennedyCell(e.computed);
    v[`prost_kennedy_${j}_class`] = e.kennedy ? e.kennedy.cls : "";
    v[`prost_kennedy_${j}_mod`] = e.kennedy ? e.kennedy.mod : null;
    v[`prost_kennedy_${j}_source`] = e.source || "";
    v[`prost_kennedy_${j}_gaps`] = e.computed && e.computed.cls !== "edentulous" ? areasText(e.computed.areas) : "";
  }
  return PROSTHO_COLUMNS.map((c) => v[c] ?? null);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function prosthoFromRow(str: (name: string) => string, num: (name: string) => number | null): ProsthoData {
  const flagOf = (name: string) => {
    const v = num(name);
    return v === 1 ? true : v === 0 ? false : null;
  };
  const jaw = (j: Jaw) => ({
    denture: {
      type: str(`prost_denture_${j}_type`), typeText: str(`prost_denture_${j}_type_text`), ageYears: num(`prost_denture_${j}_age_years`),
      retention: str(`prost_denture_${j}_retention`), hygiene: str(`prost_denture_${j}_hygiene`),
    },
    ridge: {
      mucosa: str(`prost_ridge_${j}_mucosa`), form: str(`prost_ridge_${j}_form`), undercuts: flagOf(`prost_ridge_${j}_undercuts`),
      undercutsText: str(`prost_ridge_${j}_undercuts_text`), resorption: str(`prost_ridge_${j}_resorption`),
    },
  });
  const u = jaw("upper");
  const l = jaw("lower");
  return normalizeProstho({
    kennedyOverride: { upper: parseKennedyCell(str("prost_kennedy_upper_override")), lower: parseKennedyCell(str("prost_kennedy_lower_override")) },
    denture: { upper: u.denture, lower: l.denture },
    ridge: { upper: u.ridge, lower: l.ridge },
    freewayMm: num("prost_freeway_mm"),
  });
}
