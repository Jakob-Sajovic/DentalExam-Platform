/**
 * Fotografije (plan Part B slice 14; decision Q-P3): the standard orthodontic
 * photo set as fixed slots plus captioned extras, each measured on the shared
 * 2D view.
 *
 * - Slots: face at rest, smiling, profile R/L, 45° R/L; intraoral front,
 *   buccal R/L, upper and lower occlusal; up to PHOTO_EXTRA_MAX extras.
 * - Originals stay outside the workbook, kept by SHA-256 in the device's file
 *   store and carried in the .dentx bundle (like the telerentgen). Face photos
 *   identify the patient: each photo can be left out of the report.
 * - Measuring, in order of effort (Part B): without scale angles and ratios
 *   only; with a ruler or known object in the photo (two taps + mm) distances
 *   in mm too. Scale from the 3D model is slice 15.
 * - Measurements are free: distance (2 points), angle (3 points, vertex in
 *   the middle), ratio of two distances (4 points, first / second in %).
 * - A downscaled report picture per photo with its measurements drawn is kept
 *   on the image sheet (key P3_<slot>), never in the _json backup.
 *
 * Pure module: no DOM.
 */

import { cleanDate } from "./oncology";
import { CephCalibration, CephImageRef, CephReportPicture, Pt, cleanPt } from "./ceph";

export type PhotoGroup = "face" | "intra" | "extra";

export interface PhotoSlot {
  id: string;
  group: PhotoGroup;
  label: string;
}

export const PHOTO_EXTRA_MAX = 6;

export const PHOTO_SLOTS: PhotoSlot[] = [
  { id: "face_rest", group: "face", label: "En face — mirovanje" },
  { id: "face_smile", group: "face", label: "En face — nasmeh" },
  { id: "face_prof_r", group: "face", label: "Profil desno" },
  { id: "face_prof_l", group: "face", label: "Profil levo" },
  { id: "face_45_r", group: "face", label: "45° desno" },
  { id: "face_45_l", group: "face", label: "45° levo" },
  { id: "io_front", group: "intra", label: "Frontalno" },
  { id: "io_buc_r", group: "intra", label: "Bukalno desno" },
  { id: "io_buc_l", group: "intra", label: "Bukalno levo" },
  { id: "io_occ_u", group: "intra", label: "Okluzalno zgoraj" },
  { id: "io_occ_l", group: "intra", label: "Okluzalno spodaj" },
  ...Array.from({ length: PHOTO_EXTRA_MAX }, (_, i): PhotoSlot => ({ id: `x${i + 1}`, group: "extra", label: `Dodatna ${i + 1}` })),
];

export const PHOTO_GROUP_LABELS: Record<PhotoGroup, string> = { face: "Obraz", intra: "Intraoralno", extra: "Dodatne" };

export type PhotoMeasureKind = "dist" | "angle" | "ratio";
export const PHOTO_MEASURE_POINTS: Record<PhotoMeasureKind, number> = { dist: 2, angle: 3, ratio: 4 };
export const PHOTO_MEASURE_LABELS: Record<PhotoMeasureKind, string> = { dist: "Razdalja", angle: "Kot", ratio: "Razmerje" };
export const PHOTO_MEASURE_MAX = 12;

export interface PhotoMeasure {
  kind: PhotoMeasureKind;
  label: string;
  /** Image pixels; filled in tap order, at most PHOTO_MEASURE_POINTS[kind] */
  pts: Pt[];
}

export interface PhotoItem {
  image: CephImageRef;
  /** Free caption (required in practice for extras) */
  caption: string;
  /** Shown in the report (face photos identify the patient) */
  inReport: boolean;
  calibration: CephCalibration;
  measures: PhotoMeasure[];
  report: CephReportPicture | null;
}

export interface PhotosData {
  takenDate: string;
  /** Slot id → photo */
  items: Record<string, PhotoItem>;
  note: string;
}

export function makeDefaultPhotos(): PhotosData {
  return { takenDate: "", items: {}, note: "" };
}

export function slotOf(id: string): PhotoSlot | undefined {
  return PHOTO_SLOTS.find((s) => s.id === id);
}

/** The label used for a photo: the caption of an extra, else the slot name (with the caption added). */
export function photoTitle(id: string, item?: PhotoItem): string {
  const slot = slotOf(id);
  const cap = item?.caption.trim() || "";
  if (!slot) return cap || id;
  if (slot.group === "extra") return cap || slot.label;
  return cap ? `${slot.label} (${cap})` : slot.label;
}

// ── Cleaning ──────────────────────────────────────────────────────

const finite = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Labels go into "|"-separated cells: no bars or line breaks, at most 60 characters. */
export const cleanLabel = (v: unknown): string => String(v ?? "").replace(/[|\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

function cleanMeasure(v: unknown): PhotoMeasure | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const kind = x.kind as PhotoMeasureKind;
  if (!(kind in PHOTO_MEASURE_POINTS)) return null;
  const pts = (Array.isArray(x.pts) ? x.pts : []).map(cleanPt).filter((p): p is Pt => !!p).slice(0, PHOTO_MEASURE_POINTS[kind]);
  return { kind, label: cleanLabel(x.label) || PHOTO_MEASURE_LABELS[kind], pts };
}

function cleanImage(v: unknown): CephImageRef | null {
  const im = v as Record<string, unknown> | null;
  if (!im || typeof im !== "object" || typeof im.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(im.sha256)) return null;
  return { name: String(im.name || ""), size: finite(im.size) || 0, sha256: im.sha256, width: finite(im.width) || 0, height: finite(im.height) || 0 };
}

export function cleanCalibration(v: unknown): CephCalibration {
  const c = (v || {}) as Record<string, unknown>;
  const mm = finite(c.mm);
  return { a: cleanPt(c.a), b: cleanPt(c.b), mm: mm !== null && mm > 0 && mm <= 500 ? Math.round(mm * 10) / 10 : null };
}

export function normalizePhotos(d: unknown): PhotosData {
  const out = makeDefaultPhotos();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  out.takenDate = cleanDate(x.takenDate);
  out.note = typeof x.note === "string" ? x.note.slice(0, 3000) : "";
  const items = (x.items || {}) as Record<string, unknown>;
  for (const slot of PHOTO_SLOTS) {
    const it = items[slot.id] as Record<string, unknown> | undefined;
    if (!it || typeof it !== "object") continue;
    const image = cleanImage(it.image);
    if (!image) continue;
    const r = it.report as Record<string, unknown> | null;
    out.items[slot.id] = {
      image,
      caption: cleanLabel(it.caption),
      inReport: it.inReport !== false,
      calibration: cleanCalibration(it.calibration),
      measures: (Array.isArray(it.measures) ? it.measures : []).map(cleanMeasure).filter((m): m is PhotoMeasure => !!m).slice(0, PHOTO_MEASURE_MAX),
      report: r && typeof r === "object" && typeof r.dataUrl === "string"
        ? { dataUrl: r.dataUrl, width: finite(r.width) || 0, height: finite(r.height) || 0, stamp: String(r.stamp || "") }
        : null,
    };
  }
  return out;
}

// ── Values ────────────────────────────────────────────────────────

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const round1 = (v: number) => Math.round(v * 10) / 10;

/** mm per image pixel from the ruler, or null. */
export function photoScale(item: PhotoItem): number | null {
  const { a, b, mm } = item.calibration;
  if (!a || !b || mm === null) return null;
  const px = dist(a, b);
  return px >= 5 ? mm / px : null;
}

export interface PhotoValue {
  m: PhotoMeasure;
  value: number | null;
  unit: "mm" | "°" | "%";
  /** Points still to tap */
  missing: number;
  needsCalibration: boolean;
}

export function photoValue(item: PhotoItem, m: PhotoMeasure): PhotoValue {
  const need = PHOTO_MEASURE_POINTS[m.kind];
  const unit = m.kind === "dist" ? "mm" : m.kind === "angle" ? "°" : "%";
  const out: PhotoValue = { m, value: null, unit, missing: Math.max(0, need - m.pts.length), needsCalibration: false };
  if (out.missing) return out;
  const p = m.pts;
  if (m.kind === "dist") {
    const s = photoScale(item);
    if (s === null) out.needsCalibration = true;
    else out.value = round1(dist(p[0], p[1]) * s);
  } else if (m.kind === "angle") {
    const u: Pt = [p[0][0] - p[1][0], p[0][1] - p[1][1]], v: Pt = [p[2][0] - p[1][0], p[2][1] - p[1][1]];
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    if (lu && lv) out.value = round1((Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)))) * 180) / Math.PI);
  } else {
    const d2 = dist(p[2], p[3]);
    if (d2) out.value = round1((dist(p[0], p[1]) / d2) * 100);
  }
  return out;
}

const dec = (v: number) => String(v).replace(".", ",");

/** "label: value unit" for each measurement, with the reason when there is no value. */
export function photoValueText(v: PhotoValue): string {
  const val = v.value !== null ? `${dec(v.value)} ${v.unit}` : v.missing ? `manjka ${v.missing} ${v.missing === 1 ? "točka" : v.missing === 2 ? "točki" : "točke"}` : v.needsCalibration ? "brez kalibracije" : "–";
  return `${v.m.label}: ${val}`;
}

export function photoWarnings(item: PhotoItem): string[] {
  const w: string[] = [];
  const { a, b, mm } = item.calibration;
  if ((a || b) && (!a || !b)) w.push("Kalibracija: označena je le ena točka na ravnilu.");
  if (a && b && mm === null) w.push("Kalibracija: vpišite razdaljo med točkama (mm).");
  if (a && b && dist(a, b) < 5) w.push("Kalibracijski točki sta preblizu.");
  if (item.measures.some((m) => m.kind === "dist" && m.pts.length === 2) && photoScale(item) === null)
    w.push("Razdalje v mm potrebujejo kalibracijo na ravnilu ali predmetu znane velikosti v ravnini meritve.");
  return w;
}

/** Changes whenever what the report picture shows changes. */
export function photoStamp(item: PhotoItem): string {
  return JSON.stringify([item.image.sha256, item.calibration.a, item.calibration.b, item.calibration.mm, item.measures.map((m) => [m.kind, m.label, m.pts])]);
}

export function hasPhotoData(p: PhotosData | undefined): boolean {
  return !!p && (Object.keys(p.items).length > 0 || !!p.note.trim());
}

/** Files the device must keep for this session (for the bundle and pruning). */
export function photoFileRefs(p: PhotosData | undefined): { name: string; size: number; sha256: string }[] {
  if (!p) return [];
  return Object.values(p.items).map((it) => ({ name: it.image.name, size: it.image.size, sha256: it.image.sha256 }));
}

// ── Workbook ──────────────────────────────────────────────────────

const ptCell = (pt: Pt | null) => (pt ? `${pt[0]},${pt[1]}` : "");
const cellPt = (v: unknown): Pt | null => {
  const m = String(v ?? "").match(/^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/);
  return m ? cleanPt([+m[1], +m[2]]) : null;
};

/** "dist|Širina nosu|10,20;30,40 || angle|…" — kind, label and points of each measurement. */
export function measuresCell(ms: PhotoMeasure[]): string {
  return ms.map((m) => `${m.kind}|${cleanLabel(m.label)}|${m.pts.map((p) => `${p[0]},${p[1]}`).join(";")}`).join(" || ");
}

export function measuresFromCell(v: unknown): PhotoMeasure[] {
  const s = String(v ?? "").trim();
  if (!s) return [];
  return s.split("||").map((part) => {
    const [kind, label, pts] = part.trim().split("|");
    return cleanMeasure({ kind, label, pts: String(pts || "").split(";").filter(Boolean).map((x) => { const p = cellPt(x); return p; }) });
  }).filter((m): m is PhotoMeasure => !!m).slice(0, PHOTO_MEASURE_MAX);
}

const SLOT_INPUTS = ["file", "sha256", "width_px", "height_px", "size_bytes", "caption", "in_report", "cal_a", "cal_b", "cal_mm", "measures"];
const SLOT_COMPUTED = ["mm_per_px", "values"];

export const PHOTO_INPUT_COLUMNS = ["foto_date", "foto_note", ...PHOTO_SLOTS.flatMap((s) => SLOT_INPUTS.map((k) => `foto_${s.id}_${k}`))];
export const PHOTO_COMPUTED_COLUMNS = ["foto_n", ...PHOTO_SLOTS.flatMap((s) => SLOT_COMPUTED.map((k) => `foto_${s.id}_${k}`))];
export const PHOTO_COLUMNS = [...PHOTO_INPUT_COLUMNS, ...PHOTO_COMPUTED_COLUMNS];

export function photoRow(p: PhotosData): (number | string | null)[] {
  const inputs: (number | string | null)[] = [p.takenDate, p.note];
  const computed: (number | string | null)[] = [Object.keys(p.items).length];
  for (const s of PHOTO_SLOTS) {
    const it = p.items[s.id];
    if (!it) {
      inputs.push(...SLOT_INPUTS.map(() => null));
      computed.push(null, null);
      continue;
    }
    inputs.push(it.image.name, it.image.sha256, it.image.width, it.image.height, it.image.size, it.caption, it.inReport ? 1 : 0,
      ptCell(it.calibration.a), ptCell(it.calibration.b), it.calibration.mm, measuresCell(it.measures));
    const sc = photoScale(it);
    computed.push(sc === null ? null : Math.round(sc * 1e5) / 1e5, it.measures.map((m) => photoValueText(photoValue(it, m))).join("; "));
  }
  return [...inputs, ...computed];
}

export function photosFromRow(raw: (name: string) => unknown): PhotosData {
  const items: Record<string, unknown> = {};
  for (const s of PHOTO_SLOTS) {
    const c = (k: string) => raw(`foto_${s.id}_${k}`);
    const sha = String(c("sha256") ?? "").trim().toLowerCase();
    if (!sha) continue;
    items[s.id] = {
      image: { name: c("file"), size: c("size_bytes"), sha256: sha, width: c("width_px"), height: c("height_px") },
      caption: c("caption") ?? "",
      inReport: String(c("in_report") ?? "1") !== "0",
      calibration: { a: cellPt(c("cal_a")), b: cellPt(c("cal_b")), mm: c("cal_mm") },
      measures: measuresFromCell(c("measures")),
    };
  }
  return normalizePhotos({ takenDate: raw("foto_date"), note: raw("foto_note") ?? "", items });
}
