/**
 * Congenital anomalies of the face and skull on Anamneza (Jakob, 2026-12-16):
 * cleft with its type and side, craniosynostosis with the fused sutures,
 * syndromes, genetic testing and other congenital anomalies.
 *
 * This is the one place for the diagnosis. The parts that depend on it read it
 * from here: the CHASQ form (chasq.ts), the cleft side of Huddart–Bodenham
 * (occlusion.ts), the landmark list and the affected-side difference on the 3D
 * tab (scans3d.ts) and the cleft / craniosynostosis analysis on Telerentgen
 * (ceph.ts). Their own fields are used only while nothing is answered here.
 *
 * Sources: the cleft types, the graded LAHSHAL code, the three anomaly groups
 * and the choice of syndromes and anomalies follow the team's cleft register
 * (1974–2023; its legend, and counts per term only); the craniosynostosis codes
 * COR / MET and the affected side follow the two craniosynostosis studies
 * (docs/ORTHO_GAPS.md 2.2, 2.3). Right and left are always the patient's.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession } from "./types";

// ── Cleft ─────────────────────────────────────────────────────────

export type CleftClass = "cl" | "cla" | "clp" | "cp" | "smcp" | "atypical";
export const CLEFT_CLASS_LABELS: Record<CleftClass, string> = {
  cl: "Shiza ustnice",
  cla: "Shiza ustnice in alveolarnega grebena",
  clp: "Shiza ustnice, grebena in neba",
  cp: "Shiza neba",
  smcp: "Submukozna shiza neba",
  atypical: "Atipična shiza",
};
/** The register's basic type; spelt out for the two whose register codes (CS, SC) are easily confused. */
const CLEFT_BASE: Record<CleftClass, string> = { cl: "CL", cla: "CL", clp: "CLP", cp: "CP", smcp: "SMCP", atypical: "ATYP" };
/** Types that have a side. */
const SIDED: CleftClass[] = ["cl", "cla", "clp"];

export type Laterality = "right" | "left" | "bilateral";
export const LATERALITY_LABELS: Record<Laterality, string> = { right: "Desno", left: "Levo", bilateral: "Obojestransko" };

/**
 * LAHSHAL as the register writes it, "L3A3H3S3H0A0L0": from the patient's right
 * to the left, each position graded 0 (none) to 3 (complete). The register's
 * grade 1 is the mildest form (a submucous palate, a bifid uvula).
 */
export const LAHSHAL_LETTERS = ["L", "A", "H", "S", "H", "A", "L"] as const;
export const LAHSHAL_POSITIONS = ["ustnica desno", "alveolarni greben desno", "trdo nebo desno", "mehko nebo", "trdo nebo levo", "alveolarni greben levo", "ustnica levo"];
export const LAHSHAL_GRADE_LABELS = ["brez", "najblažja oblika (mikrooblika, submukozna)", "nepopolna", "popolna"];
const LAHSHAL_RE = /^L([0-3])A([0-3])H([0-3])S([0-3])H([0-3])A([0-3])L([0-3])$/;

// ── Craniosynostosis ──────────────────────────────────────────────

export type Suture = "sagittal" | "metopic" | "coronalRight" | "coronalLeft" | "lambdoidRight" | "lambdoidLeft";
export const SUTURE_LABELS: Record<Suture, string> = {
  sagittal: "Sagitalni",
  metopic: "Metopični",
  coronalRight: "Koronarni desno",
  coronalLeft: "Koronarni levo",
  lambdoidRight: "Lambdoidni desno",
  lambdoidLeft: "Lambdoidni levo",
};
export const SUTURES = Object.keys(SUTURE_LABELS) as Suture[];

export type CranioType = "SAG" | "MET" | "COR" | "BICOR" | "LAMB" | "BILAMB" | "MULTI";
export const CRANIO_TYPE_LABELS: Record<CranioType, string> = {
  SAG: "sagitalna (skafocefalija)",
  MET: "metopična (trigonocefalija)",
  COR: "enostranska koronarna (sprednja plagiocefalija)",
  BICOR: "obojestranska koronarna (brahicefalija)",
  LAMB: "enostranska lambdoidna (zadnja plagiocefalija)",
  BILAMB: "obojestranska lambdoidna",
  MULTI: "več šivov",
};

// ── Syndromes and genetics ────────────────────────────────────────

export type SyndromeId =
  | "pierreRobin" | "vanDerWoude" | "del22q11" | "stickler" | "kabuki" | "goldenhar" | "treacherCollins" | "orofaciodigital" | "charge" | "eec"
  | "apert" | "crouzon" | "pfeiffer" | "muenke" | "saethreChotzen" | "craniofrontonasal" | "turner" | "down" | "fetalAlcohol";
export const SYNDROME_LABELS: Record<SyndromeId, string> = {
  pierreRobin: "Pierre-Robinova sekvenca",
  vanDerWoude: "Van der Woude",
  del22q11: "Delecija 22q11.2 (DiGeorge, velokardiofacialni)",
  stickler: "Stickler",
  kabuki: "Kabuki",
  goldenhar: "Goldenhar (kraniofacialna mikrosomija)",
  treacherCollins: "Treacher Collins",
  orofaciodigital: "Orofaciodigitalni",
  charge: "CHARGE",
  eec: "EEC (ektrodaktilija, ektodermalna displazija, shiza)",
  apert: "Apert",
  crouzon: "Crouzon",
  pfeiffer: "Pfeiffer",
  muenke: "Muenke",
  saethreChotzen: "Saethre–Chotzen",
  craniofrontonasal: "Kraniofrontonazalna displazija",
  turner: "Turner",
  down: "Down",
  fetalAlcohol: "Fetalni alkoholni",
};
export const SYNDROMES = Object.keys(SYNDROME_LABELS) as SyndromeId[];

/** Other congenital anomalies by system, as they are recorded in the register. */
export type AnomalyId = "heart" | "ear" | "urogenital" | "face" | "limbs" | "tongue" | "lipPits" | "eye" | "cns" | "gi" | "skeleton" | "development";
export const ANOMALY_LABELS: Record<AnomalyId, string> = {
  heart: "Srce",
  ear: "Uhlji, sluh",
  urogenital: "Ledvice, sečila, spolovila",
  face: "Obraz, čeljusti (hipertelorizem, mikrognatija)",
  limbs: "Okončine, prsti",
  tongue: "Jezik, jezični frenulum",
  lipPits: "Fistule spodnje ustnice",
  eye: "Oči",
  cns: "Možgani, živčevje",
  gi: "Prebavila, trebušna stena",
  skeleton: "Hrbtenica, okostje",
  development: "Razvojni zaostanek",
};
export const ANOMALIES = Object.keys(ANOMALY_LABELS) as AnomalyId[];

export type Genetics = "none" | "pending" | "normal" | "confirmed";
export const GENETICS_LABELS: Record<Genetics, string> = {
  none: "Ni opravljeno",
  pending: "V teku",
  normal: "Brez posebnosti",
  confirmed: "Potrjena nepravilnost",
};

// ── Data ──────────────────────────────────────────────────────────

export interface CongenitalData {
  /** null = not answered, for all four questions */
  cleft: boolean | null;
  cleftClass: CleftClass | null;
  cleftSide: Laterality | null;
  /** The graded code, "L3A3H3S3H0A0L0"; "" = not entered */
  lahshal: string;
  /** Description of the cleft, e.g. of an atypical one */
  cleftText: string;
  craniosynostosis: boolean | null;
  sutures: Record<Suture, boolean>;
  syndrome: boolean | null;
  syndromes: Record<SyndromeId, boolean>;
  /** A syndrome that is not on the list */
  syndromeText: string;
  genetics: Genetics | null;
  /** Gene, chromosome or finding */
  geneticsText: string;
  otherAnomalies: boolean | null;
  /** The heart also counts as "Prirojena srčna okvara" on the disease list (normalizeAnamnesis) */
  anomalies: Record<AnomalyId, boolean>;
  otherText: string;
}

const flags = <K extends string>(keys: readonly K[], from?: unknown): Record<K, boolean> =>
  Object.fromEntries(keys.map((k) => [k, (from as Record<string, unknown> | undefined)?.[k] === true])) as Record<K, boolean>;

export function makeDefaultCongenital(): CongenitalData {
  return {
    cleft: null, cleftClass: null, cleftSide: null, lahshal: "", cleftText: "",
    craniosynostosis: null, sutures: flags(SUTURES),
    syndrome: null, syndromes: flags(SYNDROMES), syndromeText: "",
    genetics: null, geneticsText: "",
    otherAnomalies: null, anomalies: flags(ANOMALIES), otherText: "",
  };
}

const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const pick = <T extends string>(v: unknown, labels: Record<T, string>): T | null => (typeof v === "string" && v in labels ? (v as T) : null);

/** The seven grades of a code; null for an empty or malformed one. */
export function lahshalGrades(code: unknown): number[] | null {
  const m = typeof code === "string" ? LAHSHAL_RE.exec(code) : null;
  const g = m ? m.slice(1).map(Number) : [];
  return g.some((x) => x > 0) ? g : null;
}

const lahshalCode = (g: number[]): string => (g.some((x) => x > 0) ? LAHSHAL_LETTERS.map((l, i) => l + g[i]).join("") : "");

/**
 * Type and side of a LAHSHAL code, as the register sorts them; null for an
 * empty one. The side is that of the lip and the ridge. Grade 1 of the palate
 * is submucous: alone it is a submucous cleft, beside a cleft lip it does not
 * make a cleft lip and palate. A cleft of the ridge alone is atypical.
 */
export function fromLahshal(code: string): { cleftClass: CleftClass; cleftSide: Laterality | null } | null {
  const g = lahshalGrades(code);
  if (!g) return null;
  const right = g[0] > 0 || g[1] > 0;
  const left = g[5] > 0 || g[6] > 0;
  const lip = g[0] > 0 || g[6] > 0;
  const ridge = g[1] > 0 || g[5] > 0;
  const palate = Math.max(g[2], g[3], g[4]);
  const cleftClass: CleftClass = !right && !left ? (palate > 1 ? "cp" : "smcp") : palate > 1 ? "clp" : !lip ? "atypical" : ridge ? "cla" : "cl";
  return { cleftClass, cleftSide: !SIDED.includes(cleftClass) ? null : right && left ? "bilateral" : right ? "right" : "left" };
}

/**
 * Details stand only with the "yes" that asks for them. `legacyCranio` is the
 * craniosynostosis answer of sessions saved while it was an item of the
 * extended disease list (2026-12-14 to 2026-12-16).
 */
export function normalizeCongenital(v: unknown, legacyCranio?: unknown): CongenitalData {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const out = makeDefaultCongenital();
  out.cleft = bool(x.cleft);
  if (out.cleft === true) {
    out.cleftClass = pick(x.cleftClass, CLEFT_CLASS_LABELS);
    out.cleftSide = pick(x.cleftSide, LATERALITY_LABELS);
    out.cleftText = text(x.cleftText);
    out.lahshal = lahshalCode(lahshalGrades(x.lahshal) ?? []);
    const coded = fromLahshal(out.lahshal);
    // "Atypical" is the examiner's judgement and may stand with any code
    if (coded && out.cleftClass !== "atypical") Object.assign(out, coded);
    if (out.cleftClass && !SIDED.includes(out.cleftClass)) out.cleftSide = null;
  }
  out.craniosynostosis = bool(x.craniosynostosis) ?? bool(legacyCranio);
  if (out.craniosynostosis === true) out.sutures = flags(SUTURES, x.sutures);
  out.syndrome = bool(x.syndrome);
  if (out.syndrome === true) {
    out.syndromes = flags(SYNDROMES, x.syndromes);
    out.syndromeText = text(x.syndromeText);
  }
  out.otherAnomalies = bool(x.otherAnomalies);
  if (out.otherAnomalies === true) {
    out.anomalies = flags(ANOMALIES, x.anomalies);
    out.otherText = text(x.otherText);
  }
  // Asked once any of the four is a yes
  if (hasAnomaly(out)) {
    out.genetics = pick(x.genetics, GENETICS_LABELS);
    if (out.genetics === "confirmed") out.geneticsText = text(x.geneticsText);
  }
  return out;
}

/** Any of the four questions answered yes. */
export function hasAnomaly(c: CongenitalData): boolean {
  return c.cleft === true || c.craniosynostosis === true || c.syndrome === true || c.otherAnomalies === true;
}

/** The record of a session, also one saved in an older shape. */
export function congenitalOf(s: Pick<ExaminationSession, "anamnesis">): CongenitalData {
  const a = s.anamnesis as unknown as { congenital?: unknown; extraConditions?: Record<string, unknown> } | undefined;
  return normalizeCongenital(a?.congenital, a?.extraConditions?.craniosynostosis);
}

/** One tap on a LAHSHAL position: 0 → 3 (complete) → 2 → 1 → 0. Sets the type and the side with it. */
export function cycleLahshal(c: CongenitalData, i: number): void {
  const g = lahshalGrades(c.lahshal) ?? LAHSHAL_LETTERS.map(() => 0);
  g[i] = (g[i] + 3) % 4;
  c.lahshal = lahshalCode(g);
  const coded = fromLahshal(c.lahshal);
  if (coded) Object.assign(c, coded);
}

/** After the type or the side was chosen by hand: a LAHSHAL code that says otherwise is dropped. */
export function dropConflictingLahshal(c: CongenitalData): void {
  const coded = fromLahshal(c.lahshal);
  if (coded && c.cleftClass !== "atypical" && (coded.cleftClass !== c.cleftClass || coded.cleftSide !== c.cleftSide)) c.lahshal = "";
}

export function cleftHasSide(c: CongenitalData): boolean {
  return c.cleftClass !== null && SIDED.includes(c.cleftClass);
}

/**
 * Whether the alveolar ridge is cleft, which is what the arch landmark lists
 * and the cleft side of Huddart–Bodenham depend on; null when the type is
 * open or atypical. A LAHSHAL code decides for itself (a cleft lip and palate
 * may leave the ridge whole).
 */
export function alveolarCleft(c: CongenitalData): boolean | null {
  if (c.cleft === false) return false;
  if (c.cleft !== true || c.cleftClass === null || c.cleftClass === "atypical") return null;
  const g = lahshalGrades(c.lahshal);
  if (g) return g[1] > 0 || g[5] > 0;
  return c.cleftClass === "cla" || c.cleftClass === "clp";
}

/** The fused sutures as one type; null while none is ticked. */
export function cranioType(c: CongenitalData): CranioType | null {
  if (c.craniosynostosis !== true) return null;
  const on = SUTURES.filter((x) => c.sutures[x]);
  const only = (...xs: Suture[]) => on.length === xs.length && xs.every((x) => c.sutures[x]);
  if (!on.length) return null;
  if (only("sagittal")) return "SAG";
  if (only("metopic")) return "MET";
  if (only("coronalRight") || only("coronalLeft")) return "COR";
  if (only("coronalRight", "coronalLeft")) return "BICOR";
  if (only("lambdoidRight") || only("lambdoidLeft")) return "LAMB";
  if (only("lambdoidRight", "lambdoidLeft")) return "BILAMB";
  return "MULTI";
}

/** The affected side; only a one-sided coronal or lambdoid synostosis has one. */
export function cranioSide(c: CongenitalData): "right" | "left" | null {
  const t = cranioType(c);
  if (t !== "COR" && t !== "LAMB") return null;
  return c.sutures.coronalRight || c.sutures.lambdoidRight ? "right" : "left";
}

/**
 * Syndromic: a syndrome or a genetically confirmed anomaly. The Pierre Robin
 * sequence alone is not a syndrome. null while that is not answered.
 */
export function isSyndromic(c: CongenitalData): boolean | null {
  if (c.genetics === "confirmed") return true;
  if (c.syndrome === null) return null;
  if (!c.syndrome) return false;
  return !robinOnly(c);
}

function robinOnly(c: CongenitalData): boolean {
  return c.syndrome === true && c.syndromes.pierreRobin && !c.syndromeText.trim() && SYNDROMES.every((x) => x === "pierreRobin" || !c.syndromes[x]);
}

/** The register's three groups of a cleft. */
export type CleftStatus = "NoAn" | "AnNCGB" | "AnCGB";
export const CLEFT_STATUS_LABELS: Record<CleftStatus, string> = {
  NoAn: "izolirana shiza",
  AnNCGB: "nesindromska shiza s pridruženimi nepravilnostmi",
  AnCGB: "shiza v sklopu sindroma ali genetsko potrjene nepravilnosti",
};
export function cleftStatus(c: CongenitalData): CleftStatus | null {
  if (c.cleft !== true) return null;
  const syndromic = isSyndromic(c);
  if (syndromic) return "AnCGB";
  if (syndromic === null) return null;
  if (c.otherAnomalies === true || c.craniosynostosis === true || robinOnly(c)) return "AnNCGB";
  return c.otherAnomalies === false ? "NoAn" : null;
}

// ── Texts ─────────────────────────────────────────────────────────

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** "Shiza ustnice, grebena in neba, levo"; "Shiza" while the type is open; "" without a cleft. */
export function cleftName(c: CongenitalData): string {
  if (c.cleft !== true) return "";
  return (c.cleftClass ? CLEFT_CLASS_LABELS[c.cleftClass] : "Shiza") + (c.cleftSide ? `, ${lower(LATERALITY_LABELS[c.cleftSide])}` : "");
}

export function cranioName(c: CongenitalData): string {
  if (c.craniosynostosis !== true) return "";
  const t = cranioType(c);
  if (!t) return "Kraniosinostoza";
  if (t === "MULTI") return `Kraniosinostoza: več šivov (${SUTURES.filter((x) => c.sutures[x]).map((x) => lower(SUTURE_LABELS[x])).join(", ")})`;
  const side = cranioSide(c);
  return `Kraniosinostoza: ${CRANIO_TYPE_LABELS[t]}${side ? `, ${lower(LATERALITY_LABELS[side])}` : ""}`;
}

export function syndromeNames(c: CongenitalData): string {
  return c.syndrome === true ? [...SYNDROMES.filter((x) => c.syndromes[x]).map((x) => SYNDROME_LABELS[x]), c.syndromeText.trim()].filter(Boolean).join(", ") : "";
}

export function anomalyNames(c: CongenitalData): string {
  return c.otherAnomalies === true ? [...ANOMALIES.filter((x) => c.anomalies[x]).map((x) => lower(ANOMALY_LABELS[x])), c.otherText.trim()].filter(Boolean).join("; ") : "";
}

/** Rows for the report: label and text, filled items only. */
export function congenitalRows(c: CongenitalData): [string, string][] {
  const rows: [string, string][] = [];
  const join = (...parts: string[]) => parts.filter(Boolean).join("; ");
  if (c.cleft === true) {
    const status = cleftStatus(c);
    rows.push(["Shiza", join(cleftName(c), c.lahshal && `LAHSHAL ${c.lahshal}`, status ? CLEFT_STATUS_LABELS[status] : "", c.cleftText.trim())]);
  }
  if (c.craniosynostosis === true) {
    const syndromic = isSyndromic(c);
    const name = cranioName(c).replace(/^Kraniosinostoza(: )?/, "");
    rows.push(["Kraniosinostoza", join(name || "Da", syndromic === null ? "" : syndromic ? "sindromska" : "nesindromska")]);
  }
  if (c.syndrome === true) rows.push(["Sindrom ali sekvenca", syndromeNames(c) || "Da"]);
  if (c.otherAnomalies === true) rows.push(["Druge prirojene nepravilnosti", anomalyNames(c) || "Da"]);
  if (c.genetics) rows.push(["Genetsko testiranje", GENETICS_LABELS[c.genetics] + (c.geneticsText.trim() ? `: ${c.geneticsText.trim()}` : "")]);
  const no = [
    c.cleft === false ? "shiza" : "", c.craniosynostosis === false ? "kraniosinostoza" : "",
    c.syndrome === false ? "sindrom ali sekvenca" : "", c.otherAnomalies === false ? "druge nepravilnosti" : "",
  ].filter(Boolean);
  if (no.length) rows.push(["Prirojene nepravilnosti", `Ne: ${no.join(", ")}`]);
  return rows;
}

// ── Workbook columns ──────────────────────────────────────────────

/** Entered items, read back on load. `anam_craniosynostosis` is older than this module. */
export const CONGENITAL_INPUT_COLUMNS = [
  "anam_cleft", "anam_cleft_class", "anam_cleft_side", "anam_cleft_lahshal", "anam_cleft_text",
  "anam_craniosynostosis", "anam_cranio_sutures",
  "anam_syndrome", "anam_syndrome_list", "anam_syndrome_text", "anam_genetics", "anam_genetics_text",
  "anam_congenital_other", "anam_congenital_other_list", "anam_congenital_other_text",
];

/** Derived, never read back. */
export const CONGENITAL_COMPUTED_COLUMNS = ["anam_cleft_base", "anam_cleft_status", "anam_cranio_type", "anam_cranio_side", "anam_syndromic"];

const flag = (v: boolean | null) => (v === null ? null : v ? 1 : 0);

export function congenitalCells(c: CongenitalData): Record<string, number | string | null> {
  return {
    anam_cleft: flag(c.cleft), anam_cleft_class: c.cleftClass || "", anam_cleft_side: c.cleftSide || "",
    anam_cleft_lahshal: c.lahshal, anam_cleft_text: c.cleftText,
    anam_craniosynostosis: flag(c.craniosynostosis), anam_cranio_sutures: SUTURES.filter((x) => c.sutures[x]).join("+"),
    anam_syndrome: flag(c.syndrome), anam_syndrome_list: SYNDROMES.filter((x) => c.syndromes[x]).join("+"), anam_syndrome_text: c.syndromeText,
    anam_genetics: c.genetics || "", anam_genetics_text: c.geneticsText,
    anam_congenital_other: flag(c.otherAnomalies), anam_congenital_other_list: ANOMALIES.filter((x) => c.anomalies[x]).join("+"), anam_congenital_other_text: c.otherText,
    anam_cleft_base: c.cleftClass ? CLEFT_BASE[c.cleftClass] : "", anam_cleft_status: cleftStatus(c) || "",
    anam_cranio_type: cranioType(c) || "", anam_cranio_side: cranioSide(c) || "", anam_syndromic: hasAnomaly(c) ? flag(isSyndromic(c)) : null,
  };
}

export function congenitalFromRow(str: (name: string) => string, num: (name: string) => number | null): CongenitalData {
  const yn = (name: string) => {
    const v = num(name);
    return v === 1 ? true : v === 0 ? false : null;
  };
  const listed = (name: string) => Object.fromEntries(str(name).split("+").map((k) => [k.trim(), true]));
  return normalizeCongenital({
    cleft: yn("anam_cleft"), cleftClass: str("anam_cleft_class"), cleftSide: str("anam_cleft_side"),
    lahshal: str("anam_cleft_lahshal"), cleftText: str("anam_cleft_text"),
    craniosynostosis: yn("anam_craniosynostosis"), sutures: listed("anam_cranio_sutures"),
    syndrome: yn("anam_syndrome"), syndromes: listed("anam_syndrome_list"), syndromeText: str("anam_syndrome_text"),
    genetics: str("anam_genetics"), geneticsText: str("anam_genetics_text"),
    otherAnomalies: yn("anam_congenital_other"), anomalies: listed("anam_congenital_other_list"), otherText: str("anam_congenital_other_text"),
  });
}
