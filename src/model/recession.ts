/**
 * Gingival recession per probing site and the clinical attachment level (CAL)
 * computed from it.
 *
 * Recession (REC) is measured from the cemento-enamel junction (CEJ) to the
 * gingival margin: positive when the margin is apical to the CEJ (root
 * exposed), negative when it is coronal to it (gingival overgrowth or a CEJ
 * covered by gingiva). Range −5…+15 mm (plan decision Q-S4).
 *
 * CAL = PPD + REC at a site where both are entered. With a negative recession
 * a pocket that does not reach the CEJ gives a negative sum; it is kept as it
 * is (Jakob, 2026-11-16), so the export holds the measured relation and a
 * reader can floor it at 0 if an analysis needs attachment loss only.
 *
 * Interdental sites are the four mesial and distal ones (staging under the
 * 2018 classification uses interdental CAL).
 *
 * Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber, ProbingSite, RecessionData } from "./types";

export const REC_MIN = -5;
export const REC_MAX = 15;

export const INTERDENTAL_SITES: ProbingSite[] = ["distoBuccal", "mesioBuccal", "distoLingual", "mesioLingual"];

const SITES: ProbingSite[] = ["distoBuccal", "buccal", "mesioBuccal", "distoLingual", "lingual", "mesioLingual"];

/** A typed value as stored: clamped to −5…+15, one decimal; null when not a number. */
export function cleanRecession(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return null;
  const c = Math.round(Math.max(REC_MIN, Math.min(REC_MAX, n)) * 10) / 10;
  return c === 0 ? 0 : c; // no −0
}

export function getRecession(s: ExaminationSession, t: FdiToothNumber, site: ProbingSite): number | null {
  const v = s.recession?.[t]?.[site];
  return typeof v === "number" ? v : null;
}

/** Store a site's recession; null removes it (and the tooth when it is left empty). */
export function setRecession(s: ExaminationSession, t: FdiToothNumber, site: ProbingSite, v: number | null): void {
  if (v === null) {
    const tooth = s.recession?.[t];
    if (!tooth) return;
    delete tooth[site];
    if (!Object.keys(tooth).length) delete s.recession![t];
    return;
  }
  if (!s.recession) s.recession = {};
  (s.recession[t] ||= {})[site] = v;
}

export function clearToothRecession(s: ExaminationSession, t: FdiToothNumber): void {
  if (s.recession) delete s.recession[t];
}

/** CAL from a depth and a recession (may be negative); null unless both are entered. */
export function calOf(ppd: number | null | undefined, rec: number | null | undefined): number | null {
  if (ppd === null || ppd === undefined || rec === null || rec === undefined) return null;
  const c = Math.round((ppd + rec) * 10) / 10;
  return c === 0 ? 0 : c; // no −0
}

export function calAt(s: ExaminationSession, t: FdiToothNumber, site: ProbingSite): number | null {
  return calOf(s.probing?.[t]?.[site], getRecession(s, t, site));
}

/** Whether the tooth has any recession entered. */
export function hasRecession(s: ExaminationSession, t: FdiToothNumber): boolean {
  const tooth = s.recession?.[t];
  return !!tooth && SITES.some((k) => typeof tooth[k] === "number");
}

/** Recession restored from a backup: only known sites with a number in range, empty teeth dropped. */
export function normalizeRecession(r: unknown): RecessionData {
  const out: RecessionData = {};
  if (!r || typeof r !== "object") return out;
  for (const [key, tooth] of Object.entries(r as Record<string, unknown>)) {
    if (!tooth || typeof tooth !== "object") continue;
    const kept: Partial<Record<ProbingSite, number>> = {};
    for (const site of SITES) {
      const v = cleanRecession((tooth as Record<string, unknown>)[site]);
      if (v !== null) kept[site] = v;
    }
    if (Object.keys(kept).length) out[Number(key) as FdiToothNumber] = kept;
  }
  return out;
}
