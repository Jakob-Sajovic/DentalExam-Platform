/**
 * Dental history ("Stomatološka anamneza", plan P3): what the tab holds beside
 * the oral hygiene items, which stay in AnamnesisData.
 *
 * - Chief complaint and present illness (free text, as in the teaching
 *   protocols).
 * - Pain history, the block shared by the endodontic and restorative
 *   protocols: status, frequency, intensity 0–10, quality, localisation,
 *   character, duration, triggers, relief.
 * - Previous dental treatment, yes / no + which, and trauma to the teeth, jaws
 *   or head. "Treated by a periodontist" is the same answer as
 *   AnamnesisData.periodontistBefore and stays there; only its text is here.
 * - Diet: main meals, sweet snacks and sweet or acidic drinks per day.
 * - Habits: bruxism by night / by day (the yes / no itself is the findings
 *   flag), nail biting, other; childhood habits with "until age" (UKCL
 *   orthodontic history forms OB 4900 / OB 4912).
 * - Family history grid (mother, father, sisters, brothers) and development
 *   items from the same forms; childhood diseases from the MF student form.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession } from "./types";

// ── Pain ──────────────────────────────────────────────────────────

export type PainStatus = "asymptomatic" | "symptomatic";
export const PAIN_STATUS_LABELS: Record<PainStatus, string> = { asymptomatic: "Asimptomatski", symptomatic: "Simptomatski" };

export type PainFrequency = "none" | "occasional" | "constant";
export const PAIN_FREQUENCY_LABELS: Record<PainFrequency, string> = { none: "Ne", occasional: "Občasna", constant: "Stalna" };

export type PainQuality = "sharp" | "dull" | "undetermined";
export const PAIN_QUALITY_LABELS: Record<PainQuality, string> = { sharp: "Ostra", dull: "Topa", undetermined: "Nedoločena" };

export type PainLocalisation = "localised" | "diffuse" | "undetermined";
export const PAIN_LOCALISATION_LABELS: Record<PainLocalisation, string> = { localised: "Lokalizirana", diffuse: "Difuzna", undetermined: "Nedoločena" };

export type PainCharacter = "spontaneous" | "provoked" | "pulsating" | "radiating";
export const PAIN_CHARACTER_LABELS: Record<PainCharacter, string> = {
  spontaneous: "Spontana", provoked: "Izzvana", pulsating: "Pulzirajoča", radiating: "Sevajoča",
};
export const PAIN_CHARACTERS = Object.keys(PAIN_CHARACTER_LABELS) as PainCharacter[];

export type PainTrigger = "hot" | "cold" | "bite" | "sweetSour" | "brushing";
export const PAIN_TRIGGER_LABELS: Record<PainTrigger, string> = {
  hot: "Vroče", cold: "Hladno", bite: "Ugriz", sweetSour: "Sladko / kislo", brushing: "Ščetkanje",
};
export const PAIN_TRIGGERS = Object.keys(PAIN_TRIGGER_LABELS) as PainTrigger[];

export type PainRelief = "cold" | "headPosition" | "dayNight" | "activity";
export const PAIN_RELIEF_LABELS: Record<PainRelief, string> = {
  cold: "Hladno", headPosition: "Položaj glave", dayNight: "Dan / noč", activity: "Aktivnost",
};
export const PAIN_RELIEFS = Object.keys(PAIN_RELIEF_LABELS) as PainRelief[];

export type DurationUnit = "days" | "weeks" | "months";
export const DURATION_UNIT_LABELS: Record<DurationUnit, string> = { days: "dni", weeks: "tednov", months: "mesecev" };
const DURATION_DAYS: Record<DurationUnit, number> = { days: 1, weeks: 7, months: 30 };
/** Forms after a number, for the report: 1, 2, 3–4, 5 and more. */
export const DURATION_UNIT_FORMS: Record<DurationUnit, [string, string, string, string]> = {
  days: ["dan", "dneva", "dni", "dni"],
  weeks: ["teden", "tedna", "tedne", "tednov"],
  months: ["mesec", "meseca", "mesece", "mesecev"],
};

/** The Slovenian form of a counted noun: by the last two digits; a fraction takes the form of two. */
export function countForm(n: number, forms: [string, string, string, string]): string {
  if (!Number.isInteger(n)) return forms[1];
  const r = n % 100;
  return r === 1 ? forms[0] : r === 2 ? forms[1] : r === 3 || r === 4 ? forms[2] : forms[3];
}

export interface PainHistory {
  status: PainStatus | null;
  frequency: PainFrequency | null;
  /** 0–10, whole numbers */
  intensity: number | null;
  quality: PainQuality | null;
  localisation: PainLocalisation | null;
  character: Record<PainCharacter, boolean>;
  duration: number | null;
  durationUnit: DurationUnit | null;
  triggers: Record<PainTrigger, boolean>;
  relief: Record<PainRelief, boolean>;
  /** Tooth or region, as the patient shows it */
  site: string;
  notes: string;
}

// ── Previous treatment ────────────────────────────────────────────

export type PreviousTreatment =
  | "anaesthesia" | "extractions" | "oralSurgery" | "endodontic" | "fixedProsthetics"
  | "removableProsthetics" | "splint" | "orthodontic";
export const PREVIOUS_TREATMENT_LABELS: Record<PreviousTreatment, string> = {
  anaesthesia: "Lokalna anestezija",
  extractions: "Ekstrakcije zob",
  oralSurgery: "Oralnokirurški posegi (apikotomija, drugo)",
  endodontic: "Endodontsko zdravljenje",
  fixedProsthetics: "Fiksna protetika",
  removableProsthetics: "Snemna protetika",
  splint: "Opornica",
  orthodontic: "Ortodontsko zdravljenje",
};
export const PREVIOUS_TREATMENTS = Object.keys(PREVIOUS_TREATMENT_LABELS) as PreviousTreatment[];
/** The row bound to AnamnesisData.periodontistBefore; shown after oral surgery. */
export const PERIODONTAL_ROW_LABEL = "Zdravljenje pri parodontologu";

export type OrthoAppliance = "removable" | "fixed" | "both";
export const ORTHO_APPLIANCE_LABELS: Record<OrthoAppliance, string> = { removable: "Snemni", fixed: "Nesnemni", both: "Snemni in nesnemni" };

/** A yes / no answer with what follows a "yes". */
export interface Answer {
  had: boolean | null;
  text: string;
}

/** A yes / no event with the age it happened at (years). */
export interface AgedEvent {
  had: boolean | null;
  ageYears: number | null;
}

// ── Habits ────────────────────────────────────────────────────────

export type ChildHabit = "breastfeeding" | "bottle" | "pacifier" | "thumbSucking";
export const CHILD_HABIT_LABELS: Record<ChildHabit, string> = {
  breastfeeding: "Dojenje",
  bottle: "Hranjenje po steklenički",
  pacifier: "Sesanje dude",
  thumbSucking: "Sesanje prsta",
};
export const CHILD_HABITS = Object.keys(CHILD_HABIT_LABELS) as ChildHabit[];

export type AgeUnit = "months" | "years";
export const AGE_UNIT_LABELS: Record<AgeUnit, string> = { months: "mesecev", years: "let" };
/** The unit a habit's "until age" starts with: feeding in months, sucking habits in years. */
export const CHILD_HABIT_UNIT: Record<ChildHabit, AgeUnit> = { breastfeeding: "months", bottle: "months", pacifier: "years", thumbSucking: "years" };

export interface ChildHabitAnswer {
  had: boolean | null;
  /** "Until age", in `unit`; empty when unknown or still going on */
  until: number | null;
  unit: AgeUnit;
  ongoing: boolean;
}

// ── Family history ────────────────────────────────────────────────

export type FamilyItem = "congenital" | "malposition" | "toothNumber" | "orthoAppliance" | "periodontal";
export const FAMILY_ITEM_LABELS: Record<FamilyItem, string> = {
  congenital: "Prirojene nepravilnosti (shize, sindromi)",
  malposition: "Nepravilno raščeni zobje",
  toothNumber: "Neizraščeni, nadštevilni, manjkajoči zobje",
  orthoAppliance: "Imeli ortodontski aparat",
  periodontal: "Parodontalna bolezen ali zgodnja izguba zob",
};
export const FAMILY_ITEMS = Object.keys(FAMILY_ITEM_LABELS) as FamilyItem[];

export type Relative = "mother" | "father" | "sisters" | "brothers";
export const RELATIVE_LABELS: Record<Relative, string> = { mother: "Mati", father: "Oče", sisters: "Sestre", brothers: "Bratje" };
export const RELATIVES = Object.keys(RELATIVE_LABELS) as Relative[];

// ── Development ───────────────────────────────────────────────────

export type ChildDisease = "measles" | "rubella" | "mumps" | "chickenpox";
export const CHILD_DISEASE_LABELS: Record<ChildDisease, string> = {
  measles: "Ošpice", rubella: "Rdečke", mumps: "Mumps", chickenpox: "Norice",
};
export const CHILD_DISEASES = Object.keys(CHILD_DISEASE_LABELS) as ChildDisease[];

// ── Data ──────────────────────────────────────────────────────────

export interface DentalHistoryData {
  chiefComplaint: string;
  presentIllness: string;
  pain: PainHistory;
  previous: Record<PreviousTreatment, Answer>;
  /** With previous.orthodontic answered yes */
  orthoAppliance: OrthoAppliance | null;
  /** Text beside AnamnesisData.periodontistBefore */
  periodontalText: string;
  /** Trauma to the teeth, jaws or head; the text says when and where */
  trauma: Answer & { ageYears: number | null };
  mealsPerDay: number | null;
  /** Sweet snacks between meals, per day */
  sugarSnacksPerDay: number | null;
  /** Sweet or acidic drinks, per day */
  sweetDrinksPerDay: number | null;
  dietNotes: string;
  /** Night and day bruxism; the yes / no is FindingsData.flags.bruxism */
  bruxismNight: boolean;
  bruxismDay: boolean;
  nailBiting: boolean | null;
  otherHabits: string;
  childHabits: Record<ChildHabit, ChildHabitAnswer>;
  /** null = not answered */
  family: Record<FamilyItem, Record<Relative, boolean | null>>;
  sistersCount: number | null;
  brothersCount: number | null;
  childrenInFamily: number | null;
  familyNotes: string;
  /** Age at the eruption of the first primary tooth, months */
  firstPrimaryToothMonths: number | null;
  /** Age at the eruption of the first permanent incisor, years */
  firstPermanentIncisorYears: number | null;
  /** Number of colds in the preschool period, as the form asks it */
  coldsPreschool: number | null;
  coldsLastYear: number | null;
  adenoidectomy: AgedEvent;
  tonsillectomy: AgedEvent;
  childDiseases: Record<ChildDisease, boolean>;
  childDiseasesUnknown: boolean;
  childDiseasesOther: string;
  /** School and free-time activities (MF form) */
  schoolHobbies: string;
}

export type DentalHistoryField = keyof DentalHistoryData;

/**
 * Who gives each item (Q-A3), for a later patient-filled mode: all of it is
 * the patient's account except the present illness, which the clinician writes.
 */
export const DENTAL_HISTORY_SOURCE: Record<DentalHistoryField, "patient" | "clinician"> = {
  chiefComplaint: "patient", presentIllness: "clinician", pain: "patient",
  previous: "patient", orthoAppliance: "patient", periodontalText: "patient", trauma: "patient",
  mealsPerDay: "patient", sugarSnacksPerDay: "patient", sweetDrinksPerDay: "patient", dietNotes: "patient",
  bruxismNight: "patient", bruxismDay: "patient", nailBiting: "patient", otherHabits: "patient", childHabits: "patient",
  family: "patient", sistersCount: "patient", brothersCount: "patient", childrenInFamily: "patient", familyNotes: "patient",
  firstPrimaryToothMonths: "patient", firstPermanentIncisorYears: "patient", coldsPreschool: "patient", coldsLastYear: "patient",
  adenoidectomy: "patient", tonsillectomy: "patient",
  childDiseases: "patient", childDiseasesUnknown: "patient", childDiseasesOther: "patient", schoolHobbies: "patient",
};

const record = <K extends string, V>(keys: readonly K[], make: () => V): Record<K, V> =>
  Object.fromEntries(keys.map((k) => [k, make()])) as Record<K, V>;

export function makeDefaultPain(): PainHistory {
  return {
    status: null, frequency: null, intensity: null, quality: null, localisation: null,
    character: record(PAIN_CHARACTERS, () => false),
    duration: null, durationUnit: null,
    triggers: record(PAIN_TRIGGERS, () => false),
    relief: record(PAIN_RELIEFS, () => false),
    site: "", notes: "",
  };
}

export function makeDefaultDentalHistory(): DentalHistoryData {
  return {
    chiefComplaint: "", presentIllness: "",
    pain: makeDefaultPain(),
    previous: record(PREVIOUS_TREATMENTS, () => ({ had: null, text: "" })),
    orthoAppliance: null, periodontalText: "",
    trauma: { had: null, text: "", ageYears: null },
    mealsPerDay: null, sugarSnacksPerDay: null, sweetDrinksPerDay: null, dietNotes: "",
    bruxismNight: false, bruxismDay: false, nailBiting: null, otherHabits: "",
    childHabits: Object.fromEntries(
      CHILD_HABITS.map((h) => [h, { had: null, until: null, unit: CHILD_HABIT_UNIT[h], ongoing: false }])
    ) as Record<ChildHabit, ChildHabitAnswer>,
    family: record(FAMILY_ITEMS, () => record(RELATIVES, () => null as boolean | null)),
    sistersCount: null, brothersCount: null, childrenInFamily: null, familyNotes: "",
    firstPrimaryToothMonths: null, firstPermanentIncisorYears: null, coldsPreschool: null, coldsLastYear: null,
    adenoidectomy: { had: null, ageYears: null }, tonsillectomy: { had: null, ageYears: null },
    childDiseases: record(CHILD_DISEASES, () => false),
    childDiseasesUnknown: false, childDiseasesOther: "", schoolHobbies: "",
  };
}

const finite = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const whole = (v: unknown): number | null => {
  const n = finite(v);
  return n === null ? null : Math.round(n);
};
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const pick = <T extends string>(v: unknown, labels: Record<T, string>): T | null =>
  typeof v === "string" && v in labels ? (v as T) : null;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** True while the pain answer asks for its details (occasional or constant pain). */
export function painHasDetails(p: PainHistory): boolean {
  return p.frequency === "occasional" || p.frequency === "constant";
}

function normalizePain(v: unknown): PainHistory {
  const x = obj(v);
  const out = makeDefaultPain();
  out.status = pick(x.status, PAIN_STATUS_LABELS);
  out.frequency = pick(x.frequency, PAIN_FREQUENCY_LABELS);
  if (!painHasDetails(out)) return out;
  const i = whole(x.intensity);
  out.intensity = i === null ? null : Math.min(10, i);
  out.quality = pick(x.quality, PAIN_QUALITY_LABELS);
  out.localisation = pick(x.localisation, PAIN_LOCALISATION_LABELS);
  for (const c of PAIN_CHARACTERS) out.character[c] = obj(x.character)[c] === true;
  out.duration = finite(x.duration);
  out.durationUnit = pick(x.durationUnit, DURATION_UNIT_LABELS);
  for (const c of PAIN_TRIGGERS) out.triggers[c] = obj(x.triggers)[c] === true;
  for (const c of PAIN_RELIEFS) out.relief[c] = obj(x.relief)[c] === true;
  out.site = text(x.site);
  out.notes = text(x.notes);
  return out;
}

/** The text of a yes / no answer stands only with "yes". */
function normalizeAnswer(v: unknown): Answer {
  const x = obj(v);
  const had = bool(x.had);
  return { had, text: had === true ? text(x.text) : "" };
}

function normalizeAged(v: unknown): AgedEvent {
  const x = obj(v);
  const had = bool(x.had);
  return { had, ageYears: had === true ? finite(x.ageYears) : null };
}

export function normalizeDentalHistory(d: unknown): DentalHistoryData {
  const out = makeDefaultDentalHistory();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  out.chiefComplaint = text(x.chiefComplaint);
  out.presentIllness = text(x.presentIllness);
  out.pain = normalizePain(x.pain);
  for (const t of PREVIOUS_TREATMENTS) out.previous[t] = normalizeAnswer(obj(x.previous)[t]);
  out.orthoAppliance = out.previous.orthodontic.had === true ? pick(x.orthoAppliance, ORTHO_APPLIANCE_LABELS) : null;
  out.periodontalText = text(x.periodontalText);
  out.trauma = { ...normalizeAnswer(x.trauma), ageYears: normalizeAged(x.trauma).ageYears };
  out.mealsPerDay = finite(x.mealsPerDay);
  out.sugarSnacksPerDay = finite(x.sugarSnacksPerDay);
  out.sweetDrinksPerDay = finite(x.sweetDrinksPerDay);
  out.dietNotes = text(x.dietNotes);
  out.bruxismNight = x.bruxismNight === true;
  out.bruxismDay = x.bruxismDay === true;
  out.nailBiting = bool(x.nailBiting);
  out.otherHabits = text(x.otherHabits);
  for (const h of CHILD_HABITS) {
    const c = obj(obj(x.childHabits)[h]);
    const had = bool(c.had);
    const ongoing = had === true && c.ongoing === true;
    out.childHabits[h] = {
      had,
      // "until age" has no meaning while the habit goes on
      until: had === true && !ongoing ? finite(c.until) : null,
      unit: pick(c.unit, AGE_UNIT_LABELS) || CHILD_HABIT_UNIT[h],
      ongoing,
    };
  }
  for (const f of FAMILY_ITEMS) for (const r of RELATIVES) out.family[f][r] = bool(obj(obj(x.family)[f])[r]);
  out.sistersCount = whole(x.sistersCount);
  out.brothersCount = whole(x.brothersCount);
  out.childrenInFamily = whole(x.childrenInFamily);
  out.familyNotes = text(x.familyNotes);
  out.firstPrimaryToothMonths = finite(x.firstPrimaryToothMonths);
  out.firstPermanentIncisorYears = finite(x.firstPermanentIncisorYears);
  out.coldsPreschool = whole(x.coldsPreschool);
  out.coldsLastYear = whole(x.coldsLastYear);
  out.adenoidectomy = normalizeAged(x.adenoidectomy);
  out.tonsillectomy = normalizeAged(x.tonsillectomy);
  out.childDiseasesUnknown = x.childDiseasesUnknown === true;
  // "Does not know" stands alone
  if (!out.childDiseasesUnknown) for (const c of CHILD_DISEASES) out.childDiseases[c] = obj(x.childDiseases)[c] === true;
  out.childDiseasesOther = out.childDiseasesUnknown ? "" : text(x.childDiseasesOther);
  out.schoolHobbies = text(x.schoolHobbies);
  return out;
}

/** True when anything at all was entered. */
export function hasDentalHistory(d: DentalHistoryData): boolean {
  return JSON.stringify(normalizeDentalHistory(d)) !== JSON.stringify(makeDefaultDentalHistory());
}

// ── Derived values ────────────────────────────────────────────────

/** Pain duration in days (a week 7, a month 30); null without both the number and the unit. */
export function painDurationDays(p: PainHistory): number | null {
  return p.duration === null || !p.durationUnit ? null : p.duration * DURATION_DAYS[p.durationUnit];
}

/** "Until age" of a childhood habit in months; null when not given. */
export function habitUntilMonths(h: ChildHabitAnswer): number | null {
  return h.until === null ? null : h.unit === "years" ? h.until * 12 : h.until;
}

/** Sweet snacks and drinks together, per day; null when neither is given. */
export function sugarIntakesPerDay(d: DentalHistoryData): number | null {
  if (d.sugarSnacksPerDay === null && d.sweetDrinksPerDay === null) return null;
  return (d.sugarSnacksPerDay ?? 0) + (d.sweetDrinksPerDay ?? 0);
}

/** The relatives answered "yes" (or "no") for one family item, in column order. */
export function familyRelatives(d: DentalHistoryData, item: FamilyItem, answer: boolean): Relative[] {
  return RELATIVES.filter((r) => d.family[item][r] === answer);
}

/** True when any cell of the family grid says "yes"; false when all are "no"; null otherwise. */
export function familyAny(d: DentalHistoryData): boolean | null {
  const cells = FAMILY_ITEMS.flatMap((f) => RELATIVES.map((r) => d.family[f][r]));
  if (cells.includes(true)) return true;
  return cells.every((v) => v === false) ? false : null;
}

const ticked = <K extends string>(keys: readonly K[], r: Record<K, boolean>): K[] => keys.filter((k) => r[k]);

// ── Workbook columns ──────────────────────────────────────────────

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Entered items, read back on load. */
export const DENTAL_HISTORY_INPUT_COLUMNS = [
  "dh_chief_complaint", "dh_present_illness",
  "dh_pain_status", "dh_pain_frequency", "dh_pain_intensity", "dh_pain_quality", "dh_pain_localisation",
  "dh_pain_character", "dh_pain_duration", "dh_pain_duration_unit", "dh_pain_triggers", "dh_pain_relief",
  "dh_pain_site", "dh_pain_notes",
  ...PREVIOUS_TREATMENTS.flatMap((t) => [`dh_prev_${snake(t)}`, `dh_prev_${snake(t)}_text`]),
  "dh_ortho_appliance", "dh_prev_periodontal_text",
  "dh_trauma", "dh_trauma_age", "dh_trauma_text",
  "dh_meals_per_day", "dh_sugar_snacks_per_day", "dh_sweet_drinks_per_day", "dh_diet_notes",
  "dh_bruxism_night", "dh_bruxism_day", "dh_nail_biting", "dh_other_habits",
  ...CHILD_HABITS.flatMap((h) => [`dh_${snake(h)}`, `dh_${snake(h)}_until`, `dh_${snake(h)}_unit`, `dh_${snake(h)}_ongoing`]),
  ...FAMILY_ITEMS.flatMap((f) => [`dh_fam_${snake(f)}_yes`, `dh_fam_${snake(f)}_no`]),
  "dh_sisters", "dh_brothers", "dh_children_in_family", "dh_family_notes",
  "dh_first_primary_tooth_months", "dh_first_permanent_incisor_years", "dh_colds_preschool", "dh_colds_last_year",
  "dh_adenoidectomy", "dh_adenoidectomy_age", "dh_tonsillectomy", "dh_tonsillectomy_age",
  "dh_child_diseases", "dh_child_diseases_unknown", "dh_child_diseases_other", "dh_school_hobbies",
];

/** Derived, never read back. */
export const DENTAL_HISTORY_COMPUTED_COLUMNS = [
  "dh_pain_duration_days", "dh_sugar_intakes_per_day",
  ...CHILD_HABITS.map((h) => `dh_${snake(h)}_until_months`),
  "dh_family_any",
];

export const DENTAL_HISTORY_COLUMNS = [...DENTAL_HISTORY_INPUT_COLUMNS, ...DENTAL_HISTORY_COMPUTED_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);
/** Several choices in one cell, by their English keys ("hot, cold"). */
const LIST_SEP = ", ";

export function dentalHistoryRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeDentalHistory(s.dentalHistory);
  const p = d.pain;
  const details = painHasDetails(p);
  const v: Record<string, number | string | null> = {
    dh_chief_complaint: d.chiefComplaint, dh_present_illness: d.presentIllness,
    dh_pain_status: p.status || "", dh_pain_frequency: p.frequency || "", dh_pain_intensity: p.intensity,
    dh_pain_quality: p.quality || "", dh_pain_localisation: p.localisation || "",
    dh_pain_character: ticked(PAIN_CHARACTERS, p.character).join(LIST_SEP),
    dh_pain_duration: p.duration, dh_pain_duration_unit: details && p.duration !== null ? p.durationUnit || "" : "",
    dh_pain_triggers: ticked(PAIN_TRIGGERS, p.triggers).join(LIST_SEP),
    dh_pain_relief: ticked(PAIN_RELIEFS, p.relief).join(LIST_SEP),
    dh_pain_site: p.site, dh_pain_notes: p.notes,
    dh_ortho_appliance: d.orthoAppliance || "", dh_prev_periodontal_text: d.periodontalText,
    dh_trauma: flag(d.trauma.had), dh_trauma_age: d.trauma.ageYears, dh_trauma_text: d.trauma.text,
    dh_meals_per_day: d.mealsPerDay, dh_sugar_snacks_per_day: d.sugarSnacksPerDay,
    dh_sweet_drinks_per_day: d.sweetDrinksPerDay, dh_diet_notes: d.dietNotes,
    dh_bruxism_night: d.bruxismNight ? 1 : null, dh_bruxism_day: d.bruxismDay ? 1 : null,
    dh_nail_biting: flag(d.nailBiting), dh_other_habits: d.otherHabits,
    dh_sisters: d.sistersCount, dh_brothers: d.brothersCount, dh_children_in_family: d.childrenInFamily,
    dh_family_notes: d.familyNotes,
    dh_first_primary_tooth_months: d.firstPrimaryToothMonths, dh_first_permanent_incisor_years: d.firstPermanentIncisorYears,
    dh_colds_preschool: d.coldsPreschool, dh_colds_last_year: d.coldsLastYear,
    dh_adenoidectomy: flag(d.adenoidectomy.had), dh_adenoidectomy_age: d.adenoidectomy.ageYears,
    dh_tonsillectomy: flag(d.tonsillectomy.had), dh_tonsillectomy_age: d.tonsillectomy.ageYears,
    dh_child_diseases: ticked(CHILD_DISEASES, d.childDiseases).join(LIST_SEP),
    dh_child_diseases_unknown: d.childDiseasesUnknown ? 1 : null,
    dh_child_diseases_other: d.childDiseasesOther, dh_school_hobbies: d.schoolHobbies,
    dh_pain_duration_days: painDurationDays(p), dh_sugar_intakes_per_day: sugarIntakesPerDay(d),
    dh_family_any: flag(familyAny(d)),
  };
  for (const t of PREVIOUS_TREATMENTS) {
    v[`dh_prev_${snake(t)}`] = flag(d.previous[t].had);
    v[`dh_prev_${snake(t)}_text`] = d.previous[t].text;
  }
  for (const h of CHILD_HABITS) {
    const c = d.childHabits[h];
    v[`dh_${snake(h)}`] = flag(c.had);
    v[`dh_${snake(h)}_until`] = c.until;
    v[`dh_${snake(h)}_unit`] = c.until === null ? "" : c.unit;
    v[`dh_${snake(h)}_ongoing`] = c.ongoing ? 1 : null;
    v[`dh_${snake(h)}_until_months`] = habitUntilMonths(c);
  }
  for (const f of FAMILY_ITEMS) {
    v[`dh_fam_${snake(f)}_yes`] = familyRelatives(d, f, true).join(LIST_SEP);
    v[`dh_fam_${snake(f)}_no`] = familyRelatives(d, f, false).join(LIST_SEP);
  }
  return DENTAL_HISTORY_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function dentalHistoryFromRow(str: (name: string) => string, num: (name: string) => number | null): DentalHistoryData {
  const flagOf = (name: string) => {
    const v = num(name);
    return v === 1 ? true : v === 0 ? false : null;
  };
  const list = (name: string) => new Set(str(name).split(",").map((t) => t.trim()).filter(Boolean));
  const ticks = <K extends string>(keys: readonly K[], name: string): Record<K, boolean> => {
    const set = list(name);
    return Object.fromEntries(keys.map((k) => [k, set.has(k)])) as Record<K, boolean>;
  };
  const family = {} as Record<FamilyItem, Record<Relative, boolean | null>>;
  for (const f of FAMILY_ITEMS) {
    const yes = list(`dh_fam_${snake(f)}_yes`);
    const no = list(`dh_fam_${snake(f)}_no`);
    family[f] = Object.fromEntries(RELATIVES.map((r) => [r, yes.has(r) ? true : no.has(r) ? false : null])) as Record<Relative, boolean | null>;
  }
  return normalizeDentalHistory({
    chiefComplaint: str("dh_chief_complaint"),
    presentIllness: str("dh_present_illness"),
    pain: {
      status: str("dh_pain_status"), frequency: str("dh_pain_frequency"), intensity: num("dh_pain_intensity"),
      quality: str("dh_pain_quality"), localisation: str("dh_pain_localisation"),
      character: ticks(PAIN_CHARACTERS, "dh_pain_character"),
      duration: num("dh_pain_duration"), durationUnit: str("dh_pain_duration_unit"),
      triggers: ticks(PAIN_TRIGGERS, "dh_pain_triggers"), relief: ticks(PAIN_RELIEFS, "dh_pain_relief"),
      site: str("dh_pain_site"), notes: str("dh_pain_notes"),
    },
    previous: Object.fromEntries(
      PREVIOUS_TREATMENTS.map((t) => [t, { had: flagOf(`dh_prev_${snake(t)}`), text: str(`dh_prev_${snake(t)}_text`) }])
    ),
    orthoAppliance: str("dh_ortho_appliance"),
    periodontalText: str("dh_prev_periodontal_text"),
    trauma: { had: flagOf("dh_trauma"), text: str("dh_trauma_text"), ageYears: num("dh_trauma_age") },
    mealsPerDay: num("dh_meals_per_day"),
    sugarSnacksPerDay: num("dh_sugar_snacks_per_day"),
    sweetDrinksPerDay: num("dh_sweet_drinks_per_day"),
    dietNotes: str("dh_diet_notes"),
    bruxismNight: num("dh_bruxism_night") === 1,
    bruxismDay: num("dh_bruxism_day") === 1,
    nailBiting: flagOf("dh_nail_biting"),
    otherHabits: str("dh_other_habits"),
    childHabits: Object.fromEntries(
      CHILD_HABITS.map((h) => [h, {
        had: flagOf(`dh_${snake(h)}`), until: num(`dh_${snake(h)}_until`),
        unit: str(`dh_${snake(h)}_unit`), ongoing: num(`dh_${snake(h)}_ongoing`) === 1,
      }])
    ),
    family,
    sistersCount: num("dh_sisters"), brothersCount: num("dh_brothers"), childrenInFamily: num("dh_children_in_family"),
    familyNotes: str("dh_family_notes"),
    firstPrimaryToothMonths: num("dh_first_primary_tooth_months"),
    firstPermanentIncisorYears: num("dh_first_permanent_incisor_years"),
    coldsPreschool: num("dh_colds_preschool"), coldsLastYear: num("dh_colds_last_year"),
    adenoidectomy: { had: flagOf("dh_adenoidectomy"), ageYears: num("dh_adenoidectomy_age") },
    tonsillectomy: { had: flagOf("dh_tonsillectomy"), ageYears: num("dh_tonsillectomy_age") },
    childDiseases: ticks(CHILD_DISEASES, "dh_child_diseases"),
    childDiseasesUnknown: num("dh_child_diseases_unknown") === 1,
    childDiseasesOther: str("dh_child_diseases_other"),
    schoolHobbies: str("dh_school_hobbies"),
  });
}
