/**
 * Extraoral examination ("Ekstraoralni pregled", plan P4), beside the jaw
 * movements and trismus, which stay in FindingsData.trismus.
 *
 * - Vital signs: blood pressure, pulse, temperature (general protocol).
 * - Face: shape, asymmetry, profile (first orthodontic exam OB 4924 and the
 *   MF student form); one free text for the rest of the general inspection.
 * - Neck and glands: lymph nodes, thyroid, major salivary glands, extraoral
 *   swelling and fistula (prosthodontic, periodontal and endodontic protocols).
 * - Temporomandibular joint: pain, clicking, crepitus, swelling per side, or
 *   "no findings"; opening path with its side; masticatory muscles.
 * - Orofacial functions (OB 4924): lip closure, breathing, swallowing,
 *   chewing, speech by sound group, habits, forced bite.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession } from "./types";

export type Side = "right" | "left";
export const SIDE_LABELS: Record<Side, string> = { right: "desno", left: "levo" };
export const SIDES: Side[] = ["right", "left"];

// ── Face ──────────────────────────────────────────────────────────

export type FaceShape = "harmonious" | "short" | "long" | "wide" | "narrow" | "oval" | "triangular" | "angular";
export const FACE_SHAPE_LABELS: Record<FaceShape, string> = {
  harmonious: "Skladen", short: "Kratek", long: "Dolg", wide: "Širok", narrow: "Ozek", oval: "Ovalen", triangular: "Trikoten", angular: "Oglat",
};
export const FACE_SHAPES = Object.keys(FACE_SHAPE_LABELS) as FaceShape[];

export type FaceProfile = "straight" | "convex" | "concave";
export const FACE_PROFILE_LABELS: Record<FaceProfile, string> = { straight: "Raven", convex: "Konveksen", concave: "Konkaven" };

// ── Neck and glands ───────────────────────────────────────────────

export type NodeFinding = "normal" | "enlarged";
export const NODE_LABELS: Record<NodeFinding, string> = { normal: "Normalne", enlarged: "Povečane" };

export type ThyroidFinding = "normal" | "enlarged" | "nodules";
export const THYROID_LABELS: Record<ThyroidFinding, string> = { normal: "Normalna", enlarged: "Povečana", nodules: "Vozlički" };

/** A yes / no answer with what follows a "yes". */
export interface Answer {
  had: boolean | null;
  text: string;
}

// ── Temporomandibular joint ───────────────────────────────────────

export type TmjSign = "pain" | "clicking" | "crepitus" | "swelling";
export const TMJ_SIGN_LABELS: Record<TmjSign, string> = {
  pain: "Bolečina / občutljivost", clicking: "Pokanje", crepitus: "Škrtanje (krepitacije)", swelling: "Zatekanje",
};
export const TMJ_SIGNS = Object.keys(TMJ_SIGN_LABELS) as TmjSign[];

export type OpeningPath = "straight" | "deviation" | "deflection";
export const OPENING_PATH_LABELS: Record<OpeningPath, string> = {
  straight: "Ravna", deviation: "Deviacija (z vrnitvijo v sredino)", deflection: "Defleksija (brez vrnitve)",
};

export type MuscleTone = "normal" | "increased";
export const MUSCLE_TONE_LABELS: Record<MuscleTone, string> = { normal: "Normalen", increased: "Izrazit" };

// ── Orofacial functions ───────────────────────────────────────────

export type Breathing = "nose" | "mouth" | "mixed";
export const BREATHING_LABELS: Record<Breathing, string> = { nose: "Skozi nos", mouth: "Skozi usta", mixed: "Mešano" };

export type Swallowing = "normal" | "abnormal";
export const SWALLOWING_LABELS: Record<Swallowing, string> = { normal: "Pravilno", abnormal: "Nepravilno" };

export type Chewing = "normal" | "difficult";
export const CHEWING_LABELS: Record<Chewing, string> = { normal: "Brez težav", difficult: "Oteženo" };

export type SoundGroup = "szc" | "td" | "fv" | "cs" | "lr" | "mn";
export const SOUND_GROUP_LABELS: Record<SoundGroup, string> = { szc: "s, z, c", td: "t, d", fv: "f, v", cs: "č, š", lr: "l, r", mn: "m, n" };
export const SOUND_GROUPS = Object.keys(SOUND_GROUP_LABELS) as SoundGroup[];

export type OralHabit = "lowerLip" | "finger" | "tongue";
export const ORAL_HABIT_LABELS: Record<OralHabit, string> = {
  lowerLip: "Vrivanje spodnje ustnice", finger: "Sesanje prsta", tongue: "Nepravilna lega jezika",
};
export const ORAL_HABITS = Object.keys(ORAL_HABIT_LABELS) as OralHabit[];

export type ForcedBite = "none" | "left" | "right";
export const FORCED_BITE_LABELS: Record<ForcedBite, string> = { none: "Ne", left: "V levo", right: "V desno" };

// ── Data ──────────────────────────────────────────────────────────

export interface ExtraoralData {
  /** mmHg */
  systolic: number | null;
  diastolic: number | null;
  /** per minute */
  pulse: number | null;
  temperatureC: number | null;
  faceShape: Record<FaceShape, boolean>;
  asymmetry: Answer;
  profile: FaceProfile | null;
  /** Skin, eyes, nose, hair, nails: whatever stands out */
  otherFindings: string;
  lymphNodes: NodeFinding | null;
  lymphNodesText: string;
  thyroid: ThyroidFinding | null;
  salivaryGlands: NodeFinding | null;
  salivaryGlandsText: string;
  /** Extraoral swelling and fistula */
  swelling: Answer;
  fistula: Answer;
  /** Examined, no findings; never together with a sign */
  tmjNormal: boolean;
  tmj: Record<TmjSign, Record<Side, boolean>>;
  tmjText: string;
  openingPath: OpeningPath | null;
  /** The side the mandible moves to, with deviation or deflection */
  openingPathSide: Side | null;
  muscleTone: MuscleTone | null;
  /** Tender on palpation */
  musclesTender: Record<Side, boolean>;
  musclesText: string;
  /** Lips together at rest */
  lipClosure: boolean | null;
  breathing: Breathing | null;
  openMouthPosture: boolean | null;
  swallowing: Swallowing | null;
  chewing: Chewing | null;
  speechDisorder: boolean | null;
  speechSounds: Record<SoundGroup, boolean>;
  oralHabits: Record<OralHabit, boolean>;
  oralHabitsOther: string;
  forcedBite: ForcedBite | null;
}

export type ExtraoralField = keyof ExtraoralData;

const record = <K extends string, V>(keys: readonly K[], make: () => V): Record<K, V> =>
  Object.fromEntries(keys.map((k) => [k, make()])) as Record<K, V>;
const sides = () => record(SIDES, () => false);

export function makeDefaultExtraoral(): ExtraoralData {
  return {
    systolic: null, diastolic: null, pulse: null, temperatureC: null,
    faceShape: record(FACE_SHAPES, () => false),
    asymmetry: { had: null, text: "" }, profile: null, otherFindings: "",
    lymphNodes: null, lymphNodesText: "", thyroid: null, salivaryGlands: null, salivaryGlandsText: "",
    swelling: { had: null, text: "" }, fistula: { had: null, text: "" },
    tmjNormal: false, tmj: record(TMJ_SIGNS, sides), tmjText: "",
    openingPath: null, openingPathSide: null,
    muscleTone: null, musclesTender: sides(), musclesText: "",
    lipClosure: null, breathing: null, openMouthPosture: null, swallowing: null, chewing: null,
    speechDisorder: null, speechSounds: record(SOUND_GROUPS, () => false),
    oralHabits: record(ORAL_HABITS, () => false), oralHabitsOther: "", forcedBite: null,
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
const ticks = <K extends string>(keys: readonly K[], v: unknown): Record<K, boolean> =>
  Object.fromEntries(keys.map((k) => [k, obj(v)[k] === true])) as Record<K, boolean>;

/** The text of a yes / no answer stands only with "yes". */
function normalizeAnswer(v: unknown): Answer {
  const had = bool(obj(v).had);
  return { had, text: had === true ? text(obj(v).text) : "" };
}

export function tmjHasSign(d: ExtraoralData): boolean {
  return TMJ_SIGNS.some((s) => SIDES.some((x) => d.tmj[s][x]));
}

export function normalizeExtraoral(v: unknown): ExtraoralData {
  const out = makeDefaultExtraoral();
  if (!v || typeof v !== "object") return out;
  const x = v as Record<string, unknown>;
  out.systolic = whole(x.systolic);
  out.diastolic = whole(x.diastolic);
  out.pulse = whole(x.pulse);
  const t = finite(x.temperatureC);
  out.temperatureC = t === null ? null : Math.round(t * 10) / 10;
  out.faceShape = ticks(FACE_SHAPES, x.faceShape);
  out.asymmetry = normalizeAnswer(x.asymmetry);
  out.profile = pick(x.profile, FACE_PROFILE_LABELS);
  out.otherFindings = text(x.otherFindings);
  out.lymphNodes = pick(x.lymphNodes, NODE_LABELS);
  out.lymphNodesText = out.lymphNodes === "enlarged" ? text(x.lymphNodesText) : "";
  out.thyroid = pick(x.thyroid, THYROID_LABELS);
  out.salivaryGlands = pick(x.salivaryGlands, NODE_LABELS);
  out.salivaryGlandsText = out.salivaryGlands === "enlarged" ? text(x.salivaryGlandsText) : "";
  out.swelling = normalizeAnswer(x.swelling);
  out.fistula = normalizeAnswer(x.fistula);
  for (const s of TMJ_SIGNS) out.tmj[s] = ticks(SIDES, obj(x.tmj)[s]);
  // A sign outweighs "no findings"
  out.tmjNormal = x.tmjNormal === true && !tmjHasSign(out);
  out.tmjText = text(x.tmjText);
  out.openingPath = pick(x.openingPath, OPENING_PATH_LABELS);
  out.openingPathSide = out.openingPath === "deviation" || out.openingPath === "deflection" ? pick(x.openingPathSide, SIDE_LABELS) : null;
  out.muscleTone = pick(x.muscleTone, MUSCLE_TONE_LABELS);
  out.musclesTender = ticks(SIDES, x.musclesTender);
  out.musclesText = text(x.musclesText);
  out.lipClosure = bool(x.lipClosure);
  out.breathing = pick(x.breathing, BREATHING_LABELS);
  out.openMouthPosture = bool(x.openMouthPosture);
  out.swallowing = pick(x.swallowing, SWALLOWING_LABELS);
  out.chewing = pick(x.chewing, CHEWING_LABELS);
  out.speechDisorder = bool(x.speechDisorder);
  if (out.speechDisorder === true) out.speechSounds = ticks(SOUND_GROUPS, x.speechSounds);
  out.oralHabits = ticks(ORAL_HABITS, x.oralHabits);
  out.oralHabitsOther = text(x.oralHabitsOther);
  out.forcedBite = pick(x.forcedBite, FORCED_BITE_LABELS);
  return out;
}

/** True when anything at all was entered. */
export function hasExtraoral(d: ExtraoralData): boolean {
  return JSON.stringify(normalizeExtraoral(d)) !== JSON.stringify(makeDefaultExtraoral());
}

// ── Derived values ────────────────────────────────────────────────

/**
 * Office blood pressure at or above 140/90 mmHg (either value): true, below
 * on both: false; null without both values. One reading, a prompt to repeat
 * the measurement, not a diagnosis.
 */
export function bpRaised(d: ExtraoralData): boolean | null {
  if (d.systolic === null || d.diastolic === null) return null;
  return d.systolic >= 140 || d.diastolic >= 90;
}

/** Any joint sign: true; "no findings": false; null when the joint was not recorded. */
export function tmjAny(d: ExtraoralData): boolean | null {
  return tmjHasSign(d) ? true : d.tmjNormal ? false : null;
}

const on = <K extends string>(keys: readonly K[], r: Record<K, boolean>): K[] => keys.filter((k) => r[k]);

// ── Workbook columns ──────────────────────────────────────────────

/** Entered items, read back on load. */
export const EXTRAORAL_INPUT_COLUMNS = [
  "eo_bp_systolic", "eo_bp_diastolic", "eo_pulse", "eo_temperature_c",
  "eo_face_shape", "eo_asymmetry", "eo_asymmetry_text", "eo_profile", "eo_other_findings",
  "eo_lymph_nodes", "eo_lymph_nodes_text", "eo_thyroid", "eo_salivary_glands", "eo_salivary_glands_text",
  "eo_swelling", "eo_swelling_text", "eo_fistula", "eo_fistula_text",
  "eo_tmj_normal", ...TMJ_SIGNS.map((s) => `eo_tmj_${s}`), "eo_tmj_text",
  "eo_opening_path", "eo_opening_path_side", "eo_muscle_tone", "eo_muscles_tender", "eo_muscles_text",
  "eo_lip_closure", "eo_breathing", "eo_open_mouth_posture", "eo_swallowing", "eo_chewing",
  "eo_speech_disorder", "eo_speech_sounds", "eo_oral_habits", "eo_oral_habits_other", "eo_forced_bite",
];

/** Derived, never read back. */
export const EXTRAORAL_COMPUTED_COLUMNS = ["eo_bp_ge140_90", "eo_tmj_any"];

export const EXTRAORAL_COLUMNS = [...EXTRAORAL_INPUT_COLUMNS, ...EXTRAORAL_COMPUTED_COLUMNS];

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);
/** Several choices in one cell, by their English keys ("right, left"). */
const LIST_SEP = ", ";

export function extraoralRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeExtraoral(s.extraoral);
  const v: Record<string, number | string | null> = {
    eo_bp_systolic: d.systolic, eo_bp_diastolic: d.diastolic, eo_pulse: d.pulse, eo_temperature_c: d.temperatureC,
    eo_face_shape: on(FACE_SHAPES, d.faceShape).join(LIST_SEP),
    eo_asymmetry: flag(d.asymmetry.had), eo_asymmetry_text: d.asymmetry.text, eo_profile: d.profile || "",
    eo_other_findings: d.otherFindings,
    eo_lymph_nodes: d.lymphNodes || "", eo_lymph_nodes_text: d.lymphNodesText, eo_thyroid: d.thyroid || "",
    eo_salivary_glands: d.salivaryGlands || "", eo_salivary_glands_text: d.salivaryGlandsText,
    eo_swelling: flag(d.swelling.had), eo_swelling_text: d.swelling.text,
    eo_fistula: flag(d.fistula.had), eo_fistula_text: d.fistula.text,
    eo_tmj_normal: d.tmjNormal ? 1 : null, eo_tmj_text: d.tmjText,
    eo_opening_path: d.openingPath || "", eo_opening_path_side: d.openingPathSide || "",
    eo_muscle_tone: d.muscleTone || "", eo_muscles_tender: on(SIDES, d.musclesTender).join(LIST_SEP), eo_muscles_text: d.musclesText,
    eo_lip_closure: flag(d.lipClosure), eo_breathing: d.breathing || "", eo_open_mouth_posture: flag(d.openMouthPosture),
    eo_swallowing: d.swallowing || "", eo_chewing: d.chewing || "",
    eo_speech_disorder: flag(d.speechDisorder), eo_speech_sounds: on(SOUND_GROUPS, d.speechSounds).join(LIST_SEP),
    eo_oral_habits: on(ORAL_HABITS, d.oralHabits).join(LIST_SEP), eo_oral_habits_other: d.oralHabitsOther,
    eo_forced_bite: d.forcedBite || "",
    eo_bp_ge140_90: flag(bpRaised(d)), eo_tmj_any: flag(tmjAny(d)),
  };
  for (const sign of TMJ_SIGNS) v[`eo_tmj_${sign}`] = on(SIDES, d.tmj[sign]).join(LIST_SEP);
  return EXTRAORAL_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function extraoralFromRow(str: (name: string) => string, num: (name: string) => number | null): ExtraoralData {
  const flagOf = (name: string) => {
    const v = num(name);
    return v === 1 ? true : v === 0 ? false : null;
  };
  const list = <K extends string>(keys: readonly K[], name: string): Record<K, boolean> => {
    const set = new Set(str(name).split(",").map((t) => t.trim()).filter(Boolean));
    return Object.fromEntries(keys.map((k) => [k, set.has(k)])) as Record<K, boolean>;
  };
  return normalizeExtraoral({
    systolic: num("eo_bp_systolic"), diastolic: num("eo_bp_diastolic"), pulse: num("eo_pulse"), temperatureC: num("eo_temperature_c"),
    faceShape: list(FACE_SHAPES, "eo_face_shape"),
    asymmetry: { had: flagOf("eo_asymmetry"), text: str("eo_asymmetry_text") },
    profile: str("eo_profile"), otherFindings: str("eo_other_findings"),
    lymphNodes: str("eo_lymph_nodes"), lymphNodesText: str("eo_lymph_nodes_text"), thyroid: str("eo_thyroid"),
    salivaryGlands: str("eo_salivary_glands"), salivaryGlandsText: str("eo_salivary_glands_text"),
    swelling: { had: flagOf("eo_swelling"), text: str("eo_swelling_text") },
    fistula: { had: flagOf("eo_fistula"), text: str("eo_fistula_text") },
    tmjNormal: num("eo_tmj_normal") === 1,
    tmj: Object.fromEntries(TMJ_SIGNS.map((s) => [s, list(SIDES, `eo_tmj_${s}`)])),
    tmjText: str("eo_tmj_text"),
    openingPath: str("eo_opening_path"), openingPathSide: str("eo_opening_path_side"),
    muscleTone: str("eo_muscle_tone"), musclesTender: list(SIDES, "eo_muscles_tender"), musclesText: str("eo_muscles_text"),
    lipClosure: flagOf("eo_lip_closure"), breathing: str("eo_breathing"), openMouthPosture: flagOf("eo_open_mouth_posture"),
    swallowing: str("eo_swallowing"), chewing: str("eo_chewing"),
    speechDisorder: flagOf("eo_speech_disorder"), speechSounds: list(SOUND_GROUPS, "eo_speech_sounds"),
    oralHabits: list(ORAL_HABITS, "eo_oral_habits"), oralHabitsOther: str("eo_oral_habits_other"),
    forcedBite: str("eo_forced_bite"),
  });
}
