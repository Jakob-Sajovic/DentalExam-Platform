/**
 * Telerentgen (lateral cephalogram), plan Part B slice 11; decisions Q-P1, Q-P2.
 *
 * - The image is a JPG/PNG (DICOM comes later, slice 16). The original stays
 *   outside the workbook, kept by SHA-256 in the device's file store and
 *   carried in the .dentx bundle, like the 3D scans. The session holds its
 *   name, size, hash and pixel size.
 * - Calibration: two points on the pictured ruler and their real distance in
 *   mm give mm per pixel. Angles need no calibration; distances do.
 * - Landmarks are clicked in image pixels (origin top left, y down). The
 *   landmark list is versioned (`setVersion`); bump it when ids change.
 * - Steiner analysis (slice 11). McNamara and Björk/Jarabak follow in slice 12.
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

export interface CephData {
  image: CephImageRef | null;
  /** Date the film was taken (ISO), "" when not entered */
  takenDate: string;
  calibration: CephCalibration;
  setId: "steiner";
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
  soft?: boolean;
}

export const STEINER_SET_VERSION = 1;

export const STEINER_LANDMARKS: CephLandmark[] = [
  { id: "S", label: "S — sela", hint: "središče sele turcike" },
  { id: "N", label: "N — nazion", hint: "najbolj sprednja točka frontonazalnega šiva" },
  { id: "A", label: "A — subspinale", hint: "najgloblja točka sprednje konture maksile med spino in alveolo" },
  { id: "B", label: "B — supramentale", hint: "najgloblja točka sprednje konture mandibule med alveolo in brado" },
  { id: "Pog", label: "Pog — pogonion", hint: "najbolj sprednja točka koščene brade" },
  { id: "Gn", label: "Gn — gnation", hint: "najbolj sprednje-spodnja točka koščene brade" },
  { id: "Me", label: "Me — menton", hint: "najnižja točka simfize" },
  { id: "Go", label: "Go — gonion", hint: "najbolj spodnje-zadnja točka kota mandibule" },
  { id: "U1T", label: "U1 rob", hint: "incizalni rob najbolj izbočenega zgornjega sekalca" },
  { id: "U1A", label: "U1 apeks", hint: "apeks korenine zgornjega sekalca" },
  { id: "L1T", label: "L1 rob", hint: "incizalni rob najbolj izbočenega spodnjega sekalca" },
  { id: "L1A", label: "L1 apeks", hint: "apeks korenine spodnjega sekalca" },
  { id: "OcM", label: "Okl. molarji", hint: "sredina prekrivanja prvih molarjev (funkcionalna okluzalna ravnina)" },
  { id: "OcP", label: "Okl. premolarji", hint: "sredina prekrivanja premolarjev (funkcionalna okluzalna ravnina)" },
  { id: "Prn", label: "Prn — vrh nosu", hint: "najbolj sprednja točka nosu", soft: true },
  { id: "Sn", label: "Sn — subnazale", hint: "stik nosne pregrade in zgornje ustnice", soft: true },
  { id: "Cm", label: "Sredina S-krivine", hint: "sredina S-krivine med subnazale in vrhom nosu (Steinerjeva S-linija)", soft: true },
  { id: "Ls", label: "Ls — zgornja ustnica", hint: "najbolj sprednja točka zgornje ustnice", soft: true },
  { id: "Li", label: "Li — spodnja ustnica", hint: "najbolj sprednja točka spodnje ustnice", soft: true },
  { id: "PogS", label: "Pog' — mehkotkivna brada", hint: "najbolj sprednja točka mehkotkivne brade", soft: true },
];

// ── Measurements ──────────────────────────────────────────────────

export type CephMeasureKind = "angle3" | "lineAngle" | "diff" | "dist";

export interface CephMeasure {
  id: string;
  col: string;
  label: string;
  unit: "°" | "mm";
  /** Steiner norm (Caucasian adults); sd where the literature gives one */
  norm: number | null;
  sd?: number;
  kind: CephMeasureKind;
  /** angle3: vertex in the middle [p, vertex, q]; lineAngle: two directed lines [a1, a2, b1, b2]; dist: point, line [pt, l1, l2]; diff: [measure id, measure id] */
  refs: string[];
  /** lineAngle: report the acute angle between the lines (undirected) */
  acute?: boolean;
}

export const STEINER_MEASURES: CephMeasure[] = [
  { id: "SNA", col: "ceph_sna", label: "SNA", unit: "°", norm: 82, sd: 2, kind: "angle3", refs: ["S", "N", "A"] },
  { id: "SNB", col: "ceph_snb", label: "SNB", unit: "°", norm: 80, sd: 2, kind: "angle3", refs: ["S", "N", "B"] },
  { id: "ANB", col: "ceph_anb", label: "ANB", unit: "°", norm: 2, sd: 2, kind: "diff", refs: ["SNA", "SNB"] },
  { id: "U1NAdeg", col: "ceph_u1_na_deg", label: "U1–NA (kot)", unit: "°", norm: 22, kind: "lineAngle", refs: ["U1A", "U1T", "N", "A"] },
  { id: "U1NAmm", col: "ceph_u1_na_mm", label: "U1–NA (razdalja)", unit: "mm", norm: 4, kind: "dist", refs: ["U1T", "N", "A"] },
  { id: "L1NBdeg", col: "ceph_l1_nb_deg", label: "L1–NB (kot)", unit: "°", norm: 25, kind: "lineAngle", refs: ["L1A", "L1T", "B", "N"] },
  { id: "L1NBmm", col: "ceph_l1_nb_mm", label: "L1–NB (razdalja)", unit: "mm", norm: 4, kind: "dist", refs: ["L1T", "N", "B"] },
  { id: "PogNB", col: "ceph_pog_nb_mm", label: "Pog–NB", unit: "mm", norm: null, kind: "dist", refs: ["Pog", "N", "B"] },
  { id: "II", col: "ceph_interincisal_deg", label: "Medsekalčni kot", unit: "°", norm: 131, kind: "lineAngle", refs: ["U1T", "U1A", "L1T", "L1A"] },
  { id: "OcSN", col: "ceph_ocp_sn_deg", label: "Okluzalna ravnina–SN", unit: "°", norm: 14, kind: "lineAngle", refs: ["OcM", "OcP", "S", "N"], acute: true },
  { id: "GoGnSN", col: "ceph_gogn_sn_deg", label: "GoGn–SN", unit: "°", norm: 32, kind: "lineAngle", refs: ["Go", "Gn", "S", "N"], acute: true },
  { id: "ULS", col: "ceph_ul_sline_mm", label: "Zgornja ustnica–S-linija", unit: "mm", norm: 0, kind: "dist", refs: ["Ls", "PogS", "Cm"] },
  { id: "LLS", col: "ceph_ll_sline_mm", label: "Spodnja ustnica–S-linija", unit: "mm", norm: 0, kind: "dist", refs: ["Li", "PogS", "Cm"] },
];

/** Lines drawn on the picture: [from, to, kind] */
export const STEINER_LINES: [string, string, "ref" | "tooth" | "soft"][] = [
  ["S", "N", "ref"], ["N", "A", "ref"], ["N", "B", "ref"], ["Go", "Gn", "ref"], ["OcM", "OcP", "ref"],
  ["U1A", "U1T", "tooth"], ["L1A", "L1T", "tooth"], ["PogS", "Cm", "soft"],
];

// ── Defaults and cleaning ─────────────────────────────────────────

export function makeDefaultCeph(): CephData {
  return {
    image: null, takenDate: "", calibration: { a: null, b: null, mm: null },
    setId: "steiner", setVersion: STEINER_SET_VERSION, points: {}, note: "", report: null,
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

const LANDMARK_IDS = new Set(STEINER_LANDMARKS.map((l) => l.id));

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
  out.setVersion = finite(x.setVersion) || STEINER_SET_VERSION;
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
  if (!S || !N || S[0] === N[0]) return null;
  return N[0] > S[0] ? 1 : -1;
}

/** Distance from p to the line l1–l2 in pixels, positive towards the face. */
function signedDistPx(p: Pt, l1: Pt, l2: Pt, face: 1 | -1): number | null {
  const d = sub(l2, l1);
  const L = len(d);
  if (L === 0) return null;
  let n: Pt = [-d[1] / L, d[0] / L];
  if (n[0] * face < 0) n = [-n[0], -n[1]];
  return (p[0] - l1[0]) * n[0] + (p[1] - l1[1]) * n[1];
}

export interface CephValue {
  m: CephMeasure;
  value: number | null;
  /** Why there is no value: missing landmarks (labels) or no calibration */
  missing: string[];
  needsCalibration: boolean;
  /** Outside norm ± sd (or ± 2 where no sd is given for an angle, ± 2 mm for a distance) */
  deviation: "high" | "low" | null;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function cephValues(c: CephData): CephValue[] {
  const out: CephValue[] = [];
  const byId: Record<string, number | null> = {};
  const scale = mmPerPixel(c);
  const face = facing(c);
  const label = (id: string) => (STEINER_LANDMARKS.find((l) => l.id === id)?.label || id).split(" — ")[0];
  for (const m of STEINER_MEASURES) {
    let value: number | null = null;
    let missing: string[] = [];
    let needsCalibration = false;
    if (m.kind === "diff") {
      const a = byId[m.refs[0]], b = byId[m.refs[1]];
      value = a !== null && a !== undefined && b !== null && b !== undefined ? round1(a - b) : null;
      if (value === null) missing = Array.from(new Set(m.refs.flatMap((r) => out.find((v) => v.m.id === r)?.missing || [])));
    } else {
      const pts = m.refs.map((r) => c.points[r]);
      missing = m.refs.filter((r, i) => !pts[i]).map(label);
      if (m.kind === "dist" && face === null && !missing.length) missing = ["S in N (smer obraza)"];
      if (!missing.length) {
        if (m.kind === "angle3") {
          const a = vecAngle(sub(pts[0], pts[1]), sub(pts[2], pts[1]));
          value = a === null ? null : round1(a);
        } else if (m.kind === "lineAngle") {
          let a = vecAngle(sub(pts[1], pts[0]), sub(pts[3], pts[2]));
          if (a !== null && m.acute && a > 90) a = 180 - a;
          value = a === null ? null : round1(a);
        } else {
          const px = signedDistPx(pts[0], pts[1], pts[2], face!);
          if (scale === null) needsCalibration = true;
          else value = px === null ? null : round1(px * scale);
        }
      }
    }
    byId[m.id] = value;
    const tol = m.sd ?? 2;
    const deviation = value === null || m.norm === null ? null : value > m.norm + tol ? "high" : value < m.norm - tol ? "low" : null;
    out.push({ m, value, missing, needsCalibration, deviation });
  }
  return out;
}

/** Short reading of the skeletal class from ANB (Steiner: 0–4° class I). */
export function anbClass(c: CephData): string | null {
  const anb = cephValues(c).find((v) => v.m.id === "ANB")?.value;
  if (anb === null || anb === undefined) return null;
  return anb > 4 ? "skeletni razred II (ANB > 4°)" : anb < 0 ? "skeletni razred III (ANB < 0°)" : "skeletni razred I (ANB 0–4°)";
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
  if (Object.keys(c.points).length && !c.image) w.push("Točke so vnesene, slika pa ni naložena.");
  return w;
}

export function placedCount(c: CephData): number {
  return STEINER_LANDMARKS.filter((l) => c.points[l.id]).length;
}

export function hasCephData(c: CephData | undefined): boolean {
  return !!c && (!!c.image || Object.keys(c.points).length > 0 || !!c.note.trim() || !!c.takenDate);
}

/** Changes whenever what the report picture shows changes. */
export function cephStamp(c: CephData): string {
  // In landmark order, so a session read back from the workbook gives the same stamp
  return JSON.stringify([c.image?.sha256 || "", STEINER_LANDMARKS.map((l) => c.points[l.id] || null), c.calibration.a, c.calibration.b, c.calibration.mm]);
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
  "ceph_cal_a", "ceph_cal_b", "ceph_cal_mm", "ceph_set", "ceph_note",
  ...STEINER_LANDMARKS.map((l) => `ceph_pt_${l.id}`),
];
export const CEPH_COMPUTED_COLUMNS = ["ceph_mm_per_px", "ceph_points_n", ...STEINER_MEASURES.map((m) => m.col)];
export const CEPH_COLUMNS = [...CEPH_INPUT_COLUMNS, ...CEPH_COMPUTED_COLUMNS];

export function cephRow(c: CephData): (number | string | null)[] {
  const scale = mmPerPixel(c);
  const vals = cephValues(c);
  return [
    c.image?.name || "", c.image?.sha256 || "", c.image ? c.image.width : null, c.image ? c.image.height : null, c.image ? c.image.size : null, c.takenDate,
    ptCell(c.calibration.a), ptCell(c.calibration.b), c.calibration.mm, `${c.setId} v${c.setVersion}`, c.note,
    ...STEINER_LANDMARKS.map((l) => ptCell(c.points[l.id] || null)),
    scale === null ? null : Math.round(scale * 1e5) / 1e5, placedCount(c), ...vals.map((v) => v.value),
  ];
}

export function cephFromRow(raw: (name: string) => unknown): CephData {
  const sha = String(raw("ceph_sha256") ?? "").trim().toLowerCase();
  const points: Record<string, Pt> = {};
  for (const l of STEINER_LANDMARKS) {
    const p = cellPt(raw(`ceph_pt_${l.id}`));
    if (p) points[l.id] = p;
  }
  const set = String(raw("ceph_set") ?? "").match(/v(\d+)/);
  return normalizeCeph({
    image: sha ? { name: raw("ceph_file"), size: raw("ceph_size_bytes"), sha256: sha, width: raw("ceph_width_px"), height: raw("ceph_height_px") } : null,
    takenDate: raw("ceph_date"),
    calibration: { a: cellPt(raw("ceph_cal_a")), b: cellPt(raw("ceph_cal_b")), mm: raw("ceph_cal_mm") },
    setVersion: set ? +set[1] : STEINER_SET_VERSION,
    points,
    note: raw("ceph_note") ?? "",
  });
}
