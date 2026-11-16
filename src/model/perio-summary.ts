/**
 * Periodontal summaries computed from the probing tab: probing depth (PPD)
 * mean, max and site counts by band, furcation entrances by grade, bleeding on
 * probing (BOP %) and the tooth count, also on the 28-tooth basis.
 *
 * PPD bands, both sets reported (plan decision Q-H1):
 *   <4, 4–<6, ≥6  — the 2018 classification's staging cut-offs
 *   ≥5            — the specialist (Marhl) study
 *   ≥5.5          — CPITN code 4, used by the epidemiology study
 * The 28-tooth basis leaves out third molars (Q-H2); it applies to a
 * permanent dentition only.
 *
 * Sites are counted on teeth whose probing is switched on: missing teeth and
 * implants (ICDAS 90/91) have it switched off.
 *
 * API and SBI follow the epidemiology study's per-tooth marks (% of teeth):
 *   API  a tooth with plaque on its mesial or distal VPI surface
 *        (approximal plaque, after Lange)
 *   SBI  a tooth with any GBI surface bleeding (a yes/no reading of the
 *        sulcus bleeding index, not Mühlemann's graded score)
 * Denominator: the teeth present on that chart, as for VPI and GBI.
 *
 * Recession and CAL (slice 7, see recession.ts): REC mean/max over the sites
 * with a recession entered; CAL = PPD + REC (negative kept) over the sites
 * with both; interdental CAL over the mesial and distal sites only, with the
 * tooth that has the highest (the first in chart order on a tie).
 *
 * Pure module: no DOM.
 */

import { ExaminationSession, FdiToothNumber } from "./types";
import { PROBING_ALL_SITES } from "./constants";
import { isPrimaryTooth, sessionDentition, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";
import { INTERDENTAL_SITES, calOf, getRecession } from "./recession";

export interface BandCount {
  count: number;
  /** % of the sites measured, one decimal */
  pct: number;
}

export interface PpdBands {
  lt4: BandCount;
  from4to6: BandCount;
  ge6: BandCount;
  ge5: BandCount;
  ge5_5: BandCount;
}

export interface PerioSummary {
  /** Sites with a depth entered, out of `sitesPossible` (6 per probed tooth). */
  sitesMeasured: number;
  sitesPossible: number;
  /** mm, two decimals; null when no depth is entered */
  ppdMean: number | null;
  ppdMax: number | null;
  bands: PpdBands;
  furcation: {
    /** Entrances graded 1, 2, 3 on present molars */
    grade1: number;
    grade2: number;
    grade3: number;
    /** Molars with at least one entrance ≥ 1 */
    teethAffected: number;
  };
  /** Recession and CAL; nulls when nothing of the kind is entered */
  rec: SiteStats;
  cal: SiteStats;
  /** Highest interdental CAL and its tooth */
  calInterdentalMax: number | null;
  calInterdentalMaxTooth: FdiToothNumber | null;
  bop: BopStats;
  /** % of teeth, one decimal; null when no tooth is charted */
  api: ToothShare | null;
  sbi: ToothShare | null;
  /** All charted teeth that are not missing (implants count as missing) */
  teethPresent: number;
  /** Permanent teeth without third molars; null unless the dentition is permanent */
  teethPresent28: number | null;
  teethMissing28: number | null;
}

export interface SiteStats {
  sites: number;
  /** mm, two decimals */
  mean: number | null;
  max: number | null;
}

export interface ToothShare {
  teeth: number;
  of: number;
  pct: number;
}

export interface BopStats {
  bleedingSites: number;
  totalSites: number;
  /** One decimal; 0 when no tooth is probed */
  pct: number;
}

const pct1 = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 1000) / 10 : 0);

/** BOP over every site of the teeth whose probing is switched on (= FMBS). */
export function computeBopStats(s: ExaminationSession): BopStats {
  let totalSites = 0;
  let bleedingSites = 0;
  if (s.bop && s.probing) {
    for (const t of sessionTeeth(s)) {
      if (!s.probing[t].present) continue;
      const tooth = s.bop[t] as unknown as Record<string, boolean> | undefined;
      for (const site of PROBING_ALL_SITES) {
        totalSites++;
        if (tooth?.[site]) bleedingSites++;
      }
    }
  }
  return { bleedingSites, totalSites, pct: pct1(bleedingSites, totalSites) };
}

/** API mark: plaque on the tooth's mesial or distal VPI surface. */
export function hasApproximalPlaque(s: ExaminationSession, t: FdiToothNumber): boolean {
  const p = s.plaque?.[t];
  return !!p && p.present && (p.mesial || p.distal);
}

function toothShare(s: ExaminationSession, marked: (t: FdiToothNumber) => boolean, present: (t: FdiToothNumber) => boolean): ToothShare | null {
  const teeth = sessionTeeth(s).filter(present);
  if (!teeth.length) return null;
  const n = teeth.filter(marked).length;
  return { teeth: n, of: teeth.length, pct: pct1(n, teeth.length) };
}

export function computeApi(s: ExaminationSession): ToothShare | null {
  return toothShare(s, (t) => hasApproximalPlaque(s, t), (t) => !!s.plaque?.[t]?.present);
}

export function computeSbi(s: ExaminationSession): ToothShare | null {
  const g = (t: FdiToothNumber) => s.bleeding?.[t];
  return toothShare(
    s,
    (t) => { const b = g(t); return !!b && (b.mesial || b.distal || b.buccal || b.lingual); },
    (t) => !!g(t)?.present
  );
}

export function countPresentTeeth(s: ExaminationSession): number {
  return sessionTeeth(s).filter((t) => !isToothMissing(s, t)).length;
}

/** Whether anything was recorded on the probing tab: a depth or a BOP tick. */
export function hasProbingData(s: ExaminationSession): boolean {
  if (!s.probing) return false;
  for (const t of sessionTeeth(s)) {
    const pd = s.probing[t];
    if (!pd.present) continue;
    const bop = s.bop?.[t] as unknown as Record<string, boolean> | undefined;
    for (const site of PROBING_ALL_SITES) {
      if ((pd[site] !== null && pd[site] !== undefined) || bop?.[site]) return true;
    }
  }
  return false;
}

/**
 * FDI Q7 "Krvavitev ob sondiranju" from BOP (plan decision Q-X1; before it was
 * taken from GBI). Null when nothing was probed — no GBI fallback.
 */
export function fdiBleedingFromBop(s: ExaminationSession): "lt10" | "10to50" | "gt50" | null {
  if (!hasProbingData(s)) return null;
  const { pct } = computeBopStats(s);
  if (pct < 10) return "lt10";
  if (pct <= 50) return "10to50";
  return "gt50";
}

/**
 * FDI Q8 from the probing depths: the deepest site, and above 5 mm whether
 * such teeth are under 30 % of the probed-on teeth (localised) or not.
 * Null when no depth was measured, so an unprobed mouth is not read as healthy.
 */
export function fdiProbingDepthFromProbing(s: ExaminationSession): "lt4" | "4to5" | "localized_gt5" | "generalized_gt5" | null {
  if (!s.probing) return null;
  let measured = 0, maxDepth = 0, teethGt5 = 0, presentTeeth = 0;
  for (const t of sessionTeeth(s)) {
    const pd = s.probing[t];
    if (!pd.present) continue;
    presentTeeth++;
    let hasGt5 = false;
    for (const site of PROBING_ALL_SITES) {
      const v = pd[site];
      if (v === null || v === undefined) continue;
      measured++;
      if (v > maxDepth) maxDepth = v;
      if (v > 5) hasGt5 = true;
    }
    if (hasGt5) teethGt5++;
  }
  if (!measured) return null;
  if (maxDepth < 4) return "lt4";
  if (maxDepth <= 5) return "4to5";
  return (teethGt5 / presentTeeth) * 100 < 30 ? "localized_gt5" : "generalized_gt5";
}

/**
 * The legacy per-tooth `probing_<t>_furcation` value (Q-X3): the highest
 * furcation entrance grade on a present molar, otherwise what the tooth held.
 */
export function legacyFurcationGrade(s: ExaminationSession, t: FdiToothNumber): number | null {
  const pd = s.probing[t];
  const entries = s.furcationInvolvement?.[t];
  if (!pd?.present || !entries || !entries.length) return pd ? pd.furcation : null;
  let max: number | null = null;
  for (const v of entries) if (v !== null && v !== undefined && (max === null || v > max)) max = v;
  return max;
}

function isThirdMolar(t: number): boolean {
  return !isPrimaryTooth(t) && t % 10 === 8;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function siteStats(x: { sites: number; sum: number; max: number | null }): SiteStats {
  return { sites: x.sites, mean: x.sites ? r2(x.sum / x.sites) : null, max: x.max };
}

export function computePerioSummary(s: ExaminationSession): PerioSummary {
  const teeth = sessionTeeth(s);
  let sitesMeasured = 0;
  let sitesPossible = 0;
  let sum = 0;
  let max: number | null = null;
  const n = { lt4: 0, from4to6: 0, ge6: 0, ge5: 0, ge5_5: 0 };
  const furcation = { grade1: 0, grade2: 0, grade3: 0, teethAffected: 0 };
  const rec = { sites: 0, sum: 0, max: null as number | null };
  const cal = { sites: 0, sum: 0, max: null as number | null };
  let idMax: number | null = null;
  let idTooth: FdiToothNumber | null = null;

  for (const t of teeth) {
    const pd = s.probing?.[t];
    if (!pd || !pd.present) continue;
    sitesPossible += PROBING_ALL_SITES.length;
    for (const site of PROBING_ALL_SITES) {
      const d = pd[site];
      if (d === null || d === undefined) continue;
      sitesMeasured++;
      sum += d;
      if (max === null || d > max) max = d;
      if (d < 4) n.lt4++;
      else if (d < 6) n.from4to6++;
      else n.ge6++;
      if (d >= 5) n.ge5++;
      if (d >= 5.5) n.ge5_5++;
    }
    for (const site of PROBING_ALL_SITES) {
      const r = getRecession(s, t, site);
      if (r !== null) {
        rec.sites++;
        rec.sum += r;
        if (rec.max === null || r > rec.max) rec.max = r;
      }
      const c = calOf(pd[site], r);
      if (c === null) continue;
      cal.sites++;
      cal.sum += c;
      if (cal.max === null || c > cal.max) cal.max = c;
      if (INTERDENTAL_SITES.includes(site) && (idMax === null || c > idMax)) {
        idMax = c;
        idTooth = t;
      }
    }
    const entries = s.furcationInvolvement?.[t];
    if (entries) {
      let affected = false;
      for (const v of entries) {
        if (v === 1) furcation.grade1++;
        else if (v === 2) furcation.grade2++;
        else if (v === 3) furcation.grade3++;
        if (v !== null && v !== undefined && v >= 1) affected = true;
      }
      if (affected) furcation.teethAffected++;
    }
  }

  const band = (count: number): BandCount => ({ count, pct: pct1(count, sitesMeasured) });

  let teethPresent28: number | null = null;
  let teethMissing28: number | null = null;
  if (sessionDentition(s) === "permanent") {
    teethPresent28 = 0;
    teethMissing28 = 0;
    for (const t of teeth) {
      if (isPrimaryTooth(t) || isThirdMolar(t)) continue;
      if (isToothMissing(s, t)) teethMissing28++;
      else teethPresent28++;
    }
  }

  return {
    sitesMeasured,
    sitesPossible,
    ppdMean: sitesMeasured > 0 ? Math.round((sum / sitesMeasured) * 100) / 100 : null,
    ppdMax: max,
    bands: {
      lt4: band(n.lt4),
      from4to6: band(n.from4to6),
      ge6: band(n.ge6),
      ge5: band(n.ge5),
      ge5_5: band(n.ge5_5),
    },
    furcation,
    rec: siteStats(rec),
    cal: siteStats(cal),
    calInterdentalMax: idMax,
    calInterdentalMaxTooth: idTooth,
    bop: computeBopStats(s),
    api: computeApi(s),
    sbi: computeSbi(s),
    teethPresent: countPresentTeeth(s),
    teethPresent28,
    teethMissing28,
  };
}

/** Workbook columns, computed and never read back. Order matches `perioSummaryRow`. */
export const PERIO_SUMMARY_COLUMNS = [
  "perio_ppd_sites_n", "perio_ppd_mean_mm", "perio_ppd_max_mm",
  "perio_ppd_lt4_n", "perio_ppd_lt4_pct",
  "perio_ppd_4to6_n", "perio_ppd_4to6_pct",
  "perio_ppd_ge6_n", "perio_ppd_ge6_pct",
  "perio_ppd_ge5_n", "perio_ppd_ge5_pct",
  "perio_ppd_ge5_5_n", "perio_ppd_ge5_5_pct",
  "perio_furc_grade1_n", "perio_furc_grade2_n", "perio_furc_grade3_n", "perio_furc_teeth_n",
  "teeth_present_28", "teeth_missing_28",
  "api_teeth_pct", "sbi_teeth_pct",
  "perio_rec_sites_n", "perio_rec_mean_mm", "perio_rec_max_mm",
  "perio_cal_sites_n", "perio_cal_mean_mm", "perio_cal_max_mm",
  "perio_cal_interdental_max_mm", "perio_cal_interdental_max_tooth",
];

export function perioSummaryRow(s: ExaminationSession): (number | null)[] {
  const p = computePerioSummary(s);
  // Nothing measured: leave the PPD cells empty rather than 0
  const probed = p.sitesMeasured > 0;
  const b = (x: BandCount) => (probed ? [x.count, x.pct] : [null, null]);
  return [
    p.sitesMeasured, p.ppdMean, p.ppdMax,
    ...b(p.bands.lt4), ...b(p.bands.from4to6), ...b(p.bands.ge6), ...b(p.bands.ge5), ...b(p.bands.ge5_5),
    p.furcation.grade1, p.furcation.grade2, p.furcation.grade3, p.furcation.teethAffected,
    p.teethPresent28, p.teethMissing28,
    p.api ? p.api.pct : null, p.sbi ? p.sbi.pct : null,
    p.rec.sites, p.rec.mean, p.rec.max,
    p.cal.sites, p.cal.mean, p.cal.max,
    p.calInterdentalMax, p.calInterdentalMaxTooth,
  ];
}
