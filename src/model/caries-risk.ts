/**
 * Caries risk on the ICDAS tab (plan P12; plan §2 row 8: "low / medium / high,
 * with new lesions in the last year and the diet answer from Stomatološka
 * anamneza as inputs").
 *
 * The record keeps what the examiner gives: the number of new carious lesions
 * in the last year (restorative protocol: "Število novih karioznih lezij v
 * zadnjem letu"), the risk level they choose, and a note. The program only
 * suggests a level, as on the staging panel; the suggestion is never stored
 * as the answer.
 *
 * The suggestion reads three things:
 *   1. new lesions in the last year (this record);
 *   2. teeth with caries now: K on the KEP chart (P6) unless marked inactive,
 *      and teeth with a cavitated root lesion (root caries code 2);
 *   3. sweet snacks and drinks between meals per day (Stomatološka anamneza,
 *      P3), "frequent" above SUGAR_FREQUENT_ABOVE a day.
 * Rule (the platform's own, modelled on two published forms and to be
 * confirmed by the clinical team, checklist CR-01…):
 *   - high:   RISK_HIGH_LESIONS or more lesions (the larger of 1 and 2), or
 *             any lesion together with frequent sugar;
 *   - medium: one or two lesions without frequent sugar (or with the diet
 *             unknown), or frequent sugar without lesions;
 *   - low:    no lesion and no frequent sugar, and only when all three inputs
 *             are known; with an input missing and no finding there is no
 *             suggestion.
 * The lesion counts follow the ADA form for patients over 6 (none / 1 or 2 /
 * 3 or more new lesions or restorations, there over 36 months); "frequent"
 * follows the CAMBRA form (snacking more than 3 times daily).
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber } from "./types";
import { normalizeDentalHistory, sugarIntakesPerDay } from "./dental-history";
import { kepChartOrder, kepTooth } from "./dmft";
import { isToothMissing } from "./tooth-status";

export type RiskLevel = "low" | "medium" | "high";
export const RISK_LEVELS: RiskLevel[] = ["low", "medium", "high"];
export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = { low: "Nizko", medium: "Srednje", high: "Visoko" };

/** Lesions (new in the last year, or teeth with caries now) from which the suggestion is "high". */
export const RISK_HIGH_LESIONS = 3;
/** Sweet intakes between meals per day above which they count as frequent (CAMBRA: more than 3 times daily). */
export const SUGAR_FREQUENT_ABOVE = 3;
/** Written to the workbook beside the suggestion, so a later change of the rule can be told apart. */
export const CARIES_RISK_RULE_VERSION = 1;

export interface CariesRiskData {
  /** New carious lesions in the last year, as counted by the examiner */
  newLesions: number | null;
  /** The examiner's assessment; null = not given */
  level: RiskLevel | null;
  note: string;
}

export function makeDefaultCariesRisk(): CariesRiskData {
  return { newLesions: null, level: null, note: "" };
}

export function normalizeCariesRisk(v: unknown): CariesRiskData {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const n = typeof x.newLesions === "string" ? parseFloat(x.newLesions.replace(",", ".")) : x.newLesions;
  return {
    newLesions: typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 99 ? Math.round(n) : null,
    level: RISK_LEVELS.includes(x.level as RiskLevel) ? (x.level as RiskLevel) : null,
    note: typeof x.note === "string" ? x.note : "",
  };
}

/** True when the examiner entered anything. */
export function hasCariesRisk(d: CariesRiskData | undefined): boolean {
  const x = normalizeCariesRisk(d);
  return x.newLesions !== null || x.level !== null || x.note.trim() !== "";
}

// ── Inputs from the rest of the exam ──────────────────────────────

export interface CariesRiskInputs {
  newLesions: number | null;
  /** Whether the KEP chart has any counted value (K, E, P or Z) */
  kepAssessed: boolean;
  /** K on the KEP chart, not marked inactive; chart order */
  decayedTeeth: FdiToothNumber[];
  /** K marked inactive: shown, not counted */
  inactiveTeeth: FdiToothNumber[];
  /** Present teeth with a cavitated root lesion (code 2 at any site); chart order */
  rootTeeth: FdiToothNumber[];
  /** decayedTeeth and rootTeeth together, each tooth once; null when neither the KEP chart nor root caries says anything */
  lesionTeeth: FdiToothNumber[] | null;
  /** Sweet snacks and drinks between meals per day; null when not asked */
  sugarPerDay: number | null;
  /** null when the diet is not known */
  sugarFrequent: boolean | null;
}

export function cariesRiskInputs(s: ExaminationSession): CariesRiskInputs {
  const order = kepChartOrder(s);
  const decayedTeeth: FdiToothNumber[] = [];
  const inactiveTeeth: FdiToothNumber[] = [];
  const rootTeeth: FdiToothNumber[] = [];
  let kepAssessed = false;
  for (const t of order) {
    const k = kepTooth(s, t);
    if (k.cls !== null && k.cls !== "X") kepAssessed = true;
    if (k.cls === "D") (k.activity === "inactive" ? inactiveTeeth : decayedTeeth).push(t);
    const rc = s.icdasRootCaries?.[t];
    if (rc && !isToothMissing(s, t) && Object.values(rc).some((v) => v === 2)) rootTeeth.push(t);
  }
  const both = order.filter((t) => decayedTeeth.includes(t) || rootTeeth.includes(t));
  const sugarPerDay = s.dentalHistory ? sugarIntakesPerDay(normalizeDentalHistory(s.dentalHistory)) : null;
  return {
    newLesions: normalizeCariesRisk(s.cariesRisk).newLesions,
    kepAssessed, decayedTeeth, inactiveTeeth, rootTeeth,
    lesionTeeth: kepAssessed || rootTeeth.length ? both : null,
    sugarPerDay,
    sugarFrequent: sugarPerDay === null ? null : sugarPerDay > SUGAR_FREQUENT_ABOVE,
  };
}

// ── Suggestion ────────────────────────────────────────────────────

export type RiskMissing = "newLesions" | "kep" | "diet";
export const RISK_MISSING_LABELS: Record<RiskMissing, string> = {
  newLesions: "število novih lezij v zadnjem letu",
  kep: "karta KEP ali ICDAS",
  diet: "sladki vnosi (Stomatološka anamneza)",
};

export interface CariesRiskSuggestion {
  level: RiskLevel | null;
  /** The part of the rule that gave the level (or why there is none), one sentence */
  rule: string;
  /** What was read, one line each, for the panel and the report */
  facts: string[];
  missing: RiskMissing[];
  inputs: CariesRiskInputs;
}

const dec = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

export function suggestCariesRisk(s: ExaminationSession): CariesRiskSuggestion {
  const x = cariesRiskInputs(s);
  const missing: RiskMissing[] = [];
  const facts: string[] = [];

  if (x.newLesions === null) missing.push("newLesions");
  else facts.push(`Nove kariozne lezije v zadnjem letu: ${x.newLesions}`);

  if (x.lesionTeeth === null) missing.push("kep");
  else {
    facts.push(x.lesionTeeth.length ? `Zobje s kariesom zdaj: ${x.lesionTeeth.length} (${x.lesionTeeth.join(", ")})` : "Zobje s kariesom zdaj: 0");
    if (x.rootTeeth.length) facts.push(`Od tega koreninski karies z defektom: ${x.rootTeeth.join(", ")}`);
    if (x.inactiveTeeth.length) facts.push(`Neaktiven karies, ni štet: ${x.inactiveTeeth.join(", ")}`);
    if (!x.kepAssessed) facts.push("Karta KEP nima vrednosti; šteti so le zobje s koreninskim kariesom");
  }

  if (x.sugarPerDay === null) missing.push("diet");
  else facts.push(`Sladki vnosi med obroki: ${dec(x.sugarPerDay)} na dan (${x.sugarFrequent ? "pogosti" : "niso pogosti"}; pogosti so več kot ${SUGAR_FREQUENT_ABOVE} na dan)`);

  const lesions = Math.max(x.newLesions ?? 0, x.lesionTeeth?.length ?? 0);
  let level: RiskLevel | null;
  let rule: string;
  if (missing.length === 3) {
    level = null;
    rule = "Ni podatkov za predlog.";
  } else if (lesions >= RISK_HIGH_LESIONS) {
    level = "high";
    rule = `${RISK_HIGH_LESIONS} ali več lezij.`;
  } else if (lesions >= 1 && x.sugarFrequent) {
    level = "high";
    rule = "Lezije ob pogostih sladkih vnosih.";
  } else if (lesions >= 1) {
    level = "medium";
    rule = x.sugarFrequent === null ? "Ena ali dve leziji; sladki vnosi niso znani." : "Ena ali dve leziji, sladki vnosi niso pogosti.";
  } else if (x.sugarFrequent) {
    level = "medium";
    rule = x.newLesions === null || x.lesionTeeth === null ? "Pogosti sladki vnosi; podatki o lezijah niso popolni." : "Pogosti sladki vnosi, brez lezij.";
  } else if (missing.length) {
    level = null;
    rule = "Brez najdb v vnesenih podatkih; za predlog nizkega tveganja manjkajo podatki.";
  } else {
    level = "low";
    rule = "Brez lezij, sladki vnosi niso pogosti.";
  }
  return { level, rule, facts, missing, inputs: x };
}

/** "manjka: …" for the panel and the report, or "". */
export function riskMissingText(missing: RiskMissing[]): string {
  return missing.length ? `Manjka: ${missing.map((m) => RISK_MISSING_LABELS[m]).join("; ")}.` : "";
}

/** Risk level as it reads in a sentence: "nizko", "srednje", "visoko". */
export function riskLevelText(l: RiskLevel | null): string {
  return l ? RISK_LEVEL_LABELS[l].toLowerCase() : "";
}

// ── Workbook columns ──────────────────────────────────────────────

/** Entered items, read back on load. */
export const CARIES_RISK_INPUT_COLUMNS = ["cr_new_lesions", "cr_level", "cr_note"];

/** Derived, never read back. */
export const CARIES_RISK_COMPUTED_COLUMNS = [
  "cr_suggested", "cr_rule_version", "cr_lesion_teeth_n", "cr_lesion_teeth", "cr_sugar_frequent", "cr_missing_inputs",
];

export const CARIES_RISK_COLUMNS = [...CARIES_RISK_INPUT_COLUMNS, ...CARIES_RISK_COMPUTED_COLUMNS];

export function cariesRiskRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeCariesRisk(s.cariesRisk);
  const g = suggestCariesRisk(s);
  const x = g.inputs;
  const v: Record<string, number | string | null> = {
    cr_new_lesions: d.newLesions,
    cr_level: d.level || "",
    cr_note: d.note,
    cr_suggested: g.level || "",
    cr_rule_version: CARIES_RISK_RULE_VERSION,
    cr_lesion_teeth_n: x.lesionTeeth ? x.lesionTeeth.length : null,
    cr_lesion_teeth: x.lesionTeeth ? x.lesionTeeth.join(", ") : "",
    cr_sugar_frequent: x.sugarFrequent === null ? null : x.sugarFrequent ? 1 : 0,
    cr_missing_inputs: g.missing.join(", "),
  };
  return CARIES_RISK_COLUMNS.map((c) => v[c] ?? null);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function cariesRiskFromRow(str: (name: string) => string, num: (name: string) => number | null): CariesRiskData {
  return normalizeCariesRisk({ newLesions: num("cr_new_lesions"), level: str("cr_level"), note: str("cr_note") });
}
