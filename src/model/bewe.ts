/**
 * Erosive tooth wear per surface: BEWE, the Basic Erosive Wear Examination
 * (Bartlett, Ganss and Lussi 2008), plan P6.
 *
 * Each surface of a tooth gets 0–3:
 *   0 no erosive wear, 1 initial loss of surface texture, 2 distinct defect,
 *   hard-tissue loss under 50 % of the surface, 3 hard-tissue loss on half of
 *   the surface or more.
 * Surfaces: vestibular (V), occlusal or incisal (Ok), oral (O), the letters of
 * the ICDAS tab.
 *
 * The sextant score is the highest surface score in the sextant (17–14,
 * 13–23, 24–27, 37–34, 33–43, 44–47; third molars are left out; primary teeth
 * count at the place of their successor). The cumulative score is the sum of
 * the six sextant scores, 0–18, and gives the risk level: 2 or less none, 3–8
 * low, 9–13 medium, 14 or more high. It is given only when every sextant that
 * has a present tooth has a score; a sextant without teeth adds nothing.
 *
 * The older "obraba 0–3" per tooth on the same tab (wear of any cause) stays
 * as it is.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber } from "./types";
import { STORED_TEETH, isPrimaryTooth, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";

export type BeweScore = 0 | 1 | 2 | 3;
export const BEWE_SCORES: BeweScore[] = [0, 1, 2, 3];

export type BeweSurface = "b" | "o" | "l";
export const BEWE_SURFACES: BeweSurface[] = ["b", "o", "l"];
export const BEWE_SURFACE_SHORT: Record<BeweSurface, string> = { b: "V", o: "Ok", l: "O" };
export const BEWE_SURFACE_LABELS: Record<BeweSurface, string> = {
  b: "vestibularno", o: "okluzalno / incizalno", l: "oralno",
};

export const BEWE_SCORE_LABELS: Record<BeweScore, string> = {
  0: "ni erozivne obrabe",
  1: "začetna izguba površinske teksture",
  2: "jasen defekt, izguba trdih tkiv na manj kot polovici površine",
  3: "izguba trdih tkiv na polovici površine ali več",
};

export type BeweRisk = "none" | "low" | "medium" | "high";
export const BEWE_RISK_LABELS: Record<BeweRisk, string> = {
  none: "brez tveganja", low: "nizko tveganje", medium: "srednje tveganje", high: "visoko tveganje",
};

export type BeweTooth = Partial<Record<BeweSurface, BeweScore>>;

export interface BeweData {
  teeth: Partial<Record<FdiToothNumber, BeweTooth>>;
}

export function makeDefaultBewe(): BeweData {
  return { teeth: {} };
}

const isScore = (v: unknown): v is BeweScore => v === 0 || v === 1 || v === 2 || v === 3;

/** Known teeth (no third molars) and scores 0–3 only; empty teeth are dropped. */
export function normalizeBewe(x: unknown): BeweData {
  const out = makeDefaultBewe();
  if (!x || typeof x !== "object") return out;
  const teeth = ((x as Record<string, unknown>).teeth || {}) as Record<string, unknown>;
  for (const t of STORED_TEETH) {
    const v = teeth[t];
    if (!v || typeof v !== "object" || beweSextant(t) === null) continue;
    const tooth: BeweTooth = {};
    for (const sf of BEWE_SURFACES) {
      const raw = (v as Record<string, unknown>)[sf];
      const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
      if (isScore(n)) tooth[sf] = n;
    }
    if (Object.keys(tooth).length) out.teeth[t] = tooth;
  }
  return out;
}

export function hasBewe(d: BeweData | undefined): boolean {
  return !!d && Object.keys(d.teeth).length > 0;
}

// ── Sextants ───────────────────────────────────────────────────────

export const BEWE_SEXTANT_TEETH: number[][] = [
  [17, 16, 15, 14], [13, 12, 11, 21, 22, 23], [24, 25, 26, 27],
  [37, 36, 35, 34], [33, 32, 31, 41, 42, 43], [44, 45, 46, 47],
];
export const BEWE_SEXTANT_LABELS = ["17–14", "13–23", "24–27", "37–34", "33–43", "44–47"];

/** Sextant index 0–5 of a tooth (primary teeth at their successor's place), null for third molars. */
export function beweSextant(t: number): number | null {
  const pos = isPrimaryTooth(t) ? (Math.floor(t / 10) - 4) * 10 + (t % 10) : t;
  const i = BEWE_SEXTANT_TEETH.findIndex((sx) => sx.includes(pos));
  return i < 0 ? null : i;
}

/** A tooth can be scored: charted in BEWE (not a third molar) and present (not missing, implant or pontic). */
export function beweAllowed(s: ExaminationSession, t: FdiToothNumber): boolean {
  return beweSextant(t) !== null && !isToothMissing(s, t);
}

export function toothMax(tooth: BeweTooth | undefined): BeweScore | null {
  if (!tooth) return null;
  let m: BeweScore | null = null;
  for (const sf of BEWE_SURFACES) {
    const v = tooth[sf];
    if (v !== undefined && (m === null || v > m)) m = v;
  }
  return m;
}

export function beweRisk(sum: number): BeweRisk {
  return sum <= 2 ? "none" : sum <= 8 ? "low" : sum <= 13 ? "medium" : "high";
}

export interface BeweResult {
  /** Highest score per sextant, null = no score in it */
  sextants: (BeweScore | null)[];
  /** Sextants that have at least one present tooth */
  withTeeth: boolean[];
  /** Cumulative score, only when every sextant with teeth is scored */
  sum: number | null;
  risk: BeweRisk | null;
  max: BeweScore | null;
  teethScored: number;
}

/** BEWE over the charted, present teeth; null when nothing is scored. */
export function beweResult(s: ExaminationSession): BeweResult | null {
  const d = s.bewe;
  if (!d) return null;
  const sextants: (BeweScore | null)[] = [null, null, null, null, null, null];
  const withTeeth = [false, false, false, false, false, false];
  let max: BeweScore | null = null;
  let teethScored = 0;
  for (const t of sessionTeeth(s)) {
    const i = beweSextant(t);
    if (i === null || isToothMissing(s, t)) continue;
    withTeeth[i] = true;
    const m = toothMax(d.teeth[t]);
    if (m === null) continue;
    teethScored++;
    if (sextants[i] === null || m > (sextants[i] as BeweScore)) sextants[i] = m;
    if (max === null || m > max) max = m;
  }
  if (!teethScored) return null;
  const complete = withTeeth.every((w, i) => !w || sextants[i] !== null);
  const sum = complete ? sextants.reduce<number>((a, v) => a + (v ?? 0), 0) : null;
  return { sextants, withTeeth, sum, risk: sum === null ? null : beweRisk(sum), max, teethScored };
}

// ── Editing ────────────────────────────────────────────────────────

function rec(s: ExaminationSession): BeweData {
  if (!s.bewe) s.bewe = makeDefaultBewe();
  return s.bewe;
}

/** Set or clear one surface; ignored for a tooth that cannot be scored. */
export function setBeweScore(s: ExaminationSession, t: FdiToothNumber, sf: BeweSurface, v: BeweScore | null): void {
  if (v !== null && !beweAllowed(s, t)) return;
  const r = rec(s);
  const cur: BeweTooth = { ...(r.teeth[t] || {}) };
  if (v === null) delete cur[sf];
  else cur[sf] = v;
  if (Object.keys(cur).length) r.teeth[t] = cur;
  else delete r.teeth[t];
}

/** All three surfaces of one tooth to 0. */
export function setBeweToothZero(s: ExaminationSession, t: FdiToothNumber): void {
  if (!beweAllowed(s, t)) return;
  rec(s).teeth[t] = { b: 0, o: 0, l: 0 };
}

/** "Ostale ploskve 0": every unscored surface of every present charted tooth becomes 0. Returns how many surfaces. */
export function fillRemainingZero(s: ExaminationSession): number {
  let n = 0;
  for (const t of sessionTeeth(s)) {
    if (!beweAllowed(s, t)) continue;
    const cur: BeweTooth = { ...(rec(s).teeth[t] || {}) };
    for (const sf of BEWE_SURFACES) if (cur[sf] === undefined) { cur[sf] = 0; n++; }
    rec(s).teeth[t] = cur;
  }
  return n;
}

/** A tooth that became missing (any tab) loses its scores. */
export function syncToothBewe(s: ExaminationSession, t: FdiToothNumber): void {
  if (s.bewe?.teeth[t] && isToothMissing(s, t)) delete s.bewe.teeth[t];
}

// ── Workbook ───────────────────────────────────────────────────────

const LIST_SEP = ", ";

export const BEWE_INPUT_COLUMNS = ["bewe_scores"];
export const BEWE_COMPUTED_COLUMNS = [
  "bewe_s1", "bewe_s2", "bewe_s3", "bewe_s4", "bewe_s5", "bewe_s6",
  "bewe_sum", "bewe_risk", "bewe_max", "bewe_teeth_scored_n",
];
export const BEWE_COLUMNS = [...BEWE_INPUT_COLUMNS, ...BEWE_COMPUTED_COLUMNS];

/** "16:b1o0l2" — surface letter + score, only the scored surfaces. */
export function beweToothCell(t: number, tooth: BeweTooth): string {
  return `${t}:${BEWE_SURFACES.filter((sf) => tooth[sf] !== undefined).map((sf) => `${sf}${tooth[sf]}`).join("")}`;
}

export function beweRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeBewe(s.bewe);
  const r = beweResult({ ...s, bewe: d });
  const v: Record<string, number | string | null> = {
    bewe_scores: STORED_TEETH.filter((t) => d.teeth[t]).map((t) => beweToothCell(t, d.teeth[t] as BeweTooth)).join(LIST_SEP),
    bewe_sum: r?.sum ?? null, bewe_risk: r?.risk ?? "", bewe_max: r?.max ?? null, bewe_teeth_scored_n: r?.teethScored ?? null,
  };
  for (let i = 0; i < 6; i++) v[`bewe_s${i + 1}`] = r?.sextants[i] ?? null;
  return BEWE_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input column. */
export function beweFromRow(str: (name: string) => string): BeweData {
  const teeth: Record<string, Record<string, number>> = {};
  for (const part of str("bewe_scores").split(",")) {
    const m = /^\s*(\d{2})\s*:\s*((?:[bol][0-3])+)\s*$/.exec(part);
    if (!m) continue;
    const tooth: Record<string, number> = {};
    for (const x of m[2].match(/[bol][0-3]/g) || []) tooth[x[0]] = Number(x[1]);
    teeth[m[1]] = tooth;
  }
  return normalizeBewe({ teeth });
}
