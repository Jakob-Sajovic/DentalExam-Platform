/**
 * Occlusion ("Okluzija", plan P5), from the first specialist orthodontic exam
 * (OB 4924), the MF student form and the earlier study folders
 * (docs/ORTHO_FORMS.md §4.3, docs/ORTHO_GAPS.md).
 *
 * - Sagittal: Angle class of the molars and canines per side, with half
 *   classes; the division of class II; the terminal plane of the primary
 *   second molars per side.
 * - Overjet and overbite in mm (signed: a reverse overjet and an open bite are
 *   negative) with a category, derived from the mm when they are given.
 * - Midline: upper and lower shift with side and mm, and the discrepancy.
 * - Guidance per side.
 * - Space: crowding by jaw and segment (IKS = intercanine, TKS = transcanine),
 *   spacing, collapsed support zone per quadrant, course of tooth exchange.
 * - Arch form per jaw.
 * - Per-tooth grids of OB 4924: anterior crossbite (IKS, both jaws), sagittal
 *   D / S / M (7–3 per side), transverse S / K / BN / ON (7–4 per side),
 *   vertical open bite in mm (7–7, both jaws).
 * - Huddart–Bodenham score per maxillary unit (version and cleft side kept).
 * - Panoramic X-ray notes, summary diagnosis, triage, dental age.
 *
 * Grid positions are keyed by the permanent FDI number of the place in the
 * arch (11 = the upper right central incisor's place, which in a primary
 * dentition holds 51). `positionTooth` gives the tooth shown there.
 *
 * The single Angle class and the open / deep bite of FindingsData (slice 10)
 * stay where they are and are never rewritten here; the tab offers to copy
 * them over once (`legacyAngleToSides`, `legacyOverbiteMm`).
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber } from "./types";
import { sessionDentition, sessionTeeth } from "./dentition";
import type { Dentition } from "./dentition";
import { isToothMissing } from "./tooth-status";
import type { AngleClass } from "./findings";
import { alveolarCleft, cleftHasSide, congenitalOf } from "./congenital";
import type { CleftType } from "./scans3d";
import { effectiveAge, normalizeDemographics } from "./demographics";

export type Side = "right" | "left";
export const SIDES: Side[] = ["right", "left"];
export const SIDE_LABELS: Record<Side, string> = { right: "desno", left: "levo" };

// ── Sagittal ──────────────────────────────────────────────────────

/** Angle class of one side, with half classes (½ unit). */
export type SideClass = "I" | "halfII" | "II" | "halfIII" | "III";
export const SIDE_CLASS_LABELS: Record<SideClass, string> = { I: "I", halfII: "½ II", II: "II", halfIII: "½ III", III: "III" };
export const SIDE_CLASSES = Object.keys(SIDE_CLASS_LABELS) as SideClass[];

export type Class2Division = "II1" | "II2";
export const CLASS2_DIVISION_LABELS: Record<Class2Division, string> = { II1: "II/1", II2: "II/2" };

/** Terminal plane of the primary second molars. */
export type TerminalPlane = "flush" | "mesial" | "distal";
export const TERMINAL_PLANE_LABELS: Record<TerminalPlane, string> = {
  flush: "Ravna (postmolarna ravnina)", mesial: "Mezialna stopnica", distal: "Distalna stopnica",
};

// ── Overjet, overbite, midline, guidance ──────────────────────────

export type OverjetCat = "reverse" | "edge" | "normal" | "increased";
export const OVERJET_CAT_LABELS: Record<OverjetCat, string> = {
  reverse: "Obratna", edge: "Od roba do roba", normal: "Normalna", increased: "Povečana",
};
export type OverbiteCat = "open" | "decreased" | "normal" | "increased";
export const OVERBITE_CAT_LABELS: Record<OverbiteCat, string> = {
  open: "Odprt griz", decreased: "Zmanjšan", normal: "Normalen", increased: "Povečan (globok griz)",
};
/** Overjet at or above this is "increased" (Andraž study, category 2 from 3.5 mm). */
export const OVERJET_INCREASED_MM = 3.5;
/** Overbite: below 1 mm "decreased", from 4.5 mm "increased" (Andraž study, category 3). */
export const OVERBITE_NORMAL_FROM_MM = 1;
export const OVERBITE_INCREASED_MM = 4.5;

export type Guidance = "canine" | "group" | "other";
export const GUIDANCE_LABELS: Record<Guidance, string> = { canine: "Podočniško", group: "Skupinsko", other: "Drugo" };

export interface MidlineShift {
  side: Side | null;
  mm: number | null;
}

// ── Space and arch form ───────────────────────────────────────────

export type Jaw = "upper" | "lower";
export const JAWS: Jaw[] = ["upper", "lower"];
export const JAW_LABELS: Record<Jaw, string> = { upper: "zgoraj", lower: "spodaj" };

export type Segment = "iks" | "tks";
export const SEGMENTS: Segment[] = ["iks", "tks"];
export const SEGMENT_LABELS: Record<Segment, string> = { iks: "IKS (sprednji)", tks: "TKS (stranski)" };
export const SEGMENT_SHORT: Record<Segment, string> = { iks: "IKS", tks: "TKS" };

export type Severity = "mild" | "moderate" | "severe";
export const SEVERITY_LABELS: Record<Severity, string> = { mild: "Blaga", moderate: "Zmerna", severe: "Huda" };

export type SpaceSpot = "upperIks" | "upperTks" | "lowerIks" | "lowerTks";
export const SPACE_SPOTS: SpaceSpot[] = ["upperIks", "upperTks", "lowerIks", "lowerTks"];
export const SPACE_SPOT_LABELS: Record<SpaceSpot, string> = {
  upperIks: "Zgoraj IKS", upperTks: "Zgoraj TKS", lowerIks: "Spodaj IKS", lowerTks: "Spodaj TKS",
};

export type Quadrant = "1" | "2" | "3" | "4";
export const QUADRANTS: Quadrant[] = ["1", "2", "3", "4"];
export const QUADRANT_LABELS: Record<Quadrant, string> = { 1: "1 zgoraj desno", 2: "2 zgoraj levo", 3: "3 spodaj levo", 4: "4 spodaj desno" };

export type ToothExchange = "adequate" | "inadequate";
export const TOOTH_EXCHANGE_LABELS: Record<ToothExchange, string> = { adequate: "Ustrezen", inadequate: "Neustrezen" };

export type UpperArch = "semicircular" | "pointed" | "wide" | "omega";
export const UPPER_ARCH_LABELS: Record<UpperArch, string> = { semicircular: "Polkrožna", pointed: "Šiljasta", wide: "Široka", omega: "Omega" };
export type LowerArch = "elliptical" | "pointed" | "wide" | "omega";
export const LOWER_ARCH_LABELS: Record<LowerArch, string> = { elliptical: "Eliptična", pointed: "Šiljasta", wide: "Široka", omega: "Omega" };

// ── Per-tooth grids ───────────────────────────────────────────────

export type SagittalCode = "D" | "S" | "M";
export const SAGITTAL_LABELS: Record<SagittalCode, string> = { D: "distalno", S: "nevtralno", M: "mezialno" };
export const SAGITTAL_CODES = Object.keys(SAGITTAL_LABELS) as SagittalCode[];

/** As printed on OB 4924; the form does not explain them (checklist OC-05). */
export type TransverseCode = "S" | "K" | "BN" | "ON";
export const TRANSVERSE_CODES: TransverseCode[] = ["S", "K", "BN", "ON"];

/** Positions of each grid, viewer-left = patient's right, by row. */
export const CROSSBITE_ROWS: number[][] = [[13, 12, 11, 21, 22, 23], [43, 42, 41, 31, 32, 33]];
export const SAGITTAL_ROWS: number[][] = [[17, 16, 15, 14, 13, 23, 24, 25, 26, 27]];
export const TRANSVERSE_ROWS: number[][] = [[17, 16, 15, 14, 24, 25, 26, 27]];
export const OPEN_BITE_ROWS: number[][] = [
  [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27],
  [47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37],
];

const flat = (rows: number[][]) => rows.flat();
const CROSSBITE_POS = new Set(flat(CROSSBITE_ROWS));
const SAGITTAL_POS = new Set(flat(SAGITTAL_ROWS));
const TRANSVERSE_POS = new Set(flat(TRANSVERSE_ROWS));
const OPEN_BITE_POS = new Set(flat(OPEN_BITE_ROWS));

// ── Huddart–Bodenham ──────────────────────────────────────────────

export type HbVersion = "modified" | "original";
export const HB_VERSION_LABELS: Record<HbVersion, string> = { modified: "Prirejeni (mHB)", original: "Izvirni (1972)" };

export type CleftSide = "none" | "right" | "left" | "bilateral";
export const CLEFT_SIDE_LABELS: Record<CleftSide, string> = {
  none: "Brez razcepa", right: "Desno", left: "Levo", bilateral: "Obojestransko",
};

export type HbScore = -3 | -2 | -1 | 0 | 1;
export const HB_SCORES: HbScore[] = [-3, -2, -1, 0, 1];
/** Incisors are scored −3…0 (no buccal crossbite); checklist OC-08. */
export const HB_INCISOR_SCORES: HbScore[] = [-3, -2, -1, 0];
export const HB_SCORE_LABELS: Record<string, string> = {
  "1": "bukalni (škarjasti) križni griz",
  "0": "normalno",
  "-1": "grbica na grbico / od roba do roba",
  "-2": "križni griz / obratna stopnica",
  "-3": "popoln križni griz",
};
const HB_POS = new Set([11, 12, 13, 14, 15, 16, 21, 22, 23, 24, 25, 26]);

// ── Triage, dental age ────────────────────────────────────────────

export type Triage = "mild" | "observation" | "waiting" | "priority";
export const TRIAGE_LABELS: Record<Triage, string> = {
  mild: "Lahka nepravilnost", observation: "Skupina za opazovanje", waiting: "Čakalni seznam", priority: "Prednostno zdravljenje",
};

export type DentalAgeMethod = "demirjian" | "willems" | "nolla" | "eruption" | "other";
export const DENTAL_AGE_METHOD_LABELS: Record<DentalAgeMethod, string> = {
  demirjian: "Demirjian", willems: "Willems", nolla: "Nolla", eruption: "Po izraščanju zob", other: "Drugo",
};

// ── Data ──────────────────────────────────────────────────────────

type PosMap<V> = Record<string, V>;

export interface OcclusionData {
  molar: Record<Side, SideClass | null>;
  canine: Record<Side, SideClass | null>;
  /** Class II division (incisors); kept only while a molar or canine side is class II or ½ II */
  class2Division: Class2Division | null;
  terminalPlane: Record<Side, TerminalPlane | null>;
  /** mm, + upper incisors in front, − reverse */
  overjetMm: number | null;
  /** Entered only without the mm (else derived) */
  overjetCat: OverjetCat | null;
  /** mm, + vertical overlap, − open bite */
  overbiteMm: number | null;
  overbiteCat: OverbiteCat | null;
  midlineUpper: MidlineShift;
  midlineLower: MidlineShift;
  /** Between the upper and lower dental midlines; derived from the shifts when left empty */
  midlineDiscrepancyMm: number | null;
  guidance: Record<Side, Guidance | null>;
  crowding: Record<Jaw, Record<Segment, Severity | null>>;
  spacing: Record<SpaceSpot, boolean>;
  collapsedSupport: Record<Quadrant, boolean>;
  toothExchange: ToothExchange | null;
  archUpper: UpperArch | null;
  archLower: LowerArch | null;
  /** Anterior crossbite, by position (both jaws) */
  crossbite: PosMap<true>;
  sagittal: PosMap<SagittalCode>;
  transverse: PosMap<TransverseCode>;
  /** Vertical open bite in mm by position (both jaws) */
  openBite: PosMap<number>;
  hbVersion: HbVersion | null;
  /** Used while Anamneza does not give the side (hbCleft) */
  hbCleftSide: CleftSide | null;
  hbScores: PosMap<HbScore>;
  panoramicNotes: string;
  summaryDiagnosis: string;
  triage: Triage | null;
  /** "EF = …" beside a mild anomaly (meaning to confirm, checklist OC-11) */
  triageEf: string;
  dentalAgeYears: number | null;
  dentalAgeMethod: DentalAgeMethod | null;
}

export type OcclusionField = keyof OcclusionData;

const record = <K extends string, V>(keys: readonly K[], make: () => V): Record<K, V> =>
  Object.fromEntries(keys.map((k) => [k, make()])) as Record<K, V>;
const bySide = <V>(make: () => V) => record(SIDES, make);

export function makeDefaultOcclusion(): OcclusionData {
  return {
    molar: bySide(() => null), canine: bySide(() => null), class2Division: null, terminalPlane: bySide(() => null),
    overjetMm: null, overjetCat: null, overbiteMm: null, overbiteCat: null,
    midlineUpper: { side: null, mm: null }, midlineLower: { side: null, mm: null }, midlineDiscrepancyMm: null,
    guidance: bySide(() => null),
    crowding: record(JAWS, () => record(SEGMENTS, () => null)),
    spacing: record(SPACE_SPOTS, () => false),
    collapsedSupport: record(QUADRANTS, () => false),
    toothExchange: null, archUpper: null, archLower: null,
    crossbite: {}, sagittal: {}, transverse: {}, openBite: {},
    hbVersion: null, hbCleftSide: null, hbScores: {},
    panoramicNotes: "", summaryDiagnosis: "", triage: null, triageEf: "",
    dentalAgeYears: null, dentalAgeMethod: null,
  };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const pick = <T extends string>(v: unknown, labels: Record<T, string>): T | null =>
  typeof v === "string" && v in labels ? (v as T) : null;
const ticks = <K extends string>(keys: readonly K[], v: unknown): Record<K, boolean> =>
  Object.fromEntries(keys.map((k) => [k, obj(v)[k] === true])) as Record<K, boolean>;
const numOf = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : null;
};
/** A length in mm within [lo, hi], to one decimal. */
const mm = (v: unknown, lo: number, hi: number): number | null => {
  const n = numOf(v);
  return n === null || n < lo || n > hi ? null : Math.round(n * 10) / 10;
};

function normalizeShift(v: unknown): MidlineShift {
  const m = mm(obj(v).mm, 0, 15);
  // A shift of 0 mm has no side
  return { side: m === 0 ? null : pick(obj(v).side, SIDE_LABELS), mm: m };
}

/** Keep the positions a grid has and the values it takes. */
function posMap<V>(v: unknown, positions: Set<number>, clean: (x: unknown, pos: number) => V | null): PosMap<V> {
  const out: PosMap<V> = {};
  for (const [k, x] of Object.entries(obj(v))) {
    const pos = Number(k);
    if (!positions.has(pos)) continue;
    const c = clean(x, pos);
    if (c !== null) out[String(pos)] = c;
  }
  return out;
}

export const isIncisorPos = (pos: number) => pos % 10 <= 2;

function cleanHbScore(x: unknown, pos: number): HbScore | null {
  const n = numOf(x);
  const allowed = isIncisorPos(pos) ? HB_INCISOR_SCORES : HB_SCORES;
  return n !== null && (allowed as number[]).includes(n) ? (n as HbScore) : null;
}

/** True when a molar or canine side is class II or ½ II (the division applies). */
export function hasClassII(d: Pick<OcclusionData, "molar" | "canine">): boolean {
  return SIDES.some((x) => [d.molar[x], d.canine[x]].some((c) => c === "II" || c === "halfII"));
}

export function normalizeOcclusion(v: unknown): OcclusionData {
  const out = makeDefaultOcclusion();
  if (!v || typeof v !== "object") return out;
  const x = v as Record<string, unknown>;
  for (const s of SIDES) {
    out.molar[s] = pick(obj(x.molar)[s], SIDE_CLASS_LABELS);
    out.canine[s] = pick(obj(x.canine)[s], SIDE_CLASS_LABELS);
    out.terminalPlane[s] = pick(obj(x.terminalPlane)[s], TERMINAL_PLANE_LABELS);
    out.guidance[s] = pick(obj(x.guidance)[s], GUIDANCE_LABELS);
  }
  out.class2Division = hasClassII(out) ? pick(x.class2Division, CLASS2_DIVISION_LABELS) : null;
  out.overjetMm = mm(x.overjetMm, -15, 20);
  out.overjetCat = out.overjetMm === null ? pick(x.overjetCat, OVERJET_CAT_LABELS) : null;
  out.overbiteMm = mm(x.overbiteMm, -15, 15);
  out.overbiteCat = out.overbiteMm === null ? pick(x.overbiteCat, OVERBITE_CAT_LABELS) : null;
  out.midlineUpper = normalizeShift(x.midlineUpper);
  out.midlineLower = normalizeShift(x.midlineLower);
  out.midlineDiscrepancyMm = mm(x.midlineDiscrepancyMm, 0, 20);
  for (const j of JAWS) for (const g of SEGMENTS) out.crowding[j][g] = pick(obj(obj(x.crowding)[j])[g], SEVERITY_LABELS);
  out.spacing = ticks(SPACE_SPOTS, x.spacing);
  out.collapsedSupport = ticks(QUADRANTS, x.collapsedSupport);
  out.toothExchange = pick(x.toothExchange, TOOTH_EXCHANGE_LABELS);
  out.archUpper = pick(x.archUpper, UPPER_ARCH_LABELS);
  out.archLower = pick(x.archLower, LOWER_ARCH_LABELS);
  out.crossbite = posMap(x.crossbite, CROSSBITE_POS, (y) => (y === true ? true : null));
  out.sagittal = posMap(x.sagittal, SAGITTAL_POS, (y) => pick(y, SAGITTAL_LABELS));
  out.transverse = posMap(x.transverse, TRANSVERSE_POS, (y) => (TRANSVERSE_CODES.includes(y as TransverseCode) ? (y as TransverseCode) : null));
  out.openBite = posMap(x.openBite, OPEN_BITE_POS, (y) => {
    const m = mm(y, 0, 15);
    return m === null || m === 0 ? null : m;
  });
  out.hbVersion = pick(x.hbVersion, HB_VERSION_LABELS);
  out.hbCleftSide = pick(x.hbCleftSide, CLEFT_SIDE_LABELS);
  out.hbScores = posMap(x.hbScores, HB_POS, cleanHbScore);
  // Lateral incisors are units of the original version only
  if (out.hbVersion !== "original") for (const p of ["12", "22"]) delete out.hbScores[p];
  out.panoramicNotes = text(x.panoramicNotes);
  out.summaryDiagnosis = text(x.summaryDiagnosis);
  out.triage = pick(x.triage, TRIAGE_LABELS);
  out.triageEf = out.triage === "mild" ? text(x.triageEf) : "";
  out.dentalAgeYears = mm(x.dentalAgeYears, 0, 25);
  out.dentalAgeMethod = pick(x.dentalAgeMethod, DENTAL_AGE_METHOD_LABELS);
  return out;
}

/** True when anything at all was entered. */
export function hasOcclusion(d: OcclusionData): boolean {
  return JSON.stringify(normalizeOcclusion(d)) !== JSON.stringify(makeDefaultOcclusion());
}

// ── Positions and tooth presence ──────────────────────────────────

/** The primary tooth at a permanent position (incisors to second premolars), else null. */
export function primaryAt(pos: number): number | null {
  const type = pos % 10;
  return type <= 5 ? (Math.floor(pos / 10) + 4) * 10 + type : null;
}

/**
 * The tooth a chart shows at a position: in a primary dentition the primary
 * tooth (null at the molars 6–7, which it lacks); in a mixed dentition the
 * permanent tooth unless only the primary one is present; else the permanent.
 */
export function positionTooth(s: ExaminationSession, pos: number): number | null {
  const d = sessionDentition(s);
  const prim = primaryAt(pos);
  if (d === "infant") return null;
  if (d === "primary") return prim;
  if (d === "mixed" && prim !== null && isToothMissing(s, pos as FdiToothNumber) && !isToothMissing(s, prim as FdiToothNumber)) return prim;
  return pos;
}

/** A position the dentition has at all (a primary dentition has no 6–7). */
export function positionExists(d: Dentition, pos: number): boolean {
  if (d === "infant") return false;
  return d !== "primary" || primaryAt(pos) !== null;
}

/** A charted, present tooth stands at the position. */
export function positionPresent(s: ExaminationSession, pos: number): boolean {
  const charted = new Set<number>(sessionTeeth(s));
  return [pos, primaryAt(pos)].some((t) => t !== null && charted.has(t) && !isToothMissing(s, t as FdiToothNumber));
}

export const positionLabel = (s: ExaminationSession, pos: number): string => String(positionTooth(s, pos) ?? pos);

/** Primary second molars of a side are both present (the terminal plane applies). */
export function terminalPlaneApplies(s: ExaminationSession, side: Side): boolean {
  const d = sessionDentition(s);
  if (d !== "primary" && d !== "mixed") return false;
  const pair = side === "right" ? [55, 85] : [65, 75];
  return pair.every((t) => sessionTeeth(s).includes(t as FdiToothNumber) && !isToothMissing(s, t as FdiToothNumber));
}

// ── Derived values ────────────────────────────────────────────────

const CLASS_RANK: Record<SideClass, number> = { I: 0, halfII: 1, halfIII: 1, II: 2, III: 2 };
const direction = (c: SideClass) => (c === "I" ? 0 : c === "halfII" || c === "II" ? 2 : 3);

/**
 * The patient's molar class: the more severe side (Andraž study). With one
 * side recorded, that side. Null when the two sides are equally far from
 * class I in opposite directions (e.g. II and III).
 */
export function worseMolarClass(d: OcclusionData): SideClass | null {
  const [r, l] = [d.molar.right, d.molar.left];
  if (!r || !l) return r || l;
  if (CLASS_RANK[r] !== CLASS_RANK[l]) return CLASS_RANK[r] > CLASS_RANK[l] ? r : l;
  return direction(r) === direction(l) || r === l ? r : null;
}

export function overjetCategory(mmV: number): OverjetCat {
  return mmV < 0 ? "reverse" : mmV === 0 ? "edge" : mmV < OVERJET_INCREASED_MM ? "normal" : "increased";
}

export function overbiteCategory(mmV: number): OverbiteCat {
  return mmV < 0 ? "open" : mmV < OVERBITE_NORMAL_FROM_MM ? "decreased" : mmV < OVERBITE_INCREASED_MM ? "normal" : "increased";
}

/** The category used: from the mm when measured, else as entered. */
export function overjetCatEffective(d: OcclusionData): OverjetCat | null {
  return d.overjetMm !== null ? overjetCategory(d.overjetMm) : d.overjetCat;
}

export function overbiteCatEffective(d: OcclusionData): OverbiteCat | null {
  return d.overbiteMm !== null ? overbiteCategory(d.overbiteMm) : d.overbiteCat;
}

/** A shift as signed mm, + to the patient's left; null when the mm are unknown. */
const signedShift = (m: MidlineShift): number | null => (m.mm === null ? null : m.mm === 0 ? 0 : m.side === null ? null : m.side === "left" ? m.mm : -m.mm);

/** The discrepancy between the midlines from the two shifts; null without both. */
export function midlineDiscrepancyFromShifts(d: OcclusionData): number | null {
  const u = signedShift(d.midlineUpper), l = signedShift(d.midlineLower);
  return u === null || l === null ? null : Math.round(Math.abs(u - l) * 10) / 10;
}

export function midlineDiscrepancyEffective(d: OcclusionData): number | null {
  return d.midlineDiscrepancyMm ?? midlineDiscrepancyFromShifts(d);
}

/** Anterior crossbite as tooth pairs (13/43 … 23/33), a pair counting once. */
export function crossbitePairs(d: OcclusionData): string[] {
  const [up, low] = CROSSBITE_ROWS;
  return up.flatMap((u, i) => (d.crossbite[String(u)] || d.crossbite[String(low[i])] ? [`${u}/${low[i]}`] : []));
}

export function transverseCount(d: OcclusionData, code: TransverseCode): number {
  return Object.values(d.transverse).filter((c) => c === code).length;
}

export function openBiteMax(d: OcclusionData): number | null {
  const v = Object.values(d.openBite);
  return v.length ? Math.max(...v) : null;
}

/** HB units in scoring order, right to left: by dentition and version. */
export function hbUnits(dentition: Dentition, version: HbVersion | null): number[] {
  if (dentition === "infant") return [];
  const lateral = version === "original";
  const perSide = (q: number) => {
    const types = [1, ...(lateral ? [2] : []), 3, 4, 5, ...(dentition === "primary" ? [] : [6])];
    return types.map((t) => q * 10 + t);
  };
  return [...perSide(1).reverse(), ...perSide(2)];
}

export interface HbSubscore {
  /** Null until every unit of the group is scored */
  value: number | null;
  scored: number;
  units: number;
  min: number;
  max: number;
}

/** Where the cleft side comes from; null = nowhere. */
export type CleftSource = "anamnesis" | "entered" | "scan" | null;

export interface HbResult {
  version: HbVersion;
  cleft: CleftSide | null;
  cleftSource: CleftSource;
  total: HbSubscore;
  anterior: HbSubscore;
  posterior: HbSubscore;
  /** Unilateral clefts only */
  posteriorCleft: HbSubscore | null;
  posteriorNonCleft: HbSubscore | null;
}

const isPosteriorPos = (pos: number) => pos % 10 >= 4;

/** The 3D record's cleft as an HB cleft side; null when the 3D tab has none. */
export function cleftFrom3D(s: ExaminationSession): CleftSide | null {
  const c: CleftType | undefined = s.scans3d?.intraoral?.cleft;
  return c === "unilateral-right" ? "right" : c === "unilateral-left" ? "left" : c === "bilateral" ? "bilateral" : null;
}

/**
 * The cleft side for the subscores: from Anamneza, else chosen on Okluzija,
 * else from the 3D record. A cleft that Anamneza gives without a side (of the
 * palate only) has no cleft side and the other two are not asked.
 */
export function hbCleft(s: ExaminationSession, d: OcclusionData): { side: CleftSide | null; source: CleftSource } {
  const c = congenitalOf(s);
  if (c.cleft === false) return { side: "none", source: "anamnesis" };
  if (c.cleft && c.cleftSide) return { side: c.cleftSide, source: "anamnesis" };
  if (c.cleft && alveolarCleft(c) === false && !cleftHasSide(c)) return { side: null, source: "anamnesis" };
  if (d.hbCleftSide !== null) return { side: d.hbCleftSide, source: "entered" };
  const scan = cleftFrom3D(s);
  return { side: scan, source: scan ? "scan" : null };
}

/** Totals and subscores of the HB scores; null when nothing is scored and no version or cleft was set. */
export function hbResult(s: ExaminationSession, d: OcclusionData): HbResult | null {
  const version: HbVersion = d.hbVersion ?? "modified";
  const units = hbUnits(sessionDentition(s), version);
  const { side: cleft, source } = hbCleft(s, d);
  const sub = (ps: number[]): HbSubscore => {
    const scores = ps.map((p) => d.hbScores[String(p)]).filter((v): v is HbScore => v !== undefined);
    const min = -3 * ps.length;
    const max = ps.filter((p) => !isIncisorPos(p)).length;
    return { value: ps.length && scores.length === ps.length ? scores.reduce<number>((a, b) => a + b, 0) : null, scored: scores.length, units: ps.length, min, max };
  };
  if (!Object.keys(d.hbScores).length && d.hbVersion === null && d.hbCleftSide === null) return null;
  const posterior = units.filter(isPosteriorPos);
  const sidePost = (q: number) => posterior.filter((p) => Math.floor(p / 10) === q);
  const unilateral = cleft === "right" || cleft === "left";
  return {
    version, cleft, cleftSource: source,
    total: sub(units),
    anterior: sub(units.filter((p) => !isPosteriorPos(p))),
    posterior: sub(posterior),
    posteriorCleft: unilateral ? sub(sidePost(cleft === "right" ? 1 : 2)) : null,
    posteriorNonCleft: unilateral ? sub(sidePost(cleft === "right" ? 2 : 1)) : null,
  };
}

/** Chronological age (years) and dental age minus it; null without either. */
export function dentalAgeGap(s: ExaminationSession, d: OcclusionData): { age: number; gap: number } | null {
  const age = effectiveAge(normalizeDemographics(s.demographics));
  if (age === null || d.dentalAgeYears === null) return null;
  return { age, gap: Math.round((d.dentalAgeYears - age) * 10) / 10 };
}

// ── The single Angle class and bite of slice 10 ───────────────────

/** Both sides from the old single class; null for "kolaps griza", which has no side equivalent. */
export function legacyAngleToSides(a: AngleClass | null): { cls: SideClass; division: Class2Division | null } | null {
  if (a === "I") return { cls: "I", division: null };
  if (a === "II1" || a === "II2") return { cls: "II", division: a };
  if (a === "III") return { cls: "III", division: null };
  return null;
}

/** The old open / deep bite as a signed overbite; null without either (or with both). */
export function legacyOverbiteMm(openBiteMm: number | null, deepBiteMm: number | null): number | null {
  if (openBiteMm !== null && deepBiteMm === null) return openBiteMm === 0 ? 0 : -openBiteMm;
  if (deepBiteMm !== null && openBiteMm === null) return deepBiteMm;
  return null;
}

// ── Workbook columns ──────────────────────────────────────────────

/** Entered items, read back on load. Grid cells hold "position:value" pairs by permanent FDI position. */
export const OCCLUSION_INPUT_COLUMNS = [
  "oc_molar_right", "oc_molar_left", "oc_canine_right", "oc_canine_left", "oc_class2_division",
  "oc_terminal_plane_right", "oc_terminal_plane_left",
  "oc_overjet_mm", "oc_overjet_cat", "oc_overbite_mm", "oc_overbite_cat",
  "oc_midline_upper_side", "oc_midline_upper_mm", "oc_midline_lower_side", "oc_midline_lower_mm", "oc_midline_discrepancy_mm",
  "oc_guidance_right", "oc_guidance_left",
  ...JAWS.flatMap((j) => SEGMENTS.map((g) => `oc_crowding_${j}_${g}`)),
  "oc_spacing", "oc_collapsed_support", "oc_tooth_exchange", "oc_arch_upper", "oc_arch_lower",
  "oc_crossbite_anterior", "oc_sagittal", "oc_transverse", "oc_open_bite",
  "oc_hb_version", "oc_hb_cleft_side", "oc_hb_scores",
  "oc_panoramic_notes", "oc_summary_diagnosis", "oc_triage", "oc_triage_ef",
  "oc_dental_age_years", "oc_dental_age_method",
];

/** Derived, never read back. */
export const OCCLUSION_COMPUTED_COLUMNS = [
  "oc_molar_worse", "oc_overjet_category", "oc_overbite_category", "oc_midline_discrepancy_eff_mm",
  "oc_crossbite_anterior_pairs_n", "oc_transverse_k_n", "oc_transverse_bn_n", "oc_transverse_on_n", "oc_open_bite_max_mm",
  "oc_hb_cleft_side_eff", "oc_hb_total", "oc_hb_anterior", "oc_hb_posterior", "oc_hb_posterior_cleft", "oc_hb_posterior_noncleft", "oc_hb_units_scored",
  "oc_dental_age_gap_years",
];

export const OCCLUSION_COLUMNS = [...OCCLUSION_INPUT_COLUMNS, ...OCCLUSION_COMPUTED_COLUMNS];

const LIST_SEP = ", ";
const posKeys = (m: PosMap<unknown>) => Object.keys(m).map(Number);

/** Grid cell "17:D, 16:S" in the grid's own order. */
function gridCell<V>(m: PosMap<V>, rows: number[][], fmt: (v: V) => string = String): string {
  return flat(rows).filter((p) => m[String(p)] !== undefined).map((p) => `${p}:${fmt(m[String(p)])}`).join(LIST_SEP);
}

/** Read "17:D, 16:S" back; primary numbers (55) are folded onto their positions (15). */
function parseGrid(cell: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of cell.split(",")) {
    const m = /^\s*(\d{2})\s*:\s*(\S+)\s*$/.exec(part);
    if (!m) continue;
    let pos = Number(m[1]);
    if (pos >= 51) pos = (Math.floor(pos / 10) - 4) * 10 + (pos % 10);
    out[String(pos)] = m[2];
  }
  return out;
}

const or =<T>(v: T | null) => (v === null ? "" : v);

export function occlusionRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeOcclusion(s.occlusion);
  const hb = hbResult(s, d);
  const val = (x: HbSubscore | null | undefined) => (x ? x.value : null);
  const v: Record<string, number | string | null> = {
    oc_molar_right: or(d.molar.right), oc_molar_left: or(d.molar.left),
    oc_canine_right: or(d.canine.right), oc_canine_left: or(d.canine.left), oc_class2_division: or(d.class2Division),
    oc_terminal_plane_right: or(d.terminalPlane.right), oc_terminal_plane_left: or(d.terminalPlane.left),
    oc_overjet_mm: d.overjetMm, oc_overjet_cat: or(d.overjetCat), oc_overbite_mm: d.overbiteMm, oc_overbite_cat: or(d.overbiteCat),
    oc_midline_upper_side: or(d.midlineUpper.side), oc_midline_upper_mm: d.midlineUpper.mm,
    oc_midline_lower_side: or(d.midlineLower.side), oc_midline_lower_mm: d.midlineLower.mm,
    oc_midline_discrepancy_mm: d.midlineDiscrepancyMm,
    oc_guidance_right: or(d.guidance.right), oc_guidance_left: or(d.guidance.left),
    oc_spacing: SPACE_SPOTS.filter((k) => d.spacing[k]).join(LIST_SEP),
    oc_collapsed_support: QUADRANTS.filter((q) => d.collapsedSupport[q]).join(LIST_SEP),
    oc_tooth_exchange: or(d.toothExchange), oc_arch_upper: or(d.archUpper), oc_arch_lower: or(d.archLower),
    oc_crossbite_anterior: flat(CROSSBITE_ROWS).filter((p) => d.crossbite[String(p)]).join(LIST_SEP),
    oc_sagittal: gridCell(d.sagittal, SAGITTAL_ROWS),
    oc_transverse: gridCell(d.transverse, TRANSVERSE_ROWS),
    oc_open_bite: gridCell(d.openBite, OPEN_BITE_ROWS),
    oc_hb_version: or(d.hbVersion), oc_hb_cleft_side: or(d.hbCleftSide),
    oc_hb_scores: gridCell(d.hbScores, [[16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26]]),
    oc_panoramic_notes: d.panoramicNotes, oc_summary_diagnosis: d.summaryDiagnosis,
    oc_triage: or(d.triage), oc_triage_ef: d.triageEf,
    oc_dental_age_years: d.dentalAgeYears, oc_dental_age_method: or(d.dentalAgeMethod),
    oc_molar_worse: or(worseMolarClass(d)),
    oc_overjet_category: or(overjetCatEffective(d)), oc_overbite_category: or(overbiteCatEffective(d)),
    oc_midline_discrepancy_eff_mm: midlineDiscrepancyEffective(d),
    oc_crossbite_anterior_pairs_n: posKeys(d.crossbite).length ? crossbitePairs(d).length : null,
    oc_transverse_k_n: posKeys(d.transverse).length ? transverseCount(d, "K") : null,
    oc_transverse_bn_n: posKeys(d.transverse).length ? transverseCount(d, "BN") : null,
    oc_transverse_on_n: posKeys(d.transverse).length ? transverseCount(d, "ON") : null,
    oc_open_bite_max_mm: openBiteMax(d),
    oc_hb_cleft_side_eff: hb ? or(hb.cleft) : "",
    oc_hb_total: val(hb?.total), oc_hb_anterior: val(hb?.anterior), oc_hb_posterior: val(hb?.posterior),
    oc_hb_posterior_cleft: val(hb?.posteriorCleft), oc_hb_posterior_noncleft: val(hb?.posteriorNonCleft),
    oc_hb_units_scored: hb ? hb.total.scored : null,
    oc_dental_age_gap_years: dentalAgeGap(s, d)?.gap ?? null,
  };
  for (const j of JAWS) for (const g of SEGMENTS) v[`oc_crowding_${j}_${g}`] = or(d.crowding[j][g]);
  return OCCLUSION_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function occlusionFromRow(str: (name: string) => string, num: (name: string) => number | null): OcclusionData {
  const list = <K extends string>(keys: readonly K[], name: string): Record<K, boolean> => {
    const set = new Set(str(name).split(",").map((t) => t.trim()).filter(Boolean));
    return Object.fromEntries(keys.map((k) => [k, set.has(k)])) as Record<K, boolean>;
  };
  const crossbite: PosMap<true> = {};
  for (const t of str("oc_crossbite_anterior").split(",").map((x) => x.trim()).filter(Boolean)) {
    const p = Number(t);
    crossbite[String(p >= 51 ? (Math.floor(p / 10) - 4) * 10 + (p % 10) : p)] = true;
  }
  return normalizeOcclusion({
    molar: { right: str("oc_molar_right"), left: str("oc_molar_left") },
    canine: { right: str("oc_canine_right"), left: str("oc_canine_left") },
    class2Division: str("oc_class2_division"),
    terminalPlane: { right: str("oc_terminal_plane_right"), left: str("oc_terminal_plane_left") },
    overjetMm: num("oc_overjet_mm"), overjetCat: str("oc_overjet_cat"),
    overbiteMm: num("oc_overbite_mm"), overbiteCat: str("oc_overbite_cat"),
    midlineUpper: { side: str("oc_midline_upper_side"), mm: num("oc_midline_upper_mm") },
    midlineLower: { side: str("oc_midline_lower_side"), mm: num("oc_midline_lower_mm") },
    midlineDiscrepancyMm: num("oc_midline_discrepancy_mm"),
    guidance: { right: str("oc_guidance_right"), left: str("oc_guidance_left") },
    crowding: Object.fromEntries(JAWS.map((j) => [j, Object.fromEntries(SEGMENTS.map((g) => [g, str(`oc_crowding_${j}_${g}`)]))])),
    spacing: list(SPACE_SPOTS, "oc_spacing"),
    collapsedSupport: list(QUADRANTS, "oc_collapsed_support"),
    toothExchange: str("oc_tooth_exchange"), archUpper: str("oc_arch_upper"), archLower: str("oc_arch_lower"),
    crossbite,
    sagittal: parseGrid(str("oc_sagittal")),
    transverse: parseGrid(str("oc_transverse")),
    openBite: parseGrid(str("oc_open_bite")),
    hbVersion: str("oc_hb_version"), hbCleftSide: str("oc_hb_cleft_side"),
    hbScores: parseGrid(str("oc_hb_scores")),
    panoramicNotes: str("oc_panoramic_notes"), summaryDiagnosis: str("oc_summary_diagnosis"),
    triage: str("oc_triage"), triageEf: str("oc_triage_ef"),
    dentalAgeYears: num("oc_dental_age_years"), dentalAgeMethod: str("oc_dental_age_method"),
  });
}
