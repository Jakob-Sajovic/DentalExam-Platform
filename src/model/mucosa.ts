/**
 * Ustna sluznica (plan P10), beside the xerostomia block, which stays in
 * FindingsData.xerostomia, and the old soft-tissue flag and text, which stay
 * in FindingsData (flags.softTissue, softTissueText).
 *
 * - Mucosa by site, "Normalna / Spremenjena" (MF orthodontic clinical exam
 *   form, OB 4924), with the gingiva and alveolar mucosa added as an eighth
 *   site so that a change there has a place.
 * - Changes ("spremembe") per changed site: side, type and colour from the
 *   removable prosthodontics protocol's vocabulary (SN), size in mm, a note.
 *   A site with a change is always "Spremenjena".
 * - Site items: labial frenula, normal variants of the buccal mucosa, torus
 *   palatinus, incisive papilla, soft-palate resilience, gag reflex, palatine
 *   tonsils, tongue size, surface and papillae, lingual frenulum, torus
 *   mandibularis, palpation of the floor of the mouth.
 * - Gingiva: phenotype, surface, deposits (MF form).
 *
 * The old yes / no "Patologija mehkih tkiv" is no longer asked: once a site
 * is answered it follows from the grid (mucosaSoftTissueFlag), and the
 * workbook column find_soft_tissue carries that value. Exams saved before
 * keep their stored answer, shown as a previous entry.
 *
 * Pure module: no DOM.
 */

// ── Sites ─────────────────────────────────────────────────────────

export type MucosaSite = "lips" | "buccal" | "gingiva" | "hardPalate" | "softPalate" | "pharynx" | "tongue" | "floor";
export const MUCOSA_SITE_LABELS: Record<MucosaSite, string> = {
  lips: "Ustnice",
  buccal: "Lična sluznica",
  gingiva: "Dlesen in alveolarna sluznica",
  hardPalate: "Trdo nebo",
  softPalate: "Mehko nebo",
  pharynx: "Žrelo in goltna ožina",
  tongue: "Jezik",
  floor: "Ustno dno",
};
export const MUCOSA_SITES = Object.keys(MUCOSA_SITE_LABELS) as MucosaSite[];

export type SiteStatus = "normal" | "changed";
export const SITE_STATUS_LABELS: Record<SiteStatus, string> = { normal: "Normalna", changed: "Spremenjena" };

// ── Changes ───────────────────────────────────────────────────────

export type ChangeSide = "right" | "left" | "mid" | "both";
export const CHANGE_SIDE_LABELS: Record<ChangeSide, string> = { right: "Desno", left: "Levo", mid: "Sredina", both: "Obojestransko" };

export type ChangeType =
  | "vesicle" | "bulla" | "papule" | "nodule" | "plaque" | "hypertrophy" | "ulceration" | "fissure" | "scar" | "atrophy" | "other";
export const CHANGE_TYPE_LABELS: Record<ChangeType, string> = {
  vesicle: "Vezikula", bulla: "Bula", papule: "Papula", nodule: "Nodul", plaque: "Plak", hypertrophy: "Hipertrofija",
  ulceration: "Ulceracija", fissure: "Fisura", scar: "Brazgotina", atrophy: "Atrofija", other: "Drugo",
};

export type ChangeColour = "normal" | "white" | "red" | "whiteRed" | "pigmented";
export const CHANGE_COLOUR_LABELS: Record<ChangeColour, string> = {
  normal: "Normalna barva", white: "Bela", red: "Rdeča", whiteRed: "Belo-rdeča", pigmented: "Pigmentirana",
};

export interface MucosaChange {
  site: MucosaSite;
  side: ChangeSide | null;
  type: ChangeType | null;
  colour: ChangeColour | null;
  /** Largest diameter, mm */
  sizeMm: number | null;
  note: string;
}

/** Most changes kept per exam. */
export const MAX_CHANGES = 30;

// ── Site items ────────────────────────────────────────────────────

export type Frenulum = "adequate" | "high";
export const FRENULUM_LABELS: Record<Frenulum, string> = { adequate: "Ustrezno", high: "Neustrezno (visoko)" };

export type BuccalVariant = "fordyce" | "leukoedema" | "lineaAlba";
export const BUCCAL_VARIANT_LABELS: Record<BuccalVariant, string> = { fordyce: "Fordyceova zrnca", leukoedema: "Levkedem", lineaAlba: "Linea alba" };
export const BUCCAL_VARIANTS = Object.keys(BUCCAL_VARIANT_LABELS) as BuccalVariant[];

export type Papilla = "normal" | "inflamed";
export const PAPILLA_LABELS: Record<Papilla, string> = { normal: "Ustrezna", inflamed: "Vneta" };

export type SoftPalate = "resilient" | "firm";
export const SOFT_PALATE_LABELS: Record<SoftPalate, string> = { resilient: "Izrazito podajno", firm: "Slabo podajno" };

export type Tonsils = "normal" | "enlarged" | "inflamed" | "absent";
export const TONSILS_LABELS: Record<Tonsils, string> = { normal: "Ustrezni", enlarged: "Povečani", inflamed: "Vneti", absent: "Ju ni" };

export type TongueSize = "normal" | "enlarged";
export const TONGUE_SIZE_LABELS: Record<TongueSize, string> = { normal: "Ustrezna", enlarged: "Povečan" };

export type TongueSign = "coated" | "red" | "geographic" | "fissured";
export const TONGUE_SIGN_LABELS: Record<TongueSign, string> = {
  coated: "Obložen", red: "Rdeč", geographic: "Lingua geographica", fissured: "Lingua plicata",
};
export const TONGUE_SIGNS = Object.keys(TONGUE_SIGN_LABELS) as TongueSign[];

export type Papillae = "normal" | "enlarged" | "atrophic";
export const PAPILLAE_LABELS: Record<Papillae, string> = { normal: "Normalne", enlarged: "Velike", atrophic: "Atrofične" };

export type LingualFrenulum = "adequate" | "short";
export const LINGUAL_FRENULUM_LABELS: Record<LingualFrenulum, string> = { adequate: "Ustrezen", short: "Kratek" };

export type PalpationSign = "pain" | "induration" | "swelling";
export const PALPATION_SIGN_LABELS: Record<PalpationSign, string> = { pain: "Bolečina", induration: "Zatrdlina", swelling: "Oteklina" };
export const PALPATION_SIGNS = Object.keys(PALPATION_SIGN_LABELS) as PalpationSign[];
/** The palpation chips: "no findings" first, then the signs. */
export const PALPATION_LABELS: Record<"normal" | PalpationSign, string> = { normal: "Brez posebnosti", ...PALPATION_SIGN_LABELS };

export type FloorPalpation = Record<"normal" | PalpationSign, boolean>;

export type GingivaPhenotype = "thin" | "thick";
export const GINGIVA_PHENOTYPE_LABELS: Record<GingivaPhenotype, string> = { thin: "Tanka", thick: "Debela" };

export type GingivaSurface = "firm" | "soft";
export const GINGIVA_SURFACE_LABELS: Record<GingivaSurface, string> = { firm: "Čvrsta, nepodajna", soft: "Mehka, podajna, vneta" };

// ── Data ──────────────────────────────────────────────────────────

export interface MucosaData {
  sites: Record<MucosaSite, SiteStatus | null>;
  changes: MucosaChange[];
  frenulumUpper: Frenulum | null;
  frenulumLower: Frenulum | null;
  buccalVariants: Record<BuccalVariant, boolean>;
  torusPalatinus: boolean | null;
  incisivePapilla: Papilla | null;
  softPalate: SoftPalate | null;
  /** A pronounced gag reflex */
  gagReflex: boolean | null;
  tonsils: Tonsils | null;
  tongueSize: TongueSize | null;
  tongueSigns: Record<TongueSign, boolean>;
  tonguePapillae: Papillae | null;
  lingualFrenulum: LingualFrenulum | null;
  torusMandibularis: boolean | null;
  /** "Brez posebnosti" never together with a sign */
  floorPalpation: FloorPalpation;
  gingivaPhenotype: GingivaPhenotype | null;
  gingivaSurface: GingivaSurface | null;
  gingivaDeposits: boolean | null;
}

const flags = <K extends string>(keys: readonly K[]): Record<K, boolean> => Object.fromEntries(keys.map((k) => [k, false])) as Record<K, boolean>;

export function makeDefaultMucosa(): MucosaData {
  return {
    sites: Object.fromEntries(MUCOSA_SITES.map((s) => [s, null])) as Record<MucosaSite, SiteStatus | null>,
    changes: [],
    frenulumUpper: null,
    frenulumLower: null,
    buccalVariants: flags(BUCCAL_VARIANTS),
    torusPalatinus: null,
    incisivePapilla: null,
    softPalate: null,
    gagReflex: null,
    tonsils: null,
    tongueSize: null,
    tongueSigns: flags(TONGUE_SIGNS),
    tonguePapillae: null,
    lingualFrenulum: null,
    torusMandibularis: null,
    floorPalpation: flags(["normal", ...PALPATION_SIGNS]),
    gingivaPhenotype: null,
    gingivaSurface: null,
    gingivaDeposits: null,
  };
}

export function makeChange(site: MucosaSite): MucosaChange {
  return { site, side: null, type: null, colour: null, sizeMm: null, note: "" };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const pick = <T extends string>(v: unknown, labels: Record<T, string>): T | null =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(labels, v) ? (v as T) : null;
const numIn = (v: unknown, max: number): number | null => {
  const n = typeof v === "string" ? (v.trim() ? parseFloat(v.replace(",", ".")) : NaN) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};
const flagsOf = <K extends string>(v: unknown, keys: readonly K[]): Record<K, boolean> => {
  const x = obj(v);
  return Object.fromEntries(keys.map((k) => [k, x[k] === true])) as Record<K, boolean>;
};

function normalizeChange(v: unknown): MucosaChange | null {
  const x = obj(v);
  const site = pick(x.site, MUCOSA_SITE_LABELS);
  if (!site) return null;
  const size = numIn(x.sizeMm, 100);
  return {
    site,
    side: pick(x.side, CHANGE_SIDE_LABELS),
    type: pick(x.type, CHANGE_TYPE_LABELS),
    colour: pick(x.colour, CHANGE_COLOUR_LABELS),
    sizeMm: size === null ? null : Math.round(size * 10) / 10,
    note: text(x.note),
  };
}

/**
 * Drops unknown values. A change entry is kept even when still blank (it was
 * just added, or the site is changed without details), and its site becomes
 * "Spremenjena".
 */
export function normalizeMucosa(v: unknown): MucosaData {
  const x = obj(v);
  const out = makeDefaultMucosa();
  const sites = obj(x.sites);
  for (const s of MUCOSA_SITES) out.sites[s] = pick(sites[s], SITE_STATUS_LABELS);
  out.changes = (Array.isArray(x.changes) ? x.changes : [])
    .map(normalizeChange)
    .filter((c): c is MucosaChange => c !== null)
    .slice(0, MAX_CHANGES);
  for (const c of out.changes) out.sites[c.site] = "changed";
  out.frenulumUpper = pick(x.frenulumUpper, FRENULUM_LABELS);
  out.frenulumLower = pick(x.frenulumLower, FRENULUM_LABELS);
  out.buccalVariants = flagsOf(x.buccalVariants, BUCCAL_VARIANTS);
  out.torusPalatinus = bool(x.torusPalatinus);
  out.incisivePapilla = pick(x.incisivePapilla, PAPILLA_LABELS);
  out.softPalate = pick(x.softPalate, SOFT_PALATE_LABELS);
  out.gagReflex = bool(x.gagReflex);
  out.tonsils = pick(x.tonsils, TONSILS_LABELS);
  out.tongueSize = pick(x.tongueSize, TONGUE_SIZE_LABELS);
  out.tongueSigns = flagsOf(x.tongueSigns, TONGUE_SIGNS);
  out.tonguePapillae = pick(x.tonguePapillae, PAPILLAE_LABELS);
  out.lingualFrenulum = pick(x.lingualFrenulum, LINGUAL_FRENULUM_LABELS);
  out.torusMandibularis = bool(x.torusMandibularis);
  out.floorPalpation = flagsOf(x.floorPalpation, ["normal", ...PALPATION_SIGNS]);
  if (PALPATION_SIGNS.some((k) => out.floorPalpation[k])) out.floorPalpation.normal = false;
  out.gingivaPhenotype = pick(x.gingivaPhenotype, GINGIVA_PHENOTYPE_LABELS);
  out.gingivaSurface = pick(x.gingivaSurface, GINGIVA_SURFACE_LABELS);
  out.gingivaDeposits = bool(x.gingivaDeposits);
  return out;
}

/** True when anything at all was entered. */
export function hasMucosa(m: MucosaData | undefined): boolean {
  return JSON.stringify(normalizeMucosa(m)) !== JSON.stringify(makeDefaultMucosa());
}

/** True when a site is answered or a change is entered. */
export function hasMucosaGrid(m: MucosaData | undefined): boolean {
  const d = normalizeMucosa(m);
  return d.changes.length > 0 || MUCOSA_SITES.some((s) => d.sites[s] !== null);
}

/**
 * The soft-tissue answer that follows from the grid: "da" with any changed
 * site, "ne" when all eight sites are normal, else null (nothing to say yet).
 */
export function mucosaSoftTissueFlag(m: MucosaData | undefined): boolean | null {
  const d = normalizeMucosa(m);
  if (MUCOSA_SITES.some((s) => d.sites[s] === "changed")) return true;
  if (MUCOSA_SITES.every((s) => d.sites[s] === "normal")) return false;
  return null;
}

/** The changes of one site with their index in the list. */
export function siteChanges(m: MucosaData, site: MucosaSite): { c: MucosaChange; i: number }[] {
  return m.changes.map((c, i) => ({ c, i })).filter((x) => x.c.site === site);
}

/**
 * Why a site item suggests "Spremenjena" for a site not answered yet, or "".
 * Normal variants (tori, Fordyce granules, a coated or fissured tongue) and
 * the tongue size suggest nothing.
 */
export function siteSuggestion(m: MucosaData, site: MucosaSite): string {
  const parts: string[] = [];
  if (site === "hardPalate" && m.incisivePapilla === "inflamed") parts.push("papila inciziva vneta");
  if (site === "pharynx" && (m.tonsils === "enlarged" || m.tonsils === "inflamed")) parts.push(`nebnici ${TONSILS_LABELS[m.tonsils].toLowerCase()}`);
  if (site === "tongue") {
    if (m.tongueSigns.red) parts.push("rdeč");
    if (m.tongueSigns.geographic) parts.push("lingua geographica");
    if (m.tonguePapillae === "atrophic") parts.push("atrofične papile");
  }
  if (site === "floor") {
    const signs = PALPATION_SIGNS.filter((k) => m.floorPalpation[k]).map((k) => PALPATION_SIGN_LABELS[k].toLowerCase());
    if (signs.length) parts.push(`palpacija: ${signs.join(", ")}`);
  }
  return parts.join("; ");
}

/** Sets every unanswered site without a suggestion to "Normalna"; returns how many. */
export function markRemainingNormal(m: MucosaData): number {
  let n = 0;
  for (const s of MUCOSA_SITES) {
    if (m.sites[s] !== null || siteSuggestion(m, s)) continue;
    m.sites[s] = "normal";
    n++;
  }
  return n;
}

// ── Text for the report ───────────────────────────────────────────

const lower = (s: string) => s.toLowerCase();
const dec = (n: number) => String(n).replace(".", ",");
const yesNo = (v: boolean) => (v ? "da" : "ne");

/** "ulceracija, rdeča, 5 mm, levo (opis)"; empty fields are left out, a note alone stands alone. */
export function changeText(c: MucosaChange): string {
  const parts = [
    c.type ? lower(CHANGE_TYPE_LABELS[c.type]) : "",
    c.colour ? lower(CHANGE_COLOUR_LABELS[c.colour]) : "",
    c.sizeMm !== null ? `${dec(c.sizeMm)} mm` : "",
    c.side ? lower(CHANGE_SIDE_LABELS[c.side]) : "",
  ].filter(Boolean).join(", ");
  const note = c.note.trim();
  return parts && note ? `${parts} (${note})` : parts || note;
}

/** The gingiva items, or "". */
export function gingivaText(m: MucosaData): string {
  return [
    m.gingivaPhenotype ? `fenotip: ${lower(GINGIVA_PHENOTYPE_LABELS[m.gingivaPhenotype])}` : "",
    m.gingivaSurface ? `površina: ${lower(GINGIVA_SURFACE_LABELS[m.gingivaSurface])}` : "",
    m.gingivaDeposits !== null ? `obloge: ${yesNo(m.gingivaDeposits)}` : "",
  ].filter(Boolean).join("; ");
}

/** The site items that belong to a site (frenula with the lips, tori with the palate and the floor), filled only. */
export function siteItemsText(m: MucosaData, site: MucosaSite): string {
  const p: string[] = [];
  switch (site) {
    case "lips":
      if (m.frenulumUpper) p.push(`zgornji ustnični frenulum: ${lower(FRENULUM_LABELS[m.frenulumUpper])}`);
      if (m.frenulumLower) p.push(`spodnji ustnični frenulum: ${lower(FRENULUM_LABELS[m.frenulumLower])}`);
      break;
    case "buccal": {
      const v = BUCCAL_VARIANTS.filter((k) => m.buccalVariants[k]).map((k) => (k === "fordyce" ? BUCCAL_VARIANT_LABELS[k] : lower(BUCCAL_VARIANT_LABELS[k])));
      if (v.length) p.push(v.join(", "));
      break;
    }
    case "hardPalate":
      if (m.torusPalatinus !== null) p.push(`torus palatinus: ${yesNo(m.torusPalatinus)}`);
      if (m.incisivePapilla) p.push(`papila inciziva: ${lower(PAPILLA_LABELS[m.incisivePapilla])}`);
      break;
    case "softPalate":
      if (m.softPalate) p.push(lower(SOFT_PALATE_LABELS[m.softPalate]));
      if (m.gagReflex !== null) p.push(`izrazit refleks draženja: ${yesNo(m.gagReflex)}`);
      break;
    case "pharynx":
      if (m.tonsils) p.push(`nebnici: ${lower(TONSILS_LABELS[m.tonsils])}`);
      break;
    case "tongue": {
      if (m.tongueSize) p.push(m.tongueSize === "normal" ? "ustrezne velikosti" : "povečan");
      const signs = TONGUE_SIGNS.filter((k) => m.tongueSigns[k]).map((k) => lower(TONGUE_SIGN_LABELS[k]));
      if (signs.length) p.push(signs.join(", "));
      if (m.tonguePapillae) p.push(`papile ${lower(PAPILLAE_LABELS[m.tonguePapillae])}`);
      if (m.lingualFrenulum) p.push(`frenulum jezika: ${lower(LINGUAL_FRENULUM_LABELS[m.lingualFrenulum])}`);
      break;
    }
    case "floor": {
      if (m.torusMandibularis !== null) p.push(`torus mandibularis: ${yesNo(m.torusMandibularis)}`);
      const palp = m.floorPalpation.normal
        ? "brez posebnosti"
        : PALPATION_SIGNS.filter((k) => m.floorPalpation[k]).map((k) => lower(PALPATION_SIGN_LABELS[k])).join(", ");
      if (palp) p.push(`palpacija: ${palp}`);
      break;
    }
    case "gingiva":
      break;
  }
  return p.join("; ");
}

/**
 * One report row per site with anything to say, in tab order: the status and
 * the changes (`grid`), then the site items (`items`) and, for the gingiva,
 * the gingiva items (`gingiva`), joined by " · ".
 */
export function mucosaSiteRows(m: MucosaData, show: { grid: boolean; items: boolean; gingiva: boolean }): [string, string][] {
  const rows: [string, string][] = [];
  for (const site of MUCOSA_SITES) {
    const parts: string[] = [];
    if (show.grid && m.sites[site]) {
      const changes = siteChanges(m, site).map((x) => changeText(x.c)).filter(Boolean);
      parts.push(`${lower(SITE_STATUS_LABELS[m.sites[site] as SiteStatus])}${changes.length ? ` — ${changes.join("; ")}` : ""}`);
    }
    if (show.items) parts.push(siteItemsText(m, site));
    if (show.gingiva && site === "gingiva") parts.push(gingivaText(m));
    const v = parts.filter(Boolean).join(" · ");
    if (v) rows.push([MUCOSA_SITE_LABELS[site], v]);
  }
  return rows;
}

// ── Workbook columns ──────────────────────────────────────────────

const SITE_COL: Record<MucosaSite, string> = {
  lips: "muc_site_lips", buccal: "muc_site_buccal", gingiva: "muc_site_gingiva", hardPalate: "muc_site_hard_palate",
  softPalate: "muc_site_soft_palate", pharynx: "muc_site_pharynx", tongue: "muc_site_tongue", floor: "muc_site_floor",
};

/** Entered items, read back on load. */
export const MUCOSA_INPUT_COLUMNS = [
  ...MUCOSA_SITES.map((s) => SITE_COL[s]),
  "muc_changes", "muc_change_notes",
  "muc_frenulum_upper", "muc_frenulum_lower", "muc_buccal_variants",
  "muc_torus_palatinus", "muc_incisive_papilla", "muc_soft_palate", "muc_gag_reflex",
  "muc_tonsils",
  "muc_tongue_size", "muc_tongue_signs", "muc_tongue_papillae", "muc_lingual_frenulum",
  "muc_torus_mandibularis", "muc_floor_palpation",
  "muc_gingiva_phenotype", "muc_gingiva_surface", "muc_gingiva_deposits",
];

/** Derived, never read back. */
export const MUCOSA_COMPUTED_COLUMNS = ["muc_sites_answered", "muc_sites_changed", "muc_changes_count"];

export const MUCOSA_COLUMNS = [...MUCOSA_INPUT_COLUMNS, ...MUCOSA_COMPUTED_COLUMNS];

const NOTE_SEP = " | ";

/** One change as "site:side:type:colour:size" (codes; a point for decimals). */
const changeCell = (c: MucosaChange) => [c.site, c.side || "", c.type || "", c.colour || "", c.sizeMm === null ? "" : String(c.sizeMm)].join(":");

/** A note made safe for the notes cell: no separator, no line breaks (the JSON backup keeps the exact text). */
const noteCell = (n: string) => n.replace(/\s*\|\s*/g, " / ").replace(/[\r\n]+/g, " ");

const setCell = <K extends string>(r: Record<K, boolean>, keys: readonly K[]) => keys.filter((k) => r[k]).join("+");
const setFrom = <K extends string>(v: string, keys: readonly K[]): Record<K, boolean> => {
  const on = new Set(v.split("+").map((x) => x.trim()));
  return Object.fromEntries(keys.map((k) => [k, on.has(k)])) as Record<K, boolean>;
};

const flag = (v: boolean | null) => (v === true ? 1 : v === false ? 0 : null);

export function mucosaRow(m: MucosaData | undefined): (number | string | null)[] {
  const d = normalizeMucosa(m);
  const v: Record<string, number | string | null> = {
    muc_changes: d.changes.map(changeCell).join(", "),
    muc_change_notes: d.changes.some((c) => c.note.trim()) ? d.changes.map((c) => noteCell(c.note)).join(NOTE_SEP) : "",
    muc_frenulum_upper: d.frenulumUpper || "",
    muc_frenulum_lower: d.frenulumLower || "",
    muc_buccal_variants: setCell(d.buccalVariants, BUCCAL_VARIANTS),
    muc_torus_palatinus: flag(d.torusPalatinus),
    muc_incisive_papilla: d.incisivePapilla || "",
    muc_soft_palate: d.softPalate || "",
    muc_gag_reflex: flag(d.gagReflex),
    muc_tonsils: d.tonsils || "",
    muc_tongue_size: d.tongueSize || "",
    muc_tongue_signs: setCell(d.tongueSigns, TONGUE_SIGNS),
    muc_tongue_papillae: d.tonguePapillae || "",
    muc_lingual_frenulum: d.lingualFrenulum || "",
    muc_torus_mandibularis: flag(d.torusMandibularis),
    muc_floor_palpation: setCell(d.floorPalpation, ["normal", ...PALPATION_SIGNS]),
    muc_gingiva_phenotype: d.gingivaPhenotype || "",
    muc_gingiva_surface: d.gingivaSurface || "",
    muc_gingiva_deposits: flag(d.gingivaDeposits),
    muc_sites_answered: MUCOSA_SITES.filter((s) => d.sites[s] !== null).length,
    muc_sites_changed: MUCOSA_SITES.filter((s) => d.sites[s] === "changed").join("+"),
    muc_changes_count: d.changes.length,
  };
  for (const s of MUCOSA_SITES) v[SITE_COL[s]] = d.sites[s] || "";
  return MUCOSA_COLUMNS.map((c) => v[c] ?? null);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function mucosaFromRow(str: (name: string) => string, num: (name: string) => number | null): MucosaData {
  const flagOf = (name: string) => {
    const x = num(name);
    return x === 1 ? true : x === 0 ? false : null;
  };
  const cells = str("muc_changes").split(",").map((x) => x.trim()).filter(Boolean);
  const notesCell = str("muc_change_notes");
  const notes = notesCell ? notesCell.split(NOTE_SEP) : [];
  const changes = cells.map((cell, i) => {
    const [site, side, type, colour, size] = cell.split(":");
    return { site, side, type, colour, sizeMm: size ? parseFloat(size) : null, note: notes[i] ?? "" };
  });
  return normalizeMucosa({
    sites: Object.fromEntries(MUCOSA_SITES.map((s) => [s, str(SITE_COL[s])])),
    changes,
    frenulumUpper: str("muc_frenulum_upper"),
    frenulumLower: str("muc_frenulum_lower"),
    buccalVariants: setFrom(str("muc_buccal_variants"), BUCCAL_VARIANTS),
    torusPalatinus: flagOf("muc_torus_palatinus"),
    incisivePapilla: str("muc_incisive_papilla"),
    softPalate: str("muc_soft_palate"),
    gagReflex: flagOf("muc_gag_reflex"),
    tonsils: str("muc_tonsils"),
    tongueSize: str("muc_tongue_size"),
    tongueSigns: setFrom(str("muc_tongue_signs"), TONGUE_SIGNS),
    tonguePapillae: str("muc_tongue_papillae"),
    lingualFrenulum: str("muc_lingual_frenulum"),
    torusMandibularis: flagOf("muc_torus_mandibularis"),
    floorPalpation: setFrom(str("muc_floor_palpation"), ["normal", ...PALPATION_SIGNS]),
    gingivaPhenotype: str("muc_gingiva_phenotype"),
    gingivaSurface: str("muc_gingiva_surface"),
    gingivaDeposits: flagOf("muc_gingiva_deposits"),
  });
}
