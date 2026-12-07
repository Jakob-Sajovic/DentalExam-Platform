/**
 * Drug picker for Anamneza (plan P3, clinical team 2026-12-04): a search over
 * the medicines of the Slovenian register (CBZ), like the settlement lookup on
 * Preiskovanec. Picking a medicine fills its ATC code and active substance;
 * the patient's dose stays a separate, typed field. Medicines not on the list
 * are typed freely.
 *
 * The list itself is generated (tools/build-drugs.py) and loaded on demand;
 * this module only reads the rows it is handed.
 *
 * Pure module: no DOM.
 */

import { foldText } from "./settlements";
import type { MedicationClass } from "./anamnesis";

/** One medicine the patient takes, as stored in the record. */
export interface MedicationEntry {
  /** As picked from the list (name, strength, form) or typed */
  name: string;
  /** ATC code from the list; empty for a typed name */
  atc: string;
  /** Active substance from the list; empty for a typed name */
  substance: string;
  /** Dose and frequency, typed (e.g. "1 tbl zjutraj") */
  dose: string;
}

export interface DrugEntry {
  name: string;
  atc: string;
  substance: string;
  /** Folded name and substance, searched */
  nameKey: string;
  substanceKey: string;
}

export function buildDrugIndex(rows: [string, string, number][], substances: string[]): DrugEntry[] {
  return rows.map(([name, atc, s]) => {
    const substance = substances[s] || "";
    return { name, atc, substance, nameKey: foldText(name), substanceKey: foldText(substance) };
  });
}

/**
 * Medicines matching what was typed, best first: names that start with it,
 * then active substances that start with it, then a later word of the name or
 * substance, then any other place; shorter (plainer) names first within each
 * group. Several words must all match. Fewer than two letters return nothing.
 */
export function searchDrugs(index: DrugEntry[], query: string, limit = 10): DrugEntry[] {
  const q = foldText(query);
  if (q.length < 2) return [];
  const words = q.split(" ");
  const hits: [number, DrugEntry][] = [];
  for (const e of index) {
    const both = e.nameKey + " | " + e.substanceKey;
    if (!words.every((w) => both.includes(w))) continue;
    const rank = e.nameKey.startsWith(q)
      ? 0
      : e.substanceKey.startsWith(q)
        ? 1
        : (" " + e.nameKey).includes(" " + q) || (" " + e.substanceKey).includes(" " + q)
          ? 2
          : 3;
    hits.push([rank, e]);
  }
  hits.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length || a[1].name.localeCompare(b[1].name, "sl"));
  return hits.slice(0, limit).map((h) => h[1]);
}

/**
 * Medication classes on Anamneza that an ATC code belongs to (ATC/DDD
 * groups). Picking a medicine ticks these; it never unticks one. Combination
 * products tick every class they contain where the ATC code says so.
 */
const ATC_CLASSES: [string, MedicationClass[]][] = [
  ["A10", ["antidiabetics"]],
  ["A02BC", ["ppi"]],
  ["B01A", ["anticoagulants"]],
  ["C02", ["antihypertensives"]],
  ["C03", ["antihypertensives"]],
  ["C07FB", ["antihypertensives", "calciumChannelBlockers"]],
  ["C07", ["antihypertensives"]],
  ["C08", ["antihypertensives", "calciumChannelBlockers"]],
  ["C09BB", ["antihypertensives", "calciumChannelBlockers"]],
  ["C09DB", ["antihypertensives", "calciumChannelBlockers"]],
  ["C09BX", ["antihypertensives", "calciumChannelBlockers"]],
  ["C09DX", ["antihypertensives", "calciumChannelBlockers"]],
  ["C09", ["antihypertensives"]],
  ["C10AA", ["statins"]],
  ["C10BA", ["statins"]],
  ["C10BX", ["statins"]],
  ["H02", ["corticosteroids"]],
  ["H03", ["thyroid"]],
  ["L04", ["immunosuppressants"]],
  ["M01A", ["nsaids"]],
  ["M05BA", ["antiresorptives"]],
  ["M05BB", ["antiresorptives"]],
  ["M05BX04", ["antiresorptives"]],
  ["N02", ["analgesics"]],
  ["N03", ["antiepileptics"]],
  ["N06A", ["antidepressants"]],
];

export function classesForAtc(atc: string): MedicationClass[] {
  const code = atc.trim().toUpperCase();
  if (!code) return [];
  // The longest matching prefix wins (C07FB before C07)
  let best: [string, MedicationClass[]] | null = null;
  for (const entry of ATC_CLASSES) if (code.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
  return best ? [...best[1]] : [];
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** Keeps well-formed entries; an entry needs a name or a dose. */
export function normalizeMedicationList(v: unknown): MedicationEntry[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((e) => e && typeof e === "object")
    .map((e) => ({ name: str(e.name), atc: str(e.atc).toUpperCase(), substance: str(e.substance), dose: str(e.dose) }));
}

/** Entries with something in them (an added row left empty does not count). */
export function filledMedications(list: MedicationEntry[]): MedicationEntry[] {
  return list.filter((e) => e.name.trim() || e.dose.trim());
}

/** "Lekadol 500 mg tablete — 1 tbl po potrebi" */
export function medicationLine(e: MedicationEntry): string {
  return [e.name.trim(), e.dose.trim()].filter(Boolean).join(" — ");
}
