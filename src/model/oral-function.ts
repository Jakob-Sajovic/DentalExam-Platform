/**
 * Trismus and xerostomia, recorded for every patient on the Klinični izvid
 * tab (plan Part C, decisions Q-C4 and Q-C7).
 *
 * Trismus: maximal interincisal opening (MIO, mm). Trismus = MIO ≤ 35 mm
 * (Dijkstra et al. 2006). Bands follow the 35 / 25 / 15 mm marks of Jakob's
 * oncology form: > 35 none, 26–35 mild, 16–25 moderate, ≤ 15 severe. The
 * three-finger test is a fallback when no ruler is at hand: 3 fingers none,
 * 2 mild, 1 moderate, < 1 severe (an approximation, marked as such).
 * Lateral excursion right/left, protrusion, retrusion (mm, since P4) and pain
 * on opening are optional.
 *
 * Xerostomia:
 *  - patient-reported dry mouth (yes/no) and severity 0–10;
 *  - Challacombe Clinical Oral Dryness Score (CODS): 10 signs, 1 point each;
 *    1–3 mild, 4–6 moderate, 7–10 severe; 0 only once examined ("no signs");
 *  - optional saliva flow, unstimulated and stimulated (ml/min);
 *  - optional Xerostomia Inventory (Thomson et al. 1999): 11 items scored
 *    1 (never) to 5 (very often), total 11–55 when every item is answered.
 *    The Slovenian wording here is a working translation, not a validated one.
 *
 * Pure module: no DOM.
 */

export type TrismusBand = "none" | "mild" | "moderate" | "severe";
export const TRISMUS_BAND_LABELS: Record<TrismusBand, string> = {
  none: "brez trizmusa", mild: "blag trizmus", moderate: "zmeren trizmus", severe: "hud trizmus",
};

export interface TrismusData {
  mioMm: number | null;
  /** Fingers that fit between the incisors, 0–3 (fallback) */
  fingers: 0 | 1 | 2 | 3 | null;
  lateralRMm: number | null;
  lateralLMm: number | null;
  protrusionMm: number | null;
  /** Absent in sessions saved before P4 (normalised to null) */
  retrusionMm: number | null;
  painOnOpening: boolean | null;
}

export const CODS_SIGNS: string[] = [
  "Zrcalce se lepi na bukalno sluznico",
  "Zrcalce se lepi na jezik",
  "Slina je penasta",
  "Ni zbiranja sline na ustnem dnu",
  "Jezik z zmanjšanimi papilami",
  "Spremenjena (gladka) oblika dlesni",
  "Steklen videz sluznice, zlasti neba",
  "Režnjat ali razbrazdan jezik",
  "Vratni karies (več kot dva zoba)",
  "Ostanki hrane na nebu ali prilepljeni na zobe",
];

export const XI_ITEMS: string[] = [
  "Med jedjo pijem tekočino, da lažje pogoltnem hrano.",
  "Med obrokom imam suha usta.",
  "Ponoči vstanem, da bi kaj popil(a).",
  "Imam suha usta.",
  "Težko jem suho hrano.",
  "Ližem bonbone ali pastile, da omilim suhost ust.",
  "Nekatere hrane težko pogoltnem.",
  "Koža na obrazu se mi zdi suha.",
  "Oči se mi zdijo suhe.",
  "Ustnice se mi zdijo suhe.",
  "Notranjost nosu se mi zdi suha.",
];
export const XI_ANSWERS: string[] = ["nikoli", "skoraj nikoli", "občasno", "kar pogosto", "zelo pogosto"];

export interface XerostomiaData {
  dryMouth: boolean | null;
  /** 0–10, patient-reported */
  severity: number | null;
  cods: boolean[];
  /** True once the signs were looked at (a sign ticked or "no signs" pressed) */
  codsChecked: boolean;
  flowUnstimulated: number | null;
  flowStimulated: number | null;
  /** 1–5 per item, null = not answered */
  xi: (number | null)[];
}

export function makeDefaultTrismus(): TrismusData {
  return { mioMm: null, fingers: null, lateralRMm: null, lateralLMm: null, protrusionMm: null, retrusionMm: null, painOnOpening: null };
}

export function makeDefaultXerostomia(): XerostomiaData {
  return {
    dryMouth: null, severity: null, cods: CODS_SIGNS.map(() => false), codsChecked: false,
    flowUnstimulated: null, flowStimulated: null, xi: XI_ITEMS.map(() => null),
  };
}

const toNum = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN);
const clamp = (v: unknown, lo: number, hi: number, step: number): number | null => {
  const n = toNum(v);
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.max(lo, Math.min(hi, n)) / step) * step;
};
const r = (v: number | null, d: number) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);
const flagOf = (v: unknown): boolean | null => (v === true || v === 1 || v === "1" ? true : v === false || v === 0 || v === "0" ? false : null);

export const cleanMio = (v: unknown) => r(clamp(v, 0, 80, 0.5), 1);
export const cleanExcursion = (v: unknown) => r(clamp(v, 0, 30, 0.5), 1);
export const cleanSeverity = (v: unknown) => clamp(v, 0, 10, 1);
export const cleanFlow = (v: unknown) => r(clamp(v, 0, 10, 0.01), 2);

export function normalizeTrismus(d: unknown): TrismusData {
  const out = makeDefaultTrismus();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  out.mioMm = cleanMio(x.mioMm);
  const f = toNum(x.fingers);
  out.fingers = f === 0 || f === 1 || f === 2 || f === 3 ? f : null;
  out.lateralRMm = cleanExcursion(x.lateralRMm);
  out.lateralLMm = cleanExcursion(x.lateralLMm);
  out.protrusionMm = cleanExcursion(x.protrusionMm);
  out.retrusionMm = cleanExcursion(x.retrusionMm);
  out.painOnOpening = flagOf(x.painOnOpening);
  return out;
}

export function normalizeXerostomia(d: unknown): XerostomiaData {
  const out = makeDefaultXerostomia();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  out.dryMouth = flagOf(x.dryMouth);
  out.severity = cleanSeverity(x.severity);
  const cods = Array.isArray(x.cods) ? x.cods : [];
  out.cods = CODS_SIGNS.map((_, i) => flagOf(cods[i]) === true);
  out.codsChecked = x.codsChecked === true || out.cods.some(Boolean);
  out.flowUnstimulated = cleanFlow(x.flowUnstimulated);
  out.flowStimulated = cleanFlow(x.flowStimulated);
  const xi = Array.isArray(x.xi) ? x.xi : [];
  out.xi = XI_ITEMS.map((_, i) => {
    const n = toNum(xi[i]);
    return n === 1 || n === 2 || n === 3 || n === 4 || n === 5 ? n : null;
  });
  return out;
}

// ── Derived ───────────────────────────────────────────────────────

export interface TrismusResult {
  /** MIO ≤ 35 mm (from the finger test when no MIO) */
  trismus: boolean | null;
  band: TrismusBand | null;
  /** "mio" or "fingers" (approximate) */
  basis: "mio" | "fingers" | null;
}

export function trismusResult(t: TrismusData): TrismusResult {
  if (t.mioMm !== null) {
    const m = t.mioMm;
    const band: TrismusBand = m > 35 ? "none" : m > 25 ? "mild" : m > 15 ? "moderate" : "severe";
    return { trismus: m <= 35, band, basis: "mio" };
  }
  if (t.fingers !== null) {
    const band: TrismusBand = (["severe", "moderate", "mild", "none"] as TrismusBand[])[t.fingers];
    return { trismus: t.fingers < 3, band, basis: "fingers" };
  }
  return { trismus: null, band: null, basis: null };
}

export type CodsBand = "none" | "mild" | "moderate" | "severe";
export const CODS_BAND_LABELS: Record<CodsBand, string> = { none: "brez znakov", mild: "blaga", moderate: "zmerna", severe: "huda" };

export function codsScore(x: XerostomiaData): number | null {
  return x.codsChecked ? x.cods.filter(Boolean).length : null;
}

export function codsBand(score: number | null): CodsBand | null {
  if (score === null) return null;
  return score === 0 ? "none" : score <= 3 ? "mild" : score <= 6 ? "moderate" : "severe";
}

/** XI total 11–55 when every item is answered, else null. */
export function xiTotal(x: XerostomiaData): number | null {
  return x.xi.every((v) => v !== null) ? (x.xi as number[]).reduce((a, b) => a + b, 0) : null;
}

export function xiAnswered(x: XerostomiaData): number {
  return x.xi.filter((v) => v !== null).length;
}

// ── Workbook ──────────────────────────────────────────────────────

export const ORAL_FUNCTION_INPUT_COLUMNS = [
  "trismus_mio_mm", "trismus_fingers", "trismus_lateral_r_mm", "trismus_lateral_l_mm", "trismus_protrusion_mm", "trismus_retrusion_mm", "trismus_pain",
  "xero_dry_mouth", "xero_severity", "xero_cods_checked", ...CODS_SIGNS.map((_, i) => `xero_cods_${i + 1}`),
  "xero_flow_unstim_ml_min", "xero_flow_stim_ml_min", ...XI_ITEMS.map((_, i) => `xero_xi_${i + 1}`),
];
export const ORAL_FUNCTION_COMPUTED_COLUMNS = [
  "trismus_flag", "trismus_band", "trismus_basis", "xero_cods_score", "xero_cods_band", "xero_xi_total", "xero_xi_answered",
];
export const ORAL_FUNCTION_COLUMNS = [...ORAL_FUNCTION_INPUT_COLUMNS, ...ORAL_FUNCTION_COMPUTED_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);

export function oralFunctionRow(tr: TrismusData, xe: XerostomiaData): (number | string | null)[] {
  const t = trismusResult(tr);
  const score = codsScore(xe);
  return [
    tr.mioMm, tr.fingers, tr.lateralRMm, tr.lateralLMm, tr.protrusionMm, tr.retrusionMm, flag(tr.painOnOpening),
    flag(xe.dryMouth), xe.severity, xe.codsChecked ? 1 : 0, ...xe.cods.map((c) => (xe.codsChecked ? (c ? 1 : 0) : null)),
    xe.flowUnstimulated, xe.flowStimulated, ...xe.xi,
    flag(t.trismus), t.band || "", t.basis || "", score, codsBand(score) || "", xiTotal(xe), xiAnswered(xe),
  ];
}

export function oralFunctionFromRow(num: (name: string) => number | null): { trismus: TrismusData; xerostomia: XerostomiaData } {
  return {
    trismus: normalizeTrismus({
      mioMm: num("trismus_mio_mm"), fingers: num("trismus_fingers"), lateralRMm: num("trismus_lateral_r_mm"),
      lateralLMm: num("trismus_lateral_l_mm"), protrusionMm: num("trismus_protrusion_mm"), retrusionMm: num("trismus_retrusion_mm"),
      painOnOpening: num("trismus_pain"),
    }),
    xerostomia: normalizeXerostomia({
      dryMouth: num("xero_dry_mouth"), severity: num("xero_severity"), codsChecked: num("xero_cods_checked") === 1,
      cods: CODS_SIGNS.map((_, i) => num(`xero_cods_${i + 1}`)),
      flowUnstimulated: num("xero_flow_unstim_ml_min"), flowStimulated: num("xero_flow_stim_ml_min"),
      xi: XI_ITEMS.map((_, i) => num(`xero_xi_${i + 1}`)),
    }),
  };
}
