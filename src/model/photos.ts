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
 *   in mm too; or (slice 15) from the 3D model: the distance between two
 *   points placed on a 3D scan whose counterparts are visible on the photo.
 *   Valid only near the plane of that segment, roughly square to the camera.
 * - Measurements are free: distance (2 points), angle (3 points, vertex in
 *   the middle), ratio of two distances (4 points, first / second in %).
 * - A downscaled report picture per photo with its measurements drawn is kept
 *   on the image sheet (key P3_<slot>), never in the _json backup.
 *
 * Pure module: no DOM.
 */

import { cleanDate } from "./oncology";
import { CephCalibration, CephImageRef, CephReportPicture, Pt, cleanPt } from "./ceph";
import {
  SCAN_KINDS, SCAN_KIND_LABELS, SCAN_UNIT_TO_MM, ScanKind, Scans3DData, activeSet, allLandmarks, distance as dist3, linkedLandmarks, normalizeScans3D,
} from "./scans3d";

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

/** Two points of a 3D scan whose distance gives the photo's scale (slice 15). */
export interface PhotoRef3D {
  scan: ScanKind;
  a: string;
  b: string;
}

export interface PhotoItem {
  image: CephImageRef;
  /** Free caption (required in practice for extras) */
  caption: string;
  /** Shown in the report (face photos identify the patient) */
  inReport: boolean;
  calibration: CephCalibration;
  /** When set, calibration.mm follows this 3D distance (the two taps mark its points). */
  ref3d: PhotoRef3D | null;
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

export function cleanRef3d(v: unknown): PhotoRef3D | null {
  const x = v as Record<string, unknown> | null;
  if (!x || typeof x !== "object" || !SCAN_KINDS.includes(x.scan as ScanKind)) return null;
  const scan = x.scan as ScanKind;
  const ids = new Set(allLandmarks(scan).map((l) => l.id));
  const a = String(x.a ?? ""), b = String(x.b ?? "");
  return ids.has(a) && ids.has(b) && a !== b ? { scan, a, b } : null;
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
      ref3d: cleanRef3d(it.ref3d),
      measures: (Array.isArray(it.measures) ? it.measures : []).map(cleanMeasure).filter((m): m is PhotoMeasure => !!m).slice(0, PHOTO_MEASURE_MAX),
      report: r && typeof r === "object" && typeof r.dataUrl === "string"
        ? { dataUrl: r.dataUrl, width: finite(r.width) || 0, height: finite(r.height) || 0, stamp: String(r.stamp || "") }
        : null,
    };
  }
  return out;
}

// ── Scale from the 3D model (slice 15) ───────────────────────────

export const PHOTO_3D_PLANE_NOTE = "Merilo iz 3D velja le blizu ravnine izbranih točk, ki naj bo približno pravokotna na smer fotografiranja.";

export interface Photo3DOption extends PhotoRef3D {
  label: string;
  /** mm, or null while a point is missing on the scan */
  mm: number | null;
  /** One of the scan's own distance measurements (else a free pair of points) */
  preset: boolean;
}

const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/** Name and current length of a 3D pair: the scan's distance measurement if one joins the two points. */
export function ref3dInfo(scans: Scans3DData | undefined, ref: PhotoRef3D): Photo3DOption {
  const sc = normalizeScans3D(scans);
  const rec = sc[ref.scan];
  const defs = activeSet(ref.scan, rec).measurements;
  const def = defs.find((d) => d.kind === "distance" && pairKey(d.points[0], d.points[1]) === pairKey(ref.a, ref.b));
  const lms = allLandmarks(ref.scan);
  const abbr = (id: string) => lms.find((l) => l.id === id)?.abbr || id;
  const pa = rec.landmarks[ref.a], pb = rec.landmarks[ref.b];
  const mm = pa && pb ? Math.round(dist3(pa, pb) * (SCAN_UNIT_TO_MM[rec.unit] || 1) * 100) / 100 : null;
  return { ...ref, label: def ? def.label : `${abbr(ref.a)}–${abbr(ref.b)} (${SCAN_KIND_LABELS[ref.scan]})`, mm, preset: !!def };
}

/** The scans' distance measurements with both points placed: the usual choices for a photo scale. */
export function photo3DOptions(scans: Scans3DData | undefined): Photo3DOption[] {
  const sc = normalizeScans3D(scans);
  const out: Photo3DOption[] = [];
  for (const kind of SCAN_KINDS) {
    for (const d of activeSet(kind, sc[kind]).measurements) {
      if (d.kind !== "distance") continue;
      const o = ref3dInfo(sc, { scan: kind, a: d.points[0], b: d.points[1] });
      if (o.mm !== null) out.push(o);
    }
  }
  return out;
}

/** Placed points of each scan, for a free pair; a point shared with another panel is listed once. */
export function placed3DPoints(scans: Scans3DData | undefined): { scan: ScanKind; id: string; abbr: string; label: string }[] {
  const sc = normalizeScans3D(scans);
  return SCAN_KINDS.flatMap((kind) => {
    const set = activeSet(kind, sc[kind]);
    const seen = new Set<string>();
    return allLandmarks(kind).filter((l) => {
      if (!sc[kind].landmarks[l.id] || linkedLandmarks(set, l.id).some((x) => seen.has(x.id))) return false;
      seen.add(l.id);
      return true;
    }).map((l) => ({ scan: kind, id: l.id, abbr: l.abbr, label: l.label }));
  });
}

/** calibration.mm from the 3D pair, when the pair is set and both points are placed; else unchanged. */
export function synced3DMm(item: PhotoItem, scans: Scans3DData | undefined): number | null {
  if (!item.ref3d) return item.calibration.mm;
  const mm = ref3dInfo(scans, item.ref3d).mm;
  return mm !== null && mm > 0 && mm <= 500 ? Math.round(mm * 10) / 10 : item.calibration.mm;
}

/** A copy whose 3D-based calibrations follow the current 3D points (for the workbook and the report). */
export function syncPhotos3D(p: PhotosData, scans: Scans3DData | undefined): PhotosData {
  const items: Record<string, PhotoItem> = {};
  for (const [k, it] of Object.entries(p.items)) {
    const mm = synced3DMm(it, scans);
    items[k] = mm === it.calibration.mm ? it : { ...it, calibration: { ...it.calibration, mm } };
  }
  return { ...p, items };
}

/** Workbook cell of a 3D pair: "head:ex_r:ex_l". */
export const ref3dCell = (r: PhotoRef3D | null) => (r ? `${r.scan}:${r.a}:${r.b}` : "");
export function ref3dFromCell(v: unknown): PhotoRef3D | null {
  const [scan, a, b] = String(v ?? "").trim().split(":");
  return cleanRef3d({ scan, a, b });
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

export function photoWarnings(item: PhotoItem, scans?: Scans3DData): string[] {
  const w: string[] = [];
  const { a, b, mm } = item.calibration;
  const where = item.ref3d ? "na fotografiji" : "na ravnilu";
  if ((a || b) && (!a || !b)) w.push(`Kalibracija: označena je le ena točka ${where}.`);
  if (item.ref3d) {
    const info = ref3dInfo(scans, item.ref3d);
    if (info.mm === null) w.push(`Merilo iz 3D: točki ${info.label} na 3D posnetku nista obe postavljeni${mm !== null ? ` — uporabljena je shranjena dolžina ${dec(mm)} mm` : ""}.`);
    if (!normalizeScans3D(scans)[item.ref3d.scan].unitConfirmed) w.push("Merilo iz 3D: enota 3D posnetka še ni preverjena.");
  } else if (a && b && mm === null) w.push("Kalibracija: vpišite razdaljo med točkama (mm).");
  if (a && b && dist(a, b) < 5) w.push("Kalibracijski točki sta preblizu.");
  if (item.measures.some((m) => m.kind === "dist" && m.pts.length === 2) && photoScale(item) === null)
    w.push("Razdalje v mm potrebujejo kalibracijo: ravnilo ali predmet znane velikosti v ravnini meritve, ali razdaljo iz 3D posnetka.");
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

const SLOT_INPUTS = ["file", "sha256", "width_px", "height_px", "size_bytes", "caption", "in_report", "cal_a", "cal_b", "cal_mm", "cal_ref3d", "measures"];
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
      ptCell(it.calibration.a), ptCell(it.calibration.b), it.calibration.mm, ref3dCell(it.ref3d) || null, measuresCell(it.measures));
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
      ref3d: ref3dFromCell(c("cal_ref3d")),
      measures: measuresFromCell(c("measures")),
    };
  }
  return normalizePhotos({ takenDate: raw("foto_date"), note: raw("foto_note") ?? "", items });
}
