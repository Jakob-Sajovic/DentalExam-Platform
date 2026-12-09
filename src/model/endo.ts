/**
 * Endodontija per tooth (plan P7): vitality, sensibility tests, percussion,
 * apical palpation, root filling, periapical lesion, PAI and the endodontic
 * diagnosis.
 *
 * Sources: the plan (§2 row 10, §3 "Vitality"), the Endodontski protokol 2021
 * of the 6th year (per-tooth tests, "Največji PAI 1–5", the diagnosis list),
 * the PAI of Ørstavik, Kerekes and Eriksen (1986) for the score wording.
 *
 * Vitality: the clinician's yes / no answer decides; without one, the tests
 * suggest it (any response = vital, only "no response" = non-vital). Before
 * P7 the Endodontija tab had one per-tooth flag, "avitalen"
 * (`findings.teeth[t].nonVital`); it is read as the answer "ne" while the
 * tooth has no new answer, and a new answer replaces it.
 *
 * Periapical lesion: the clinician's yes / no; without one, PAI 3 or more
 * suggests "yes" and PAI 1–2 "no".
 *
 * A tooth can be recorded while it is present (not missing, implant or
 * pontic); a tooth that becomes missing loses its entry.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber } from "./types";
import { STORED_TEETH, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";

export type PaiScore = 1 | 2 | 3 | 4 | 5;
export const PAI_SCORES: PaiScore[] = [1, 2, 3, 4, 5];
export const PAI_LABELS: Record<PaiScore, string> = {
  1: "normalne periapikalne strukture",
  2: "majhne spremembe v strukturi kosti",
  3: "spremembe v strukturi kosti z nekaj izgube minerala",
  4: "parodontitis z dobro omejenim radiolucentnim področjem",
  5: "huda oblika parodontitisa z znaki širjenja",
};
/** PAI from which a lesion is suggested (apical periodontitis). */
export const PAI_LESION_FROM = 3;

export type PulpDx = "reversible" | "irreversible" | "necrosis";
export const PULP_DX: PulpDx[] = ["reversible", "irreversible", "necrosis"];
export const PULP_DX_LABELS: Record<PulpDx, string> = {
  reversible: "reverzibilni pulpitis",
  irreversible: "ireverzibilni pulpitis",
  necrosis: "nekroza pulpe",
};

export type ApicalDx = "acute" | "chronic" | "abscess" | "fistula" | "osteosclerosis";
export const APICAL_DX: ApicalDx[] = ["acute", "chronic", "abscess", "fistula", "osteosclerosis"];
export const APICAL_DX_LABELS: Record<ApicalDx, string> = {
  acute: "akutni apikalni parodontitis",
  chronic: "kronični apikalni parodontitis (KAP)",
  abscess: "apikalni parodontitis z abscesom",
  fistula: "apikalni parodontitis s fistulo",
  osteosclerosis: "osteoskleroza",
};
export const DEV_DEFECT_LABEL = "razvojna napaka zoba";

export interface EndoTooth {
  /** The clinician's answer: true vital, false non-vital */
  vital?: boolean;
  /** Cold test: true = response (+), false = no response (−) */
  cold?: boolean;
  /** Electric pulp test: the reading at the response, or "none" = no response */
  ept?: number | "none";
  /** true = positive (tender) */
  percussion?: boolean;
  palpation?: boolean;
  rootFilled?: true;
  /** The clinician's answer on a periapical lesion */
  lesion?: boolean;
  pai?: PaiScore;
  dxPulp?: PulpDx;
  dxApical?: ApicalDx;
  devDefect?: true;
}

export interface EndoData {
  teeth: Partial<Record<FdiToothNumber, EndoTooth>>;
}

export function makeDefaultEndo(): EndoData {
  return { teeth: {} };
}

const boolOf = (v: unknown): boolean | undefined =>
  v === true || v === 1 || v === "1" ? true : v === false || v === 0 || v === "0" ? false : undefined;

/** EPT reading as stored: 0–99.9, one decimal; "none" for no response. */
export function cleanEpt(v: unknown): number | "none" | undefined {
  if (v === "none") return "none";
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(Math.min(99.9, n) * 10) / 10;
}

function cleanTooth(v: unknown): EndoTooth | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const out: EndoTooth = {};
  for (const k of ["vital", "cold", "percussion", "palpation", "lesion"] as const) {
    const b = boolOf(x[k]);
    if (b !== undefined) out[k] = b;
  }
  const e = cleanEpt(x.ept);
  if (e !== undefined) out.ept = e;
  if (boolOf(x.rootFilled) === true) out.rootFilled = true;
  if (boolOf(x.devDefect) === true) out.devDefect = true;
  const p = typeof x.pai === "string" && x.pai.trim() !== "" ? Number(x.pai) : x.pai;
  if (PAI_SCORES.includes(p as PaiScore)) out.pai = p as PaiScore;
  if (PULP_DX.includes(x.dxPulp as PulpDx)) out.dxPulp = x.dxPulp as PulpDx;
  if (APICAL_DX.includes(x.dxApical as ApicalDx)) out.dxApical = x.dxApical as ApicalDx;
  return Object.keys(out).length ? out : null;
}

/** Known teeth and known values only; empty teeth are dropped. */
export function normalizeEndo(x: unknown): EndoData {
  const out = makeDefaultEndo();
  if (!x || typeof x !== "object") return out;
  const teeth = ((x as Record<string, unknown>).teeth || {}) as Record<string, unknown>;
  for (const t of STORED_TEETH) {
    const c = cleanTooth(teeth[t]);
    if (c) out.teeth[t] = c;
  }
  return out;
}

export function hasEndo(d: EndoData | undefined): boolean {
  return !!d && Object.keys(d.teeth).length > 0;
}

// ── Per tooth ──────────────────────────────────────────────────────

export function endoAllowed(s: ExaminationSession, t: FdiToothNumber): boolean {
  return !isToothMissing(s, t);
}

export function getEndoTooth(s: ExaminationSession, t: FdiToothNumber): EndoTooth {
  return s.endo?.teeth[t] || {};
}

/** The pre-P7 "avitalen" flag, read only while the tooth has no new answer. */
function legacyNonVital(s: ExaminationSession, t: FdiToothNumber): boolean {
  return s.findings?.teeth?.[t]?.nonVital === true;
}

/** The clinician's vitality answer (new, or the old flag as "ne"); undefined = not answered. */
export function vitalAnswer(s: ExaminationSession, t: FdiToothNumber): boolean | undefined {
  const v = getEndoTooth(s, t).vital;
  if (v !== undefined) return v;
  return legacyNonVital(s, t) ? false : undefined;
}

/** What the tests say: any response = vital, only "no response" = non-vital, null = no test. */
export function testsVital(x: EndoTooth): boolean | null {
  const results: boolean[] = [];
  if (x.cold !== undefined) results.push(x.cold);
  if (x.ept !== undefined) results.push(x.ept !== "none");
  if (!results.length) return null;
  return results.some(Boolean);
}

export interface VitalityStatus {
  vital: boolean | null;
  from: "answer" | "tests" | null;
}

/** Vitality used for the summary and the report: the answer, else the tests. */
export function vitality(s: ExaminationSession, t: FdiToothNumber): VitalityStatus {
  const a = vitalAnswer(s, t);
  if (a !== undefined) return { vital: a, from: "answer" };
  const tv = testsVital(getEndoTooth(s, t));
  return tv === null ? { vital: null, from: null } : { vital: tv, from: "tests" };
}

/** Periapical lesion used: the answer, else PAI 3+ yes and PAI 1–2 no. */
export function lesionStatus(x: EndoTooth): { lesion: boolean | null; from: "answer" | "pai" | null } {
  if (x.lesion !== undefined) return { lesion: x.lesion, from: "answer" };
  if (x.pai !== undefined) return { lesion: x.pai >= PAI_LESION_FROM, from: "pai" };
  return { lesion: null, from: null };
}

/** Diagnosis that does not fit the vitality used or the root filling (a hint, never blocks). */
export function endoConflict(s: ExaminationSession, t: FdiToothNumber): string | null {
  const x = getEndoTooth(s, t);
  const v = vitality(s, t).vital;
  if (x.rootFilled && x.dxPulp) return "Koreninsko polnjen zob ima diagnozo pulpe.";
  if (x.dxPulp === "necrosis" && v === true) return "Nekroza pulpe pri vitalnem zobu.";
  if ((x.dxPulp === "reversible" || x.dxPulp === "irreversible") && v === false) return "Pulpitis pri avitalnem zobu.";
  return null;
}

// ── Editing ────────────────────────────────────────────────────────

function rec(s: ExaminationSession): EndoData {
  if (!s.endo) s.endo = makeDefaultEndo();
  return s.endo;
}

type EndoKey = keyof EndoTooth;

/** Set or clear one item; ignored for a tooth that cannot be recorded. A new vitality answer replaces the old flag. */
export function setEndoValue<K extends EndoKey>(s: ExaminationSession, t: FdiToothNumber, k: K, v: EndoTooth[K] | null): void {
  if (v !== null && v !== undefined && !endoAllowed(s, t)) return;
  const r = rec(s);
  const cur: EndoTooth = { ...(r.teeth[t] || {}) };
  if (v === null || v === undefined) delete cur[k];
  else cur[k] = v;
  if (k === "vital" && s.findings?.teeth?.[t]?.nonVital) {
    const f = { ...s.findings.teeth[t] };
    delete f.nonVital;
    if (Object.keys(f).length) s.findings.teeth[t] = f;
    else delete s.findings.teeth[t];
  }
  if (Object.keys(cur).length) r.teeth[t] = cur;
  else delete r.teeth[t];
}

/** A tooth that became missing (any tab) loses its entry. */
export function syncToothEndo(s: ExaminationSession, t: FdiToothNumber): void {
  if (s.endo?.teeth[t] && isToothMissing(s, t)) delete s.endo.teeth[t];
}

// ── Summary ────────────────────────────────────────────────────────

export interface EndoSummary {
  vital: FdiToothNumber[];
  nonVital: FdiToothNumber[];
  /** Of the non-vital, those decided by the tests alone */
  nonVitalFromTests: FdiToothNumber[];
  tested: number;
  percussionPos: FdiToothNumber[];
  palpationPos: FdiToothNumber[];
  rootFilled: FdiToothNumber[];
  lesion: FdiToothNumber[];
  paiTeeth: number;
  paiMax: PaiScore | null;
  paiFrom3: FdiToothNumber[];
  withDx: FdiToothNumber[];
}

export function summarizeEndo(s: ExaminationSession): EndoSummary {
  const out: EndoSummary = {
    vital: [], nonVital: [], nonVitalFromTests: [], tested: 0, percussionPos: [], palpationPos: [],
    rootFilled: [], lesion: [], paiTeeth: 0, paiMax: null, paiFrom3: [], withDx: [],
  };
  for (const t of sessionTeeth(s)) {
    if (!endoAllowed(s, t)) continue;
    const x = getEndoTooth(s, t);
    const v = vitality(s, t);
    if (v.vital === true) out.vital.push(t);
    if (v.vital === false) {
      out.nonVital.push(t);
      if (v.from === "tests") out.nonVitalFromTests.push(t);
    }
    if (x.cold !== undefined || x.ept !== undefined) out.tested++;
    if (x.percussion) out.percussionPos.push(t);
    if (x.palpation) out.palpationPos.push(t);
    if (x.rootFilled) out.rootFilled.push(t);
    if (lesionStatus(x).lesion) out.lesion.push(t);
    if (x.pai !== undefined) {
      out.paiTeeth++;
      if (out.paiMax === null || x.pai > out.paiMax) out.paiMax = x.pai;
      if (x.pai >= PAI_LESION_FROM) out.paiFrom3.push(t);
    }
    if (x.dxPulp || x.dxApical || x.devDefect) out.withDx.push(t);
  }
  return out;
}

/** The diagnoses of one tooth in words, "" when none. */
export function endoDxText(x: EndoTooth): string {
  return [x.dxPulp ? PULP_DX_LABELS[x.dxPulp] : "", x.dxApical ? APICAL_DX_LABELS[x.dxApical] : "", x.devDefect ? DEV_DEFECT_LABEL : ""]
    .filter(Boolean).join(", ");
}

// ── Workbook ───────────────────────────────────────────────────────

const LIST_SEP = ", ";

/**
 * One cell per item, teeth in storage order: "16:1, 21:0" for yes / no and
 * + / − (1 = vital, response, positive, lesion), "16:45, 21:none" for EPT,
 * "16:3" for PAI, "16:necrosis" for the diagnoses, "16, 21" for the ticks.
 */
export const ENDO_INPUT_COLUMNS = [
  "endo_vital", "endo_cold", "endo_ept", "endo_percussion", "endo_palpation",
  "endo_root_filled", "endo_lesion", "endo_pai", "endo_dx_pulp", "endo_dx_apical", "endo_dev_defect",
];
export const ENDO_COMPUTED_COLUMNS = [
  "endo_vital_teeth", "endo_nonvital_teeth", "endo_vital_n", "endo_nonvital_n", "endo_tested_n",
  "endo_percussion_pos_n", "endo_palpation_pos_n", "endo_root_filled_n",
  "endo_lesion_teeth", "endo_lesion_n", "endo_pai_teeth_n", "endo_pai_max", "endo_pai_ge3_n", "endo_dx_n",
];
export const ENDO_COLUMNS = [...ENDO_INPUT_COLUMNS, ...ENDO_COMPUTED_COLUMNS];

type CellKey = Exclude<EndoKey, "rootFilled" | "devDefect">;
const CELL_OF: Record<string, CellKey> = {
  endo_vital: "vital", endo_cold: "cold", endo_ept: "ept", endo_percussion: "percussion", endo_palpation: "palpation",
  endo_lesion: "lesion", endo_pai: "pai", endo_dx_pulp: "dxPulp", endo_dx_apical: "dxApical",
};

/** Decimal point, not comma: the teeth are separated by commas. */
const cellValue = (v: unknown): string => (v === true ? "1" : v === false ? "0" : String(v));

export function endoRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeEndo(s.endo);
  const s2 = { ...s, endo: d };
  const x = summarizeEndo(s2);
  const teeth = STORED_TEETH.filter((t) => d.teeth[t]);
  const v: Record<string, number | string | null> = {};
  for (const [col, k] of Object.entries(CELL_OF)) {
    v[col] = teeth.filter((t) => d.teeth[t]![k] !== undefined).map((t) => `${t}:${cellValue(d.teeth[t]![k])}`).join(LIST_SEP);
  }
  v.endo_root_filled = teeth.filter((t) => d.teeth[t]!.rootFilled).join(LIST_SEP);
  v.endo_dev_defect = teeth.filter((t) => d.teeth[t]!.devDefect).join(LIST_SEP);
  // Teeth with only the old flag still count in the computed columns (summarizeEndo reads it)
  Object.assign(v, {
    endo_vital_teeth: x.vital.join(LIST_SEP), endo_nonvital_teeth: x.nonVital.join(LIST_SEP),
    endo_vital_n: x.vital.length, endo_nonvital_n: x.nonVital.length, endo_tested_n: x.tested,
    endo_percussion_pos_n: x.percussionPos.length, endo_palpation_pos_n: x.palpationPos.length,
    endo_root_filled_n: x.rootFilled.length, endo_lesion_teeth: x.lesion.join(LIST_SEP), endo_lesion_n: x.lesion.length,
    endo_pai_teeth_n: x.paiTeeth, endo_pai_max: x.paiMax, endo_pai_ge3_n: x.paiFrom3.length, endo_dx_n: x.withDx.length,
  });
  return ENDO_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns. */
export function endoFromRow(str: (name: string) => string): EndoData {
  const teeth: Record<string, Record<string, unknown>> = {};
  const at = (t: string) => (teeth[t] = teeth[t] || {});
  for (const [col, k] of Object.entries(CELL_OF)) {
    for (const part of str(col).split(",")) {
      const m = /^\s*(\d{2})\s*:\s*([^\s].*?)\s*$/.exec(part);
      if (!m) continue;
      const raw = m[2];
      at(m[1])[k] = k === "vital" || k === "cold" || k === "percussion" || k === "palpation" || k === "lesion"
        ? boolOf(raw) : k === "ept" ? (raw === "none" ? "none" : raw) : raw;
    }
  }
  for (const [col, k] of [["endo_root_filled", "rootFilled"], ["endo_dev_defect", "devDefect"]] as const) {
    for (const part of str(col).split(",")) {
      const m = /^\s*(\d{2})\s*$/.exec(part);
      if (m) at(m[1])[k] = true;
    }
  }
  return normalizeEndo({ teeth });
}
