/**
 * Načrt zdravljenja (plan P14): the planned treatment per tooth, the planned
 * removable prosthesis per jaw, and a general part (systemic phase, a
 * description, the recall interval).
 *
 * Source: the per-tooth grid "NAČRT ZDRAVLJENJA" of the SKUPNI ZOBNE PROTOKOL
 * 2021 (6th year): eight columns and the legend codes written under them.
 * One code is not on the paper: the supragingival removal of soft and hard
 * deposits (SOO), asked for by the users on 2026-12-18; it stands first in the
 * hygiene column, alone or with the others. The
 * periodontal protocol has the same grid without the preventive column. The
 * recall interval is the last line of the Plombe protocol ("Kontrola čez tri
 * mesece / pol leta / 1 leto").
 *
 * The paper's codes are not unique (PP, AP and I each stand for two things in
 * different columns), so a code is stored by its own key and always shown with
 * its column or its name.
 *
 * A removable prosthesis belongs to a jaw, not to a tooth, so ZTP / STP / ZPP /
 * SPP are entered per jaw. The Kennedy class beside a partial prosthesis is
 * read from Protetika and not asked again.
 *
 * What can be planned depends on the place: a natural tooth takes everything,
 * a gap takes an implant and a crown (the pontic of a bridge), an implant a
 * crown and surgery around it. A tooth that changes keeps only what still fits.
 *
 * The program never fills in a plan. Two entries that are already decisions
 * elsewhere are shown as suggestions: an extraction on the oncology plan and an
 * overhang marked beside the prognosis.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber } from "./types";
import { STORED_TEETH, isUpperTooth, sessionTeeth } from "./dentition";
import { isImplantTooth, isToothMissing } from "./tooth-status";
import { kepTooth } from "./dmft";
import { endoDxText, getEndoTooth, vitality } from "./endo";
import { PROGNOSIS_LABELS, getPrognosis, prognosisFactors } from "./perio-dx";
import { JAWS, Jaw, effectiveKennedy, kennedyCell } from "./prostho";
import { AFTER_LABELS, EXTRACT_REASON_LABELS, OncToothPlan, getOncToothPlan } from "./oncology-plan";
import { mronjRiskFromAnamnesis } from "./oncology-care";

// ── Columns and codes of the grid ──────────────────────────────────

export type PlanGroup = "hygiene" | "extraction" | "preventive" | "filling" | "endo" | "perio" | "fixed";
export const PLAN_GROUPS: PlanGroup[] = ["hygiene", "extraction", "preventive", "filling", "endo", "perio", "fixed"];
export const PLAN_GROUP_LABELS: Record<PlanGroup, string> = {
  hygiene: "Higienska faza",
  extraction: "Ekstrakcija",
  preventive: "Preventivni posegi",
  filling: "Plomba",
  endo: "Endodontija",
  perio: "Parodontalno zdravljenje",
  fixed: "Fiksna protetika",
};

export type PlanCode =
  | "supragingival" | "scaling" | "overhang"
  | "extract"
  | "polish" | "sealant" | "odontomy" | "desensitise" | "fluoride" | "occlusalTrauma"
  | "amalgam" | "inlay" | "composite" | "temporary" | "repair"
  | "rct" | "retreat" | "apicoectomy" | "partialExtract"
  | "gingivotomy" | "gingivoplasty" | "mucogingival" | "flap" | "grinding" | "gtr" | "implant"
  | "crownAcrylic" | "crownVeneered" | "crownFull" | "crownPartial" | "crownMetalCeramic" | "post";

interface CodeDef {
  code: PlanCode;
  group: PlanGroup;
  /** As in the legend of the paper grid */
  short: string;
  label: string;
}

/** In the order of the paper legend. */
export const PLAN_CODES: CodeDef[] = [
  { code: "supragingival", group: "hygiene", short: "SOO", label: "supragingivalno odstranjevanje mehkih in trdih oblog" },
  { code: "scaling", group: "hygiene", short: "LGK", label: "luščenje in glajenje korenin" },
  { code: "overhang", group: "hygiene", short: "P", label: "odstranitev previsov" },
  { code: "extract", group: "extraction", short: "●", label: "potrebna ekstrakcija" },
  { code: "polish", group: "preventive", short: "POL", label: "poliranje plombe" },
  { code: "sealant", group: "preventive", short: "ZF", label: "zalivanje fisur" },
  { code: "odontomy", group: "preventive", short: "ODO", label: "odontomija" },
  { code: "desensitise", group: "preventive", short: "IMP", label: "impregnacija občutljivih zobnih vratov" },
  { code: "fluoride", group: "preventive", short: "F", label: "topikalna aplikacija fluoridov, CHX" },
  { code: "occlusalTrauma", group: "preventive", short: "OTO", label: "odstranitev travmatske okluzije" },
  { code: "amalgam", group: "filling", short: "A", label: "amalgam" },
  { code: "inlay", group: "filling", short: "I", label: "inlay" },
  { code: "composite", group: "filling", short: "K", label: "kompozit" },
  { code: "temporary", group: "filling", short: "ZP", label: "začasna plomba" },
  { code: "repair", group: "filling", short: "PP", label: "popravilo plombe" },
  { code: "rct", group: "endo", short: "EZ", label: "endodontsko zdravljenje" },
  { code: "retreat", group: "endo", short: "PEZ", label: "ponovno endodontsko zdravljenje" },
  { code: "apicoectomy", group: "endo", short: "AP", label: "apikotomija" },
  { code: "partialExtract", group: "endo", short: "DE", label: "delna ekstrakcija" },
  { code: "gingivotomy", group: "perio", short: "G", label: "gingivotomija" },
  { code: "gingivoplasty", group: "perio", short: "GP", label: "gingivoplastika" },
  { code: "mucogingival", group: "perio", short: "MKG", label: "mukogingivalna kirurgija" },
  { code: "flap", group: "perio", short: "RO", label: "reženjska operacija" },
  { code: "grinding", group: "perio", short: "SB", label: "selektivno brušenje" },
  { code: "gtr", group: "perio", short: "VTR", label: "vodena tkivna regeneracija" },
  { code: "implant", group: "perio", short: "I", label: "implantat" },
  { code: "crownAcrylic", group: "fixed", short: "AP", label: "akrilatna prevleka" },
  { code: "crownVeneered", group: "fixed", short: "FP", label: "fasetirana prevleka" },
  { code: "crownFull", group: "fixed", short: "PP", label: "polna prevleka" },
  { code: "crownPartial", group: "fixed", short: "DP", label: "delna prevleka" },
  { code: "crownMetalCeramic", group: "fixed", short: "KK", label: "kovinsko-keramična prevleka" },
  { code: "post", group: "fixed", short: "KS", label: "koreninsko sidro" },
];

const CODE_KEYS = PLAN_CODES.map((c) => c.code);
export const planCodeDef = (code: PlanCode): CodeDef => PLAN_CODES[CODE_KEYS.indexOf(code)];
export const codesOfGroup = (g: PlanGroup): CodeDef[] => PLAN_CODES.filter((c) => c.group === g);

// ── The record ─────────────────────────────────────────────────────

export interface PlanTooth {
  /** In PLAN_CODES order; never empty when present */
  codes?: PlanCode[];
  note?: string;
}

export type PlanRemovable = "complete" | "partial";
export const PLAN_REMOVABLE: PlanRemovable[] = ["complete", "partial"];
export const PLAN_REMOVABLE_LABELS: Record<PlanRemovable, string> = { complete: "Totalna proteza", partial: "Parcialna proteza" };
/** The legend codes: zgornja / spodnja totalna, zgornja / spodnja parcialna */
export const PLAN_REMOVABLE_SHORT: Record<Jaw, Record<PlanRemovable, string>> = {
  upper: { complete: "ZTP", partial: "ZPP" },
  lower: { complete: "STP", partial: "SPP" },
};

export interface TreatmentPlanData {
  teeth: Partial<Record<FdiToothNumber, PlanTooth>>;
  removable: Record<Jaw, PlanRemovable | null>;
  /** Systemic phase: antibiotic cover, a consultation, medication */
  systemic: string;
  /** The plan in words, the order of the visits */
  text: string;
  /** Recall interval in months */
  recall: number | null;
}

export const RECALL_BUTTONS = [3, 6, 12];
export const RECALL_MAX = 60;
export const PLAN_NOTE_MAX = 200;

export function makeDefaultTreatmentPlan(): TreatmentPlanData {
  return { teeth: {}, removable: { upper: null, lower: null }, systemic: "", text: "", recall: null };
}

/** "extract+implant", ["implant", "extract"], … → known codes once, in legend order. */
export function cleanPlanCodes(v: unknown): PlanCode[] {
  const parts = Array.isArray(v) ? v : typeof v === "string" ? v.split("+") : [];
  const set = new Set(parts.map((x) => String(x).trim()));
  return CODE_KEYS.filter((c) => set.has(c));
}

/** One line without the mark that separates notes in the workbook cell. */
export function cleanPlanNote(v: unknown): string {
  return typeof v === "string" ? v.replace(/\|/g, "/").replace(/\s+/g, " ").trim().slice(0, PLAN_NOTE_MAX) : "";
}

export function normalizeTreatmentPlan(x: unknown): TreatmentPlanData {
  const out = makeDefaultTreatmentPlan();
  if (!x || typeof x !== "object") return out;
  const o = x as Record<string, unknown>;
  const teeth = (o.teeth && typeof o.teeth === "object" ? o.teeth : {}) as Record<string, Record<string, unknown> | null>;
  for (const t of STORED_TEETH) {
    const codes = cleanPlanCodes(teeth[t]?.codes);
    const note = cleanPlanNote(teeth[t]?.note);
    if (codes.length || note) out.teeth[t] = { ...(codes.length ? { codes } : {}), ...(note ? { note } : {}) };
  }
  const rem = (o.removable && typeof o.removable === "object" ? o.removable : {}) as Record<string, unknown>;
  for (const j of JAWS) if (PLAN_REMOVABLE.includes(rem[j] as PlanRemovable)) out.removable[j] = rem[j] as PlanRemovable;
  if (typeof o.systemic === "string") out.systemic = o.systemic;
  if (typeof o.text === "string") out.text = o.text;
  if (typeof o.recall === "number" && Number.isFinite(o.recall)) {
    const n = Math.round(o.recall);
    if (n >= 1) out.recall = Math.min(RECALL_MAX, n);
  }
  return out;
}

export function hasPlanGeneral(d: TreatmentPlanData | undefined): boolean {
  return !!d && (d.systemic.trim() !== "" || d.text.trim() !== "" || d.recall !== null);
}

export function hasTreatmentPlan(d: TreatmentPlanData | undefined): boolean {
  return !!d && (Object.keys(d.teeth).length > 0 || d.removable.upper !== null || d.removable.lower !== null || hasPlanGeneral(d));
}

// ── What can be planned at a place ─────────────────────────────────

export type PlanPlace = "tooth" | "root" | "unerupted" | "implant" | "pontic" | "gap";
export const PLAN_PLACE_LABELS: Record<PlanPlace, string> = {
  tooth: "", root: "zaostala korenina", unerupted: "zob ni izrasel", implant: "implantat", pontic: "mostni člen", gap: "manjkajoči zob",
};

export function planPlace(s: ExaminationSession, t: FdiToothNumber): PlanPlace {
  const td = s.icdas[t];
  const code = td?.status === "special" ? td.specialCode : null;
  if (code === "06") return "root";
  if (code === "99") return "unerupted";
  if (isImplantTooth(td)) return "implant";
  if (code === "92" || code === "93") return "pontic";
  return isToothMissing(s, t) ? "gap" : "tooth";
}

/** Crowns that can also be a pontic or sit on an implant */
const CROWNS: PlanCode[] = ["crownAcrylic", "crownVeneered", "crownFull", "crownMetalCeramic"];
const ALLOWED: Record<PlanPlace, PlanCode[]> = {
  tooth: CODE_KEYS,
  root: CODE_KEYS,
  unerupted: ["extract", "implant", ...CROWNS],
  implant: ["supragingival", "occlusalTrauma", "gingivotomy", "gingivoplasty", "mucogingival", "flap", "grinding", "gtr", ...CROWNS],
  pontic: ["supragingival", "implant", ...CROWNS],
  gap: ["implant", ...CROWNS],
};

export function planAllowed(s: ExaminationSession, t: FdiToothNumber, code: PlanCode): boolean {
  return ALLOWED[planPlace(s, t)].includes(code);
}

export function getPlanTooth(s: ExaminationSession, t: FdiToothNumber): PlanTooth {
  return s.treatmentPlan?.teeth[t] || {};
}

export const hasPlanCode = (s: ExaminationSession, t: FdiToothNumber, code: PlanCode): boolean => !!getPlanTooth(s, t).codes?.includes(code);

// ── Editing ────────────────────────────────────────────────────────

function store(s: ExaminationSession, t: FdiToothNumber, codes: PlanCode[], note: string): void {
  if (!s.treatmentPlan) s.treatmentPlan = makeDefaultTreatmentPlan();
  if (codes.length || note) s.treatmentPlan.teeth[t] = { ...(codes.length ? { codes } : {}), ...(note ? { note } : {}) };
  else delete s.treatmentPlan.teeth[t];
}

/** A first and a repeated root canal treatment exclude each other. */
const EXCLUDES: Partial<Record<PlanCode, PlanCode>> = { rct: "retreat", retreat: "rct" };

export function setPlanCode(s: ExaminationSession, t: FdiToothNumber, code: PlanCode, on: boolean): void {
  if (on && !planAllowed(s, t, code)) return;
  const cur = getPlanTooth(s, t);
  const next = new Set(cur.codes || []);
  if (on) {
    next.add(code);
    const other = EXCLUDES[code];
    if (other) next.delete(other);
  } else next.delete(code);
  store(s, t, CODE_KEYS.filter((c) => next.has(c)), cur.note || "");
}

export function setPlanNote(s: ExaminationSession, t: FdiToothNumber, note: string): void {
  store(s, t, getPlanTooth(s, t).codes || [], cleanPlanNote(note));
}

/**
 * One code for several teeth: given to those that can carry it, or taken from
 * all of them when every one has it already. Returns false when none can.
 */
export function togglePlanCode(s: ExaminationSession, teeth: FdiToothNumber[], code: PlanCode): boolean {
  const can = teeth.filter((t) => planAllowed(s, t, code));
  if (!can.length) return false;
  const all = can.every((t) => hasPlanCode(s, t, code));
  for (const t of can) setPlanCode(s, t, code, !all);
  return true;
}

/** The place changed (missing, implant, present again): what no longer fits is dropped, the note stays. */
export function syncToothTreatmentPlan(s: ExaminationSession, t: FdiToothNumber): void {
  const cur = s.treatmentPlan?.teeth[t];
  if (!cur?.codes) return;
  const keep = cur.codes.filter((c) => planAllowed(s, t, c));
  if (keep.length !== cur.codes.length) store(s, t, keep, cur.note || "");
}

// ── Read from other tabs ───────────────────────────────────────────

/** The oncology plan of the tooth, only while the patient is marked oncological (else its tab and report section are hidden too). */
const oncTooth = (s: ExaminationSession, t: FdiToothNumber): OncToothPlan => (s.oncology?.flagged ? getOncToothPlan(s, t) : {});

/** Codes that another tab already decided for this tooth, with where they come from. */
export function planSuggestions(s: ExaminationSession, t: FdiToothNumber): { code: PlanCode; from: string }[] {
  const out: { code: PlanCode; from: string }[] = [];
  const onc = oncTooth(s, t);
  if (onc.extract || onc.after?.includes("extract")) out.push({ code: "extract", from: "ekstrakcija na zavihku Onkologija" });
  if (s.perioDx?.overhang[t]) out.push({ code: "overhang", from: "previsni rob na zavihku Parodontalna diagnoza" });
  return out.filter((x) => planAllowed(s, t, x.code) && !hasPlanCode(s, t, x.code));
}

/** What the other tabs say about the tooth, in short phrases (read only). */
export function planToothFacts(s: ExaminationSession, t: FdiToothNumber): string[] {
  const out: string[] = [];
  const place = planPlace(s, t);
  if (PLAN_PLACE_LABELS[place]) out.push(PLAN_PLACE_LABELS[place]);
  if (place === "gap" || place === "pontic" || place === "unerupted") return out;
  const factors = prognosisFactors(s, t).map((f) => f.text);
  if (kepTooth(s, t).cls === "D" && place === "tooth" && !factors.some((f) => f.startsWith("karies"))) out.push("karies (KEP)");
  if (place === "tooth") {
    if (vitality(s, t).vital === false) out.push("avitalen");
    const dx = endoDxText(getEndoTooth(s, t));
    if (dx) out.push(dx);
  }
  out.push(...factors);
  const p = getPrognosis(s, t);
  if (p !== null) out.push(`prognoza ${p} (${PROGNOSIS_LABELS[p]})`);
  const onc = oncTooth(s, t);
  if (onc.extract) out.push(`Onkologija: ekstrakcija pred obsevanjem (${EXTRACT_REASON_LABELS[onc.extract]})`);
  if (onc.after?.length) out.push(`Onkologija, po zdravljenju: ${onc.after.map((a) => AFTER_LABELS[a]).join(", ")}`);
  if (onc.highDose) out.push("polje visoke doze");
  return out;
}

const CONSERVATIVE: PlanGroup[] = ["hygiene", "preventive", "filling", "endo"];

/** A plan that does not fit together or the findings (a hint, never blocks). */
export function planToothHints(s: ExaminationSession, t: FdiToothNumber): string[] {
  const codes = getPlanTooth(s, t).codes || [];
  const out: string[] = [];
  // Deposits are removed from a tooth that is to be extracted as well
  if (codes.includes("extract") && codes.some((c) => c !== "supragingival" && CONSERVATIVE.includes(planCodeDef(c).group)))
    out.push("Zob je načrtovan za ekstrakcijo in hkrati za zdravljenje, ki ga ohranja.");
  if (codes.includes("rct") && getEndoTooth(s, t).rootFilled)
    out.push("Zob je na zavihku Endodontija že označen kot koreninsko polnjen; za ponovno zdravljenje je koda PEZ.");
  return out;
}

/** Codes after which the bone has to heal */
const BONE_SURGERY: PlanCode[] = ["extract", "partialExtract", "apicoectomy", "implant"];

/** Notes on the plan as a whole. */
export function planWarnings(s: ExaminationSession): string[] {
  const out: string[] = [];
  const teeth = sessionTeeth(s);
  const surgical = teeth.filter((t) => getPlanTooth(s, t).codes?.some((c) => BONE_SURGERY.includes(c)));
  const inField = surgical.filter((t) => oncTooth(s, t).highDose);
  if (inField.length) out.push(`Načrtovan poseg v kosti v polju visoke doze (${inField.join(", ")}): tveganje za osteoradionekrozo.`);
  if (surgical.length && mronjRiskFromAnamnesis(s))
    out.push(`Na Anamnezi so označeni antiresorptivi; pri posegih v kosti (${surgical.join(", ")}) je tveganje za MRONJ.`);
  for (const j of JAWS) {
    if (s.treatmentPlan?.removable[j] !== "complete") continue;
    const left = teeth.filter((t) => isUpperTooth(t) === (j === "upper") && !isToothMissing(s, t) && !hasPlanCode(s, t, "extract"));
    if (left.length) out.push(`${PLAN_REMOVABLE_SHORT[j].complete}: v čeljusti so zobje, ki niso načrtovani za ekstrakcijo (${left.join(", ")}).`);
  }
  return out;
}

// ── Summary and texts ──────────────────────────────────────────────

/** The codes of one column for one tooth, "LGK, P". */
export function planGroupText(x: PlanTooth, g: PlanGroup): string {
  return (x.codes || []).map(planCodeDef).filter((c) => c.group === g).map((c) => c.short).join(", ");
}

/** The plan of one tooth in words: "ekstrakcija; implantat". */
export function planToothText(x: PlanTooth): string {
  const codes = (x.codes || []).map((c) => planCodeDef(c)).map((c) => (c.short === "●" ? "● potrebna ekstrakcija" : `${c.short} ${c.label}`));
  return [codes.join(", "), x.note ? `opomba: ${x.note}` : ""].filter(Boolean).join("; ");
}

/**
 * The Kennedy class of the jaw for a planned partial prosthesis ("II", "III/2"),
 * from Protetika, so for the teeth as they are today; "" when there is none.
 */
export function planKennedy(s: ExaminationSession, jaw: Jaw): string {
  if (s.treatmentPlan?.removable[jaw] !== "partial") return "";
  const k = effectiveKennedy(s, jaw).kennedy;
  return k && k.cls !== "edentulous" && k.cls !== "none" ? kennedyCell(k) : "";
}

/** "ZPP, KIII/2 (parcialna proteza, Kennedyjev razred III/2)", "" when nothing is planned. */
export function planRemovableText(s: ExaminationSession, jaw: Jaw): string {
  const r = s.treatmentPlan?.removable[jaw];
  if (!r) return "";
  const k = planKennedy(s, jaw);
  return `${PLAN_REMOVABLE_SHORT[jaw][r]}${k ? `, K${k}` : ""} (${PLAN_REMOVABLE_LABELS[r].toLowerCase()}${k ? `, Kennedyjev razred ${k}` : ""})`;
}

/** "čez 1 mesec", "čez 3 mesece", "čez 6 mesecev" */
export function recallText(n: number): string {
  const r = n % 100;
  return `čez ${n} ${r === 1 ? "mesec" : r === 2 ? "meseca" : r === 3 || r === 4 ? "mesece" : "mesecev"}`;
}

export interface PlanSummary {
  /** Teeth with a code or a note, in the stored tooth order */
  teeth: FdiToothNumber[];
  /** Teeth with at least one code of the column */
  byGroup: Record<PlanGroup, FdiToothNumber[]>;
}

/** Over the teeth of the session's dentition. */
export function summarizePlan(s: ExaminationSession): PlanSummary {
  const out: PlanSummary = { teeth: [], byGroup: { hygiene: [], extraction: [], preventive: [], filling: [], endo: [], perio: [], fixed: [] } };
  for (const t of sessionTeeth(s)) {
    const x = s.treatmentPlan?.teeth[t];
    if (!x) continue;
    out.teeth.push(t);
    for (const g of PLAN_GROUPS) if (x.codes?.some((c) => planCodeDef(c).group === g)) out.byGroup[g].push(t);
  }
  return out;
}

// ── Workbook ───────────────────────────────────────────────────────

/** One cell per column of the grid: "16:scaling+overhang, 17:scaling"; notes "16:text | 21:text". */
const GROUP_COL = Object.fromEntries(PLAN_GROUPS.map((g) => [g, `tp_${g}`])) as Record<PlanGroup, string>;
const NOTE_SEP = " | ";

export const TREATMENT_PLAN_INPUT_COLUMNS = [
  ...PLAN_GROUPS.map((g) => GROUP_COL[g]), "tp_notes", "tp_removable_upper", "tp_removable_lower", "tp_systemic", "tp_text", "tp_recall_months",
];
export const TREATMENT_PLAN_COMPUTED_COLUMNS = ["tp_teeth_n", ...PLAN_GROUPS.map((g) => `tp_${g}_n`), "tp_kennedy_upper", "tp_kennedy_lower"];
export const TREATMENT_PLAN_COLUMNS = [...TREATMENT_PLAN_INPUT_COLUMNS, ...TREATMENT_PLAN_COMPUTED_COLUMNS];

export function treatmentPlanRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizeTreatmentPlan(s.treatmentPlan);
  const s2 = { ...s, treatmentPlan: d };
  const teeth = STORED_TEETH.filter((t) => d.teeth[t]);
  const x = summarizePlan(s2);
  const v: Record<string, number | string | null> = {};
  for (const g of PLAN_GROUPS) {
    v[GROUP_COL[g]] = teeth
      .map((t) => ({ t, codes: (d.teeth[t]!.codes || []).filter((c) => planCodeDef(c).group === g) }))
      .filter((e) => e.codes.length)
      .map((e) => `${e.t}:${e.codes.join("+")}`)
      .join(", ");
    v[`tp_${g}_n`] = x.byGroup[g].length;
  }
  v.tp_notes = teeth.filter((t) => d.teeth[t]!.note).map((t) => `${t}:${d.teeth[t]!.note}`).join(NOTE_SEP);
  v.tp_removable_upper = d.removable.upper || "";
  v.tp_removable_lower = d.removable.lower || "";
  v.tp_systemic = d.systemic;
  v.tp_text = d.text;
  v.tp_recall_months = d.recall;
  v.tp_teeth_n = x.teeth.length;
  v.tp_kennedy_upper = planKennedy(s2, "upper");
  v.tp_kennedy_lower = planKennedy(s2, "lower");
  return TREATMENT_PLAN_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns; a code in another column's cell is dropped. */
export function treatmentPlanFromRow(str: (name: string) => string, num: (name: string) => number | null): TreatmentPlanData {
  const teeth: Record<string, { codes: string[]; note: string }> = {};
  const at = (t: string) => (teeth[t] = teeth[t] || { codes: [], note: "" });
  for (const g of PLAN_GROUPS) {
    for (const part of str(GROUP_COL[g]).split(",")) {
      const m = /^\s*(\d{2})\s*:\s*(\S+)\s*$/.exec(part);
      if (m) at(m[1]).codes.push(...cleanPlanCodes(m[2]).filter((c) => planCodeDef(c).group === g));
    }
  }
  for (const part of str("tp_notes").split("|")) {
    const m = /^\s*(\d{2})\s*:(.*)$/.exec(part);
    if (m) at(m[1]).note = m[2];
  }
  return normalizeTreatmentPlan({
    teeth,
    removable: { upper: str("tp_removable_upper").trim(), lower: str("tp_removable_lower").trim() },
    systemic: str("tp_systemic"),
    text: str("tp_text"),
    recall: num("tp_recall_months"),
  });
}
