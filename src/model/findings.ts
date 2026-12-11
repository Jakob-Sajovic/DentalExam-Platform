/**
 * Clinical findings ("Klinični izvid", slice 10, plan group 3 and Q-C1).
 *
 * Per tooth (sparse; a tooth without findings has no entry): fracture,
 * non-vital tooth (before P7 only; now the vitality answer on Endodontija,
 * src/model/endo.ts, which still reads this flag), wear 0–3, inadequate
 * prosthetic work. Fracture, non-vital
 * and wear apply to a present natural tooth; inadequate prosthetics also to
 * an implant crown (90/91) and a pontic (92/93).
 *
 * Per patient: inadequate fillings (suggested from ICDAS restoration code 7,
 * the clinician's answer overrides), erosion, abrasion, fistula, Angle class,
 * position anomalies, crowding, occlusal trauma, bruxism, open and deep bite
 * (mm), soft-tissue pathology (+ text), functional diagnosis (text). Overjet,
 * overbite and the molar relation measured on the 3D scan are shown as hints
 * beside the clinician's entries, never copied into them.
 *
 * Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber } from "./types";
import { sessionTeeth } from "./dentition";
import { isToothMissing, isImplantTooth } from "./tooth-status";
import { computeMeasurements, Vec3 } from "./scans3d";
import { summarizeEndo, vitalAnswer } from "./endo";
import { mucosaSoftTissueFlag } from "./mucosa";
import {
  ORAL_FUNCTION_COLUMNS, TrismusData, XerostomiaData, makeDefaultTrismus, makeDefaultXerostomia,
  normalizeTrismus, normalizeXerostomia, oralFunctionFromRow, oralFunctionRow,
} from "./oral-function";

export type WearGrade = 0 | 1 | 2 | 3;
export type AngleClass = "I" | "II1" | "II2" | "III" | "collapsed";

export interface ToothFindings {
  fracture?: true;
  nonVital?: true;
  wear?: WearGrade;
  inadequateProsthetic?: true;
}

export type PatientFlag =
  | "inadequateFillings" | "erosion" | "abrasion" | "fistula" | "positionAnomalies"
  | "crowding" | "occlusalTrauma" | "bruxism" | "softTissue";

export const PATIENT_FLAGS: PatientFlag[] = [
  "inadequateFillings", "erosion", "abrasion", "fistula", "positionAnomalies",
  "crowding", "occlusalTrauma", "bruxism", "softTissue",
];

export const PATIENT_FLAG_LABELS: Record<PatientFlag, string> = {
  inadequateFillings: "Neustrezne zalivke",
  erosion: "Erozije",
  abrasion: "Abrazije",
  fistula: "Fistula",
  positionAnomalies: "Anomalije položaja zob",
  crowding: "Tesnoba",
  occlusalTrauma: "Okluzijska travma",
  bruxism: "Bruksizem",
  softTissue: "Patologija mehkih tkiv",
};

export const ANGLE_CLASSES: AngleClass[] = ["I", "II1", "II2", "III", "collapsed"];
export const ANGLE_LABELS: Record<AngleClass, string> = {
  I: "I", II1: "II/1", II2: "II/2", III: "III", collapsed: "kolaps griza",
};

export type ToothFlag = "fracture" | "nonVital" | "inadequateProsthetic";
export const TOOTH_FLAGS: ToothFlag[] = ["fracture", "nonVital", "inadequateProsthetic"];
export const TOOTH_FLAG_LABELS: Record<ToothFlag, string> = {
  fracture: "Fraktura",
  nonVital: "Avitalen zob",
  inadequateProsthetic: "Neustrezna protetika",
};
export const TOOTH_FLAG_SHORT: Record<ToothFlag, string> = { fracture: "F", nonVital: "A", inadequateProsthetic: "P" };

export const WEAR_LABELS: Record<WearGrade, string> = { 0: "brez", 1: "blaga", 2: "zmerna", 3: "huda" };

export interface FindingsData {
  teeth: Partial<Record<FdiToothNumber, ToothFindings>>;
  /** null = not answered; for inadequateFillings null = follow the ICDAS suggestion */
  flags: Record<PatientFlag, boolean | null>;
  angleClass: AngleClass | null;
  openBiteMm: number | null;
  deepBiteMm: number | null;
  softTissueText: string;
  functionalDiagnosis: string;
  trismus: TrismusData;
  xerostomia: XerostomiaData;
}

export function makeDefaultFindings(): FindingsData {
  const flags = {} as Record<PatientFlag, boolean | null>;
  for (const f of PATIENT_FLAGS) flags[f] = null;
  return {
    teeth: {}, flags, angleClass: null, openBiteMm: null, deepBiteMm: null, softTissueText: "", functionalDiagnosis: "",
    trismus: makeDefaultTrismus(), xerostomia: makeDefaultXerostomia(),
  };
}

const flagOf = (v: unknown): boolean | null => (v === true || v === 1 || v === "1" ? true : v === false || v === 0 || v === "0" ? false : null);

/** A bite in mm as stored: 0–20, one decimal; null when not a number. */
export function cleanBiteMm(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.max(0, Math.min(20, n)) * 10) / 10;
}

function cleanTooth(v: unknown): ToothFindings | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const out: ToothFindings = {};
  for (const f of TOOTH_FLAGS) if (flagOf(x[f]) === true) out[f] = true;
  const w = typeof x.wear === "string" && x.wear.trim() !== "" ? Number(x.wear) : x.wear;
  if (w === 0 || w === 1 || w === 2 || w === 3) out.wear = w;
  return Object.keys(out).length ? out : null;
}

export function normalizeFindings(d: unknown): FindingsData {
  const out = makeDefaultFindings();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  if (x.teeth && typeof x.teeth === "object") {
    for (const [k, v] of Object.entries(x.teeth as Record<string, unknown>)) {
      const t = cleanTooth(v);
      if (t) out.teeth[Number(k) as FdiToothNumber] = t;
    }
  }
  const flags = (x.flags && typeof x.flags === "object" ? x.flags : {}) as Record<string, unknown>;
  for (const f of PATIENT_FLAGS) out.flags[f] = flagOf(flags[f]);
  out.angleClass = ANGLE_CLASSES.includes(x.angleClass as AngleClass) ? (x.angleClass as AngleClass) : null;
  out.openBiteMm = cleanBiteMm(x.openBiteMm);
  out.deepBiteMm = cleanBiteMm(x.deepBiteMm);
  if (typeof x.softTissueText === "string") out.softTissueText = x.softTissueText;
  if (typeof x.functionalDiagnosis === "string") out.functionalDiagnosis = x.functionalDiagnosis;
  out.trismus = normalizeTrismus(x.trismus);
  out.xerostomia = normalizeXerostomia(x.xerostomia);
  return out;
}

// ── Per tooth ─────────────────────────────────────────────────────

/** Which per-tooth items can be recorded on this tooth now. */
export function toothItemsAllowed(s: ExaminationSession, t: FdiToothNumber): { natural: boolean; prosthetic: boolean } {
  const missing = isToothMissing(s, t);
  const td = s.icdas?.[t];
  const pontic = !!td && td.status === "special" && (td.specialCode === "92" || td.specialCode === "93");
  return { natural: !missing, prosthetic: !missing || isImplantTooth(td) || pontic };
}

export function getToothFindings(s: ExaminationSession, t: FdiToothNumber): ToothFindings {
  return s.findings?.teeth?.[t] || {};
}

/** Set or clear one item; the tooth's entry is dropped when it is left empty. */
export function setToothFinding(s: ExaminationSession, t: FdiToothNumber, item: ToothFlag | "wear", v: boolean | WearGrade | null): void {
  if (!s.findings) s.findings = makeDefaultFindings();
  const cur: ToothFindings = { ...(s.findings.teeth[t] || {}) };
  if (item === "wear") {
    if (v === null || v === false || v === true) delete cur.wear;
    else cur.wear = v as WearGrade;
  } else if (v === true) cur[item] = true;
  else delete cur[item];
  if (Object.keys(cur).length) s.findings.teeth[t] = cur;
  else delete s.findings.teeth[t];
}

/** Drop items a tooth can no longer carry (it became missing, an implant or a pontic). */
export function syncToothFindings(s: ExaminationSession, t: FdiToothNumber): void {
  const cur = s.findings?.teeth?.[t];
  if (!cur) return;
  const ok = toothItemsAllowed(s, t);
  if (!ok.natural) {
    setToothFinding(s, t, "fracture", null);
    setToothFinding(s, t, "nonVital", null);
    setToothFinding(s, t, "wear", null);
  }
  if (!ok.prosthetic) setToothFinding(s, t, "inadequateProsthetic", null);
}

// ── Inadequate fillings from ICDAS code 7 ─────────────────────────

/** Teeth with restoration code 7 (lost or defective restoration) on any surface. */
export function code7Teeth(s: ExaminationSession): FdiToothNumber[] {
  return sessionTeeth(s).filter((t) => {
    if (isToothMissing(s, t) && !isImplantTooth(s.icdas[t])) return false;
    const surfaces = s.icdas?.[t]?.surfaces;
    return !!surfaces && Object.values(surfaces).some((x) => x && x.restoration === 7);
  });
}

/** The answer used: the clinician's when given, else yes if any surface has code 7 (null when nothing points either way). */
export function inadequateFillingsEffective(s: ExaminationSession): boolean | null {
  const v = s.findings?.flags?.inadequateFillings;
  if (v === true || v === false) return v;
  return code7Teeth(s).length ? true : null;
}

// ── 3D hints ──────────────────────────────────────────────────────

export interface BiteHints {
  /** Overbite per incisor pair, mm (+ = vertical overlap, − = open) */
  overbite: { pair: string; mm: number }[];
  overjet: { pair: string; mm: number }[];
  molarR: number | null;
  molarL: number | null;
  /**
   * The points suggest 16/26 (55/65) were placed on the wrong sides: the
   * right incisors or the right lower molar fall on the left of the frame.
   * Overbite then has the wrong sign (overjet does not depend on the side).
   */
  sidesSuspect: boolean;
}

/**
 * Side check for the occlusal frame. The frame's "left" runs from the right
 * molar point to the left one, so a swap cannot be seen from those points
 * alone; it shows when the incisors or the lower molar disagree with it.
 * A tolerance of 2 % of the molar width (about 1 mm) keeps crowded incisors
 * near the midline from raising it.
 */
function framesSidesSuspect(lm: Record<string, Vec3>): boolean {
  const pick = (ids: string[]) => ids.map((id) => lm[id]).filter((p): p is Vec3 => !!p);
  for (const [r, l, ri, li, rl, ll] of [
    ["o_u16", "o_u26", ["o_u11", "o_u12"], ["o_u21", "o_u22"], "o_l46", "o_l36"],
    ["o_u55", "o_u65", ["o_u51", "o_u52"], ["o_u61", "o_u62"], "o_l85", "o_l75"],
  ] as [string, string, string[], string[], string, string][]) {
    const R = lm[r], L = lm[l], mid = lm.o_umid;
    if (!R || !L || !mid) continue;
    const axis: Vec3 = [L[0] - R[0], L[1] - R[1], L[2] - R[2]];
    const width = Math.hypot(axis[0], axis[1], axis[2]);
    if (!width) continue;
    const side = (p: Vec3) => ((p[0] - mid[0]) * axis[0] + (p[1] - mid[1]) * axis[1] + (p[2] - mid[2]) * axis[2]) / width;
    const tol = 0.02 * width;
    if (pick(ri).some((p) => side(p) > tol) || pick(li).some((p) => side(p) < -tol)) return true;
    const d = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    if (lm[rl] && d(lm[rl], R) > d(lm[rl], L)) return true;
    if (lm[ll] && d(lm[ll], L) > d(lm[ll], R)) return true;
  }
  return false;
}

/** Overbite in words: + vertical overlap, − open bite, 0 edge to edge. */
export function overbiteWords(mm: number, dec: (v: number) => string): string {
  return mm > 0 ? `prekrivanje ${dec(mm)} mm` : mm < 0 ? `odprt griz ${dec(-mm)} mm` : "od roba do roba (0 mm)";
}

/** Overjet in words: + upper in front, − reverse (lower in front), 0 edge to edge. */
export function overjetWords(mm: number, dec: (v: number) => string): string {
  return mm > 0 ? `${dec(mm)} mm` : mm < 0 ? `obratna stopnica ${dec(-mm)} mm` : "od roba do roba (0 mm)";
}

/** One line for the tab and the report. */
export function biteHintsText(h: BiteHints, dec: (v: number) => string): string {
  const parts: string[] = [];
  if (h.overbite.length) parts.push(`incizalni previs ${h.overbite.map((o) => `${o.pair}: ${overbiteWords(o.mm, dec)}`).join(", ")}`);
  if (h.overjet.length) parts.push(`sagitalna stopnica ${h.overjet.map((o) => `${o.pair}: ${overjetWords(o.mm, dec)}`).join(", ")}`);
  if (h.molarR !== null || h.molarL !== null) {
    const m = (v: number | null) => (v === null ? "–" : `${dec(v)} mm`);
    parts.push(`molarni odnos desno ${m(h.molarR)}, levo ${m(h.molarL)} (+ = distalni)`);
  }
  let text = parts.join(" · ");
  if (h.sidesSuspect && h.overbite.length)
    text += ". Pozor: točki 16/26 sta morda označeni na napačnih straneh; previs bi bil tedaj obrnjen";
  return text;
}

/** Bite measures from the intraoral scan; null when none is measured. */
export function biteHintsFrom3D(s: ExaminationSession): BiteHints | null {
  const rec = s.scans3d?.intraoral;
  if (!rec || !rec.landmarks || !Object.keys(rec.landmarks).length) return null;
  let values;
  try {
    values = computeMeasurements("intraoral", rec);
  } catch {
    return null;
  }
  const out: BiteHints = {
    overbite: [], overjet: [], molarR: null, molarL: null,
    sidesSuspect: framesSidesSuspect(rec.landmarks as Record<string, Vec3>),
  };
  for (const v of values) {
    if (v.value === null) continue;
    const id = v.def.id;
    const pair = v.def.label.replace(/^.*?(\d+\/\d+).*$/, "$1");
    if (id.startsWith("ob_")) out.overbite.push({ pair, mm: v.value });
    else if (id.startsWith("oj_")) out.overjet.push({ pair, mm: v.value });
    else if (id === "molar_r") out.molarR = v.value;
    else if (id === "molar_l") out.molarL = v.value;
  }
  return out.overbite.length || out.overjet.length || out.molarR !== null || out.molarL !== null ? out : null;
}

// ── Summary and workbook ──────────────────────────────────────────

export interface FindingsSummary {
  fracture: FdiToothNumber[];
  nonVital: FdiToothNumber[];
  inadequateProsthetic: FdiToothNumber[];
  /** Teeth by wear grade 1–3 */
  wear: [FdiToothNumber[], FdiToothNumber[], FdiToothNumber[], FdiToothNumber[]];
  wearRecorded: number;
  wearMax: WearGrade | null;
}

export function summarizeFindings(s: ExaminationSession): FindingsSummary {
  const out: FindingsSummary = { fracture: [], nonVital: [], inadequateProsthetic: [], wear: [[], [], [], []], wearRecorded: 0, wearMax: null };
  for (const t of sessionTeeth(s)) {
    const f = getToothFindings(s, t);
    if (f.fracture) out.fracture.push(t);
    if (f.inadequateProsthetic) out.inadequateProsthetic.push(t);
    if (f.wear !== undefined) {
      out.wear[f.wear].push(t);
      out.wearRecorded++;
      if (out.wearMax === null || f.wear > out.wearMax) out.wearMax = f.wear;
    }
  }
  // Non-vital since P7: the answer or the tests on Endodontija (the old flag counts as the answer "ne")
  out.nonVital = summarizeEndo(s).nonVital;
  return out;
}

export function hasFindings(s: ExaminationSession): boolean {
  const f = normalizeFindings(s.findings);
  return (
    Object.keys(f.teeth).length > 0 || PATIENT_FLAGS.some((k) => f.flags[k] !== null) || f.angleClass !== null ||
    f.openBiteMm !== null || f.deepBiteMm !== null || !!f.softTissueText.trim() || !!f.functionalDiagnosis.trim() ||
    hasOralFunction(f)
  );
}

export function hasOralFunction(f: FindingsData): boolean {
  return (
    JSON.stringify(f.trismus) !== JSON.stringify(makeDefaultTrismus()) ||
    JSON.stringify(f.xerostomia) !== JSON.stringify(makeDefaultXerostomia())
  );
}

const COL_FLAG: Record<PatientFlag, string> = {
  inadequateFillings: "find_inadequate_fillings", erosion: "find_erosion", abrasion: "find_abrasion", fistula: "find_fistula",
  positionAnomalies: "find_position_anomalies", crowding: "find_crowding", occlusalTrauma: "find_occlusal_trauma",
  bruxism: "find_bruxism", softTissue: "find_soft_tissue",
};

/** Per-patient columns: entered (read back), then computed (never read back). */
export const FINDINGS_INPUT_COLUMNS = [
  ...PATIENT_FLAGS.map((f) => COL_FLAG[f]),
  "find_angle_class", "find_open_bite_mm", "find_deep_bite_mm", "find_soft_tissue_text", "find_functional_diagnosis",
];
export const FINDINGS_COMPUTED_COLUMNS = [
  "find_inadequate_fillings_effective", "find_code7_teeth",
  "find_fracture_n", "find_nonvital_n", "find_inadequate_prosthetic_n",
  "find_wear_teeth_n", "find_wear_max", "find_wear_ge2_n",
];
/** Trismus and xerostomia follow, with their own inputs and computed columns. */
export const FINDINGS_COLUMNS = [...FINDINGS_INPUT_COLUMNS, ...FINDINGS_COMPUTED_COLUMNS, ...ORAL_FUNCTION_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);

export function findingsRow(s: ExaminationSession): (number | string | null)[] {
  const f = normalizeFindings(s.findings);
  const x = summarizeFindings(s);
  return [
    // The soft-tissue answer follows the mucosa grid once a site is answered (P10)
    ...PATIENT_FLAGS.map((k) => flag(k === "softTissue" ? mucosaSoftTissueFlag(s.mucosa) ?? f.flags.softTissue : f.flags[k])),
    f.angleClass || "", f.openBiteMm, f.deepBiteMm, f.softTissueText, f.functionalDiagnosis,
    flag(inadequateFillingsEffective(s)), code7Teeth(s).join(", "),
    x.fracture.length, x.nonVital.length, x.inadequateProsthetic.length,
    x.wearRecorded, x.wearMax, x.wear[2].length + x.wear[3].length,
    ...oralFunctionRow(f.trismus, f.xerostomia),
  ];
}

/** Rebuild the per-patient part from its columns; `toothCell(t, item)` reads one per-tooth cell. */
export function findingsFromRow(
  str: (name: string) => string,
  num: (name: string) => number | null,
  teeth: FdiToothNumber[]
): FindingsData {
  const flags: Record<string, unknown> = {};
  for (const k of PATIENT_FLAGS) flags[k] = num(COL_FLAG[k]);
  const toothMap: Record<string, unknown> = {};
  for (const t of teeth) {
    toothMap[t] = {
      fracture: num(`find_fracture_${t}`), nonVital: num(`find_nonvital_${t}`),
      inadequateProsthetic: num(`find_prosthetic_${t}`), wear: num(`find_wear_${t}`),
    };
  }
  return normalizeFindings({
    teeth: toothMap, flags,
    angleClass: str("find_angle_class"), openBiteMm: num("find_open_bite_mm"), deepBiteMm: num("find_deep_bite_mm"),
    softTissueText: str("find_soft_tissue_text"), functionalDiagnosis: str("find_functional_diagnosis"),
    ...oralFunctionFromRow(num),
  });
}

/** Per-tooth column names in the order `findingsToothCells` writes them. */
export function findingsToothColumns(t: FdiToothNumber): string[] {
  return [`find_fracture_${t}`, `find_nonvital_${t}`, `find_wear_${t}`, `find_prosthetic_${t}`];
}

export function findingsToothCells(s: ExaminationSession, t: FdiToothNumber): (number | null)[] {
  const f = getToothFindings(s, t);
  // find_nonvital_<t> keeps its old meaning: the clinician marked the tooth non-vital (P7: the answer "ne")
  return [f.fracture ? 1 : null, vitalAnswer(s, t) === false ? 1 : null, f.wear ?? null, f.inadequateProsthetic ? 1 : null];
}
