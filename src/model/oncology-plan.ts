/**
 * Onkologija II (slice 10b): per-tooth plan charts for a head-and-neck
 * cancer patient.
 *
 * - Extraction plan before radiotherapy, one reason per tooth.
 * - Plan after treatment: fill / endo / crown combine; extract and monitor
 *   stand alone.
 * - Teeth in the high-dose field (from the RT plan; the threshold in Gy is a
 *   field of its own, `hdThresholdGy`).
 *
 * Linked to tooth presence like the other charts: the extraction and
 * after-treatment plans apply to a present natural tooth; the high-dose
 * field also to an implant (osteoradionecrosis risk around it). Marking a
 * tooth missing drops what it can no longer carry.
 *
 * Pure module: no DOM. Kept apart from oncology.ts, which imports only the
 * cleaner from here.
 */

import { ExaminationSession, FdiToothNumber } from "./types";
import { sessionTeeth } from "./dentition";
import { isToothMissing, isImplantTooth } from "./tooth-status";
import type { OncologyData, OncPhase } from "./oncology";

export type ExtractReason = "caries" | "periodontal" | "periapical" | "partial" | "fracture" | "prognosis" | "other";
export const EXTRACT_REASONS: ExtractReason[] = ["caries", "periodontal", "periapical", "partial", "fracture", "prognosis", "other"];
export const EXTRACT_REASON_LABELS: Record<ExtractReason, string> = {
  caries: "neozdravljiv karies",
  periodontal: "napredovala parodontalna bolezen",
  periapical: "periapikalni proces",
  partial: "delno izrasel ali impaktiran zob",
  fracture: "fraktura zoba ali korenine",
  prognosis: "dvomljiva prognoza v polju visoke doze",
  other: "drug razlog",
};

export type AfterAction = "fill" | "endo" | "crown" | "extract" | "monitor";
export const AFTER_ACTIONS: AfterAction[] = ["fill", "endo", "crown", "extract", "monitor"];
export const AFTER_LABELS: Record<AfterAction, string> = {
  fill: "zalivka", endo: "endodontsko zdravljenje", crown: "prevleka", extract: "ekstrakcija", monitor: "spremljanje",
};
/** Marks on the chart (the extraction before RT is "EX", in red) */
export const AFTER_SHORT: Record<AfterAction, string> = { fill: "Z", endo: "E", crown: "K", extract: "X", monitor: "S" };
const ALONE: AfterAction[] = ["extract", "monitor"];

export interface OncToothPlan {
  extract?: ExtractReason;
  /** In AFTER_ACTIONS order; never empty when present */
  after?: AfterAction[];
  highDose?: true;
}

export type OncTeeth = Partial<Record<FdiToothNumber, OncToothPlan>>;

/** Days before healing after an extraction counts as enough before RT starts */
export const EXTRACT_HEALING_DAYS = 14;

// ── Cleaning ──────────────────────────────────────────────────────

/** "endo+crown", ["crown","endo"], … → canonical list; an alone action wins over the rest. */
export function cleanAfter(v: unknown): AfterAction[] {
  const parts = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[+,;\s]+/) : [];
  const set = new Set(parts.map((x) => String(x).trim()).filter((x): x is AfterAction => AFTER_ACTIONS.includes(x as AfterAction)));
  const alone = ALONE.find((a) => set.has(a));
  return alone ? [alone] : AFTER_ACTIONS.filter((a) => set.has(a));
}

export function cleanOncToothPlan(v: unknown): OncToothPlan | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const out: OncToothPlan = {};
  if (EXTRACT_REASONS.includes(x.extract as ExtractReason)) out.extract = x.extract as ExtractReason;
  const after = cleanAfter(x.after);
  if (after.length) out.after = after;
  if (x.highDose === true || x.highDose === 1 || x.highDose === "1") out.highDose = true;
  return Object.keys(out).length ? out : null;
}

export function normalizeOncTeeth(v: unknown): OncTeeth {
  const out: OncTeeth = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, p] of Object.entries(v as Record<string, unknown>)) {
    const t = Number(k);
    const c = cleanOncToothPlan(p);
    if (Number.isInteger(t) && c) out[t as FdiToothNumber] = c;
  }
  return out;
}

// ── Per tooth ─────────────────────────────────────────────────────

/** natural: extraction and after-treatment plans; field: the high-dose field. */
export function oncToothAllowed(s: ExaminationSession, t: FdiToothNumber): { natural: boolean; field: boolean } {
  const natural = !isToothMissing(s, t);
  return { natural, field: natural || isImplantTooth(s.icdas?.[t]) };
}

export function getOncToothPlan(s: ExaminationSession, t: FdiToothNumber): OncToothPlan {
  return s.oncology?.teeth?.[t] || {};
}

function store(o: OncologyData, t: FdiToothNumber, p: OncToothPlan): void {
  if (!o.teeth) o.teeth = {};
  if (Object.keys(p).length) o.teeth[t] = p;
  else delete o.teeth[t];
}

/** Set or clear the extraction reason before RT. */
export function setExtractPlan(o: OncologyData, t: FdiToothNumber, reason: ExtractReason | null): void {
  const p: OncToothPlan = { ...(o.teeth?.[t] || {}) };
  if (reason && EXTRACT_REASONS.includes(reason)) p.extract = reason;
  else delete p.extract;
  store(o, t, p);
}

/** Toggle one after-treatment action: extract and monitor replace the rest; fill, endo and crown combine. */
export function toggleAfterAction(o: OncologyData, t: FdiToothNumber, a: AfterAction): void {
  const p: OncToothPlan = { ...(o.teeth?.[t] || {}) };
  const cur = p.after || [];
  let next: AfterAction[];
  if (cur.includes(a)) next = cur.filter((x) => x !== a);
  else if (ALONE.includes(a)) next = [a];
  else next = AFTER_ACTIONS.filter((x) => x === a || (cur.includes(x) && !ALONE.includes(x)));
  if (next.length) p.after = next;
  else delete p.after;
  store(o, t, p);
}

export function setHighDose(o: OncologyData, t: FdiToothNumber, on: boolean): void {
  const p: OncToothPlan = { ...(o.teeth?.[t] || {}) };
  if (on) p.highDose = true;
  else delete p.highDose;
  store(o, t, p);
}

export const isUpperTooth = (t: FdiToothNumber): boolean => [1, 2, 5, 6].includes(Math.floor(t / 10));

/**
 * Put every tooth of a jaw that can be in the field into it, or take them all
 * out when they are all in already. Returns the new state (true = in).
 */
export function toggleJawHighDose(s: ExaminationSession, upper: boolean): boolean {
  const o = s.oncology!;
  const teeth = sessionTeeth(s).filter((t) => isUpperTooth(t) === upper && oncToothAllowed(s, t).field);
  const allIn = teeth.length > 0 && teeth.every((t) => o.teeth?.[t]?.highDose);
  for (const t of teeth) setHighDose(o, t, !allIn);
  return !allIn;
}

/** Drop what a tooth can no longer carry (it became missing, an implant or a pontic). */
export function syncOncologyTooth(s: ExaminationSession, t: FdiToothNumber): void {
  const o = s.oncology;
  const cur = o?.teeth?.[t];
  if (!o || !cur) return;
  const ok = oncToothAllowed(s, t);
  const p: OncToothPlan = { ...cur };
  if (!ok.natural) {
    delete p.extract;
    delete p.after;
  }
  if (!ok.field) delete p.highDose;
  store(o, t, p);
}

// ── Summary ───────────────────────────────────────────────────────

export interface OncPlanSummary {
  extract: { tooth: FdiToothNumber; reason: ExtractReason }[];
  after: Record<AfterAction, FdiToothNumber[]>;
  /** Teeth with any after-treatment action */
  afterTeeth: FdiToothNumber[];
  highDose: FdiToothNumber[];
  /** In the high-dose field with an extraction in the after-treatment plan */
  highDoseExtractAfter: FdiToothNumber[];
}

/** Over the teeth of the session's dentition, in the stored tooth order (as the workbook columns). */
export function summarizeOncPlan(s: ExaminationSession): OncPlanSummary {
  const out: OncPlanSummary = {
    extract: [], after: { fill: [], endo: [], crown: [], extract: [], monitor: [] }, afterTeeth: [], highDose: [], highDoseExtractAfter: [],
  };
  const teeth = s.oncology?.teeth || {};
  for (const t of sessionTeeth(s)) {
    const p = teeth[t];
    if (!p) continue;
    if (p.extract) out.extract.push({ tooth: t, reason: p.extract });
    if (p.after?.length) {
      out.afterTeeth.push(t);
      for (const a of p.after) out.after[a].push(t);
    }
    if (p.highDose) out.highDose.push(t);
    if (p.highDose && p.after?.includes("extract")) out.highDoseExtractAfter.push(t);
  }
  return out;
}

export function hasOncPlan(s: ExaminationSession): boolean {
  const x = summarizeOncPlan(s);
  return x.extract.length + x.afterTeeth.length + x.highDose.length > 0;
}

const dayOf = (iso: string): number | null =>
  /^\d{4}-\d{2}-\d{2}/.test(iso) ? Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000 : null;

/** Days from the exam to the first RT day (negative once RT has started); null without both dates. */
export function daysToRtStart(o: OncologyData, examDate: string): number | null {
  const ex = dayOf(String(examDate || "")), st = dayOf(String(o.values.rtStart || ""));
  return ex === null || st === null ? null : st - ex;
}

/**
 * Notes on the plan. `phase` is the phase in use (the clinician's, else the
 * suggestion), passed in so this module needs nothing from oncology.ts at run time.
 */
export function oncPlanWarnings(s: ExaminationSession, examDate: string, phase: OncPhase | null): string[] {
  const o = s.oncology;
  if (!o) return [];
  const x = summarizeOncPlan(s), w: string[] = [];
  const d = daysToRtStart(o, examDate);
  if (x.extract.length) {
    if (d !== null && d >= 0 && d < EXTRACT_HEALING_DAYS)
      w.push(`Do začetka obsevanja ${d === 0 ? "ni več dni" : `je ${d} ${d === 1 ? "dan" : d === 2 ? "dneva" : d <= 4 ? "dnevi" : "dni"}`}; po ekstrakciji je za celjenje priporočenih vsaj ${EXTRACT_HEALING_DAYS} dni.`);
    if ((d !== null && d < 0) || (d === null && (phase === "during" || phase === "after")))
      w.push("Načrtovane so ekstrakcije pred obsevanjem, obsevanje pa se je že začelo.");
  }
  if (x.highDoseExtractAfter.length)
    w.push(`Ekstrakcija po obsevanju v polju visoke doze (${x.highDoseExtractAfter.join(", ")}): tveganje za osteoradionekrozo.`);
  return w;
}

// ── Workbook ──────────────────────────────────────────────────────

/** Per-tooth columns: reason code, after actions joined by "+", 1 when in the high-dose field. */
export function oncToothColumns(t: FdiToothNumber): string[] {
  return [`onc_extract_${t}`, `onc_after_${t}`, `onc_hd_${t}`];
}

export function oncToothCells(s: ExaminationSession, t: FdiToothNumber): (string | number | null)[] {
  const p = getOncToothPlan(s, t);
  return [p.extract || "", p.after?.join("+") || "", p.highDose ? 1 : null];
}

export function oncTeethFromRow(raw: (name: string) => unknown, teeth: FdiToothNumber[]): OncTeeth {
  const m: Record<string, unknown> = {};
  for (const t of teeth) m[t] = { extract: raw(`onc_extract_${t}`), after: raw(`onc_after_${t}`), highDose: raw(`onc_hd_${t}`) };
  return normalizeOncTeeth(m);
}

export const ONC_PLAN_COLUMNS = [
  "onc_extract_n", "onc_extract_teeth",
  "onc_after_teeth_n", ...AFTER_ACTIONS.map((a) => `onc_after_${a}_n`),
  "onc_hd_n", "onc_hd_teeth", "onc_hd_extract_after_teeth", "onc_days_to_rt_start",
];

export function oncPlanRow(s: ExaminationSession): (number | string | null)[] {
  const x = summarizeOncPlan(s);
  return [
    x.extract.length, x.extract.map((e) => e.tooth).join(", "),
    x.afterTeeth.length, ...AFTER_ACTIONS.map((a) => x.after[a].length),
    x.highDose.length, x.highDose.join(", "), x.highDoseExtractAfter.join(", "),
    s.oncology ? daysToRtStart(s.oncology, s.patient?.date || "") : null,
  ];
}
