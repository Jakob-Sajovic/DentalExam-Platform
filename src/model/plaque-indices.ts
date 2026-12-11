/**
 * Plaque and bleeding indices beside VPI / GBI (plan P11):
 *
 * - **Silness–Löe Plaque Index** (1964): 0–3 on the four surfaces of a tooth
 *   (mesial, distal, buccal, oral, as on the VPI chart). A tooth's score is the
 *   mean of its scored surfaces; the patient's index is the mean of the tooth
 *   scores. Entry per surface, or one score for the whole tooth (stored as the
 *   same score on all four surfaces).
 * - **IPMP** (indeks plaka v medzobnih prostorih) and **ISK** (indeks sulkusne
 *   krvavitve), as in the periodontal protocols (SK, PA): + / − per
 *   interdental space, % = positive spaces / spaces assessed × 100.
 *
 * An interdental space lies between two neighbouring teeth of one jaw that are
 * both on the VPI chart (present; an implant counts, a pontic does not). A
 * missing tooth leaves a gap, not a space. In a mixed dentition each chart
 * column holds the primary tooth when both teeth of the column are present.
 * Spaces are keyed by their two teeth in chart order ("17/16", "11/21", "41/31").
 *
 * Nothing is suggested from VPI / GBI: the definitions differ (the API and SBI
 * shares derived from VPI / GBI stay on Parodontalni status).
 *
 * Unscored is not 0 (−): a surface or space counts only once scored. "Fill the
 * rest" sets the unscored ones of the charted teeth to 0 (−) in one tap.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber, PBSurface } from "./types";
import { chartJaws, isPrimaryTooth, sessionDentition, sessionTeeth, STORED_TEETH } from "./dentition";

export type PiScore = 0 | 1 | 2 | 3;
export const PI_SCORES: PiScore[] = [0, 1, 2, 3];
/** Surface order of the stored score arrays, as on the VPI chart. */
export const PI_SURFACES: PBSurface[] = ["mesial", "distal", "buccal", "lingual"];
/** Silness & Löe 1964, short Slovenian wording (patient-visible). */
export const PI_SCORE_LABELS: Record<PiScore, string> = {
  0: "Ni plaka",
  1: "Tanka plast ob robu dlesni, vidna šele s sondo",
  2: "Zmerne obloge, vidne s prostim očesom",
  3: "Obilne mehke obloge v sulkusu in ob robu dlesni",
};

export type SpaceIndex = "ipmp" | "isk";
export const SPACE_INDICES: SpaceIndex[] = ["ipmp", "isk"];
export const SPACE_INDEX_LABELS: Record<SpaceIndex, string> = {
  ipmp: "IPMP — plak v medzobnih prostorih",
  isk: "ISK — sulkusna krvavitev",
};
export const SPACE_INDEX_SHORT: Record<SpaceIndex, string> = { ipmp: "IPMP", isk: "ISK" };

export interface PlaqueIndicesData {
  /** Silness–Löe per tooth: [M, D, B, O], null = not scored. Teeth without any score are absent. */
  pi: Record<string, (PiScore | null)[]>;
  /** Interdental space "17/16" → true (+) / false (−); unscored spaces are absent. */
  ipmp: Record<string, boolean>;
  isk: Record<string, boolean>;
}

export function makeDefaultPlaqueIndices(): PlaqueIndicesData {
  return { pi: {}, ipmp: {}, isk: {} };
}

const STORED = new Set<number>(STORED_TEETH);
const SPACE_KEY = /^(\d\d)\/(\d\d)$/;

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

const isScore = (v: unknown): v is PiScore => v === 0 || v === 1 || v === 2 || v === 3;

function validSpaceKey(k: string): boolean {
  const m = SPACE_KEY.exec(k);
  return !!m && m[1] !== m[2] && STORED.has(+m[1]) && STORED.has(+m[2]);
}

function normalizeSpaces(v: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const [k, x] of Object.entries(obj(v))) if (validSpaceKey(k) && typeof x === "boolean") out[k] = x;
  return out;
}

export function normalizePlaqueIndices(v: unknown): PlaqueIndicesData {
  const x = obj(v);
  const pi: Record<string, (PiScore | null)[]> = {};
  for (const [k, arr] of Object.entries(obj(x.pi))) {
    if (!STORED.has(+k) || String(+k) !== k || !Array.isArray(arr)) continue;
    const scores = PI_SURFACES.map((_, i) => (isScore(arr[i]) ? arr[i] : null)) as (PiScore | null)[];
    if (scores.some((sc) => sc !== null)) pi[k] = scores;
  }
  return { pi, ipmp: normalizeSpaces(x.ipmp), isk: normalizeSpaces(x.isk) };
}

export function hasPlaqueIndices(d: PlaqueIndicesData | undefined): boolean {
  return !!d && (Object.keys(d.pi).length > 0 || Object.keys(d.ipmp).length > 0 || Object.keys(d.isk).length > 0);
}

const dataOf = (s: ExaminationSession) => normalizePlaqueIndices(s.plaqueIndices);

// ── Interdental spaces ────────────────────────────────────────────

export interface InterdentalSpace {
  key: string;
  a: FdiToothNumber;
  b: FdiToothNumber;
}

export interface SpaceJaw {
  jaw: "upper" | "lower";
  label: string;
  /** 15 boundaries between the 16 chart columns; null where there is no space. */
  slots: (InterdentalSpace | null)[];
}

const onChart = (s: ExaminationSession, t: FdiToothNumber) => !!s.plaque?.[t]?.present;

/** The space rows for this session's dentition and tooth presence (empty for an infant). */
export function spaceJaws(s: ExaminationSession): SpaceJaw[] {
  const jaws = chartJaws(sessionDentition(s));
  const out: SpaceJaw[] = [];
  for (const jaw of ["upper", "lower"] as const) {
    const rows = jaws.filter((j) => j.jaw === jaw);
    if (!rows.length) continue;
    // The tooth standing in each column: the primary one when both are present
    const cols = Array.from({ length: 16 }, (_, c) => {
      const here = rows.map((r) => r.slots[c]).filter((t): t is FdiToothNumber => t !== null && onChart(s, t));
      return here.find((t) => isPrimaryTooth(t)) ?? here[0] ?? null;
    });
    const slots = Array.from({ length: 15 }, (_, c) => {
      const a = cols[c], b = cols[c + 1];
      return a !== null && b !== null ? { key: `${a}/${b}`, a, b } : null;
    });
    out.push({ jaw, label: jaw === "upper" ? "Zgornja čeljust" : "Spodnja čeljust", slots });
  }
  return out;
}

export function interdentalSpaces(s: ExaminationSession): InterdentalSpace[] {
  return spaceJaws(s).flatMap((j) => j.slots.filter((x): x is InterdentalSpace => x !== null));
}

export interface SpaceShare {
  positive: string[];
  scored: number;
  total: number;
  /** % of the scored spaces, null when none is scored */
  pct: number | null;
}

export function spaceShare(s: ExaminationSession, which: SpaceIndex): SpaceShare {
  const marks = dataOf(s)[which];
  const spaces = interdentalSpaces(s);
  const scored = spaces.filter((x) => marks[x.key] !== undefined);
  const positive = scored.filter((x) => marks[x.key]).map((x) => x.key);
  return { positive, scored: scored.length, total: spaces.length, pct: scored.length ? (positive.length / scored.length) * 100 : null };
}

/** Sets every unscored space of the chart to − ; returns how many. */
export function fillRestSpaces(s: ExaminationSession, which: SpaceIndex): number {
  const d = (s.plaqueIndices ??= makeDefaultPlaqueIndices());
  let n = 0;
  for (const x of interdentalSpaces(s)) if (d[which][x.key] === undefined) { d[which][x.key] = false; n++; }
  return n;
}

// ── Silness–Löe ───────────────────────────────────────────────────

/** Mean of the scored surfaces, null when none is scored. */
export function piToothScore(scores: (PiScore | null)[] | undefined): number | null {
  const v = (scores ?? []).filter((x): x is PiScore => x !== null);
  return v.length ? v.reduce((a: number, b) => a + b, 0) / v.length : null;
}

/** The teeth the Silness–Löe index can be scored on: charted and on the VPI chart. */
export function piTeeth(s: ExaminationSession): FdiToothNumber[] {
  return sessionTeeth(s).filter((t) => onChart(s, t));
}

export interface PiSummary {
  /** Mean of the tooth scores, null when nothing is scored */
  mean: number | null;
  teeth: number;
  surfaces: number;
  /** Charted teeth on the VPI chart */
  total: number;
}

export function piSummary(s: ExaminationSession): PiSummary {
  const d = dataOf(s);
  const teeth = piTeeth(s);
  const scores = teeth.map((t) => piToothScore(d.pi[t])).filter((x): x is number => x !== null);
  const surfaces = teeth.reduce((n, t) => n + (d.pi[t] ?? []).filter((x) => x !== null).length, 0);
  return { mean: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null, teeth: scores.length, surfaces, total: teeth.length };
}

/** Sets one surface (or, with `surface` null, the whole tooth); `score` null clears. */
export function setPiScore(s: ExaminationSession, t: FdiToothNumber, surface: PBSurface | null, score: PiScore | null): void {
  const d = (s.plaqueIndices ??= makeDefaultPlaqueIndices());
  const cur = (d.pi[t] ?? [null, null, null, null]).slice();
  PI_SURFACES.forEach((sf, i) => { if (surface === null || sf === surface) cur[i] = score; });
  if (cur.some((x) => x !== null)) d.pi[t] = cur;
  else delete d.pi[t];
}

/** Sets every unscored surface of the scorable teeth to 0; returns how many surfaces. */
export function fillRestPi(s: ExaminationSession): number {
  const d = (s.plaqueIndices ??= makeDefaultPlaqueIndices());
  let n = 0;
  for (const t of piTeeth(s)) {
    const cur = d.pi[t] ?? [null, null, null, null];
    n += cur.filter((x) => x === null).length;
    d.pi[t] = cur.map((x) => (x === null ? 0 : x));
  }
  return n;
}

/** A tooth that leaves the VPI chart (missing, pontic) loses its scores and its spaces. */
export function syncToothIndices(s: ExaminationSession, t: FdiToothNumber): void {
  const d = s.plaqueIndices;
  if (!d || onChart(s, t)) return;
  delete d.pi[t];
  for (const which of SPACE_INDICES) {
    for (const k of Object.keys(d[which])) {
      const m = SPACE_KEY.exec(k);
      if (m && (+m[1] === t || +m[2] === t)) delete d[which][k];
    }
  }
}

// ── Text ──────────────────────────────────────────────────────────

/** "0,75" — decimal comma. */
export function decimal(v: number, places: number): string {
  return v.toFixed(places).replace(".", ",");
}

export function piText(p: PiSummary): string {
  if (p.mean === null) return "";
  const surf = p.surfaces === p.teeth * 4 ? "" : `, ${p.surfaces} ${surfaceWord(p.surfaces)}`;
  return `${decimal(p.mean, 2)} (${p.teeth} ${toothWord(p.teeth)}${surf})`;
}

export function spaceText(x: SpaceShare): string {
  if (x.pct === null) return "";
  return `${decimal(x.pct, 1)} % (${x.positive.length} od ${x.scored} ${spaceWord(x.scored)})`;
}

/** Slovenian counted nouns, decided by n % 100. */
function toothWord(n: number): string {
  const r = n % 100;
  return r === 1 ? "zob" : r === 2 ? "zoba" : r === 3 || r === 4 ? "zobje" : "zob";
}

function surfaceWord(n: number): string {
  const r = n % 100;
  return r === 1 ? "ploskev" : r === 2 ? "ploskvi" : r === 3 || r === 4 ? "ploskve" : "ploskev";
}

function spaceWord(n: number): string {
  const r = n % 100;
  return r === 1 ? "medzobnega prostora" : "medzobnih prostorov";
}

// ── Workbook ──────────────────────────────────────────────────────

export const PLAQUE_INDICES_INPUT_COLUMNS = ["ix_pi", "ix_ipmp", "ix_isk"];
export const PLAQUE_INDICES_COMPUTED_COLUMNS = [
  "ix_pi_mean", "ix_pi_teeth", "ix_pi_surfaces",
  "ix_spaces",
  "ix_ipmp_pct", "ix_ipmp_positive", "ix_ipmp_scored",
  "ix_isk_pct", "ix_isk_positive", "ix_isk_scored",
];
export const PLAQUE_INDICES_COLUMNS = [...PLAQUE_INDICES_INPUT_COLUMNS, ...PLAQUE_INDICES_COMPUTED_COLUMNS];

/** Chart position of every tooth (jaw, column), for writing spaces in arch order. */
const POSITION = new Map<number, number>();
for (const j of chartJaws("mixed")) j.slots.forEach((t, c) => { if (t !== null) POSITION.set(t, (j.jaw === "upper" ? 0 : 100) + c); });
const spaceOrder = (k: string) => {
  const m = SPACE_KEY.exec(k)!;
  return (POSITION.get(+m[1]) ?? 999) * 2 + (isPrimaryTooth(+m[1]) ? 1 : 0);
};

const SURFACE_LETTERS = ["m", "d", "b", "o"];

/** "16:m0d1o2" — scored surfaces only (mesial, distal, buccal, oral), as the BEWE cell; teeth in storage order. */
function piCell(pi: Record<string, (PiScore | null)[]>): string | null {
  const parts = STORED_TEETH.filter((t) => pi[t]).map((t) => `${t}:${pi[t].map((x, i) => (x === null ? "" : SURFACE_LETTERS[i] + x)).join("")}`);
  return parts.length ? parts.join(", ") : null;
}

/** "17/16:1, 16/15:0" in arch order. */
function spaceCell(marks: Record<string, boolean>): string | null {
  const keys = Object.keys(marks).sort((a, b) => spaceOrder(a) - spaceOrder(b) || (a < b ? -1 : 1));
  return keys.length ? keys.map((k) => `${k}:${marks[k] ? 1 : 0}`).join(", ") : null;
}

const round = (v: number | null, places: number) => (v === null ? null : Math.round(v * 10 ** places) / 10 ** places);

export function plaqueIndicesRow(s: ExaminationSession): (number | string | null)[] {
  const d = dataOf(s);
  const p = piSummary(s);
  const ip = spaceShare(s, "ipmp");
  const sk = spaceShare(s, "isk");
  const v: Record<string, number | string | null> = {
    ix_pi: piCell(d.pi),
    ix_ipmp: spaceCell(d.ipmp),
    ix_isk: spaceCell(d.isk),
    ix_pi_mean: round(p.mean, 2),
    ix_pi_teeth: p.teeth || null,
    ix_pi_surfaces: p.surfaces || null,
    ix_spaces: hasPlaqueIndices(d) ? ip.total : null,
    ix_ipmp_pct: round(ip.pct, 1),
    ix_ipmp_positive: ip.scored ? ip.positive.length : null,
    ix_ipmp_scored: ip.scored || null,
    ix_isk_pct: round(sk.pct, 1),
    ix_isk_positive: sk.scored ? sk.positive.length : null,
    ix_isk_scored: sk.scored || null,
  };
  return PLAQUE_INDICES_COLUMNS.map((c) => v[c]);
}

export function plaqueIndicesFromRow(str: (name: string) => string): PlaqueIndicesData {
  const pi: Record<string, unknown[]> = {};
  for (const part of str("ix_pi").split(",")) {
    const m = /^\s*(\d\d)\s*:\s*((?:[mdbo][0-3])+)\s*$/i.exec(part);
    if (!m) continue;
    const scores: (number | null)[] = [null, null, null, null];
    const re = /([mdbo])([0-3])/g;
    for (let x = re.exec(m[2].toLowerCase()); x; x = re.exec(m[2].toLowerCase())) scores[SURFACE_LETTERS.indexOf(x[1])] = +x[2];
    pi[m[1]] = scores;
  }
  const spaces = (name: string) => {
    const out: Record<string, boolean> = {};
    for (const part of str(name).split(",")) {
      const m = /^\s*(\d\d\/\d\d)\s*:\s*([01])\s*$/.exec(part);
      if (m) out[m[1]] = m[2] === "1";
    }
    return out;
  };
  return normalizePlaqueIndices({ pi, ipmp: spaces("ix_ipmp"), isk: spaces("ix_isk") });
}
