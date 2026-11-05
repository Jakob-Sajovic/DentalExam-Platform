/**
 * CPITN (Community Periodontal Index of Treatment Needs) from the full-mouth
 * probing chart, computed as in the periodontal-epidemiology study
 * (`Epidemiologija_parodonto_2026`, build_dataset.py `cpitn_person`), so the
 * two are comparable:
 *
 * - Six sextants without third molars: S1 17–14, S2 13–23, S3 24–27,
 *   S4 37–34, S5 33–43, S6 44–47.
 * - A sextant is valid with ≥ 2 teeth present. A lone tooth goes to the
 *   adjacent sextant of the same jaw (WHO rule; for the middle sextant the
 *   neighbour with more teeth, the first in S1…S6 order on a tie), walking
 *   S1…S6 with the current counts. Invalid = WHO code X (null).
 * - Sextant code = the highest finding among its teeth:
 *     4  a site PD ≥ 5.5 mm
 *     3  a site PD 4.0–5.4 mm
 *     2  deposits (see below)
 *     1  bleeding on probing
 *     0  none of these
 * - Person code = the highest valid sextant; treatment need
 *   0 → TN 0, 1 → TN 1, 2 or 3 → TN 2, 4 → TN 3.
 *
 * Two variants differ only in code 2:
 * - **modified** (the study's): approximal plaque (API mark) on a tooth of the
 *   sextant — soft plaque, so more code 2 than the published index gives;
 * - **true**: calculus or another plaque-retentive factor recorded for the
 *   sextant (plan decision Q-X2). Computed only when every sextant that
 *   contributes teeth has calculus recorded.
 *
 * Teeth count as present when their probing is switched on (missing teeth and
 * implants are off). Permanent dentition only. Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber } from "./types";
import { PROBING_ALL_SITES } from "./constants";
import { sessionDentition } from "./dentition";
import { hasProbingData, hasApproximalPlaque } from "./perio-summary";

export const CPITN_SEXTANTS: { id: string; label: string; teeth: FdiToothNumber[] }[] = [
  { id: "S1", label: "17–14", teeth: [17, 16, 15, 14] },
  { id: "S2", label: "13–23", teeth: [13, 12, 11, 21, 22, 23] },
  { id: "S3", label: "24–27", teeth: [24, 25, 26, 27] },
  { id: "S4", label: "37–34", teeth: [37, 36, 35, 34] },
  { id: "S5", label: "33–43", teeth: [33, 32, 31, 41, 42, 43] },
  { id: "S6", label: "44–47", teeth: [44, 45, 46, 47] },
];

/** Adjacent sextants in the same jaw, by index. */
const NEIGHBOURS: number[][] = [[1], [0, 2], [1], [4], [3, 5], [4]];

export const CPITN_PD_CODE3 = 4.0;
export const CPITN_PD_CODE4 = 5.5;

export type CpitnCode = 0 | 1 | 2 | 3 | 4;
export type TreatmentNeed = "TN 0" | "TN 1" | "TN 2" | "TN 3";

export interface CpitnResult {
  /** Per sextant S1…S6; null = code X (fewer than 2 teeth) */
  sextants: (CpitnCode | null)[];
  /** Null when no sextant is valid */
  max: CpitnCode | null;
  tn: TreatmentNeed | null;
}

export interface CpitnSummary {
  modified: CpitnResult;
  /** Null until calculus is recorded for every sextant with teeth */
  true: CpitnResult | null;
  validSextants: number;
  /** Lone teeth moved to a neighbouring sextant */
  reassigned: number;
  /** Teeth per sextant after reassignment */
  teeth: FdiToothNumber[][];
  /** Which original sextants contributed teeth to each final sextant */
  sources: number[][];
}

export function treatmentNeed(code: CpitnCode): TreatmentNeed {
  return code === 0 ? "TN 0" : code === 1 ? "TN 1" : code === 4 ? "TN 3" : "TN 2";
}

function result(sextants: (CpitnCode | null)[]): CpitnResult {
  const valid = sextants.filter((c): c is CpitnCode => c !== null);
  if (!valid.length) return { sextants, max: null, tn: null };
  const max = Math.max(...valid) as CpitnCode;
  return { sextants, max, tn: treatmentNeed(max) };
}

/** Null when nothing was probed or the dentition is not permanent. */
export function computeCpitn(s: ExaminationSession): CpitnSummary | null {
  if (sessionDentition(s) !== "permanent" || !hasProbingData(s)) return null;

  const teeth = CPITN_SEXTANTS.map((sx) => sx.teeth.filter((t) => s.probing[t]?.present));
  const sources = CPITN_SEXTANTS.map((_, i) => (teeth[i].length ? [i] : []));
  let reassigned = 0;
  for (let i = 0; i < 6; i++) {
    if (teeth[i].length !== 1) continue;
    const cands = NEIGHBOURS[i].filter((n) => teeth[n].length > 0);
    if (!cands.length) {
      teeth[i] = [];
      sources[i] = [];
      continue;
    }
    // More teeth wins; on a tie the earlier sextant
    const tgt = cands.reduce((a, b) => (teeth[b].length > teeth[a].length ? b : a));
    teeth[tgt] = [...teeth[tgt], ...teeth[i]];
    sources[tgt] = [...sources[tgt], ...sources[i]];
    teeth[i] = [];
    sources[i] = [];
    reassigned++;
  }

  const calculus = Array.isArray(s.calculus) ? s.calculus : [];
  const code = (i: number, deposits: boolean): CpitnCode | null => {
    if (teeth[i].length < 2) return null;
    let pdMax = 0;
    let bop = false;
    for (const t of teeth[i]) {
      const pd = s.probing[t];
      const b = s.bop?.[t] as unknown as Record<string, boolean> | undefined;
      for (const site of PROBING_ALL_SITES) {
        const v = pd[site];
        if (v !== null && v !== undefined && v > pdMax) pdMax = v;
        if (b?.[site]) bop = true;
      }
    }
    if (pdMax >= CPITN_PD_CODE4) return 4;
    if (pdMax >= CPITN_PD_CODE3) return 3;
    if (deposits) return 2;
    return bop ? 1 : 0;
  };

  const modified = result(CPITN_SEXTANTS.map((_, i) => code(i, teeth[i].some((t) => hasApproximalPlaque(s, t)))));

  const recorded = sources.every((src) => src.every((j) => calculus[j] === true || calculus[j] === false));
  const trueCpitn = recorded
    ? result(CPITN_SEXTANTS.map((_, i) => code(i, sources[i].some((j) => calculus[j] === true))))
    : null;

  return {
    modified,
    true: trueCpitn,
    validSextants: modified.sextants.filter((c) => c !== null).length,
    reassigned,
    teeth,
    sources,
  };
}

/** Workbook columns, computed and never read back. Order matches `cpitnRow`. */
export const CPITN_COLUMNS = [
  ...CPITN_SEXTANTS.map((sx) => `cpitn_mod_${sx.id}`), "cpitn_mod_max", "cpitn_mod_tn",
  ...CPITN_SEXTANTS.map((sx) => `cpitn_${sx.id}`), "cpitn_max", "cpitn_tn",
  "cpitn_sextants_valid", "cpitn_sextants_reassigned",
];

export function cpitnRow(s: ExaminationSession): (number | string | null)[] {
  const c = computeCpitn(s);
  const part = (r: CpitnResult | null | undefined) =>
    r ? [...r.sextants, r.max, r.tn || ""] : [null, null, null, null, null, null, null, ""];
  return [...part(c?.modified), ...part(c?.true), c ? c.validSextants : null, c ? c.reassigned : null];
}
