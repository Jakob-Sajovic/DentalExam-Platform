/**
 * Patient information materials (Gradiva za pacienta), chosen on the Opombe
 * tab and appended to the report PDF after the examination pages.
 *
 * Two sources:
 * - "library": ready-made PDFs shipped with the app (MATERIAL_LIBRARY, files
 *   in src/pwa/static/materials/). The library is empty until the clinical team
 *   supplies the leaflets; adding one is a line here plus the PDF in
 *   src/pwa/static/materials/ (copied next to the app page, so url
 *   "materials/<file>.pdf"). The service worker caches a leaflet once it
 *   has been fetched online.
 * - "upload": a PDF the examiner picks on the device. Like the photo and
 *   telerentgen originals, the file stays on the device (IndexedDB, by its
 *   SHA-256) and travels in the .dentx bundle; the workbook keeps only the
 *   name, size and hash.
 *
 * PWA only: the Excel add-in prints through the browser and cannot append
 * PDF pages.
 */

export interface LibraryMaterial {
  id: string;
  /** Title shown on the tab and in the report, Slovenian. */
  title: string;
  /** Path relative to the app page, e.g. "materials/nega-zobne-proteze.pdf". */
  url: string;
}

/** Ready-made leaflets. Empty until the clinical team supplies the texts or PDFs. */
export const MATERIAL_LIBRARY: LibraryMaterial[] = [];

export interface PatientMaterial {
  source: "library" | "upload";
  /** Library id, or the upload's SHA-256. */
  id: string;
  /** Title (library) or file name (upload). */
  name: string;
  /** Upload only: bytes. */
  size: number | null;
}

/** Largest PDF accepted for upload; larger leaflets are a sign of scanned images. */
export const MAX_MATERIAL_BYTES = 15 * 1024 * 1024;

export function libraryMaterial(id: string): LibraryMaterial | null {
  return MATERIAL_LIBRARY.find((m) => m.id === id) || null;
}

const SHA256 = /^[0-9a-f]{64}$/;

/** Drop malformed entries and duplicates; keep the order. */
export function normalizeMaterials(raw: unknown): PatientMaterial[] {
  if (!Array.isArray(raw)) return [];
  const out: PatientMaterial[] = [];
  const seen = new Set<string>();
  for (const x of raw as Record<string, unknown>[]) {
    if (!x || typeof x !== "object") continue;
    const source = x.source === "library" || x.source === "upload" ? x.source : null;
    const id = typeof x.id === "string" ? x.id : "";
    if (!source || !id || (source === "upload" && !SHA256.test(id))) continue;
    const key = `${source}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = typeof x.name === "string" && x.name.trim() ? x.name.trim().slice(0, 200) : id;
    const size = typeof x.size === "number" && x.size > 0 ? Math.round(x.size) : null;
    out.push({ source, id, name, size: source === "upload" ? size : null });
  }
  return out;
}

/** Display title: a library entry's current title, else the stored name. */
export function materialTitle(m: PatientMaterial): string {
  return (m.source === "library" && libraryMaterial(m.id)?.title) || m.name;
}

/** Uploaded files the bundle must carry. */
export function materialFileRefs(ms: PatientMaterial[] | undefined): { name: string; size: number; sha256: string }[] {
  return (ms || []).filter((m) => m.source === "upload").map((m) => ({ name: m.name, size: m.size || 0, sha256: m.id }));
}

// ── Workbook ──────────────────────────────────────────────────────

/** One cell: "lib:<id>|<title> || up:<sha256>|<size>|<name>". Names lose any "|". */
export function materialsCell(ms: PatientMaterial[] | undefined): string {
  return (ms || [])
    .map((m) => {
      const name = m.name.replace(/\|/g, "/");
      return m.source === "library" ? `lib:${m.id}|${name}` : `up:${m.id}|${m.size ?? ""}|${name}`;
    })
    .join(" || ");
}

export function materialsFromCell(v: unknown): PatientMaterial[] {
  const text = String(v ?? "").trim();
  if (!text) return [];
  return normalizeMaterials(
    text.split(" || ").map((part) => {
      const p = part.split("|");
      if (p[0].startsWith("lib:")) return { source: "library", id: p[0].slice(4), name: p.slice(1).join("|") };
      if (p[0].startsWith("up:")) return { source: "upload", id: p[0].slice(3), size: Number(p[1]) || null, name: p.slice(2).join("|") };
      return null;
    })
  );
}
