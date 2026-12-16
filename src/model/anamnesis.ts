/**
 * Anamnesis: body measures, social items, smoking, diabetes and the other
 * systemic diseases, pregnancy, medication, and oral hygiene and care.
 *
 * - Height and weight, each measured or self-reported; BMI with the ≥ 25 and
 *   ≥ 30 bands derived (plan decision Q-H6).
 * - Education as a KLASIUS-SRV category (SURS), with the Marhl study's 1–6
 *   code derived (Q-H4). Occupation and marital status use the Marhl study's
 *   codes; occupation also has a free-text job.
 * - Smoking fills FDI question 3 and diabetes FDI question 4, as the
 *   demographics fill questions 1–2.
 * - Systemic diseases and pregnancy are yes / no / not recorded; Marhl's "any
 *   systemic disease" flag is derived.
 * - From the UKCL health questionnaire OB 4729 (P3): allergies with the
 *   substances, the safety questions (anaesthesia complications, bleeding
 *   disorder, infectious disease, transfusion, HIV, doctor and hospital in the
 *   last two years, head and neck radiotherapy), handedness, the expected due
 *   date, and the questionnaire's longer disease list (the heart conditions
 *   that decide antibiotic cover first).
 * - Congenital anomalies of the face and skull: congenital.ts, kept in this record.
 * - Medication: yes/no, an entered count with Marhl's 0 / 1 / 2+ derived
 *   (Q-A1), class boxes (their sum derived), a list of medicines picked from
 *   the CBZ register or typed, each with its dose (P3), free-text names and
 *   doses, notes.
 * - Oral hygiene and care: brushing per day, fluoride toothpaste, mouthwash,
 *   interdental brushes and floss (Marhl's 0 / 1 / 2 = no / yes / sometimes,
 *   and the two combined as the epidemiology study asks them), dentist,
 *   cleaning and family-doctor visits per year (with the epidemiology study's
 *   visit band), periodontist before, and how long the complaints have lasted.
 * - Every item is tagged patient-reported or clinician-entered (Q-A3), for a
 *   later patient-filled mode.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiQuestionnaireData } from "./types";
import { CONGENITAL_COMPUTED_COLUMNS, CONGENITAL_INPUT_COLUMNS, CongenitalData, congenitalCells, congenitalFromRow, makeDefaultCongenital, normalizeCongenital } from "./congenital";
import { MedicationEntry, filledMedications, medicationLine, normalizeMedicationList } from "./drugs";

// ── Education: KLASIUS-SRV ────────────────────────────────────────

/**
 * KLASIUS-SRV levels and their 5-digit categories (the "d.n." remainders
 * left out), as in the SURS dissemination variant KLASIUS-SRV_d1a. The level
 * is the code's first two digits (third for 6/1–6/2 and 8/1–8/2).
 */
export const KLASIUS_LEVELS: { level: string; label: string; items: [string, string][] }[] = [
  { level: "1", label: "Nepopolna osnovnošolska", items: [
    ["11001", "Nepopolna nižja stopnja osnovnošolske"],
    ["11002", "Popolna nižja stopnja osnovnošolske"],
    ["11003", "Nepopolna višja stopnja osnovnošolske"],
  ] },
  { level: "2", label: "Osnovnošolska", items: [["12001", "Osnovnošolska"]] },
  { level: "3", label: "Nižja poklicna", items: [["13001", "Nižja poklicna"]] },
  { level: "4", label: "Srednja poklicna", items: [["14001", "Srednja poklicna"]] },
  { level: "5", label: "Srednja strokovna, srednja splošna", items: [
    ["15001", "Srednja strokovna"],
    ["15002", "Srednja splošna (gimnazija)"],
  ] },
  { level: "6/1", label: "Višješolska, višja strokovna", items: [
    ["16101", "Višja strokovna"],
    ["16102", "Višješolska (prejšnja)"],
  ] },
  { level: "6/2", label: "Visokošolska 1. stopnje", items: [
    ["16201", "Specializacija po višješolski izobrazbi (prejšnja)"],
    ["16202", "Visokošolska strokovna (prejšnja)"],
    ["16203", "Visokošolska strokovna (1. bolonjska stopnja)"],
    ["16204", "Visokošolska univerzitetna (1. bolonjska stopnja)"],
  ] },
  { level: "7", label: "Visokošolska 2. stopnje", items: [
    ["17001", "Specializacija po visokošolski strokovni izobrazbi (prejšnja)"],
    ["17002", "Visokošolska univerzitetna (prejšnja)"],
    ["17003", "Magistrska (2. bolonjska stopnja)"],
  ] },
  { level: "8/1", label: "Magisterij znanosti, specializacija", items: [
    ["18101", "Specializacija po univerzitetni izobrazbi (prejšnja)"],
    ["18102", "Magisterij znanosti (prejšnji)"],
  ] },
  { level: "8/2", label: "Doktorat znanosti", items: [
    ["18201", "Doktorat znanosti (prejšnji)"],
    ["18202", "Doktorat znanosti (3. bolonjska stopnja)"],
  ] },
];

const KLASIUS_LABELS: Record<string, string> = Object.fromEntries(KLASIUS_LEVELS.flatMap((l) => l.items));

export function klasiusLabel(code: string | null): string {
  return code ? KLASIUS_LABELS[code] || code : "";
}

/** KLASIUS-SRV level of a category ("6/2" for 16203); null for an unknown code. */
export function klasiusLevel(code: string | null): string | null {
  return KLASIUS_LEVELS.find((l) => l.items.some(([c]) => c === code))?.level ?? null;
}

/** Marhl study's education code. */
export const MARHL_EDUCATION_LABELS: Record<number, string> = {
  1: "OŠ", 2: "srednja šola", 3: "višja šola", 4: "visoka šola", 5: "fakulteta", 6: "podiplomski",
};

/**
 * Marhl's 1–6 from a KLASIUS-SRV category: primary (complete or not) 1;
 * levels 3–5 2; 6/1 3; professional higher education (6/2 except the
 * university first cycle) 4; university first cycle and level 7 5, except the
 * Bologna master (17003) 6; level 8 6. Confirmed by Jakob 2026-11-11.
 */
export function marhlEducation(code: string | null): number | null {
  const level = klasiusLevel(code);
  if (!level) return null;
  if (level === "1" || level === "2") return 1;
  if (level === "3" || level === "4" || level === "5") return 2;
  if (level === "6/1") return 3;
  if (level === "6/2") return code === "16204" ? 5 : 4;
  if (level === "7") return code === "17003" ? 6 : 5;
  return 6;
}

// ── Occupation and marital status (Marhl codes) ───────────────────

export type OccupationStatus = "student" | "employed" | "unemployed" | "retired" | "other";
export const OCCUPATION_LABELS: Record<OccupationStatus, string> = {
  student: "Študent/-ka, dijak/-inja",
  employed: "Zaposlen/-a",
  unemployed: "Brezposeln/-a",
  retired: "Upokojen/-a",
  other: "Drugo",
};
const OCCUPATION_MARHL: Record<OccupationStatus, number | null> = { student: 1, employed: 2, unemployed: 3, retired: 4, other: null };

export type MaritalStatus = "single" | "partnered" | "divorced" | "widowed";
export const MARITAL_LABELS: Record<MaritalStatus, string> = {
  single: "Samski/-a",
  partnered: "Poročen/-a ali v zvezi",
  divorced: "Ločen/-a",
  widowed: "Vdovec / vdova",
};
const MARITAL_MARHL: Record<MaritalStatus, number> = { single: 1, partnered: 2, divorced: 3, widowed: 4 };

// ── Smoking and diabetes ──────────────────────────────────────────

export type SmokingStatus = "never" | "current" | "former";
export const SMOKING_LABELS: Record<SmokingStatus, string> = { never: "Nikoli ni kadil/-a", current: "Kadi", former: "Bivši kadilec/kadilka" };

export type DiabetesType = "type1" | "type2" | "other" | "unknown";
export const DIABETES_TYPE_LABELS: Record<DiabetesType, string> = {
  type1: "Tip 1",
  type2: "Tip 2",
  other: "Drugo (npr. nosečnostna)",
  unknown: "Ne ve",
};

// ── Systemic diseases and medication ─────────────────────────────

export type SystemicCondition =
  | "hypertension" | "hyperlipidaemia" | "cardiovascular" | "rheumatic"
  | "depression" | "osteoporosis" | "immuneCompromised";
export const SYSTEMIC_LABELS: Record<SystemicCondition, string> = {
  hypertension: "Arterijska hipertenzija",
  hyperlipidaemia: "Hiperlipidemija",
  cardiovascular: "Bolezni srca in ožilja",
  rheumatic: "Revmatske bolezni",
  depression: "Depresija",
  osteoporosis: "Osteoporoza / osteopenija",
  immuneCompromised: "Imunska oslabelost (bolezen ali zdravljenje)",
};
export const SYSTEMIC_CONDITIONS = Object.keys(SYSTEMIC_LABELS) as SystemicCondition[];

export type MedicationClass =
  | "antidiabetics" | "antihypertensives" | "statins" | "antidepressants" | "nsaids"
  | "analgesics" | "anticoagulants" | "ppi" | "thyroid" | "corticosteroids"
  | "immunosuppressants" | "antiepileptics" | "antiresorptives" | "calciumChannelBlockers" | "other";
export const MEDICATION_LABELS: Record<MedicationClass, string> = {
  antidiabetics: "Antidiabetiki",
  antihypertensives: "Antihipertenzivi",
  statins: "Statini",
  antidepressants: "Antidepresivi",
  nsaids: "NSAR / protivnetna",
  analgesics: "Analgetiki",
  anticoagulants: "Antikoagulanti / antiagregacijska",
  ppi: "Zaviralci protonske črpalke",
  thyroid: "Zdravila za ščitnico",
  corticosteroids: "Kortikosteroidi",
  immunosuppressants: "Imunosupresivi",
  antiepileptics: "Antiepileptiki",
  antiresorptives: "Antiresorptivi (bisfosfonati, denosumab)",
  calciumChannelBlockers: "Kalcijevi antagonisti",
  other: "Drugo",
};
export const MEDICATION_CLASSES = Object.keys(MEDICATION_LABELS) as MedicationClass[];

/** Classes with a direct dental consequence, shown beside the box and in the report. */
export const MEDICATION_WARNINGS: Partial<Record<MedicationClass, string>> = {
  antiresorptives: "tveganje za MRONJ (osteonekroza čeljusti)",
  calciumChannelBlockers: "lahko povzročijo povečanje dlesni",
};

// ── Health questionnaire OB 4729: longer disease list, allergies, safety ──

/**
 * The questionnaire's diseases the short list above does not have. Left out
 * on purpose: diabetes and high blood pressure (asked above), "artritis"
 * (covered by rheumatic diseases) and "alergične težave" (the allergy block).
 * Craniosynostosis was an item here from 2026-12-14 to 2026-12-16; it is now
 * with the clefts and syndromes in congenital.ts.
 */
export type ExtraCondition =
  | "valveDefect" | "artificialValve" | "pulmonaryShunt" | "endocarditis" | "congenitalHeart" | "pacemaker"
  | "chronicCough" | "bronchiectasis" | "asthma" | "sinusitis"
  | "viralHepatitis" | "tuberculosis" | "jaundice" | "std" | "oralCandidiasis"
  | "leukaemia" | "anaemia" | "enlargedLymphNodes" | "malignancy"
  | "thyroid" | "epilepsy" | "psychiatric" | "giUlcer" | "glaucoma";

export const EXTRA_CONDITION_LABELS: Record<ExtraCondition, string> = {
  valveDefect: "Okvara srčnih zaklopk",
  artificialValve: "Umetna srčna zaklopka",
  pulmonaryShunt: "Pljučni »shunt«",
  endocarditis: "Endokarditis",
  congenitalHeart: "Prirojena srčna okvara",
  pacemaker: "Srčni spodbujevalnik",
  chronicCough: "Stalni kašelj",
  bronchiectasis: "Bronhiektazije",
  asthma: "Astma",
  sinusitis: "Sinusitis",
  viralHepatitis: "Virusni hepatitis",
  tuberculosis: "Tuberkuloza",
  jaundice: "Zlatenica",
  std: "Spolno prenosljiva bolezen",
  oralCandidiasis: "Ustna kandidoza",
  leukaemia: "Levkemija",
  anaemia: "Anemija",
  enlargedLymphNodes: "Povečane bezgavke",
  malignancy: "Malignom (rak)",
  thyroid: "Bolezni ščitnice",
  epilepsy: "Epilepsija (božjast)",
  psychiatric: "Psihiatrično zdravljenje",
  giUlcer: "Gastrointestinalna razjeda (ulkus)",
  glaucoma: "Glavkom",
};

/** The list in the questionnaire's order, by group, as the tab shows it. */
export const EXTRA_CONDITION_GROUPS: { label: string; items: ExtraCondition[] }[] = [
  { label: "Srce", items: ["valveDefect", "artificialValve", "pulmonaryShunt", "endocarditis", "congenitalHeart", "pacemaker"] },
  { label: "Dihala", items: ["chronicCough", "bronchiectasis", "asthma", "sinusitis"] },
  { label: "Okužbe in jetra", items: ["viralHepatitis", "tuberculosis", "jaundice", "std", "oralCandidiasis"] },
  { label: "Kri in novotvorbe", items: ["leukaemia", "anaemia", "enlargedLymphNodes", "malignancy"] },
  { label: "Drugo", items: ["thyroid", "epilepsy", "psychiatric", "giUlcer", "glaucoma"] },
];
export const EXTRA_CONDITIONS = EXTRA_CONDITION_GROUPS.flatMap((g) => g.items);

/** The questionnaire's first group: heart conditions for which antibiotic cover is weighed before a procedure. */
export const ENDOCARDITIS_GROUP: ExtraCondition[] = EXTRA_CONDITION_GROUPS[0].items;
export const ENDOCARDITIS_NOTE = "srčno stanje, pri katerem se pred posegom presoja antibiotična zaščita";

export type Allergen =
  | "penicillin" | "otherAntibiotic" | "localAnaesthetic" | "nsaid" | "latex" | "metal"
  | "acrylate" | "chlorhexidine" | "iodine" | "food" | "inhaled" | "other";
export const ALLERGEN_LABELS: Record<Allergen, string> = {
  penicillin: "Penicilin",
  otherAntibiotic: "Drugi antibiotiki",
  localAnaesthetic: "Lokalni anestetik",
  nsaid: "Aspirin / NSAR",
  latex: "Lateks",
  metal: "Kovine (nikelj)",
  acrylate: "Akrilati / zobni materiali",
  chlorhexidine: "Klorheksidin",
  iodine: "Jod",
  food: "Hrana",
  inhaled: "Pelod, prah, živali",
  other: "Drugo",
};
export const ALLERGENS = Object.keys(ALLERGEN_LABELS) as Allergen[];

/** The questionnaire's yes/no safety questions, in its order. */
export type SafetyItem =
  | "doctorLast2Years" | "hospitalLast2Years" | "anaesthesiaComplications" | "bleedingDisorder"
  | "radiotherapyHeadNeck" | "infectiousDisease" | "bloodTransfusion" | "hivExposure" | "hivAntibodies";
export const SAFETY_LABELS: Record<SafetyItem, string> = {
  doctorLast2Years: "V zadnjih 2 letih zdravljen/-a pri zdravniku",
  hospitalLast2Years: "V zadnjih 2 letih zdravljen/-a v bolnišnici",
  anaesthesiaComplications: "Zapleti pri splošni ali lokalni anesteziji",
  bleedingDisorder: "Motnje strjevanja krvi",
  radiotherapyHeadNeck: "Obsevanje glave in/ali vratu",
  infectiousDisease: "Nalezljiva bolezen (hepatitis, TBC, AIDS …)",
  bloodTransfusion: "Transfuzija krvi kdaj prej",
  hivExposure: "Možna izpostavljenost virusu HIV",
  hivAntibodies: "Protitelesa HIV",
};
export const SAFETY_ITEMS = Object.keys(SAFETY_LABELS) as SafetyItem[];
/** What the "yes" is followed by; items without a prompt have no text. */
export const SAFETY_PROMPTS: Partial<Record<SafetyItem, string>> = {
  doctorLast2Years: "Za katero boleznijo",
  hospitalLast2Years: "Kdaj in zakaj",
  anaesthesiaComplications: "Kakšni zapleti",
  bleedingDisorder: "Opis",
  radiotherapyHeadNeck: "Kdaj in zakaj",
  infectiousDisease: "Tip in datum",
};

export type Handedness = "right" | "left";
export const HANDEDNESS_LABELS: Record<Handedness, string> = { right: "Desničar/-ka", left: "Levičar/-ka" };

// ── Oral hygiene and care ─────────────────────────────────────────

export type Frequency = "yes" | "no" | "sometimes";
export const FREQUENCY_LABELS: Record<Frequency, string> = { yes: "Da", no: "Ne", sometimes: "Občasno" };
/** Marhl's coding of interdental brushes and floss */
const FREQUENCY_MARHL: Record<Frequency, number> = { no: 0, yes: 1, sometimes: 2 };

export type FluorideAnswer = "yes" | "no" | "unknown";
export const FLUORIDE_LABELS: Record<FluorideAnswer, string> = { yes: "Da", no: "Ne", unknown: "Ne ve" };

/** The epidemiology study's visit bands (its Q5), spelt as in its dataset. */
export const VISIT_BANDS = ["< 1x / leto", "1x / leto", ">= 2x / leto", "samo ob tezavah"] as const;
export type VisitBand = (typeof VISIT_BANDS)[number];

export type MeasureSource = "measured" | "self";
export const MEASURE_SOURCE_LABELS: Record<MeasureSource, string> = { measured: "izmerjeno", self: "po navedbi" };

// ── Data ──────────────────────────────────────────────────────────

export interface AnamnesisData {
  heightCm: number | null;
  heightSource: MeasureSource | null;
  weightKg: number | null;
  weightSource: MeasureSource | null;
  /** KLASIUS-SRV 5-digit category */
  education: string | null;
  occupationStatus: OccupationStatus | null;
  /** The job itself, free text */
  occupation: string;
  maritalStatus: MaritalStatus | null;
  smoking: SmokingStatus | null;
  /** Current smokers; for former smokers what they used to smoke */
  cigarettesPerDay: number | null;
  smokingYears: number | null;
  /** Former smokers */
  yearsSinceQuit: number | null;
  diabetes: boolean | null;
  diabetesType: DiabetesType | null;
  diabetesControlled: boolean | null;
  /** Optional, % (DCCT) */
  hba1cPct: number | null;
  /** ISO date of the HbA1c */
  hba1cDate: string;
  glucoseEverMeasured: boolean | null;
  /** Systemic diseases other than diabetes */
  conditions: Record<SystemicCondition, boolean | null>;
  pregnant: boolean | null;
  /** Expected due date (ISO), with pregnancy answered yes */
  dueDate: string;
  otherDiseases: string;
  /** The health questionnaire's longer disease list (P3) */
  extraConditions: Record<ExtraCondition, boolean | null>;
  /** Clefts, craniosynostosis, syndromes (congenital.ts) */
  congenital: CongenitalData;
  allergies: boolean | null;
  allergens: Record<Allergen, boolean>;
  /** To what, and the reaction */
  allergyText: string;
  /** The health questionnaire's yes/no safety questions (P3) */
  safety: Record<SafetyItem, boolean | null>;
  /** The detail a "yes" asks for (SAFETY_PROMPTS) */
  safetyText: Record<SafetyItem, string>;
  handedness: Handedness | null;
  medications: boolean | null;
  /** Number of medicines taken, as entered (Q-A1) */
  medicationCount: number | null;
  medicationClasses: Record<MedicationClass, boolean>;
  /** Medicines one by one, from the CBZ list or typed, with the dose (P3) */
  medicationList: MedicationEntry[];
  /** Names and doses, free text (before P3 the only way; now for anything the list does not fit) */
  medicationNames: string;
  medicationNotes: string;
  brushingPerDay: number | null;
  fluorideToothpaste: FluorideAnswer | null;
  mouthwash: Frequency | null;
  interdentalBrush: Frequency | null;
  floss: Frequency | null;
  /** May be a fraction: 0.5 = every two years */
  dentistVisitsPerYear: number | null;
  /** Goes to the dentist only when in trouble; then no count */
  dentistOnlyWhenNeeded: boolean;
  cleaningsPerYear: number | null;
  periodontistBefore: boolean | null;
  gpVisitsPerYear: number | null;
  /** How long the complaints have lasted, in years */
  complaintYears: number | null;
}

export type AnamnesisField = keyof AnamnesisData;

/**
 * Who gives each item (Q-A3). Height and weight follow their own
 * measured/self-reported choice; the HbA1c comes from the medical record.
 */
export const ANAMNESIS_SOURCE: Record<AnamnesisField, "patient" | "clinician"> = {
  heightCm: "clinician", heightSource: "clinician",
  weightKg: "clinician", weightSource: "clinician",
  education: "patient", occupationStatus: "patient", occupation: "patient", maritalStatus: "patient",
  smoking: "patient", cigarettesPerDay: "patient", smokingYears: "patient", yearsSinceQuit: "patient",
  diabetes: "patient", diabetesType: "patient", diabetesControlled: "patient",
  hba1cPct: "clinician", hba1cDate: "clinician",
  glucoseEverMeasured: "patient",
  conditions: "patient", pregnant: "patient", dueDate: "patient", otherDiseases: "patient",
  extraConditions: "patient", congenital: "clinician", allergies: "patient", allergens: "patient", allergyText: "patient",
  safety: "patient", safetyText: "patient", handedness: "patient",
  medications: "patient", medicationCount: "patient", medicationClasses: "patient", medicationList: "patient", medicationNames: "patient",
  medicationNotes: "clinician",
  brushingPerDay: "patient", fluorideToothpaste: "patient", mouthwash: "patient", interdentalBrush: "patient", floss: "patient",
  dentistVisitsPerYear: "patient", dentistOnlyWhenNeeded: "patient", cleaningsPerYear: "patient",
  periodontistBefore: "patient", gpVisitsPerYear: "patient", complaintYears: "patient",
};

export function makeDefaultAnamnesis(): AnamnesisData {
  return {
    heightCm: null, heightSource: null, weightKg: null, weightSource: null,
    education: null, occupationStatus: null, occupation: "", maritalStatus: null,
    smoking: null, cigarettesPerDay: null, smokingYears: null, yearsSinceQuit: null,
    diabetes: null, diabetesType: null, diabetesControlled: null, hba1cPct: null, hba1cDate: "",
    glucoseEverMeasured: null,
    conditions: Object.fromEntries(SYSTEMIC_CONDITIONS.map((c) => [c, null])) as Record<SystemicCondition, boolean | null>,
    pregnant: null, dueDate: "", otherDiseases: "",
    extraConditions: Object.fromEntries(EXTRA_CONDITIONS.map((c) => [c, null])) as Record<ExtraCondition, boolean | null>,
    congenital: makeDefaultCongenital(),
    allergies: null,
    allergens: Object.fromEntries(ALLERGENS.map((c) => [c, false])) as Record<Allergen, boolean>,
    allergyText: "",
    safety: Object.fromEntries(SAFETY_ITEMS.map((c) => [c, null])) as Record<SafetyItem, boolean | null>,
    safetyText: Object.fromEntries(SAFETY_ITEMS.map((c) => [c, ""])) as Record<SafetyItem, string>,
    handedness: null,
    medications: null, medicationCount: null,
    medicationClasses: Object.fromEntries(MEDICATION_CLASSES.map((c) => [c, false])) as Record<MedicationClass, boolean>,
    medicationList: [], medicationNames: "", medicationNotes: "",
    brushingPerDay: null, fluorideToothpaste: null, mouthwash: null, interdentalBrush: null, floss: null,
    dentistVisitsPerYear: null, dentistOnlyWhenNeeded: false, cleaningsPerYear: null,
    periodontistBefore: null, gpVisitsPerYear: null, complaintYears: null,
  };
}

const finite = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const pick = <T extends string>(v: unknown, labels: Record<T, string>): T | null =>
  typeof v === "string" && v in labels ? (v as T) : null;

export function normalizeAnamnesis(a: Partial<AnamnesisData> | null | undefined): AnamnesisData {
  const out = makeDefaultAnamnesis();
  if (!a) return out;
  out.heightCm = finite(a.heightCm);
  out.heightSource = pick(a.heightSource, MEASURE_SOURCE_LABELS);
  out.weightKg = finite(a.weightKg);
  out.weightSource = pick(a.weightSource, MEASURE_SOURCE_LABELS);
  out.education = typeof a.education === "string" && klasiusLevel(a.education) ? a.education : null;
  out.occupationStatus = pick(a.occupationStatus, OCCUPATION_LABELS);
  if (typeof a.occupation === "string") out.occupation = a.occupation;
  out.maritalStatus = pick(a.maritalStatus, MARITAL_LABELS);
  out.smoking = pick(a.smoking, SMOKING_LABELS);
  out.cigarettesPerDay = finite(a.cigarettesPerDay);
  out.smokingYears = finite(a.smokingYears);
  out.yearsSinceQuit = finite(a.yearsSinceQuit);
  out.diabetes = bool(a.diabetes);
  out.diabetesType = pick(a.diabetesType, DIABETES_TYPE_LABELS);
  out.diabetesControlled = bool(a.diabetesControlled);
  out.hba1cPct = finite(a.hba1cPct);
  if (typeof a.hba1cDate === "string") out.hba1cDate = a.hba1cDate;
  out.glucoseEverMeasured = bool(a.glucoseEverMeasured);
  for (const c of SYSTEMIC_CONDITIONS) out.conditions[c] = bool(a.conditions?.[c]);
  out.pregnant = bool(a.pregnant);
  if (typeof a.dueDate === "string") out.dueDate = a.dueDate;
  if (typeof a.otherDiseases === "string") out.otherDiseases = a.otherDiseases;
  for (const c of EXTRA_CONDITIONS) out.extraConditions[c] = bool(a.extraConditions?.[c]);
  out.congenital = normalizeCongenital(a.congenital, (a.extraConditions as Record<string, unknown> | undefined)?.craniosynostosis);
  // One fact in two places: a heart anomaly there is the list's congenital heart defect, with its antibiotic note
  if (out.congenital.anomalies.heart) out.extraConditions.congenitalHeart = true;
  out.allergies = bool(a.allergies);
  for (const c of ALLERGENS) out.allergens[c] = a.allergens?.[c] === true;
  if (typeof a.allergyText === "string") out.allergyText = a.allergyText;
  for (const c of SAFETY_ITEMS) {
    out.safety[c] = bool(a.safety?.[c]);
    const t = a.safetyText?.[c];
    if (typeof t === "string") out.safetyText[c] = t;
  }
  out.handedness = pick(a.handedness, HANDEDNESS_LABELS);
  out.medications = bool(a.medications);
  out.medicationCount = finite(a.medicationCount);
  for (const c of MEDICATION_CLASSES) out.medicationClasses[c] = a.medicationClasses?.[c] === true;
  out.medicationList = normalizeMedicationList(a.medicationList);
  if (typeof a.medicationNames === "string") out.medicationNames = a.medicationNames;
  if (typeof a.medicationNotes === "string") out.medicationNotes = a.medicationNotes;
  out.brushingPerDay = finite(a.brushingPerDay);
  out.fluorideToothpaste = pick(a.fluorideToothpaste, FLUORIDE_LABELS);
  out.mouthwash = pick(a.mouthwash, FREQUENCY_LABELS);
  out.interdentalBrush = pick(a.interdentalBrush, FREQUENCY_LABELS);
  out.floss = pick(a.floss, FREQUENCY_LABELS);
  out.dentistVisitsPerYear = finite(a.dentistVisitsPerYear);
  out.dentistOnlyWhenNeeded = a.dentistOnlyWhenNeeded === true;
  out.cleaningsPerYear = finite(a.cleaningsPerYear);
  out.periodontistBefore = bool(a.periodontistBefore);
  out.gpVisitsPerYear = finite(a.gpVisitsPerYear);
  out.complaintYears = finite(a.complaintYears);
  // Follow-up items only stand with the answer that asks them (the tab hides the rest)
  if (out.smoking !== "current" && out.smoking !== "former") {
    out.cigarettesPerDay = null;
    out.smokingYears = null;
  }
  if (out.smoking !== "former") out.yearsSinceQuit = null;
  if (out.diabetes !== true) {
    out.diabetesType = null;
    out.diabetesControlled = null;
    out.hba1cPct = null;
    out.hba1cDate = "";
  } else {
    out.glucoseEverMeasured = null;
  }
  if (out.pregnant !== true) out.dueDate = "";
  if (out.allergies !== true) {
    for (const c of ALLERGENS) out.allergens[c] = false;
    out.allergyText = "";
  }
  for (const c of SAFETY_ITEMS) if (out.safety[c] !== true || !SAFETY_PROMPTS[c]) out.safetyText[c] = "";
  if (out.medications !== true) {
    out.medicationCount = null;
    for (const c of MEDICATION_CLASSES) out.medicationClasses[c] = false;
    out.medicationList = [];
    out.medicationNames = "";
  }
  if (out.dentistOnlyWhenNeeded) out.dentistVisitsPerYear = null;
  return out;
}

/** True when anything at all was entered. */
export function hasAnamnesis(a: AnamnesisData): boolean {
  const d = makeDefaultAnamnesis();
  return (Object.keys(d) as AnamnesisField[]).some((k) => JSON.stringify(a[k]) !== JSON.stringify(d[k]));
}

// ── Derived values ────────────────────────────────────────────────

/** BMI in kg/m² to one decimal; null without both measures. */
export function computeBmi(a: AnamnesisData): number | null {
  if (!a.heightCm || !a.weightKg) return null;
  const m = a.heightCm / 100;
  return Math.round((a.weightKg / (m * m)) * 10) / 10;
}

export function bmiBand(bmi: number | null): string {
  if (bmi === null) return "";
  if (bmi < 18.5) return "podhranjenost";
  if (bmi < 25) return "normalna";
  if (bmi < 30) return "čezmerna";
  return "debelost";
}

/**
 * FDI question 3. Never and former smokers answer "no"; a current smoker
 * needs the number of cigarettes per day, else null (left as it was).
 */
export function fdiSmokingFromAnamnesis(a: AnamnesisData): FdiQuestionnaireData["smoking"] {
  if (a.smoking === "never" || a.smoking === "former") return "no";
  if (a.smoking !== "current" || a.cigarettesPerDay === null) return null;
  if (a.cigarettesPerDay < 10) return "lt10";
  if (a.cigarettesPerDay <= 15) return "10to15";
  return "gt15";
}

/**
 * FDI question 4. With diabetes the HbA1c decides when given (< 7 %
 * controlled), else the answer "controlled"; null when neither is known.
 */
export function fdiDiabetesFromAnamnesis(a: AnamnesisData): FdiQuestionnaireData["diabetes"] {
  if (a.diabetes === false) return "no";
  if (a.diabetes !== true) return null;
  if (a.hba1cPct !== null) return a.hba1cPct < 7 ? "well_controlled" : "poorly_controlled";
  if (a.diabetesControlled === null) return null;
  return a.diabetesControlled ? "well_controlled" : "poorly_controlled";
}

/**
 * Marhl's "systemic diseases" flag: 1 with any disease (diabetes included,
 * pregnancy not) or other diseases written in; 0 when every one on the short
 * list is answered no; null otherwise. A "yes" on the longer list (P3) also
 * gives 1; its unanswered items do not hold back the 0, so sessions taken
 * with the short list alone keep their value. Congenital anomalies do not
 * count: a disease that comes with one is ticked on the lists.
 */
export function anySystemicDisease(a: AnamnesisData): boolean | null {
  const answers = [a.diabetes, ...SYSTEMIC_CONDITIONS.map((c) => a.conditions[c])];
  if (answers.includes(true) || a.otherDiseases.trim()) return true;
  if (EXTRA_CONDITIONS.some((c) => a.extraConditions[c] === true)) return true;
  return answers.every((v) => v === false) ? false : null;
}

/**
 * Any heart condition of the questionnaire's first group: true with a "yes",
 * false when all six are answered no, null otherwise.
 */
export function endocarditisGroup(a: AnamnesisData): boolean | null {
  const answers = ENDOCARDITIS_GROUP.map((c) => a.extraConditions[c]);
  if (answers.includes(true)) return true;
  return answers.every((v) => v === false) ? false : null;
}

/** The ticked allergens' labels, in list order. */
export function allergenList(a: AnamnesisData): string[] {
  return a.allergies === true ? ALLERGENS.filter((c) => a.allergens[c]).map((c) => ALLERGEN_LABELS[c]) : [];
}

/** Marhl's medication code: 0 none, 1 one, 2 two or more; null without a count. */
export function medicationBand(a: AnamnesisData): 0 | 1 | 2 | null {
  if (a.medications === false) return 0;
  if (a.medications !== true || a.medicationCount === null) return null;
  return a.medicationCount >= 2 ? 2 : (a.medicationCount as 0 | 1);
}

export function medicationClassCount(a: AnamnesisData): number {
  return MEDICATION_CLASSES.filter((c) => a.medicationClasses[c]).length;
}

/**
 * The epidemiology study's band of visits per year: under 1, 1 (up to but
 * not including 2), 2 or more; "only when in trouble" is its own band.
 */
export function visitBand(perYear: number | null, onlyWhenNeeded = false): VisitBand | null {
  if (onlyWhenNeeded) return "samo ob tezavah";
  if (perYear === null) return null;
  return perYear < 1 ? "< 1x / leto" : perYear < 2 ? "1x / leto" : ">= 2x / leto";
}

/**
 * Interdental brush and floss as one question (as the epidemiology study
 * asks it): yes if either is yes, sometimes if either is sometimes, no only
 * when both are no; null while that is undecided.
 */
export function interdentalAny(a: AnamnesisData): Frequency | null {
  const both = [a.interdentalBrush, a.floss];
  if (both.includes("yes")) return "yes";
  if (both.includes("sometimes")) return "sometimes";
  return both.every((v) => v === "no") ? "no" : null;
}

/** Pass the anamnesis on to FDI questions 3–4 where it gives an answer. */
export function applyAnamnesisToFdi(a: AnamnesisData, fdi: FdiQuestionnaireData): void {
  const smoking = fdiSmokingFromAnamnesis(a);
  if (smoking) fdi.smoking = smoking;
  const diabetes = fdiDiabetesFromAnamnesis(a);
  if (diabetes) fdi.diabetes = diabetes;
}

// ── Workbook columns ──────────────────────────────────────────────

/** Entered items, read back on load. */
export const ANAMNESIS_INPUT_COLUMNS = [
  "anam_height_cm", "anam_height_source", "anam_weight_kg", "anam_weight_source",
  "anam_education_klasius", "anam_occupation_status", "anam_occupation", "anam_marital",
  "anam_smoking", "anam_cig_per_day", "anam_smoking_years", "anam_years_since_quit",
  "anam_diabetes", "anam_diabetes_type", "anam_diabetes_controlled", "anam_hba1c_pct", "anam_hba1c_date",
  "anam_glucose_measured",
  ...SYSTEMIC_CONDITIONS.map((c) => `anam_${c}`), "anam_pregnant", "anam_due_date", "anam_other_diseases",
  ...EXTRA_CONDITIONS.map((c) => `anam_${c}`), ...CONGENITAL_INPUT_COLUMNS,
  "anam_allergies", ...ALLERGENS.map((c) => `anam_allergy_${c}`), "anam_allergy_text",
  ...SAFETY_ITEMS.flatMap((c) => (SAFETY_PROMPTS[c] ? [`anam_${c}`, `anam_${c}_text`] : [`anam_${c}`])),
  "anam_handedness",
  "anam_meds", "anam_meds_count", ...MEDICATION_CLASSES.map((c) => `anam_med_${c}`), "anam_meds_list", "anam_meds_names", "anam_meds_notes",
  "anam_brushing_per_day", "anam_fluoride_paste", "anam_mouthwash", "anam_interdental_brush", "anam_floss",
  "anam_dentist_per_year", "anam_dentist_only_when_needed", "anam_cleanings_per_year", "anam_periodontist_before",
  "anam_gp_per_year", "anam_complaint_years",
];

/** Derived, never read back. */
export const ANAMNESIS_COMPUTED_COLUMNS = [
  "anam_bmi", "anam_bmi_ge25", "anam_bmi_ge30",
  "anam_education_level", "anam_education_marhl", "anam_occupation_marhl", "anam_marital_marhl",
  "anam_fdi_smoking", "anam_fdi_diabetes",
  "anam_systemic_any", "anam_endocarditis_group", "anam_allergens", "anam_meds_band", "anam_meds_class_count",
  "anam_meds_list_text", "anam_meds_atc", "anam_meds_listed_count",
  "anam_mouthwash_marhl", "anam_interdental_brush_marhl", "anam_floss_marhl", "anam_interdental_any_marhl",
  "anam_dentist_band", "anam_gp_band",
  ...CONGENITAL_COMPUTED_COLUMNS,
];

export const ANAMNESIS_COLUMNS = [...ANAMNESIS_INPUT_COLUMNS, ...ANAMNESIS_COMPUTED_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);
const marhlFrequency = (v: Frequency | null) => (v ? FREQUENCY_MARHL[v] : null);

export function anamnesisRow(s: ExaminationSession): (number | string | null)[] {
  const a = normalizeAnamnesis(s.anamnesis);
  const bmi = computeBmi(a);
  const meds = filledMedications(a.medicationList);
  const v: Record<string, number | string | null> = {
    anam_height_cm: a.heightCm, anam_height_source: a.heightSource || "",
    anam_weight_kg: a.weightKg, anam_weight_source: a.weightSource || "",
    anam_education_klasius: a.education || "", anam_occupation_status: a.occupationStatus || "",
    anam_occupation: a.occupation, anam_marital: a.maritalStatus || "",
    anam_smoking: a.smoking || "", anam_cig_per_day: a.cigarettesPerDay,
    anam_smoking_years: a.smokingYears, anam_years_since_quit: a.yearsSinceQuit,
    anam_diabetes: flag(a.diabetes), anam_diabetes_type: a.diabetesType || "",
    anam_diabetes_controlled: flag(a.diabetesControlled), anam_hba1c_pct: a.hba1cPct, anam_hba1c_date: a.hba1cDate,
    anam_glucose_measured: flag(a.glucoseEverMeasured),
    anam_pregnant: flag(a.pregnant), anam_due_date: a.dueDate, anam_other_diseases: a.otherDiseases,
    anam_allergies: flag(a.allergies), anam_allergy_text: a.allergyText,
    anam_allergens: allergenList(a).join(", "),
    anam_handedness: a.handedness || "",
    anam_endocarditis_group: flag(endocarditisGroup(a)),
    anam_meds: flag(a.medications), anam_meds_count: a.medicationCount,
    anam_meds_names: a.medicationNames, anam_meds_notes: a.medicationNotes,
    // The list as JSON (read back), as text, and its ATC codes for analysis
    anam_meds_list: meds.length ? JSON.stringify(meds) : "",
    anam_meds_list_text: meds.map((e) => medicationLine(e) + (e.atc ? ` [${e.atc}]` : "")).join("; "),
    anam_meds_atc: meds.map((e) => e.atc).filter(Boolean).join(", "),
    anam_meds_listed_count: a.medications === true ? meds.length : null,
    anam_bmi: bmi, anam_bmi_ge25: bmi === null ? null : flag(bmi >= 25), anam_bmi_ge30: bmi === null ? null : flag(bmi >= 30),
    anam_education_level: klasiusLevel(a.education) || "", anam_education_marhl: marhlEducation(a.education),
    anam_occupation_marhl: a.occupationStatus ? OCCUPATION_MARHL[a.occupationStatus] : null,
    anam_marital_marhl: a.maritalStatus ? MARITAL_MARHL[a.maritalStatus] : null,
    anam_fdi_smoking: fdiSmokingFromAnamnesis(a) || "", anam_fdi_diabetes: fdiDiabetesFromAnamnesis(a) || "",
    anam_systemic_any: flag(anySystemicDisease(a)), anam_meds_band: medicationBand(a),
    anam_meds_class_count: a.medications === true ? medicationClassCount(a) : null,
    anam_brushing_per_day: a.brushingPerDay, anam_fluoride_paste: a.fluorideToothpaste || "",
    anam_mouthwash: a.mouthwash || "", anam_interdental_brush: a.interdentalBrush || "", anam_floss: a.floss || "",
    anam_dentist_per_year: a.dentistVisitsPerYear, anam_dentist_only_when_needed: a.dentistOnlyWhenNeeded ? 1 : null,
    anam_cleanings_per_year: a.cleaningsPerYear, anam_periodontist_before: flag(a.periodontistBefore),
    anam_gp_per_year: a.gpVisitsPerYear, anam_complaint_years: a.complaintYears,
    anam_mouthwash_marhl: marhlFrequency(a.mouthwash), anam_interdental_brush_marhl: marhlFrequency(a.interdentalBrush),
    anam_floss_marhl: marhlFrequency(a.floss), anam_interdental_any_marhl: marhlFrequency(interdentalAny(a)),
    anam_dentist_band: visitBand(a.dentistVisitsPerYear, a.dentistOnlyWhenNeeded) || "",
    anam_gp_band: visitBand(a.gpVisitsPerYear) || "",
    ...congenitalCells(a.congenital),
  };
  for (const c of SYSTEMIC_CONDITIONS) v[`anam_${c}`] = flag(a.conditions[c]);
  for (const c of EXTRA_CONDITIONS) v[`anam_${c}`] = flag(a.extraConditions[c]);
  // Allergen boxes: 1/0 once allergies are answered yes, empty otherwise
  for (const c of ALLERGENS) v[`anam_allergy_${c}`] = a.allergies === true ? flag(a.allergens[c]) : null;
  for (const c of SAFETY_ITEMS) {
    v[`anam_${c}`] = flag(a.safety[c]);
    if (SAFETY_PROMPTS[c]) v[`anam_${c}_text`] = a.safetyText[c];
  }
  // Class boxes: 1/0 once medication is answered yes, empty otherwise
  for (const c of MEDICATION_CLASSES) v[`anam_med_${c}`] = a.medications === true ? flag(a.medicationClasses[c]) : null;
  return ANAMNESIS_COLUMNS.map((c) => v[c]);
}

/** The JSON of the anam_meds_list cell; anything unreadable gives an empty list. */
function parseMedicationList(text: string): MedicationEntry[] {
  if (!text.trim()) return [];
  try {
    return normalizeMedicationList(JSON.parse(text));
  } catch {
    return [];
  }
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function anamnesisFromRow(str: (name: string) => string, num: (name: string) => number | null): AnamnesisData {
  const flagOf = (name: string) => {
    const v = num(name);
    return v === 1 ? true : v === 0 ? false : null;
  };
  return normalizeAnamnesis({
    heightCm: num("anam_height_cm"),
    heightSource: str("anam_height_source") as MeasureSource,
    weightKg: num("anam_weight_kg"),
    weightSource: str("anam_weight_source") as MeasureSource,
    education: str("anam_education_klasius"),
    occupationStatus: str("anam_occupation_status") as OccupationStatus,
    occupation: str("anam_occupation"),
    maritalStatus: str("anam_marital") as MaritalStatus,
    smoking: str("anam_smoking") as SmokingStatus,
    cigarettesPerDay: num("anam_cig_per_day"),
    smokingYears: num("anam_smoking_years"),
    yearsSinceQuit: num("anam_years_since_quit"),
    diabetes: flagOf("anam_diabetes"),
    diabetesType: str("anam_diabetes_type") as DiabetesType,
    diabetesControlled: flagOf("anam_diabetes_controlled"),
    hba1cPct: num("anam_hba1c_pct"),
    hba1cDate: str("anam_hba1c_date"),
    glucoseEverMeasured: flagOf("anam_glucose_measured"),
    conditions: Object.fromEntries(SYSTEMIC_CONDITIONS.map((c) => [c, flagOf(`anam_${c}`)])) as Record<SystemicCondition, boolean | null>,
    pregnant: flagOf("anam_pregnant"),
    dueDate: str("anam_due_date"),
    otherDiseases: str("anam_other_diseases"),
    extraConditions: Object.fromEntries(EXTRA_CONDITIONS.map((c) => [c, flagOf(`anam_${c}`)])) as Record<ExtraCondition, boolean | null>,
    congenital: congenitalFromRow(str, num),
    allergies: flagOf("anam_allergies"),
    allergens: Object.fromEntries(ALLERGENS.map((c) => [c, num(`anam_allergy_${c}`) === 1])) as Record<Allergen, boolean>,
    allergyText: str("anam_allergy_text"),
    safety: Object.fromEntries(SAFETY_ITEMS.map((c) => [c, flagOf(`anam_${c}`)])) as Record<SafetyItem, boolean | null>,
    safetyText: Object.fromEntries(SAFETY_ITEMS.map((c) => [c, SAFETY_PROMPTS[c] ? str(`anam_${c}_text`) : ""])) as Record<SafetyItem, string>,
    handedness: str("anam_handedness") as Handedness,
    medications: flagOf("anam_meds"),
    medicationCount: num("anam_meds_count"),
    medicationClasses: Object.fromEntries(MEDICATION_CLASSES.map((c) => [c, num(`anam_med_${c}`) === 1])) as Record<MedicationClass, boolean>,
    medicationList: parseMedicationList(str("anam_meds_list")),
    medicationNames: str("anam_meds_names"),
    medicationNotes: str("anam_meds_notes"),
    brushingPerDay: num("anam_brushing_per_day"),
    fluorideToothpaste: str("anam_fluoride_paste") as FluorideAnswer,
    mouthwash: str("anam_mouthwash") as Frequency,
    interdentalBrush: str("anam_interdental_brush") as Frequency,
    floss: str("anam_floss") as Frequency,
    dentistVisitsPerYear: num("anam_dentist_per_year"),
    dentistOnlyWhenNeeded: num("anam_dentist_only_when_needed") === 1,
    cleaningsPerYear: num("anam_cleanings_per_year"),
    periodontistBefore: flagOf("anam_periodontist_before"),
    gpVisitsPerYear: num("anam_gp_per_year"),
    complaintYears: num("anam_complaint_years"),
  });
}
