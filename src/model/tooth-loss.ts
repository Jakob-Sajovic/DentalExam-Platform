/**
 * Tooth mobility (Miller 0–3) and the cause of each missing tooth (plan
 * decision Q-S3), with FDI question 5 ("tooth loss due to periodontitis")
 * computed from the causes.
 *
 * Cause of loss: periodontitis, caries, trauma, orthodontic, agenesis,
 * unknown. It is given on the ICDAS tab for a tooth whose special code says it
 * is lost (90–93, 97, 98). ICDAS itself splits those codes into caries and
 * non-caries pairs; a cause keeps the pair in step:
 *   caries                          → 91 / 93 / 97
 *   periodontitis, trauma, ortho,   → 90 / 92 / 98
 *   agenesis
 *   unknown                         → code left as it is
 *
 * FDI Q5, over the lost permanent teeth (unerupted 99 and a retained root 06
 * are not lost teeth; primary teeth are left out):
 *   any tooth lost to periodontitis              → yes
 *   no lost tooth, or every one has another      → no
 *   known cause
 *   otherwise (a cause missing or unknown)       → unanswered (null)
 *
 * Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber, MobilityData, MobilityGrade, SpecialCaseCode, ToothLossCause, ToothLossCauseData } from "./types";
import { isPrimaryTooth, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";

export const TOOTH_LOSS_CAUSES: ToothLossCause[] = ["perio", "caries", "trauma", "ortho", "agenesis", "unknown"];

export const TOOTH_LOSS_CAUSE_LABELS: Record<ToothLossCause, string> = {
  perio: "parodontitis",
  caries: "karies",
  trauma: "poškodba",
  ortho: "ortodontski razlog",
  agenesis: "ageneza",
  unknown: "neznano",
};

/** ICDAS special codes of a lost tooth, as [non-caries, caries] pairs. */
const LOSS_PAIRS: [SpecialCaseCode, SpecialCaseCode][] = [["90", "91"], ["92", "93"], ["98", "97"]];
export const LOSS_CODES: SpecialCaseCode[] = ([] as SpecialCaseCode[]).concat(...LOSS_PAIRS);

/** Special codes that do not mean a lost tooth although the tooth counts as absent. */
const NOT_LOST: (string | null)[] = ["99", "06"];

export function isLossCode(code: string | null | undefined): boolean {
  return !!code && LOSS_CODES.includes(code as SpecialCaseCode);
}

export function isCariesLossCode(code: string | null | undefined): boolean {
  return LOSS_PAIRS.some((p) => p[1] === code);
}

/** The code of the same kind (implant, pontic, missing) that agrees with the cause. */
export function codeForCause(code: SpecialCaseCode, cause: ToothLossCause): SpecialCaseCode {
  if (cause === "unknown") return code;
  const pair = LOSS_PAIRS.find((p) => p.indexOf(code) >= 0);
  if (!pair) return code;
  return cause === "caries" ? pair[1] : pair[0];
}

/** The cause that stays valid after the user picked this code on the ICDAS tab. */
export function causeAfterCodeChange(code: string | null, cause: ToothLossCause | null): ToothLossCause | null {
  if (!isLossCode(code)) return null;
  if (isCariesLossCode(code)) return "caries";
  return cause === "caries" ? null : cause;
}

// ── Cause storage ─────────────────────────────────────────────────

export function getLossCause(s: ExaminationSession, t: FdiToothNumber): ToothLossCause | null {
  const c = s.toothLossCause?.[t];
  return c && TOOTH_LOSS_CAUSES.includes(c) ? c : null;
}

export function setLossCause(s: ExaminationSession, t: FdiToothNumber, cause: ToothLossCause | null): void {
  if (cause === null) {
    if (s.toothLossCause) delete s.toothLossCause[t];
    return;
  }
  (s.toothLossCause ||= {})[t] = cause;
}

/** Remove the cause when the tooth no longer carries a lost-tooth code. */
export function syncLossCause(s: ExaminationSession, t: FdiToothNumber): void {
  const td = s.icdas?.[t];
  if (!td || td.status !== "special" || !isLossCode(td.specialCode)) setLossCause(s, t, null);
}

// ── Mobility storage ──────────────────────────────────────────────

export function getMobility(s: ExaminationSession, t: FdiToothNumber): MobilityGrade | null {
  const v = s.mobility?.[t];
  return v === 0 || v === 1 || v === 2 || v === 3 ? v : null;
}

export function setMobility(s: ExaminationSession, t: FdiToothNumber, v: MobilityGrade | null): void {
  if (v === null) {
    if (s.mobility) delete s.mobility[t];
    return;
  }
  (s.mobility ||= {})[t] = v;
}

export function clearToothMobility(s: ExaminationSession, t: FdiToothNumber): void {
  setMobility(s, t, null);
}

// ── Restore ───────────────────────────────────────────────────────

export function normalizeMobility(m: unknown): MobilityData {
  const out: MobilityData = {};
  if (!m || typeof m !== "object") return out;
  for (const [k, v] of Object.entries(m as Record<string, unknown>)) {
    const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
    if (n === 0 || n === 1 || n === 2 || n === 3) out[Number(k) as FdiToothNumber] = n;
  }
  return out;
}

export function normalizeLossCauses(c: unknown): ToothLossCauseData {
  const out: ToothLossCauseData = {};
  if (!c || typeof c !== "object") return out;
  for (const [k, v] of Object.entries(c as Record<string, unknown>)) {
    if (TOOTH_LOSS_CAUSES.includes(v as ToothLossCause)) out[Number(k) as FdiToothNumber] = v as ToothLossCause;
  }
  return out;
}

// ── Summaries ─────────────────────────────────────────────────────

/** A permanent tooth that is lost (missing, implant or pontic; not unerupted or a retained root). */
export function isLostPermanentTooth(s: ExaminationSession, t: FdiToothNumber): boolean {
  if (isPrimaryTooth(t) || !isToothMissing(s, t)) return false;
  const td = s.icdas?.[t];
  return !(td && td.status === "special" && NOT_LOST.includes(td.specialCode));
}

export interface ToothLossSummary {
  /** Lost permanent teeth, chart order */
  lost: FdiToothNumber[];
  byCause: Record<ToothLossCause, FdiToothNumber[]>;
  /** Lost teeth without a cause */
  noCause: FdiToothNumber[];
}

export function computeToothLoss(s: ExaminationSession): ToothLossSummary {
  const byCause = {} as Record<ToothLossCause, FdiToothNumber[]>;
  for (const c of TOOTH_LOSS_CAUSES) byCause[c] = [];
  const lost: FdiToothNumber[] = [];
  const noCause: FdiToothNumber[] = [];
  for (const t of sessionTeeth(s)) {
    if (!isLostPermanentTooth(s, t)) continue;
    lost.push(t);
    const td = s.icdas?.[t];
    const c = td && isLossCode(td.specialCode) ? getLossCause(s, t) : null;
    (c ? byCause[c] : noCause).push(t);
  }
  return { lost, byCause, noCause };
}

export function fdiToothLossFromCauses(s: ExaminationSession): "yes" | "no" | null {
  const x = computeToothLoss(s);
  if (x.byCause.perio.length) return "yes";
  if (!x.lost.length) return "no";
  if (x.noCause.length || x.byCause.unknown.length) return null;
  return "no";
}

export interface MobilitySummary {
  /** Present teeth with a grade recorded */
  recorded: number;
  ge1: number;
  ge2: number;
  grade: [number, number, number, number];
  max: MobilityGrade | null;
  /** Teeth graded 2 or 3, chart order (a staging complexity factor) */
  ge2Teeth: FdiToothNumber[];
}

export function computeMobility(s: ExaminationSession): MobilitySummary {
  const out: MobilitySummary = { recorded: 0, ge1: 0, ge2: 0, grade: [0, 0, 0, 0], max: null, ge2Teeth: [] };
  for (const t of sessionTeeth(s)) {
    if (!s.probing?.[t]?.present) continue;
    const v = getMobility(s, t);
    if (v === null) continue;
    out.recorded++;
    out.grade[v]++;
    if (v >= 1) out.ge1++;
    if (v >= 2) { out.ge2++; out.ge2Teeth.push(t); }
    if (out.max === null || v > out.max) out.max = v;
  }
  return out;
}

/** Workbook columns, computed and never read back. Order matches `toothLossRow`. */
export const TOOTH_LOSS_COLUMNS = [
  "perio_mob_teeth_n", "perio_mob_ge1_n", "perio_mob_ge2_n", "perio_mob_max",
  "teeth_lost_n",
  ...TOOTH_LOSS_CAUSES.map((c) => `teeth_lost_${c}_n`),
  "teeth_lost_nocause_n",
];

export function toothLossRow(s: ExaminationSession): (number | null)[] {
  const m = computeMobility(s);
  const x = computeToothLoss(s);
  return [
    m.recorded, m.ge1, m.ge2, m.max,
    x.lost.length,
    ...TOOTH_LOSS_CAUSES.map((c) => x.byCause[c].length),
    x.noCause.length,
  ];
}
