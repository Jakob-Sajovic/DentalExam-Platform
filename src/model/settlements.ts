/**
 * Settlement lookup for "Kraj bivanja": a search over the SURS list of
 * settlements that returns the municipality (občina), the statistical region
 * and the municipality's degree of urbanisation (DEGURBA).
 *
 * The list itself is generated (tools/build-settlements.py) and loaded on
 * demand; this module only reads the rows it is handed.
 *
 * Pure module: no DOM.
 */

import { STAT_REGIONS, StatRegion, SursSettlementType } from "./demographics";

/** One generated row: [občina code, name, region index, DEGURBA, "code;name;population[;1]|…"]. */
export type MunicipalityRow = [string, string, number, number, string];

export interface SettlementEntry {
  /** SURS code: 3 digits of the municipality + 3 of the settlement. */
  code: string;
  name: string;
  municipality: string;
  region: StatRegion;
  /** Eurostat degree of urbanisation of the municipality: 1, 2 or 3. */
  degurba: number;
  population: number;
  /** On SURS's list of urban settlements (mestna naselja). */
  urban: boolean;
  /** Settlement type computed from the list's year (sursTypeOf). */
  sursType: SursSettlementType;
  /** Folded name variants to search (both halves of a bilingual name). */
  keys: string[];
}

/** Lower case without diacritics, punctuation as spaces: "Šmarje-Sap" → "smarje sap". */
export function foldText(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** SURS code of the settlement Ljubljana. */
const LJUBLJANA_CODE = "061011";

/**
 * The settlement type in the five classes of SURS's person samples, as the
 * epidemiology study records it. SURS publishes neither the class of each
 * settlement nor the limit between smaller and larger urban settlements, so
 * this is computed (rule agreed with Jakob, 2026-11-11) from public data of
 * the list's year:
 *   Ljubljana                       the settlement Ljubljana
 *   mesta z vsaj 10.000 prebivalci  10 000 inhabitants or more
 *   večja urbana naselja            on SURS's urban list, 3 000–9 999
 *   manjša urbana naselja           on SURS's urban list, under 3 000
 *   neurbana naselja                every other settlement
 * 3 000 is SURS's first criterion for an urban settlement and the legal
 * threshold for a town. The result changes with each year's population.
 */
export function sursTypeOf(code: string, population: number, urban: boolean): SursSettlementType {
  if (code === LJUBLJANA_CODE) return "LJUBLJANA";
  if (population >= 10000) return "MESTA Z VSAJ 10.000 PREBIVALCI";
  if (!urban) return "NEURBANA NASELJA";
  return population >= 3000 ? "VEČJA URBANA NASELJA" : "MANJŠA URBANA NASELJA";
}

export function buildSettlementIndex(rows: MunicipalityRow[]): SettlementEntry[] {
  const out: SettlementEntry[] = [];
  for (const [mCode, mName, regionIndex, degurba, packed] of rows) {
    const region = STAT_REGIONS[regionIndex];
    for (const item of packed.split("|")) {
      const [sCode, name, pop, urbanMark] = item.split(";");
      const population = Number(pop) || 0;
      const urban = urbanMark === "1";
      const whole = foldText(name);
      const keys = [whole];
      // "Koper/Capodistria" is also found by its second name
      for (const half of name.split("/").slice(1)) {
        const k = foldText(half);
        if (k && !keys.includes(k)) keys.push(k);
      }
      const code = mCode + sCode;
      out.push({ code, name, municipality: mName, region, degurba, population, urban, sursType: sursTypeOf(code, population, urban), keys });
    }
  }
  return out;
}

/**
 * Settlements matching what was typed, best first: an exact name, then names
 * that start with it, then names with a word that starts with it, then any
 * other place it appears; larger settlements first within each group.
 * Fewer than two letters return nothing.
 */
export function searchSettlements(index: SettlementEntry[], query: string, limit = 8): SettlementEntry[] {
  const q = foldText(query);
  if (q.length < 2) return [];
  const hits: [number, SettlementEntry][] = [];
  for (const e of index) {
    let best = 9;
    for (const k of e.keys) {
      const rank = k === q ? 0 : k.startsWith(q) ? 1 : k.includes(" " + q) ? 2 : k.includes(q) ? 3 : 9;
      if (rank < best) best = rank;
    }
    if (best < 9) hits.push([best, e]);
  }
  hits.sort((a, b) => a[0] - b[0] || b[1].population - a[1].population || a[1].name.localeCompare(b[1].name, "sl"));
  return hits.slice(0, limit).map((h) => h[1]);
}

/** The entry with this SURS code, if the list has it. */
export function settlementByCode(index: SettlementEntry[], code: string): SettlementEntry | null {
  return index.find((e) => e.code === code) || null;
}

/** "Brezje — občina Radovljica" (the municipality tells same-named settlements apart). */
export function settlementLabel(e: SettlementEntry): string {
  return `${e.name} — občina ${e.municipality}`;
}
