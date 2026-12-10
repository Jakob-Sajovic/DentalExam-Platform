/**
 * Periodontal additions of plan P8 (the Parodont split): suppuration per
 * probing site (Parodontalni status), radiographic bone loss per tooth and the
 * prognosis per tooth (Parodontalna diagnoza).
 *
 * Sources: the plan (§2 rows 11–12, §3 "Periodontium ↔ ICDAS" and "Bone loss
 * → staging"); docs/PROTOCOL_GAPS.md §2.6: suppuration "teeth / sites" (PA,
 * SK "iztisk gnoja"); RTG resorption per tooth mesially and distally as a
 * fraction of the root plus horizontal / vertical, e.g. "½ H", "⅔ V" (SK, PA);
 * prognosis per tooth 1–4 with the written criteria of the periodontal
 * protocol (PA), and its lists of general and local prognostic factors.
 *
 * Bone loss: one value per side (M, D), % of the root length (0–100); the
 * fraction buttons store 0, 25, 33, 50, 67, 75. Staging takes the worst
 * permanent tooth (staging.ts, boneLossForStaging).
 *
 * Prognosis: chosen by the clinician only. The factors beside it are hints
 * read from the other tabs; nothing sets the prognosis. A tick "previsni rob"
 * (overhanging restoration margin) is kept here as a local factor.
 *
 * Which teeth: suppuration on any tooth with probing (as BOP); bone loss and
 * prognosis on present permanent teeth (the periodontal diagnosis is for the
 * permanent dentition, like staging). Missing teeth, implants and pontics are
 * locked, and a tooth that becomes missing loses its entries.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber, ProbingSite } from "./types";
import { STORED_TEETH, isPrimaryTooth, sessionTeeth } from "./dentition";
import { isToothMissing } from "./tooth-status";
import { INTERDENTAL_SITES, calAt } from "./recession";
import { getMobility } from "./tooth-loss";
import { getEndoTooth, lesionStatus } from "./endo";
import { fdiDiabetesFromAnamnesis, fdiSmokingFromAnamnesis, normalizeAnamnesis } from "./anamnesis";
import { effectiveAge, normalizeDemographics } from "./demographics";

// ── Labels ─────────────────────────────────────────────────────────

export const SUPP_SITES: ProbingSite[] = ["distoBuccal", "buccal", "mesioBuccal", "distoLingual", "lingual", "mesioLingual"];
/** Short site codes for the workbook cell and the report. */
export const SITE_CODE: Record<ProbingSite, string> = {
  distoBuccal: "db", buccal: "b", mesioBuccal: "mb", distoLingual: "dl", lingual: "l", mesioLingual: "ml",
};
export const SITE_SHORT: Record<ProbingSite, string> = {
  distoBuccal: "DB", buccal: "B", mesioBuccal: "MB", distoLingual: "DL", lingual: "L", mesioLingual: "ML",
};

export type BoneSideKey = "m" | "d";
export const BONE_SIDES: BoneSideKey[] = ["m", "d"];
export const BONE_SIDE_LABELS: Record<BoneSideKey, string> = { m: "Mezialno", d: "Distalno" };
export type BoneType = "H" | "V";
export const BONE_TYPES: BoneType[] = ["H", "V"];
export const BONE_TYPE_LABELS: Record<BoneType, string> = { H: "horizontalna", V: "vertikalna" };

/** The fraction buttons: % of the root length. */
export const BONE_FRACTIONS: { pct: number; label: string }[] = [
  { pct: 0, label: "0" }, { pct: 25, label: "¼" }, { pct: 33, label: "⅓" },
  { pct: 50, label: "½" }, { pct: 67, label: "⅔" }, { pct: 75, label: "¾" },
];

export type Prognosis = 1 | 2 | 3 | 4;
export const PROGNOSES: Prognosis[] = [1, 2, 3, 4];
/** "Prognoza" is feminine; the protocol writes "1. dober". */
export const PROGNOSIS_LABELS: Record<Prognosis, string> = { 1: "dobra", 2: "ugodna", 3: "slaba", 4: "brezupna" };
/** The criteria of the periodontal protocol (PA), shortened. */
export const PROGNOSIS_CRITERIA: Record<Prognosis, string> = {
  1: "zdrav zob in obzobna tkiva z zadostno višino, dobra ustna higiena, redne kontrole",
  2: "do 25 % izgube prirastišča; dober nadzor etioloških dejavnikov, vodljiv in motiviran pacient; razcepišče 1. stopnje, če je omogočeno dobro čiščenje",
  3: "več kot 50 % resorpcije ob neugodni obliki korenine in/ali vertikalni resorpciji; razcepišče 2. stopnje, tudi če je omogočeno čiščenje",
  4: "huda izguba prirastišča; neugodno razmerje krona–korenina; razcepišče 2. ali 3. stopnje s slabim dostopom; majavost 2. stopnje, ki se povečuje; neugodna oblika korenin in medkoreninskih prostorov",
};

// ── Data ───────────────────────────────────────────────────────────

export interface BoneSide {
  /** % of the root length, 0–100 */
  pct?: number;
  type?: BoneType;
}
export interface BoneLossTooth {
  m?: BoneSide;
  d?: BoneSide;
}

export interface PerioDxData {
  /** Sites with suppuration (pus on probing); a tooth without any has no entry */
  suppuration: Partial<Record<FdiToothNumber, ProbingSite[]>>;
  bone: Partial<Record<FdiToothNumber, BoneLossTooth>>;
  prognosis: Partial<Record<FdiToothNumber, Prognosis>>;
  /** Overhanging restoration margin, a local prognostic factor */
  overhang: Partial<Record<FdiToothNumber, true>>;
}

export function makeDefaultPerioDx(): PerioDxData {
  return { suppuration: {}, bone: {}, prognosis: {}, overhang: {} };
}

export function cleanBonePct(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return undefined;
  return Math.round(Math.max(0, Math.min(100, n)));
}

function cleanSide(v: unknown): BoneSide | undefined {
  if (!v || typeof v !== "object") return undefined;
  const x = v as Record<string, unknown>;
  const out: BoneSide = {};
  const p = cleanBonePct(x.pct);
  if (p !== undefined) out.pct = p;
  if (BONE_TYPES.includes(x.type as BoneType)) out.type = x.type as BoneType;
  return Object.keys(out).length ? out : undefined;
}

const toothMap = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

/** Known teeth and values only; empty entries are dropped. */
export function normalizePerioDx(x: unknown): PerioDxData {
  const out = makeDefaultPerioDx();
  if (!x || typeof x !== "object") return out;
  const r = x as Record<string, unknown>;
  const supp = toothMap(r.suppuration), bone = toothMap(r.bone), prog = toothMap(r.prognosis), over = toothMap(r.overhang);
  for (const t of STORED_TEETH) {
    const sites = Array.isArray(supp[t]) ? SUPP_SITES.filter((s) => (supp[t] as unknown[]).includes(s)) : [];
    if (sites.length) out.suppuration[t] = sites;
    const b = bone[t] && typeof bone[t] === "object" ? (bone[t] as Record<string, unknown>) : null;
    if (b) {
      const m = cleanSide(b.m), d = cleanSide(b.d);
      if (m || d) out.bone[t] = { ...(m ? { m } : {}), ...(d ? { d } : {}) };
    }
    const p = typeof prog[t] === "string" && (prog[t] as string).trim() !== "" ? Number(prog[t]) : prog[t];
    if (PROGNOSES.includes(p as Prognosis)) out.prognosis[t] = p as Prognosis;
    if (over[t] === true || over[t] === 1 || over[t] === "1") out.overhang[t] = true;
  }
  return out;
}

export function hasPerioDx(d: PerioDxData | undefined): boolean {
  return !!d && [d.suppuration, d.bone, d.prognosis, d.overhang].some((m) => Object.keys(m).length > 0);
}

// ── Which teeth ────────────────────────────────────────────────────

/** Suppuration follows probing (as BOP). */
export function suppAllowed(s: ExaminationSession, t: FdiToothNumber): boolean {
  return !!s.probing?.[t]?.present && !isToothMissing(s, t);
}

/** Bone loss and prognosis: present permanent teeth. */
export function perioToothAllowed(s: ExaminationSession, t: FdiToothNumber): boolean {
  return !isPrimaryTooth(t) && !isToothMissing(s, t);
}

function rec(s: ExaminationSession): PerioDxData {
  if (!s.perioDx) s.perioDx = makeDefaultPerioDx();
  return s.perioDx;
}

// ── Suppuration ────────────────────────────────────────────────────

export function getSuppuration(s: ExaminationSession, t: FdiToothNumber): ProbingSite[] {
  return s.perioDx?.suppuration[t] || [];
}

export function setSuppuration(s: ExaminationSession, t: FdiToothNumber, site: ProbingSite, on: boolean): void {
  if (on && !suppAllowed(s, t)) return;
  const r = rec(s);
  const cur = new Set(r.suppuration[t] || []);
  if (on) cur.add(site);
  else cur.delete(site);
  const sites = SUPP_SITES.filter((x) => cur.has(x));
  if (sites.length) r.suppuration[t] = sites;
  else delete r.suppuration[t];
}

/** The probing reset clears suppuration with the rest of the chart. */
export function clearSuppuration(s: ExaminationSession): void {
  if (s.perioDx) s.perioDx.suppuration = {};
}

// ── Bone loss ──────────────────────────────────────────────────────

export function getBoneTooth(s: ExaminationSession, t: FdiToothNumber): BoneLossTooth {
  return s.perioDx?.bone[t] || {};
}

/** Set or clear the % or the type of one side; ignored for a locked tooth. */
export function setBoneValue(s: ExaminationSession, t: FdiToothNumber, side: BoneSideKey, k: keyof BoneSide, v: number | BoneType | null): void {
  if (v !== null && !perioToothAllowed(s, t)) return;
  const r = rec(s);
  const tooth: BoneLossTooth = { ...(r.bone[t] || {}) };
  const cur: BoneSide = { ...(tooth[side] || {}) };
  if (v === null) delete cur[k];
  else if (k === "pct") {
    const p = cleanBonePct(v);
    if (p === undefined) delete cur.pct;
    else cur.pct = p;
  } else if (BONE_TYPES.includes(v as BoneType)) cur.type = v as BoneType;
  if (Object.keys(cur).length) tooth[side] = cur;
  else delete tooth[side];
  if (tooth.m || tooth.d) r.bone[t] = tooth;
  else delete r.bone[t];
}

/** Worst % of the two sides; null when neither has one. */
export function boneToothPct(b: BoneLossTooth): number | null {
  const v = BONE_SIDES.map((k) => b[k]?.pct).filter((p): p is number => p !== undefined);
  return v.length ? Math.max(...v) : null;
}

/** "½" for a fraction value, else "40 %" (screen; the report uses %). */
export function bonePctLabel(pct: number): string {
  const f = BONE_FRACTIONS.find((x) => x.pct === pct && x.pct > 0);
  return f ? f.label : `${pct} %`;
}

export interface BoneWorst {
  pct: number;
  tooth: FdiToothNumber;
  side: BoneSideKey;
}

/** The worst side of the worst present permanent tooth (first in storage order on a tie); null without entries. */
export function boneWorst(s: ExaminationSession): BoneWorst | null {
  let out: BoneWorst | null = null;
  for (const t of STORED_TEETH) {
    const b = s.perioDx?.bone[t];
    if (!b || !perioToothAllowed(s, t)) continue;
    for (const side of BONE_SIDES) {
      const p = b[side]?.pct;
      if (p !== undefined && (out === null || p > out.pct)) out = { pct: p, tooth: t, side };
    }
  }
  return out;
}

/** Teeth with a vertical defect on either side. */
export function boneVerticalTeeth(s: ExaminationSession): FdiToothNumber[] {
  return STORED_TEETH.filter((t) => perioToothAllowed(s, t) && BONE_SIDES.some((k) => s.perioDx?.bone[t]?.[k]?.type === "V"));
}

// ── Prognosis ──────────────────────────────────────────────────────

export function getPrognosis(s: ExaminationSession, t: FdiToothNumber): Prognosis | null {
  return s.perioDx?.prognosis[t] ?? null;
}

export function setPrognosis(s: ExaminationSession, t: FdiToothNumber, p: Prognosis | null): void {
  if (p !== null && !perioToothAllowed(s, t)) return;
  const r = rec(s);
  if (p === null || !PROGNOSES.includes(p)) delete r.prognosis[t];
  else r.prognosis[t] = p;
}

export function setOverhang(s: ExaminationSession, t: FdiToothNumber, on: boolean): void {
  if (on && !perioToothAllowed(s, t)) return;
  const r = rec(s);
  if (on) r.overhang[t] = true;
  else delete r.overhang[t];
}

/** A tooth that became missing (any tab) loses its entries. */
export function syncToothPerioDx(s: ExaminationSession, t: FdiToothNumber): void {
  const d = s.perioDx;
  if (!d) return;
  if (d.suppuration[t] && !suppAllowed(s, t)) delete d.suppuration[t];
  if (!perioToothAllowed(s, t)) {
    delete d.bone[t];
    delete d.prognosis[t];
    delete d.overhang[t];
  }
}

export interface Factor {
  text: string;
  /** Speaks for a worse prognosis */
  adverse: boolean;
}

const dec = (v: number) => String(v).replace(".", ",");

/**
 * Local prognostic factors of one tooth, from this and the other tabs, in the
 * protocol's order (PD, CAL, mobility, furcation, bone loss, then
 * restorations, caries and the periapical state). Hints only.
 */
export function prognosisFactors(s: ExaminationSession, t: FdiToothNumber): Factor[] {
  const out: Factor[] = [];
  const pd = s.probing?.[t];
  if (pd?.present) {
    const depths = SUPP_SITES.map((k) => pd[k]).filter((v): v is number => typeof v === "number");
    if (depths.length) {
      const max = Math.max(...depths);
      out.push({ text: `globina do ${dec(max)} mm`, adverse: max >= 5 });
    }
    let cal: number | null = null;
    for (const site of INTERDENTAL_SITES) {
      const c = calAt(s, t, site);
      if (c !== null && (cal === null || c > cal)) cal = c;
    }
    if (cal !== null) out.push({ text: `interdentalni CAL do ${dec(cal)} mm`, adverse: cal >= 5 });
    const bop = SUPP_SITES.filter((k) => (s.bop?.[t] as unknown as Record<string, boolean> | undefined)?.[k]).length;
    if (bop) out.push({ text: `krvavitev na ${bop} od 6 mest`, adverse: bop >= 3 });
    const supp = getSuppuration(s, t).length;
    if (supp) out.push({ text: `supuracija na ${supp} mest${supp === 1 ? "u" : "ih"}`, adverse: true });
  }
  const mob = getMobility(s, t);
  if (mob !== null && mob > 0) out.push({ text: `majavost ${mob}`, adverse: mob >= 2 });
  const furc = (s.furcationInvolvement?.[t] || []).filter((v): v is NonNullable<typeof v> => v !== null && v !== undefined);
  const fmax = furc.length ? Math.max(...furc) : 0;
  if (fmax > 0) out.push({ text: `razcepišče ${fmax}. stopnje`, adverse: fmax >= 2 });
  const b = getBoneTooth(s, t);
  const bp = boneToothPct(b);
  const vertical = BONE_SIDES.some((k) => b[k]?.type === "V");
  if (bp !== null || vertical)
    out.push({ text: `izguba kosti${bp !== null ? ` ${bp} %` : ""}${vertical ? ", vertikalna" : ""}`, adverse: (bp ?? 0) > 50 || vertical });
  const icdas = s.icdas?.[t];
  if (icdas && icdas.status === "normal") {
    const surfaces = Object.values(icdas.surfaces);
    if (surfaces.some((x) => x.restoration === 7)) out.push({ text: "neustrezna zalivka (ICDAS 7)", adverse: true });
    if (surfaces.some((x) => x.caries !== null && x.caries >= 3)) out.push({ text: "karies (ICDAS 3 ali več)", adverse: true });
  }
  if (s.perioDx?.overhang[t]) out.push({ text: "previsni rob", adverse: true });
  if (s.findings?.teeth?.[t]?.inadequateProsthetic) out.push({ text: "neustrezna protetika", adverse: true });
  const e = getEndoTooth(s, t);
  if (e.rootFilled) out.push({ text: "koreninsko polnjen", adverse: false });
  if (e.pai !== undefined) out.push({ text: `PAI ${e.pai}`, adverse: e.pai >= 3 });
  else if (lesionStatus(e).lesion) out.push({ text: "periapikalna lezija", adverse: true });
  return out;
}

/** General prognostic factors known from the other tabs (age, smoking, diabetes, bruxism). */
export function prognosisGeneralFactors(s: ExaminationSession): Factor[] {
  const out: Factor[] = [];
  const age = effectiveAge(normalizeDemographics(s.demographics));
  if (age !== null) out.push({ text: `starost ${Math.floor(age)} let`, adverse: false });
  const a = normalizeAnamnesis(s.anamnesis);
  const smoking = fdiSmokingFromAnamnesis(a) ?? s.fdiQuestionnaire?.smoking ?? null;
  if (smoking === "lt10") out.push({ text: "kajenje, manj kot 10 cigaret na dan", adverse: true });
  else if (smoking === "10to15" || smoking === "gt15") out.push({ text: "kajenje, 10 ali več cigaret na dan", adverse: true });
  else if (smoking === "no") out.push({ text: "ne kadi", adverse: false });
  const diabetes = fdiDiabetesFromAnamnesis(a) ?? s.fdiQuestionnaire?.diabetes ?? null;
  if (diabetes === "well_controlled") out.push({ text: "sladkorna bolezen, dobro urejena", adverse: true });
  else if (diabetes === "poorly_controlled") out.push({ text: "sladkorna bolezen, slabo urejena", adverse: true });
  if (s.findings?.flags?.bruxism === true) out.push({ text: "bruksizem", adverse: true });
  return out;
}

// ── Summary ────────────────────────────────────────────────────────

export interface PerioDxSummary {
  suppSites: number;
  suppTeeth: FdiToothNumber[];
  /** Sites of the teeth with probing (6 each) */
  suppBase: number;
  suppPct: number | null;
  boneTeeth: FdiToothNumber[];
  boneWorst: BoneWorst | null;
  boneVertical: FdiToothNumber[];
  prognosis: Record<Prognosis, FdiToothNumber[]>;
  prognosisTeeth: number;
  overhang: FdiToothNumber[];
}

export function summarizePerioDx(s: ExaminationSession): PerioDxSummary {
  const out: PerioDxSummary = {
    suppSites: 0, suppTeeth: [], suppBase: 0, suppPct: null, boneTeeth: [], boneWorst: boneWorst(s),
    boneVertical: boneVerticalTeeth(s), prognosis: { 1: [], 2: [], 3: [], 4: [] }, prognosisTeeth: 0, overhang: [],
  };
  for (const t of sessionTeeth(s)) {
    if (suppAllowed(s, t)) {
      out.suppBase += 6;
      const n = getSuppuration(s, t).length;
      if (n) {
        out.suppSites += n;
        out.suppTeeth.push(t);
      }
    }
    if (!perioToothAllowed(s, t)) continue;
    if (s.perioDx?.bone[t]) out.boneTeeth.push(t);
    const p = getPrognosis(s, t);
    if (p !== null) {
      out.prognosis[p].push(t);
      out.prognosisTeeth++;
    }
    if (s.perioDx?.overhang[t]) out.overhang.push(t);
  }
  out.suppPct = out.suppBase ? Math.round((out.suppSites / out.suppBase) * 1000) / 10 : null;
  return out;
}

/** "1 mesto", "2 mesti", "3 mesta", "5 mest" */
export function sitesText(n: number): string {
  const m = n % 100;
  return `${n} ${m === 1 ? "mesto" : m === 2 ? "mesti" : m === 3 || m === 4 ? "mesta" : "mest"}`;
}

/** "16 (DB, MB), 21 (L)" */
export function suppText(s: ExaminationSession, teeth: FdiToothNumber[]): string {
  return teeth.map((t) => `${t} (${getSuppuration(s, t).map((x) => SITE_SHORT[x]).join(", ")})`).join(", ");
}

/** "M 50 % H, D 33 % V" for one tooth (report and summary). */
export function boneToothText(b: BoneLossTooth): string {
  return BONE_SIDES.filter((k) => b[k]).map((k) => {
    const x = b[k] as BoneSide;
    return [k.toUpperCase(), x.pct !== undefined ? `${x.pct} %` : "", x.type || ""].filter(Boolean).join(" ");
  }).join(", ");
}

// ── Workbook ───────────────────────────────────────────────────────

const LIST_SEP = ", ";

/**
 * One cell per item, teeth in storage order: "16:db+mb, 21:l" for
 * suppuration, "16:50H, 21:33, 36:V" for the bone loss of one side (% then
 * H / V), "16:3, 21:4" for the prognosis, "16, 26" for overhangs.
 */
export const PERIO_DX_INPUT_COLUMNS = ["pdx_supp", "pdx_bone_m", "pdx_bone_d", "pdx_prognosis", "pdx_overhang"];
export const PERIO_DX_COMPUTED_COLUMNS = [
  "pdx_supp_sites_n", "pdx_supp_pct", "pdx_supp_teeth", "pdx_supp_teeth_n",
  "pdx_bone_teeth_n", "pdx_bone_worst_pct", "pdx_bone_worst_tooth", "pdx_bone_vertical_teeth", "pdx_bone_vertical_n",
  "pdx_prog_teeth_n", "pdx_prog_1_n", "pdx_prog_2_n", "pdx_prog_3_n", "pdx_prog_4_n", "pdx_prog_3_teeth", "pdx_prog_4_teeth",
  "pdx_overhang_n",
];
export const PERIO_DX_COLUMNS = [...PERIO_DX_INPUT_COLUMNS, ...PERIO_DX_COMPUTED_COLUMNS];

const CODE_SITE: Record<string, ProbingSite> = Object.fromEntries(Object.entries(SITE_CODE).map(([k, v]) => [v, k as ProbingSite]));

export function perioDxRow(s: ExaminationSession): (number | string | null)[] {
  const d = normalizePerioDx(s.perioDx);
  const x = summarizePerioDx({ ...s, perioDx: d });
  const sideCell = (k: BoneSideKey) => STORED_TEETH.filter((t) => d.bone[t]?.[k])
    .map((t) => { const b = d.bone[t]![k]!; return `${t}:${b.pct ?? ""}${b.type ?? ""}`; }).join(LIST_SEP);
  const v: Record<string, number | string | null> = {
    pdx_supp: STORED_TEETH.filter((t) => d.suppuration[t]).map((t) => `${t}:${d.suppuration[t]!.map((k) => SITE_CODE[k]).join("+")}`).join(LIST_SEP),
    pdx_bone_m: sideCell("m"),
    pdx_bone_d: sideCell("d"),
    pdx_prognosis: STORED_TEETH.filter((t) => d.prognosis[t]).map((t) => `${t}:${d.prognosis[t]}`).join(LIST_SEP),
    pdx_overhang: STORED_TEETH.filter((t) => d.overhang[t]).join(LIST_SEP),
    pdx_supp_sites_n: x.suppSites, pdx_supp_pct: x.suppPct, pdx_supp_teeth: x.suppTeeth.join(LIST_SEP), pdx_supp_teeth_n: x.suppTeeth.length,
    pdx_bone_teeth_n: x.boneTeeth.length, pdx_bone_worst_pct: x.boneWorst?.pct ?? null, pdx_bone_worst_tooth: x.boneWorst?.tooth ?? null,
    pdx_bone_vertical_teeth: x.boneVertical.join(LIST_SEP), pdx_bone_vertical_n: x.boneVertical.length,
    pdx_prog_teeth_n: x.prognosisTeeth, pdx_prog_1_n: x.prognosis[1].length, pdx_prog_2_n: x.prognosis[2].length,
    pdx_prog_3_n: x.prognosis[3].length, pdx_prog_4_n: x.prognosis[4].length,
    pdx_prog_3_teeth: x.prognosis[3].join(LIST_SEP), pdx_prog_4_teeth: x.prognosis[4].join(LIST_SEP),
    pdx_overhang_n: x.overhang.length,
  };
  return PERIO_DX_COLUMNS.map((c) => v[c]);
}

/** Rebuild from the input columns. */
export function perioDxFromRow(str: (name: string) => string): PerioDxData {
  const raw: { suppuration: Record<string, ProbingSite[]>; bone: Record<string, Record<string, BoneSide>>; prognosis: Record<string, string>; overhang: Record<string, true> } =
    { suppuration: {}, bone: {}, prognosis: {}, overhang: {} };
  const pairs = (col: string) => str(col).split(",").map((p) => /^\s*(\d{2})\s*:\s*(\S.*?)\s*$/.exec(p)).filter((m): m is RegExpExecArray => !!m);
  for (const m of pairs("pdx_supp")) raw.suppuration[m[1]] = m[2].split("+").map((c) => CODE_SITE[c.trim().toLowerCase()]).filter(Boolean);
  for (const side of BONE_SIDES) {
    for (const m of pairs(`pdx_bone_${side}`)) {
      const b = /^(\d{1,3}(?:\.\d+)?)?\s*([HVhv])?$/.exec(m[2]);
      if (!b || (!b[1] && !b[2])) continue;
      (raw.bone[m[1]] = raw.bone[m[1]] || {})[side] = { ...(b[1] ? { pct: Number(b[1]) } : {}), ...(b[2] ? { type: b[2].toUpperCase() as BoneType } : {}) };
    }
  }
  for (const m of pairs("pdx_prognosis")) raw.prognosis[m[1]] = m[2];
  for (const part of str("pdx_overhang").split(",")) {
    const m = /^\s*(\d{2})\s*$/.exec(part);
    if (m) raw.overhang[m[1]] = true;
  }
  return normalizePerioDx(raw);
}
