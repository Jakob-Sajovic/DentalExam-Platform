/**
 * Onkologija III (slice 10c): the parts of prevention and complications that
 * need the rest of the session. The fields themselves are in ONC_FIELDS
 * (oncology.ts).
 *
 * - MRONJ risk: read from the anamnesis medication classes (antiresorptives,
 *   slice 4); not entered again here.
 * - Radiation caries: at most a hint. After RT, the teeth whose smooth
 *   surfaces (buccal / lingual) carry an ICDAS caries code on this exam.
 *   Radiation caries changes over time; one exam cannot diagnose it.
 * - Plausibility warnings for the complication fields.
 *
 * Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber } from "./types";
import { sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";
import { OncologyData, OncPhase, oncMulti } from "./oncology";

/** Antiresorptives ticked on the anamnesis (bisphosphonates, denosumab). */
export function mronjRiskFromAnamnesis(s: ExaminationSession): boolean {
  return s.anamnesis?.medicationClasses?.antiresorptives === true;
}

export interface RadiationCariesHint {
  /** Present teeth with an ICDAS caries code ≥ 1 on a buccal or lingual surface */
  smooth: FdiToothNumber[];
  /** Of those, the ones with code ≥ 3 (enamel breakdown or worse) */
  cavitated: FdiToothNumber[];
}

/** Only after RT; null otherwise or when ICDAS shows no smooth-surface caries. */
export function radiationCariesHint(s: ExaminationSession, phase: OncPhase | null): RadiationCariesHint | null {
  if (phase !== "after") return null;
  const smooth: FdiToothNumber[] = [], cavitated: FdiToothNumber[] = [];
  for (const t of sessionTeeth(s)) {
    const td = s.icdas[t];
    if (!td || td.status !== "normal" || isToothMissing(s, t)) continue;
    const codes = [td.surfaces.buccal?.caries, td.surfaces.lingual?.caries].filter((c): c is NonNullable<typeof c> => typeof c === "number");
    const top = Math.max(0, ...codes);
    if (top >= 1) smooth.push(t);
    if (top >= 3) cavitated.push(t);
  }
  return smooth.length ? { smooth, cavitated } : null;
}

/** Plausibility notes for the prevention / complication fields. */
export function oncCareWarnings(o: OncologyData, phase: OncPhase | null): string[] {
  const v = o.values, w: string[] = [];
  if (v.ornPresent === "yes" && phase === "pre")
    w.push("Osteoradionekroza je označena pred obsevanjem — preverite fazo (pri antiresorptivih gre lahko za MRONJ).");
  if ((oncMulti(o, "ornSites").length || v.ornStage) && v.ornPresent !== "yes")
    w.push("Mesto ali stadij osteoradionekroze je vpisan, osteoradionekroza pa ni označena kot prisotna.");
  if (typeof v.mucositis === "string" && v.mucositis !== "0" && phase === "pre")
    w.push("Mukozitis je ocenjen pred obsevanjem — preverite fazo.");
  return w;
}
