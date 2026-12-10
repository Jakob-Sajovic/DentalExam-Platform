/**
 * Periodontitis staging and grading after the 2018 AAP/EFP classification
 * (Tonetti, Greenwell & Kornman 2018; Papapanou et al. 2018), as a
 * suggestion the clinician confirms or overrides (plan decision Q-S1). Both
 * the suggestion (computed columns) and the final choice (read back) are kept.
 *
 * STAGE
 *  1. Severity from the highest interdental CAL (mesial/distal sites of
 *     permanent teeth): < 1 mm none, 1–2 I, 3–4 II, ≥ 5 III. CAL is the
 *     primary measure; the radiographic bone loss at the worst site (% of the
 *     root, Q-S2) is used when no interdental CAL is entered:
 *     < 15 % I, 15–33 % II, > 33 % III. When both exist and the bone loss
 *     points higher, a note says so (the stage itself follows CAL).
 *     Since P8 the bone loss is the worst tooth of the per-tooth entries on
 *     Parodontalna diagnoza (perio-dx.ts); the old manual value is used only
 *     while there are none (boneLossForStaging). A vertical defect on the
 *     radiograph only prompts the "≥ 3 mm" question; it is not ticked.
 *  2. Periodontitis case (only when CAL is entered): interdental CAL ≥ 1 mm at
 *     ≥ 2 non-adjacent teeth, or buccal/oral CAL ≥ 3 mm with PPD > 3 mm at
 *     ≥ 2 teeth. Without it no stage is suggested.
 *  3. Tooth loss due to periodontitis (cause per tooth, slice 8): stages I
 *     and II have none, so 1–4 teeth raise to at least III, ≥ 5 teeth to IV.
 *  4. Complexity: max PPD ≥ 5 → at least II; max PPD ≥ 6, vertical bone loss
 *     ≥ 3 mm, furcation class II/III or a moderate ridge defect → at least III.
 *  5. Stage IV complexity, applied to a stage III case: mobility ≥ 2
 *     (secondary occlusal trauma), bite collapse, drifting/flaring, fewer
 *     than 10 opposing pairs, a severe ridge defect, need for complex
 *     rehabilitation (masticatory dysfunction).
 *
 * EXTENT (needs CAL): teeth whose interdental CAL reaches the severity band
 * (1, 3 or 5 mm), as % of the present permanent teeth with probing:
 * < 30 % localised, ≥ 30 % generalised; molar–incisor when every such tooth is
 * a first molar or an incisor (and at least one is a first molar).
 *
 * GRADE (only with a stage): % bone loss / age — < 0.25 A, 0.25–1.0 B,
 * > 1.0 C; B when either is missing. Modifiers raise it: smoking < 10/day
 * → at least B, ≥ 10/day → C; diabetes with HbA1c < 7 % (or controlled)
 * → at least B, HbA1c ≥ 7 % (or poorly controlled) → C. Smoking and diabetes
 * come from the anamnesis, else from FDI Q3/Q4. A molar–incisor pattern only
 * prompts "consider grade C".
 *
 * Opposing pairs are counted from natural permanent teeth present in both
 * jaws at the same position (1n–4n, 2n–3n).
 *
 * Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber, ProbingSite } from "./types";
import { isPrimaryTooth, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";
import { INTERDENTAL_SITES, calAt } from "./recession";
import { computeMobility, computeToothLoss } from "./tooth-loss";
import { fdiDiabetesFromAnamnesis, fdiSmokingFromAnamnesis, normalizeAnamnesis } from "./anamnesis";
import { effectiveAge, normalizeDemographics } from "./demographics";
import { boneVerticalTeeth, boneWorst } from "./perio-dx";

export type PerioStage = "I" | "II" | "III" | "IV";
export type PerioExtent = "localised" | "generalised" | "molar_incisor";
export type PerioGrade = "A" | "B" | "C";
export type RidgeDefect = "none" | "moderate" | "severe";

export const STAGES: PerioStage[] = ["I", "II", "III", "IV"];
export const EXTENTS: PerioExtent[] = ["localised", "generalised", "molar_incisor"];
export const GRADES: PerioGrade[] = ["A", "B", "C"];
export const RIDGE_DEFECTS: RidgeDefect[] = ["none", "moderate", "severe"];

export const EXTENT_LABELS: Record<PerioExtent, string> = {
  localised: "lokaliziran",
  generalised: "generaliziran",
  molar_incisor: "vzorec kočnik–sekalec",
};
export const RIDGE_LABELS: Record<RidgeDefect, string> = { none: "brez", moderate: "zmeren", severe: "hud" };

/** Yes/no complexity items entered by the clinician (stage IV unless noted). */
export type StagingFlag = "verticalDefect" | "biteCollapse" | "drifting" | "masticatoryDysfunction";
export const STAGING_FLAGS: StagingFlag[] = ["verticalDefect", "biteCollapse", "drifting", "masticatoryDysfunction"];
export const STAGING_FLAG_LABELS: Record<StagingFlag, string> = {
  verticalDefect: "Vertikalna izguba kosti ≥ 3 mm",
  biteCollapse: "Kolaps griza",
  drifting: "Migracija ali pahljačasto razmikanje zob",
  masticatoryDysfunction: "Žvečna disfunkcija (potrebna kompleksna rehabilitacija)",
};

export interface StagingData {
  /** Radiographic bone loss at the worst site, % of the root (0–100) */
  boneLossPct: number | null;
  boneLossTooth: FdiToothNumber | null;
  verticalDefect: boolean | null;
  ridgeDefect: RidgeDefect | null;
  biteCollapse: boolean | null;
  drifting: boolean | null;
  masticatoryDysfunction: boolean | null;
  /** The clinician's final choice; null = not confirmed */
  stage: PerioStage | null;
  extent: PerioExtent | null;
  grade: PerioGrade | null;
}

export function makeDefaultStaging(): StagingData {
  return {
    boneLossPct: null, boneLossTooth: null, verticalDefect: null, ridgeDefect: null,
    biteCollapse: null, drifting: null, masticatoryDysfunction: null,
    stage: null, extent: null, grade: null,
  };
}

const pick = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null);
const flagOf = (v: unknown): boolean | null => (v === true || v === 1 || v === "1" ? true : v === false || v === 0 || v === "0" ? false : null);

export function cleanBoneLoss(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.max(0, Math.min(100, n)));
}

function cleanTooth(v: unknown): FdiToothNumber | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n)) return null;
  const q = Math.floor(n / 10), p = n % 10;
  return q >= 1 && q <= 4 && p >= 1 && p <= 8 ? (n as FdiToothNumber) : null;
}

export function normalizeStaging(d: unknown): StagingData {
  const out = makeDefaultStaging();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  out.boneLossPct = cleanBoneLoss(x.boneLossPct);
  out.boneLossTooth = cleanTooth(x.boneLossTooth);
  for (const f of STAGING_FLAGS) out[f] = flagOf(x[f]);
  out.ridgeDefect = pick(x.ridgeDefect, RIDGE_DEFECTS);
  out.stage = pick(x.stage, STAGES);
  out.extent = pick(x.extent, EXTENTS);
  out.grade = pick(x.grade, GRADES);
  return out;
}

// ── Bone loss used ────────────────────────────────────────────────

export interface BoneLossUsed {
  pct: number | null;
  tooth: FdiToothNumber | null;
  /** "teeth" = worst per-tooth entry (P8), "manual" = the old single value */
  from: "teeth" | "manual" | null;
}

/** The radiographic bone loss staging uses: the worst tooth of the per-tooth entries, else the old manual value. */
export function boneLossForStaging(s: ExaminationSession): BoneLossUsed {
  const w = boneWorst(s);
  if (w) return { pct: w.pct, tooth: w.tooth, from: "teeth" };
  const d = normalizeStaging(s.staging);
  return d.boneLossPct !== null ? { pct: d.boneLossPct, tooth: d.boneLossTooth, from: "manual" } : { pct: null, tooth: null, from: null };
}

// ── Inputs taken from the chart ───────────────────────────────────

const UPPER_ARCH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_ARCH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const MOLAR_INCISOR = [16, 26, 36, 46, 11, 12, 21, 22, 31, 32, 41, 42];
const FIRST_MOLARS = [16, 26, 36, 46];
const BUCCAL_ORAL: ProbingSite[] = ["buccal", "lingual"];

function adjacent(a: number, b: number): boolean {
  for (const arch of [UPPER_ARCH, LOWER_ARCH]) {
    const i = arch.indexOf(a), j = arch.indexOf(b);
    if (i >= 0 && j >= 0) return Math.abs(i - j) === 1;
  }
  return false;
}

/** Whether some two teeth of the list are not neighbours in the arch. */
function hasNonAdjacentPair(teeth: number[]): boolean {
  for (let i = 0; i < teeth.length; i++) for (let j = i + 1; j < teeth.length; j++) if (!adjacent(teeth[i], teeth[j])) return true;
  return false;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

function stageRank(st: PerioStage | null): number {
  return st === null ? 0 : STAGES.indexOf(st) + 1;
}
const atLeast = (st: PerioStage | null, min: PerioStage): PerioStage => (stageRank(st) >= stageRank(min) ? (st as PerioStage) : min);

export interface StagingInputs {
  /** Permanent teeth present with probing switched on */
  probedTeeth: FdiToothNumber[];
  calInterdentalMax: number | null;
  calInterdentalTooth: FdiToothNumber | null;
  /** Highest interdental CAL per probed tooth (null = none entered) */
  calByTooth: Partial<Record<FdiToothNumber, number>>;
  ppdMax: number | null;
  furcationTeeth: FdiToothNumber[];
  perioLost: FdiToothNumber[];
  lostNoCause: FdiToothNumber[];
  mobilityGe2: FdiToothNumber[];
  naturalTeeth: number;
  opposingPairs: number;
  age: number | null;
  smoking: "no" | "lt10" | "10to15" | "gt15" | null;
  diabetes: "no" | "well_controlled" | "poorly_controlled" | null;
}

export function stagingInputs(s: ExaminationSession): StagingInputs {
  const teeth = sessionTeeth(s).filter((t) => !isPrimaryTooth(t));
  const probedTeeth: FdiToothNumber[] = [];
  const calByTooth: Partial<Record<FdiToothNumber, number>> = {};
  let calMax: number | null = null, calTooth: FdiToothNumber | null = null, ppdMax: number | null = null;
  const furcationTeeth: FdiToothNumber[] = [];
  for (const t of teeth) {
    const pd = s.probing?.[t];
    if (!pd || !pd.present) continue;
    probedTeeth.push(t);
    for (const site of INTERDENTAL_SITES) {
      const c = calAt(s, t, site);
      if (c === null) continue;
      if (calByTooth[t] === undefined || c > (calByTooth[t] as number)) calByTooth[t] = c;
      if (calMax === null || c > calMax) { calMax = c; calTooth = t; }
    }
    for (const site of [...INTERDENTAL_SITES, ...BUCCAL_ORAL]) {
      const d = pd[site];
      if (typeof d === "number" && (ppdMax === null || d > ppdMax)) ppdMax = d;
    }
    if ((s.furcationInvolvement?.[t] || []).some((v) => v === 2 || v === 3)) furcationTeeth.push(t);
  }
  const natural = (t: number) => teeth.includes(t as FdiToothNumber) && !isToothMissing(s, t as FdiToothNumber);
  let opposingPairs = 0;
  for (let p = 1; p <= 8; p++) {
    if (natural(10 + p) && natural(40 + p)) opposingPairs++;
    if (natural(20 + p) && natural(30 + p)) opposingPairs++;
  }
  const loss = computeToothLoss(s);
  const a = normalizeAnamnesis(s.anamnesis);
  return {
    probedTeeth,
    calInterdentalMax: calMax,
    calInterdentalTooth: calTooth,
    calByTooth,
    ppdMax,
    furcationTeeth,
    perioLost: loss.byCause.perio,
    lostNoCause: [...loss.noCause, ...loss.byCause.unknown],
    mobilityGe2: computeMobility(s).ge2Teeth.filter((t) => !isPrimaryTooth(t)),
    naturalTeeth: teeth.filter(natural).length,
    opposingPairs,
    age: effectiveAge(normalizeDemographics(s.demographics)),
    smoking: fdiSmokingFromAnamnesis(a) ?? s.fdiQuestionnaire?.smoking ?? null,
    diabetes: fdiDiabetesFromAnamnesis(a) ?? s.fdiQuestionnaire?.diabetes ?? null,
  };
}

// ── Suggestion ────────────────────────────────────────────────────

export interface StagingSuggestion {
  stage: PerioStage | null;
  extent: PerioExtent | null;
  grade: PerioGrade | null;
  /** Why each was suggested, in Slovenian, for the panel and the report */
  stageReasons: string[];
  extentReasons: string[];
  gradeReasons: string[];
  /** Things to check that did not change the suggestion */
  notes: string[];
  /** % of teeth at the severity band; null without CAL */
  involvedPct: number | null;
  /** % bone loss / age, two decimals */
  boneLossPerAge: number | null;
  inputs: StagingInputs;
}

const mm = (v: number) => `${String(v).replace(".", ",")} mm`;
const list = (t: number[]) => t.join(", ");

function calSeverity(cal: number): PerioStage | null {
  return cal < 1 ? null : cal < 3 ? "I" : cal < 5 ? "II" : "III";
}
function rblSeverity(pct: number): PerioStage | null {
  return pct <= 0 ? null : pct < 15 ? "I" : pct <= 33 ? "II" : "III";
}
const BAND_MIN: Record<string, number> = { I: 1, II: 3, III: 5 };

export function suggestStaging(s: ExaminationSession): StagingSuggestion {
  const x = stagingInputs(s);
  const d = normalizeStaging(s.staging);
  const stageReasons: string[] = [], extentReasons: string[] = [], gradeReasons: string[] = [], notes: string[] = [];
  const out: StagingSuggestion = {
    stage: null, extent: null, grade: null, stageReasons, extentReasons, gradeReasons, notes,
    involvedPct: null, boneLossPerAge: null, inputs: x,
  };

  // 1. Severity
  const hasCal = x.calInterdentalMax !== null;
  const used = boneLossForStaging(s);
  const rbl = used.pct;
  const rblTooth = used.tooth !== null ? ` (zob ${used.tooth})` : "";
  let severity: PerioStage | null = null;
  if (hasCal) {
    severity = calSeverity(x.calInterdentalMax as number);
    stageReasons.push(`Največji interdentalni CAL ${mm(x.calInterdentalMax as number)} (zob ${x.calInterdentalTooth}) → ${severity ? `stadij ${severity}` : "ni izgube pripojka"}.`);
    if (rbl !== null && stageRank(rblSeverity(rbl)) > stageRank(severity))
      notes.push(`RTG izguba kosti ${rbl} %${rblTooth} kaže stadij ${rblSeverity(rbl)}; predlog sledi CAL — preverite meritve.`);
  } else if (rbl !== null) {
    severity = rblSeverity(rbl);
    stageReasons.push(`Ni interdentalnega CAL (vpišite recesije); RTG izguba kosti ${rbl} %${rblTooth} → ${severity ? `stadij ${severity}` : "brez izgube kosti"}.`);
  } else {
    stageReasons.push("Ni podatkov za stadij: vpišite globine in recesije (CAL) ali RTG izgubo kosti.");
    return out;
  }

  // 2. Case definition
  if (hasCal) {
    const id1 = x.probedTeeth.filter((t) => (x.calByTooth[t] ?? -Infinity) >= 1);
    const bo = x.probedTeeth.filter((t) =>
      BUCCAL_ORAL.some((site) => {
        const c = calAt(s, t, site), p = s.probing[t][site];
        return c !== null && c >= 3 && typeof p === "number" && p > 3;
      }));
    if (!hasNonAdjacentPair(id1) && bo.length < 2) {
      stageReasons.push("Merila za primer parodontitisa niso izpolnjena (interdentalni CAL ≥ 1 mm na ≥ 2 nesosednjih zobeh ali bukalni/oralni CAL ≥ 3 mm z globino > 3 mm na ≥ 2 zobeh) — stadij ni predlagan.");
      return out;
    }
  }
  if (severity === null) return out;
  let stage: PerioStage = severity;

  // 3. Tooth loss due to periodontitis
  const lost = x.perioLost.length;
  if (lost >= 5) {
    if (stage !== "IV") stageReasons.push(`Zaradi parodontitisa izgubljenih ${lost} zob (${list(x.perioLost)}) → stadij IV.`);
    stage = "IV";
  } else if (lost >= 1) {
    if (stageRank(stage) < 3) stageReasons.push(`Zaradi parodontitisa izgubljen${lost === 1 ? " 1 zob" : `ih ${lost} zob`} (${list(x.perioLost)}) → vsaj stadij III.`);
    stage = atLeast(stage, "III");
  }
  if (x.lostNoCause.length) notes.push(`Izgubljeni zobje brez znanega vzroka (${list(x.lostNoCause)}) niso šteti; vzrok vpišite na zavihku ICDAS.`);

  // 4. Complexity → II / III
  const raise = (min: PerioStage, why: string) => {
    if (stageRank(stage) < stageRank(min)) {
      stageReasons.push(`${why} → vsaj stadij ${min}.`);
      stage = min;
    }
  };
  if (x.ppdMax !== null && x.ppdMax >= 6) raise("III", `Največja globina ${mm(x.ppdMax)}`);
  else if (x.ppdMax !== null && x.ppdMax >= 5) raise("II", `Največja globina ${mm(x.ppdMax)}`);
  if (x.furcationTeeth.length) raise("III", `Razcepišče razreda II/III (${list(x.furcationTeeth)})`);
  if (d.verticalDefect) raise("III", "Vertikalna izguba kosti ≥ 3 mm");
  else if (d.verticalDefect === null && stageRank(stage) < 3 && boneVerticalTeeth(s).length)
    notes.push(`Na RTG vertikalna izguba kosti (${list(boneVerticalTeeth(s))}): označite, ali je 3 mm ali več (lahko dvigne stadij na III).`);
  if (d.ridgeDefect === "moderate" || d.ridgeDefect === "severe") raise("III", `Defekt grebena (${RIDGE_LABELS[d.ridgeDefect]})`);

  // 5. Stage IV complexity
  const iv: string[] = [];
  if (x.mobilityGe2.length) iv.push(`majavost ≥ 2 (${list(x.mobilityGe2)})`);
  if (d.biteCollapse) iv.push("kolaps griza");
  if (d.drifting) iv.push("migracija/razmikanje zob");
  if (x.opposingPairs < 10) iv.push(`${x.opposingPairs} nasprotnih parov zob (< 10)`);
  if (d.ridgeDefect === "severe") iv.push("hud defekt grebena");
  if (d.masticatoryDysfunction) iv.push("žvečna disfunkcija");
  if (iv.length && stage === "III") {
    stageReasons.push(`Kompleksnost stadija IV: ${iv.join(", ")} → stadij IV.`);
    stage = "IV";
  } else if (iv.length && stageRank(stage) < 3) {
    notes.push(`Dejavniki kompleksnosti stadija IV (${iv.join(", ")}) veljajo le ob stadiju III; stadija niso spremenili.`);
  }
  out.stage = stage;

  // Extent
  if (hasCal) {
    const min = BAND_MIN[severity];
    const involved = x.probedTeeth.filter((t) => (x.calByTooth[t] ?? -Infinity) >= min);
    const pct = x.probedTeeth.length ? r1((involved.length / x.probedTeeth.length) * 100) : 0;
    out.involvedPct = pct;
    const noCal = x.probedTeeth.filter((t) => x.calByTooth[t] === undefined).length;
    if (involved.length && involved.every((t) => MOLAR_INCISOR.includes(t)) && involved.some((t) => FIRST_MOLARS.includes(t))) {
      out.extent = "molar_incisor";
      extentReasons.push(`Interdentalni CAL ≥ ${min} mm samo na prvih molarjih in sekalcih (${list(involved)}).`);
    } else {
      out.extent = pct < 30 ? "localised" : "generalised";
      extentReasons.push(`Interdentalni CAL ≥ ${min} mm na ${involved.length} od ${x.probedTeeth.length} zob (${String(pct).replace(".", ",")} %) → ${pct < 30 ? "< 30 %, lokaliziran" : "≥ 30 %, generaliziran"}.`);
    }
    if (noCal) notes.push(`${noCal} zob brez interdentalnega CAL (brez recesije) — obseg je lahko podcenjen.`);
  } else {
    extentReasons.push("Obseg potrebuje interdentalni CAL (globine in recesije).");
  }

  // Grade
  let grade: PerioGrade = "B";
  if (rbl !== null && x.age !== null && x.age > 0) {
    const ratio = r2(rbl / x.age);
    out.boneLossPerAge = ratio;
    grade = ratio < 0.25 ? "A" : ratio <= 1 ? "B" : "C";
    gradeReasons.push(`Izguba kosti / starost = ${rbl} % / ${Math.floor(x.age)} let = ${String(ratio).replace(".", ",")} → stopnja ${grade}.`);
  } else {
    gradeReasons.push(`Privzeta stopnja B (${rbl === null ? "ni RTG izgube kosti" : "ni starosti"} za razmerje izguba kosti / starost).`);
  }
  const raiseGrade = (min: PerioGrade, why: string) => {
    if (GRADES.indexOf(grade) < GRADES.indexOf(min)) {
      gradeReasons.push(`${why} → stopnja ${min}.`);
      grade = min;
    }
  };
  if (x.smoking === "10to15" || x.smoking === "gt15") raiseGrade("C", "Kajenje ≥ 10 cigaret na dan");
  else if (x.smoking === "lt10") raiseGrade("B", "Kajenje < 10 cigaret na dan");
  if (x.diabetes === "poorly_controlled") raiseGrade("C", "Sladkorna bolezen, HbA1c ≥ 7 % ali slabo urejena");
  else if (x.diabetes === "well_controlled") raiseGrade("B", "Sladkorna bolezen, HbA1c < 7 % ali dobro urejena");
  if (x.smoking === null || x.diabetes === null) notes.push(`Za stopnjo manjka ${[x.smoking === null ? "kajenje" : "", x.diabetes === null ? "sladkorna bolezen" : ""].filter(Boolean).join(" in ")} (zavihek Anamneza).`);
  if (out.extent === "molar_incisor") notes.push("Vzorec kočnik–sekalec kaže na hitro napredovanje: razmislite o stopnji C.");
  out.grade = grade;
  return out;
}

// ── Workbook ──────────────────────────────────────────────────────

export const STAGING_INPUT_COLUMNS = [
  "staging_bone_loss_pct", "staging_bone_loss_tooth", "staging_vertical_defect", "staging_ridge_defect",
  "staging_bite_collapse", "staging_drifting", "staging_masticatory_dysfunction",
  "staging_stage", "staging_extent", "staging_grade",
];
export const STAGING_COMPUTED_COLUMNS = [
  "staging_suggested_stage", "staging_suggested_extent", "staging_suggested_grade",
  "staging_involved_teeth_pct", "staging_bone_loss_per_age", "staging_opposing_pairs",
  "staging_bone_loss_used_pct", "staging_bone_loss_used_tooth", "staging_bone_loss_source",
];
export const STAGING_COLUMNS = [...STAGING_INPUT_COLUMNS, ...STAGING_COMPUTED_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);

export function stagingRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeStaging(s.staging);
  const g = suggestStaging(s);
  const used = boneLossForStaging(s);
  return [
    d.boneLossPct, d.boneLossTooth, flag(d.verticalDefect), d.ridgeDefect || "",
    flag(d.biteCollapse), flag(d.drifting), flag(d.masticatoryDysfunction),
    d.stage || "", d.extent || "", d.grade || "",
    g.stage || "", g.extent || "", g.grade || "",
    g.involvedPct, g.boneLossPerAge, g.inputs.opposingPairs,
    used.pct, used.tooth, used.from === "teeth" ? "per_tooth" : used.from || "",
  ];
}

export function stagingFromRow(str: (name: string) => string, num: (name: string) => number | null): StagingData {
  return normalizeStaging({
    boneLossPct: num("staging_bone_loss_pct"),
    boneLossTooth: num("staging_bone_loss_tooth"),
    verticalDefect: num("staging_vertical_defect"),
    ridgeDefect: str("staging_ridge_defect"),
    biteCollapse: num("staging_bite_collapse"),
    drifting: num("staging_drifting"),
    masticatoryDysfunction: num("staging_masticatory_dysfunction"),
    stage: str("staging_stage"),
    extent: str("staging_extent"),
    grade: str("staging_grade"),
  });
}

/** Short text for the report and the summary line, e.g. "stadij III, generaliziran, stopnja B". */
export function stagingText(stage: PerioStage | null, extent: PerioExtent | null, grade: PerioGrade | null): string {
  const parts: string[] = [];
  if (stage) parts.push(`stadij ${stage}`);
  if (extent) parts.push(EXTENT_LABELS[extent]);
  if (grade) parts.push(`stopnja ${grade}`);
  return parts.join(", ");
}
