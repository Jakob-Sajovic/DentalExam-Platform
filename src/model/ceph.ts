/**
 * Telerentgen (lateral cephalogram), plan Part B slices 11–13; decisions Q-P1, Q-P2.
 *
 * - The image is a JPG/PNG (DICOM comes later, slice 16). The original stays
 *   outside the workbook, kept by SHA-256 in the device's file store and
 *   carried in the .dentx bundle, like the 3D scans. The session holds its
 *   name, size, hash and pixel size.
 * - Calibration: two points on the pictured ruler and their real distance in
 *   mm give mm per pixel. Angles and ratios need no calibration; distances do.
 * - Landmarks are clicked in image pixels (origin top left, y down). There is
 *   one landmark list for all analyses; each landmark names the analyses that
 *   use it. The list is versioned (`setVersion`); bump it when ids change.
 * - Analyses: Steiner (slice 11), McNamara and Björk–Jarabak (slice 12), and a
 *   cleft / craniosynostosis set from the literature (slice 13; the study
 *   folders measure casts and face scans, not cephs). The clinician switches
 *   analyses on; only their landmarks are asked for, but every measure whose
 *   points exist is computed and written out. A measure computed once can be
 *   listed in several analyses' tables (`also`).
 * - Signed distances are positive towards the face. The facing side is taken
 *   from S → N, so a film facing either way gives the same signs.
 * - A downscaled report picture with the overlays is kept on the image sheet
 *   (key P2_ceph), never in the _json backup.
 *
 * Pure module: no DOM.
 */

import { cleanDate } from "./oncology";

export type Pt = [number, number];

export interface CephImageRef {
  name: string;
  size: number;
  sha256: string;
  width: number;
  height: number;
}

export interface CephCalibration {
  a: Pt | null;
  b: Pt | null;
  /** Real distance between a and b on the ruler, mm */
  mm: number | null;
}

export interface CephReportPicture {
  dataUrl: string;
  width: number;
  height: number;
  /** cephStamp() at the time it was drawn; a different stamp means it is stale */
  stamp: string;
}

export const CEPH_ANALYSES = ["steiner", "mcnamara", "bjork", "cleft"] as const;
export type CephAnalysis = (typeof CEPH_ANALYSES)[number];
export const CEPH_ANALYSIS_LABELS: Record<CephAnalysis, string> = {
  steiner: "Steiner", mcnamara: "McNamara", bjork: "Björk–Jarabak", cleft: "Razcep / kraniosinostoza",
};
/** Table headings on the tab */
export const CEPH_ANALYSIS_TITLES: Record<CephAnalysis, string> = {
  steiner: "Analiza po Steinerju", mcnamara: "Analiza po McNamari", bjork: "Analiza po Björku in Jarabaku",
  cleft: "Razcep in kraniosinostoza",
};

export interface CephData {
  image: CephImageRef | null;
  /** Date the film was taken (ISO), "" when not entered */
  takenDate: string;
  calibration: CephCalibration;
  /** Analyses switched on, in CEPH_ANALYSES order; at least one */
  analyses: CephAnalysis[];
  setVersion: number;
  /** Landmark id → image pixel position */
  points: Record<string, Pt>;
  note: string;
  report: CephReportPicture | null;
}

// ── Landmarks ─────────────────────────────────────────────────────

export interface CephLandmark {
  id: string;
  label: string;
  hint: string;
  in: CephAnalysis[];
  soft?: boolean;
}

/** 2: McNamara and Björk–Jarabak landmarks added (slice 12); 3: PNS for the cleft set (slice 13). Ids never change. */
export const CEPH_SET_VERSION = 3;

const ST: CephAnalysis[] = ["steiner"];
export const CEPH_LANDMARKS: CephLandmark[] = [
  { id: "S", label: "S — sela", hint: "središče sele turcike", in: ["steiner", "bjork", "cleft"] },
  { id: "N", label: "N — nazion", hint: "najbolj sprednja točka frontonazalnega šiva", in: ["steiner", "mcnamara", "bjork", "cleft"] },
  { id: "Ba", label: "Ba — bazion", hint: "najnižja točka sprednjega roba foramna magnum", in: ["mcnamara", "cleft"] },
  { id: "Ar", label: "Ar — artikulare", hint: "presečišče zadnjega roba ramusa in spodnjega roba lobanjske baze", in: ["bjork"] },
  { id: "Co", label: "Co — kondilion", hint: "najbolj zgornje-zadnja točka kondila", in: ["mcnamara"] },
  { id: "Po", label: "Po — porion", hint: "najvišja točka zunanjega sluhovoda (frankfurtska horizontala)", in: ["mcnamara"] },
  { id: "Or", label: "Or — orbitale", hint: "najnižja točka spodnjega roba orbite (frankfurtska horizontala)", in: ["mcnamara"] },
  { id: "Pt", label: "Pt — točka Pt", hint: "spodnje-zadnji rob pterigomaksilarne fisure (foramen rotundum)", in: ["mcnamara"] },
  { id: "ANS", label: "ANS — sprednja nosna spina", hint: "vrh sprednje nosne spine", in: ["mcnamara", "cleft"] },
  { id: "PNS", label: "PNS — zadnja nosna spina", hint: "vrh zadnje nosne spine (zadnji konec trdega neba)", in: ["cleft"] },
  { id: "A", label: "A — subspinale", hint: "najgloblja točka sprednje konture maksile med spino in alveolo", in: ["steiner", "mcnamara", "cleft"] },
  { id: "U1T", label: "U1 rob", hint: "incizalni rob najbolj izbočenega zgornjega sekalca", in: ["steiner", "mcnamara", "cleft"] },
  { id: "U1A", label: "U1 apeks", hint: "apeks korenine zgornjega sekalca", in: ["steiner", "cleft"] },
  { id: "L1T", label: "L1 rob", hint: "incizalni rob najbolj izbočenega spodnjega sekalca", in: ["steiner", "mcnamara", "cleft"] },
  { id: "L1A", label: "L1 apeks", hint: "apeks korenine spodnjega sekalca", in: ["steiner", "cleft"] },
  { id: "OcM", label: "Okl. molarji", hint: "sredina prekrivanja prvih molarjev (funkcionalna okluzalna ravnina)", in: ST },
  { id: "OcP", label: "Okl. premolarji", hint: "sredina prekrivanja premolarjev (funkcionalna okluzalna ravnina)", in: ST },
  { id: "B", label: "B — supramentale", hint: "najgloblja točka sprednje konture mandibule med alveolo in brado", in: ["steiner", "cleft"] },
  { id: "Pog", label: "Pog — pogonion", hint: "najbolj sprednja točka koščene brade", in: ["steiner", "mcnamara"] },
  { id: "Gn", label: "Gn — gnation", hint: "najbolj sprednje-spodnja točka koščene brade", in: ["steiner", "mcnamara"] },
  { id: "Me", label: "Me — menton", hint: "najnižja točka simfize", in: ["steiner", "mcnamara", "bjork", "cleft"] },
  { id: "Go", label: "Go — gonion", hint: "najbolj spodnje-zadnja točka kota mandibule", in: ["steiner", "mcnamara", "bjork", "cleft"] },
  { id: "Prn", label: "Prn — vrh nosu", hint: "najbolj sprednja točka nosu", in: ST, soft: true },
  { id: "Sn", label: "Sn — subnazale", hint: "stik nosne pregrade in zgornje ustnice", in: ST, soft: true },
  { id: "Cm", label: "Sredina S-krivine", hint: "sredina S-krivine med subnazale in vrhom nosu (Steinerjeva S-linija)", in: ST, soft: true },
  { id: "Ls", label: "Ls — zgornja ustnica", hint: "najbolj sprednja točka zgornje ustnice", in: ST, soft: true },
  { id: "Li", label: "Li — spodnja ustnica", hint: "najbolj sprednja točka spodnje ustnice", in: ST, soft: true },
  { id: "PogS", label: "Pog' — mehkotkivna brada", hint: "najbolj sprednja točka mehkotkivne brade", in: ST, soft: true },
];

// ── Measurements ──────────────────────────────────────────────────

/**
 * angle3 [p, vertex, q] · lineAngle [a1, a2, b1, b2] (directed a1→a2 vs b1→b2) ·
 * dist [pt, l1, l2] signed mm · distPerp [pt, l1, l2, through] signed mm to the
 * line through `through` perpendicular to l1–l2 · len [a, b] mm ·
 * ratio [a, b, c, d] |ab| / |cd| in % · diff [m1, m2] · sum [m…] (measure ids)
 */
export type CephMeasureKind = "angle3" | "lineAngle" | "dist" | "distPerp" | "len" | "ratio" | "diff" | "sum";

export interface CephMeasure {
  id: string;
  col: string;
  label: string;
  unit: "°" | "mm" | "%";
  analysis: CephAnalysis;
  /** Norm (Steiner and Björk–Jarabak: adults; McNamara: adults); sd where given */
  norm: number | null;
  sd?: number;
  /** Shown when there is no single norm */
  normNote?: string;
  kind: CephMeasureKind;
  refs: string[];
  /** lineAngle: report the acute angle between the lines (undirected) */
  acute?: boolean;
  /** Also listed in these analyses' tables (computed and written once) */
  also?: CephAnalysis[];
}

const MC_SIZE = "po McNamarovi tabeli glede na Co–A";
const CL_NORM = "kontrole iste starosti";
export const CEPH_MEASURES: CephMeasure[] = [
  // Steiner (column names from slice 11 unchanged)
  { id: "SNA", col: "ceph_sna", label: "SNA", unit: "°", analysis: "steiner", also: ["cleft"], norm: 82, sd: 2, kind: "angle3", refs: ["S", "N", "A"] },
  { id: "SNB", col: "ceph_snb", label: "SNB", unit: "°", analysis: "steiner", also: ["cleft"], norm: 80, sd: 2, kind: "angle3", refs: ["S", "N", "B"] },
  { id: "ANB", col: "ceph_anb", label: "ANB", unit: "°", analysis: "steiner", also: ["cleft"], norm: 2, sd: 2, kind: "diff", refs: ["SNA", "SNB"] },
  { id: "U1NAdeg", col: "ceph_u1_na_deg", label: "U1–NA (kot)", unit: "°", analysis: "steiner", norm: 22, kind: "lineAngle", refs: ["U1A", "U1T", "N", "A"] },
  { id: "U1NAmm", col: "ceph_u1_na_mm", label: "U1–NA (razdalja)", unit: "mm", analysis: "steiner", norm: 4, kind: "dist", refs: ["U1T", "N", "A"] },
  { id: "L1NBdeg", col: "ceph_l1_nb_deg", label: "L1–NB (kot)", unit: "°", analysis: "steiner", norm: 25, kind: "lineAngle", refs: ["L1A", "L1T", "B", "N"] },
  { id: "L1NBmm", col: "ceph_l1_nb_mm", label: "L1–NB (razdalja)", unit: "mm", analysis: "steiner", norm: 4, kind: "dist", refs: ["L1T", "N", "B"] },
  { id: "PogNB", col: "ceph_pog_nb_mm", label: "Pog–NB", unit: "mm", analysis: "steiner", norm: null, kind: "dist", refs: ["Pog", "N", "B"] },
  { id: "II", col: "ceph_interincisal_deg", label: "Medsekalčni kot", unit: "°", analysis: "steiner", norm: 131, kind: "lineAngle", refs: ["U1T", "U1A", "L1T", "L1A"] },
  { id: "OcSN", col: "ceph_ocp_sn_deg", label: "Okluzalna ravnina–SN", unit: "°", analysis: "steiner", norm: 14, kind: "lineAngle", refs: ["OcM", "OcP", "S", "N"], acute: true },
  { id: "GoGnSN", col: "ceph_gogn_sn_deg", label: "GoGn–SN", unit: "°", analysis: "steiner", norm: 32, kind: "lineAngle", refs: ["Go", "Gn", "S", "N"], acute: true },
  { id: "ULS", col: "ceph_ul_sline_mm", label: "Zgornja ustnica–S-linija", unit: "mm", analysis: "steiner", norm: 0, kind: "dist", refs: ["Ls", "PogS", "Cm"] },
  { id: "LLS", col: "ceph_ll_sline_mm", label: "Spodnja ustnica–S-linija", unit: "mm", analysis: "steiner", norm: 0, kind: "dist", refs: ["Li", "PogS", "Cm"] },
  // McNamara (1984), adult norms
  { id: "NpA", col: "ceph_mcn_nperp_a_mm", label: "A do N-pravokotnice", unit: "mm", analysis: "mcnamara", norm: 1, sd: 2, kind: "distPerp", refs: ["A", "Po", "Or", "N"] },
  { id: "NpPog", col: "ceph_mcn_nperp_pog_mm", label: "Pog do N-pravokotnice", unit: "mm", analysis: "mcnamara", norm: 0, sd: 3, kind: "distPerp", refs: ["Pog", "Po", "Or", "N"] },
  { id: "CoA", col: "ceph_mcn_co_a_mm", label: "Co–A (dolžina srednjega obraza)", unit: "mm", analysis: "mcnamara", norm: null, normNote: "glede na velikost", kind: "len", refs: ["Co", "A"] },
  { id: "CoGn", col: "ceph_mcn_co_gn_mm", label: "Co–Gn (dolžina mandibule)", unit: "mm", analysis: "mcnamara", norm: null, normNote: MC_SIZE, kind: "len", refs: ["Co", "Gn"] },
  { id: "MMD", col: "ceph_mcn_mm_differential_mm", label: "Maksilomandibularna razlika (Co–Gn − Co–A)", unit: "mm", analysis: "mcnamara", norm: null, normNote: MC_SIZE, kind: "diff", refs: ["CoGn", "CoA"] },
  { id: "LAFH", col: "ceph_mcn_lafh_mm", label: "Spodnja višina obraza ANS–Me", unit: "mm", analysis: "mcnamara", also: ["cleft"], norm: null, normNote: MC_SIZE, kind: "len", refs: ["ANS", "Me"] },
  { id: "FMP", col: "ceph_mcn_fh_mp_deg", label: "Kot mandibularne ravnine (FH–GoMe)", unit: "°", analysis: "mcnamara", norm: 22, sd: 4, kind: "lineAngle", refs: ["Po", "Or", "Go", "Me"], acute: true },
  { id: "FAx", col: "ceph_mcn_facial_axis_deg", label: "Obrazna os (Ba–N / Pt–Gn)", unit: "°", analysis: "mcnamara", norm: 90, sd: 3.5, kind: "lineAngle", refs: ["N", "Ba", "Pt", "Gn"] },
  { id: "U1Av", col: "ceph_mcn_u1_avert_mm", label: "U1 do navpičnice skozi A", unit: "mm", analysis: "mcnamara", norm: 5, sd: 1, kind: "distPerp", refs: ["U1T", "Po", "Or", "A"] },
  { id: "L1APog", col: "ceph_mcn_l1_apog_mm", label: "L1 do črte A–Pog", unit: "mm", analysis: "mcnamara", norm: 2, sd: 1, kind: "dist", refs: ["L1T", "A", "Pog"] },
  // Björk–Jarabak, adult norms
  { id: "Saddle", col: "ceph_bj_saddle_deg", label: "Kot sedla N–S–Ar", unit: "°", analysis: "bjork", norm: 123, sd: 5, kind: "angle3", refs: ["N", "S", "Ar"] },
  { id: "Artic", col: "ceph_bj_articular_deg", label: "Artikularni kot S–Ar–Go", unit: "°", analysis: "bjork", norm: 143, sd: 6, kind: "angle3", refs: ["S", "Ar", "Go"] },
  { id: "Gonial", col: "ceph_bj_gonial_deg", label: "Gonialni kot Ar–Go–Me", unit: "°", analysis: "bjork", norm: 130, sd: 7, kind: "angle3", refs: ["Ar", "Go", "Me"] },
  { id: "BjSum", col: "ceph_bj_sum_deg", label: "Vsota kotov (Björkov poligon)", unit: "°", analysis: "bjork", norm: 396, sd: 6, kind: "sum", refs: ["Saddle", "Artic", "Gonial"] },
  { id: "GoU", col: "ceph_bj_upper_gonial_deg", label: "Zgornji gonialni kot Ar–Go–N", unit: "°", analysis: "bjork", norm: 53.5, sd: 1.5, kind: "angle3", refs: ["Ar", "Go", "N"] },
  { id: "GoL", col: "ceph_bj_lower_gonial_deg", label: "Spodnji gonialni kot N–Go–Me", unit: "°", analysis: "bjork", norm: 72.5, sd: 2.5, kind: "angle3", refs: ["N", "Go", "Me"] },
  { id: "SNlen", col: "ceph_bj_s_n_mm", label: "Sprednja lobanjska baza S–N", unit: "mm", analysis: "bjork", also: ["cleft"], norm: 71, sd: 3, kind: "len", refs: ["S", "N"] },
  { id: "SArlen", col: "ceph_bj_s_ar_mm", label: "Zadnja lobanjska baza S–Ar", unit: "mm", analysis: "bjork", norm: 32, sd: 3, kind: "len", refs: ["S", "Ar"] },
  { id: "ArGolen", col: "ceph_bj_ar_go_mm", label: "Višina ramusa Ar–Go", unit: "mm", analysis: "bjork", norm: 44, sd: 5, kind: "len", refs: ["Ar", "Go"] },
  { id: "GoMelen", col: "ceph_bj_go_me_mm", label: "Telo mandibule Go–Me", unit: "mm", analysis: "bjork", norm: 71, sd: 5, kind: "len", refs: ["Go", "Me"] },
  { id: "SGo", col: "ceph_bj_s_go_mm", label: "Zadnja višina obraza S–Go", unit: "mm", analysis: "bjork", norm: null, kind: "len", refs: ["S", "Go"] },
  { id: "NMe", col: "ceph_bj_n_me_mm", label: "Sprednja višina obraza N–Me", unit: "mm", analysis: "bjork", also: ["cleft"], norm: null, kind: "len", refs: ["N", "Me"] },
  { id: "Jarabak", col: "ceph_bj_jarabak_ratio_pct", label: "Jarabakovo razmerje S–Go / N–Me", unit: "%", analysis: "bjork", norm: 61, sd: 2, kind: "ratio", refs: ["S", "Go", "N", "Me"] },
  // Cleft / craniosynostosis (Eurocleft–Americleft-type measures, cranial base). No single norm:
  // children of a given age are compared with a control group (checklist K-14 to K-17).
  { id: "NSBa", col: "ceph_cl_n_s_ba_deg", label: "Kot lobanjske baze N–S–Ba", unit: "°", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "angle3", refs: ["N", "S", "Ba"] },
  { id: "SBalen", col: "ceph_cl_s_ba_mm", label: "Zadnja lobanjska baza S–Ba", unit: "mm", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "len", refs: ["S", "Ba"] },
  { id: "SNNL", col: "ceph_cl_sn_nl_deg", label: "Nagib nebne ravnine SN–NL", unit: "°", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "lineAngle", refs: ["S", "N", "PNS", "ANS"], acute: true },
  { id: "NLML", col: "ceph_cl_nl_ml_deg", label: "Medčeljustni kot NL–ML", unit: "°", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "lineAngle", refs: ["PNS", "ANS", "Go", "Me"], acute: true },
  { id: "SNML", col: "ceph_cl_sn_ml_deg", label: "Nagib mandibularne ravnine SN–ML", unit: "°", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "lineAngle", refs: ["S", "N", "Go", "Me"], acute: true },
  { id: "ANSPNS", col: "ceph_cl_ans_pns_mm", label: "Dolžina maksile ANS–PNS", unit: "mm", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "len", refs: ["ANS", "PNS"] },
  { id: "NANS", col: "ceph_cl_n_ans_mm", label: "Zgornja višina obraza N–ANS", unit: "mm", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "len", refs: ["N", "ANS"] },
  { id: "UFHpct", col: "ceph_cl_n_ans_n_me_pct", label: "Delež zgornje višine obraza N–ANS / N–Me", unit: "%", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "ratio", refs: ["N", "ANS", "N", "Me"] },
  { id: "U1NL", col: "ceph_cl_u1_nl_deg", label: "Nagib zgornjega sekalca U1–NL", unit: "°", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "lineAngle", refs: ["U1A", "U1T", "ANS", "PNS"] },
  { id: "L1ML", col: "ceph_cl_l1_ml_deg", label: "Nagib spodnjega sekalca L1–ML", unit: "°", analysis: "cleft", norm: null, normNote: CL_NORM, kind: "lineAngle", refs: ["L1A", "L1T", "Me", "Go"] },
];

/** Measures shown in an analysis' table: its own and those listed with `also`, in list order. */
export function measuresIn(a: CephAnalysis): CephMeasure[] {
  return CEPH_MEASURES.filter((m) => m.analysis === a || m.also?.includes(a));
}

/** Back-compatible names (slice 11) */
export const STEINER_LANDMARKS = CEPH_LANDMARKS.filter((l) => l.in.includes("steiner"));
export const STEINER_MEASURES = CEPH_MEASURES.filter((m) => m.analysis === "steiner");

export type CephLineKind = "ref" | "tooth" | "soft";
/** Lines drawn on the picture. `perp`: through `a`, perpendicular to `b`–`c` */
export interface CephLine { a: string; b: string; c?: string; kind: CephLineKind; analysis: CephAnalysis; perp?: boolean }
export const CEPH_LINES: CephLine[] = [
  { a: "S", b: "N", kind: "ref", analysis: "steiner" }, { a: "N", b: "A", kind: "ref", analysis: "steiner" },
  { a: "N", b: "B", kind: "ref", analysis: "steiner" }, { a: "Go", b: "Gn", kind: "ref", analysis: "steiner" },
  { a: "OcM", b: "OcP", kind: "ref", analysis: "steiner" }, { a: "U1A", b: "U1T", kind: "tooth", analysis: "steiner" },
  { a: "L1A", b: "L1T", kind: "tooth", analysis: "steiner" }, { a: "PogS", b: "Cm", kind: "soft", analysis: "steiner" },
  { a: "Po", b: "Or", kind: "ref", analysis: "mcnamara" }, { a: "N", b: "Po", c: "Or", kind: "ref", analysis: "mcnamara", perp: true },
  { a: "A", b: "Pog", kind: "ref", analysis: "mcnamara" }, { a: "Co", b: "A", kind: "ref", analysis: "mcnamara" },
  { a: "Co", b: "Gn", kind: "ref", analysis: "mcnamara" }, { a: "Ba", b: "N", kind: "ref", analysis: "mcnamara" },
  { a: "Pt", b: "Gn", kind: "ref", analysis: "mcnamara" }, { a: "Go", b: "Me", kind: "ref", analysis: "mcnamara" },
  { a: "N", b: "S", kind: "ref", analysis: "bjork" }, { a: "S", b: "Ar", kind: "ref", analysis: "bjork" },
  { a: "Ar", b: "Go", kind: "ref", analysis: "bjork" }, { a: "Go", b: "Me", kind: "ref", analysis: "bjork" },
  { a: "S", b: "Go", kind: "soft", analysis: "bjork" }, { a: "N", b: "Me", kind: "soft", analysis: "bjork" },
  { a: "S", b: "N", kind: "ref", analysis: "cleft" }, { a: "S", b: "Ba", kind: "ref", analysis: "cleft" },
  { a: "ANS", b: "PNS", kind: "ref", analysis: "cleft" }, { a: "Go", b: "Me", kind: "ref", analysis: "cleft" },
  { a: "N", b: "A", kind: "ref", analysis: "cleft" }, { a: "N", b: "B", kind: "ref", analysis: "cleft" },
  { a: "U1A", b: "U1T", kind: "tooth", analysis: "cleft" }, { a: "L1A", b: "L1T", kind: "tooth", analysis: "cleft" },
];

/** Landmarks of the analyses switched on, in list order. */
export function activeLandmarks(c: CephData): CephLandmark[] {
  return CEPH_LANDMARKS.filter((l) => l.in.some((a) => c.analyses.includes(a)));
}

/** Lines of the analyses switched on, without repeats. */
export function activeLines(c: CephData): CephLine[] {
  const seen = new Set<string>();
  return CEPH_LINES.filter((l) => {
    if (!c.analyses.includes(l.analysis)) return false;
    const k = l.perp ? `${l.a}^${l.b}${l.c}` : [l.a, l.b].sort().join("-");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ── Defaults and cleaning ─────────────────────────────────────────

export function makeDefaultCeph(): CephData {
  return {
    image: null, takenDate: "", calibration: { a: null, b: null, mm: null },
    analyses: ["steiner"], setVersion: CEPH_SET_VERSION, points: {}, note: "", report: null,
  };
}

const finite = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function cleanPt(v: unknown): Pt | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const x = finite(v[0]), y = finite(v[1]);
  return x === null || y === null ? null : [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

/** Known analyses in list order; Steiner when none is left. Accepts an array or "steiner+bjork". */
export function cleanAnalyses(v: unknown): CephAnalysis[] {
  const got = new Set((Array.isArray(v) ? v.map(String) : String(v ?? "").split("+")).map((x) => x.trim()));
  const out = CEPH_ANALYSES.filter((a) => got.has(a));
  return out.length ? out : ["steiner"];
}

/** Switch an analysis on or off; the last one cannot be switched off. */
export function toggleAnalysis(c: CephData, a: CephAnalysis): void {
  const on = c.analyses.includes(a);
  if (on && c.analyses.length === 1) return;
  c.analyses = cleanAnalyses(on ? c.analyses.filter((x) => x !== a) : [...c.analyses, a]);
}

/**
 * The cleft / craniosynostosis set follows the diagnosis on Anamneza: switched
 * on when one is answered yes, off when neither is any more. A film that
 * already has landmarks is left as it is; the tab then only suggests the set.
 */
export function followDiagnosis(c: CephData, had: boolean, has: boolean): void {
  if (had === has || Object.keys(c.points).length) return;
  if (c.analyses.includes("cleft") !== has) toggleAnalysis(c, "cleft");
}

const LANDMARK_IDS = new Set(CEPH_LANDMARKS.map((l) => l.id));

export function normalizeCeph(d: unknown): CephData {
  const out = makeDefaultCeph();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  const im = x.image as Record<string, unknown> | null;
  if (im && typeof im === "object" && typeof im.sha256 === "string" && /^[0-9a-f]{64}$/.test(im.sha256)) {
    out.image = {
      name: String(im.name || ""), size: finite(im.size) || 0, sha256: im.sha256,
      width: finite(im.width) || 0, height: finite(im.height) || 0,
    };
  }
  out.takenDate = cleanDate(x.takenDate);
  const c = (x.calibration || {}) as Record<string, unknown>;
  const mm = finite(c.mm);
  out.calibration = { a: cleanPt(c.a), b: cleanPt(c.b), mm: mm !== null && mm > 0 && mm <= 500 ? Math.round(mm * 10) / 10 : null };
  // Slice-11 sessions have no list: they were Steiner
  out.analyses = cleanAnalyses(x.analyses);
  out.setVersion = finite(x.setVersion) || CEPH_SET_VERSION;
  const pts = (x.points || {}) as Record<string, unknown>;
  for (const id of Object.keys(pts)) {
    if (!LANDMARK_IDS.has(id)) continue;
    const p = cleanPt(pts[id]);
    if (p) out.points[id] = p;
  }
  out.note = typeof x.note === "string" ? x.note.slice(0, 3000) : "";
  const r = x.report as Record<string, unknown> | null;
  if (r && typeof r === "object" && typeof r.dataUrl === "string")
    out.report = { dataUrl: r.dataUrl, width: finite(r.width) || 0, height: finite(r.height) || 0, stamp: String(r.stamp || "") };
  return out;
}

// ── Geometry ──────────────────────────────────────────────────────

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (v: Pt) => Math.hypot(v[0], v[1]);
const deg = (r: number) => (r * 180) / Math.PI;

/** Angle between two vectors, 0–180°. */
function vecAngle(u: Pt, v: Pt): number | null {
  const lu = len(u), lv = len(v);
  if (lu === 0 || lv === 0) return null;
  const c = Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)));
  return deg(Math.acos(c));
}

/** mm per image pixel, or null without a complete calibration. */
export function mmPerPixel(c: CephData): number | null {
  const { a, b, mm } = c.calibration;
  if (!a || !b || mm === null) return null;
  const px = len(sub(b, a));
  return px >= 5 ? mm / px : null;
}

/** +1 when the face points to the image's right (N right of S), −1 to the left; null without S and N. */
export function facing(c: CephData): 1 | -1 | null {
  const S = c.points.S, N = c.points.N;
  if (S && N && S[0] !== N[0]) return N[0] > S[0] ? 1 : -1;
  // McNamara alone has no S: porion lies behind orbitale
  const Po = c.points.Po, Or = c.points.Or;
  if (Po && Or && Po[0] !== Or[0]) return Or[0] > Po[0] ? 1 : -1;
  return null;
}

/** Distance from p to the line through l1 with direction d, in pixels, positive towards the face. */
function signedDistDir(p: Pt, l1: Pt, d: Pt, face: 1 | -1): number | null {
  const L = len(d);
  if (L === 0) return null;
  let n: Pt = [-d[1] / L, d[0] / L];
  if (n[0] * face < 0) n = [-n[0], -n[1]];
  return (p[0] - l1[0]) * n[0] + (p[1] - l1[1]) * n[1];
}

/** The point on the line through `through` perpendicular to b–c at a given distance (for drawing). */
export function perpLine(through: Pt, b: Pt, c: Pt, lengthPx: number): [Pt, Pt] | null {
  const d = sub(c, b), L = len(d);
  if (L === 0) return null;
  // Perpendicular, pointing down the image
  let n: Pt = [-d[1] / L, d[0] / L];
  if (n[1] < 0) n = [-n[0], -n[1]];
  return [[through[0] - n[0] * lengthPx * 0.1, through[1] - n[1] * lengthPx * 0.1], [through[0] + n[0] * lengthPx, through[1] + n[1] * lengthPx]];
}

export interface CephValue {
  m: CephMeasure;
  value: number | null;
  /** Why there is no value: missing landmarks (labels) */
  missing: string[];
  needsCalibration: boolean;
  /** Outside norm ± sd (± 2 where no sd is given) */
  deviation: "high" | "low" | null;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const shortLabel = (id: string) => (CEPH_LANDMARKS.find((l) => l.id === id)?.label || id).split(" — ")[0];

export function cephValues(c: CephData): CephValue[] {
  const out: CephValue[] = [];
  const byId: Record<string, CephValue> = {};
  const scale = mmPerPixel(c);
  const face = facing(c);
  for (const m of CEPH_MEASURES) {
    let value: number | null = null;
    let missing: string[] = [];
    let needsCalibration = false;
    if (m.kind === "diff" || m.kind === "sum") {
      const parts = m.refs.map((r) => byId[r]);
      if (parts.every((p) => p && p.value !== null)) {
        const v = parts.map((p) => p.value as number);
        value = round1(m.kind === "diff" ? v[0] - v[1] : v.reduce((a, b) => a + b, 0));
      } else {
        missing = Array.from(new Set(parts.flatMap((p) => p?.missing || [])));
        needsCalibration = parts.some((p) => p?.needsCalibration);
      }
    } else {
      const pts = m.refs.map((r) => c.points[r]);
      missing = m.refs.filter((_, i) => !pts[i]).map(shortLabel).filter((x, i, all) => all.indexOf(x) === i);
      if ((m.kind === "dist" || m.kind === "distPerp") && face === null && !missing.length) missing = ["S in N (smer obraza)"];
      if (!missing.length) {
        switch (m.kind) {
          case "angle3": {
            const a = vecAngle(sub(pts[0], pts[1]), sub(pts[2], pts[1]));
            value = a === null ? null : round1(a);
            break;
          }
          case "lineAngle": {
            let a = vecAngle(sub(pts[1], pts[0]), sub(pts[3], pts[2]));
            if (a !== null && m.acute && a > 90) a = 180 - a;
            value = a === null ? null : round1(a);
            break;
          }
          case "ratio": {
            const d = len(sub(pts[3], pts[2]));
            value = d === 0 ? null : round1((len(sub(pts[1], pts[0])) / d) * 100);
            break;
          }
          case "len":
            if (scale === null) needsCalibration = true;
            else value = round1(len(sub(pts[1], pts[0])) * scale);
            break;
          case "dist":
          case "distPerp": {
            const dir = sub(pts[2], pts[1]);
            const px = m.kind === "dist" ? signedDistDir(pts[0], pts[1], dir, face!) : signedDistDir(pts[0], pts[3], [-dir[1], dir[0]], face!);
            if (scale === null) needsCalibration = true;
            else value = px === null ? null : round1(px * scale);
            break;
          }
        }
      }
    }
    const tol = m.sd ?? 2;
    const deviation = value === null || m.norm === null ? null : value > m.norm + tol ? "high" : value < m.norm - tol ? "low" : null;
    const v: CephValue = { m, value, missing, needsCalibration, deviation };
    byId[m.id] = v;
    out.push(v);
  }
  return out;
}

const valueOf = (c: CephData, id: string): number | null => cephValues(c).find((v) => v.m.id === id)?.value ?? null;

/** Short reading of the skeletal class from ANB (Steiner: 0–4° class I). */
export function anbClass(c: CephData): string | null {
  const anb = valueOf(c, "ANB");
  if (anb === null) return null;
  return anb > 4 ? "skeletni razred II (ANB > 4°)" : anb < 0 ? "skeletni razred III (ANB < 0°)" : "skeletni razred I (ANB 0–4°)";
}

/** Growth pattern from the Björk sum and the Jarabak ratio; each reading separately. */
export function growthPattern(c: CephData): string[] {
  const out: string[] = [];
  const sum = valueOf(c, "BjSum"), jr = valueOf(c, "Jarabak");
  if (sum !== null) out.push(sum > 402 ? `vsota ${String(sum).replace(".", ",")}°: vertikalni vzorec rasti (posteriorna rotacija)` : sum < 390 ? `vsota ${String(sum).replace(".", ",")}°: horizontalni vzorec rasti (anteriorna rotacija)` : `vsota ${String(sum).replace(".", ",")}°: nevtralni vzorec rasti`);
  if (jr !== null) out.push(jr < 59 ? `Jarabak ${String(jr).replace(".", ",")} %: vertikalni vzorec (< 59 %)` : jr > 63 ? `Jarabak ${String(jr).replace(".", ",")} %: horizontalni vzorec (> 63 %)` : `Jarabak ${String(jr).replace(".", ",")} %: nevtralni vzorec (59–63 %)`);
  return out;
}

export function cephWarnings(c: CephData): string[] {
  const w: string[] = [];
  const { a, b, mm } = c.calibration;
  if ((a || b) && (!a || !b)) w.push("Kalibracija: označena je le ena točka na ravnilu.");
  if (a && b && mm === null) w.push("Kalibracija: vpišite razdaljo med točkama na ravnilu (mm).");
  if (a && b && len(sub(b, a)) < 5) w.push("Kalibracijski točki sta preblizu.");
  if (a && b && mm !== null && c.image && len(sub(b, a)) < Math.max(c.image.width, c.image.height) * 0.05)
    w.push("Kalibracijski točki sta zelo blizu — za natančnost izberite daljši del ravnila.");
  const S = c.points.S, N = c.points.N;
  if (S && N && Math.abs(N[1] - S[1]) > Math.abs(N[0] - S[0])) w.push("Črta S–N je bolj navpična kot vodoravna — preverite točki S in N ali usmerjenost slike.");
  const Po = c.points.Po, Or = c.points.Or;
  if (Po && Or && Math.abs(Or[1] - Po[1]) > Math.abs(Or[0] - Po[0])) w.push("Frankfurtska horizontala (Po–Or) je bolj navpična kot vodoravna — preverite točki Po in Or.");
  if (S && N && Po && Or && Math.sign(N[0] - S[0]) !== Math.sign(Or[0] - Po[0])) w.push("Točki S–N in Po–Or kažeta v nasprotni smeri — ena od točk je zamenjana.");
  if (Object.keys(c.points).length && !c.image) w.push("Točke so vnesene, slika pa ni naložena.");
  return w;
}

/** Placed landmarks of the analyses switched on. */
export function placedCount(c: CephData): number {
  return activeLandmarks(c).filter((l) => c.points[l.id]).length;
}

export function hasCephData(c: CephData | undefined): boolean {
  return !!c && (!!c.image || Object.keys(c.points).length > 0 || !!c.note.trim() || !!c.takenDate);
}

/** Changes whenever what the report picture shows changes. */
export function cephStamp(c: CephData): string {
  // In landmark order, so a session read back from the workbook gives the same stamp
  return JSON.stringify([c.image?.sha256 || "", c.analyses, CEPH_LANDMARKS.map((l) => c.points[l.id] || null), c.calibration.a, c.calibration.b, c.calibration.mm]);
}

/** The file the device must keep for this session (for the bundle and pruning). */
export function cephFileRef(c: CephData | undefined): { name: string; size: number; sha256: string } | null {
  return c?.image ? { name: c.image.name, size: c.image.size, sha256: c.image.sha256 } : null;
}

// ── Workbook ──────────────────────────────────────────────────────

const ptCell = (p: Pt | null) => (p ? `${p[0]},${p[1]}` : "");
const cellPt = (v: unknown): Pt | null => {
  const m = String(v ?? "").match(/^\s*(-?[\d.]+)\s*[,;]\s*(-?[\d.]+)\s*$/);
  return m ? cleanPt([+m[1], +m[2]]) : null;
};

export const CEPH_INPUT_COLUMNS = [
  "ceph_file", "ceph_sha256", "ceph_width_px", "ceph_height_px", "ceph_size_bytes", "ceph_date",
  "ceph_cal_a", "ceph_cal_b", "ceph_cal_mm", "ceph_set", "ceph_analyses", "ceph_note",
  ...CEPH_LANDMARKS.map((l) => `ceph_pt_${l.id}`),
];
export const CEPH_COMPUTED_COLUMNS = ["ceph_mm_per_px", "ceph_points_n", ...CEPH_MEASURES.map((m) => m.col)];
export const CEPH_COLUMNS = [...CEPH_INPUT_COLUMNS, ...CEPH_COMPUTED_COLUMNS];

export function cephRow(c: CephData): (number | string | null)[] {
  const scale = mmPerPixel(c);
  const vals = cephValues(c);
  return [
    c.image?.name || "", c.image?.sha256 || "", c.image ? c.image.width : null, c.image ? c.image.height : null, c.image ? c.image.size : null, c.takenDate,
    ptCell(c.calibration.a), ptCell(c.calibration.b), c.calibration.mm, `v${c.setVersion}`, c.analyses.join("+"), c.note,
    ...CEPH_LANDMARKS.map((l) => ptCell(c.points[l.id] || null)),
    scale === null ? null : Math.round(scale * 1e5) / 1e5, placedCount(c), ...vals.map((v) => v.value),
  ];
}

export function cephFromRow(raw: (name: string) => unknown): CephData {
  const sha = String(raw("ceph_sha256") ?? "").trim().toLowerCase();
  const points: Record<string, Pt> = {};
  for (const l of CEPH_LANDMARKS) {
    const p = cellPt(raw(`ceph_pt_${l.id}`));
    if (p) points[l.id] = p;
  }
  const set = String(raw("ceph_set") ?? "").match(/v(\d+)/);
  return normalizeCeph({
    image: sha ? { name: raw("ceph_file"), size: raw("ceph_size_bytes"), sha256: sha, width: raw("ceph_width_px"), height: raw("ceph_height_px") } : null,
    takenDate: raw("ceph_date"),
    calibration: { a: cellPt(raw("ceph_cal_a")), b: cellPt(raw("ceph_cal_b")), mm: raw("ceph_cal_mm") },
    analyses: raw("ceph_analyses"),
    setVersion: set ? +set[1] : CEPH_SET_VERSION,
    points,
    note: raw("ceph_note") ?? "",
  });
}
