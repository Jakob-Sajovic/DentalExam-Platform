import { PDFDocument } from "pdf-lib";

export interface MergePart {
  name: string;
  bytes: Uint8Array | null;
}

export interface MergeResult {
  blob: Blob;
  /** Parts that could not be appended (missing on the device, damaged, password-protected). */
  skipped: string[];
}

/**
 * Append the patient leaflets (PDF) after the report pages. A leaflet that is
 * missing or cannot be read is skipped and named, never fatal: the report
 * itself must always come out.
 */
export async function appendPdfs(report: Blob, parts: MergePart[]): Promise<MergeResult> {
  const out = await PDFDocument.load(new Uint8Array(await report.arrayBuffer()));
  const skipped: string[] = [];
  for (const part of parts) {
    if (!part.bytes) {
      skipped.push(part.name);
      continue;
    }
    try {
      const src = await PDFDocument.load(part.bytes);
      const pages = await out.copyPages(src, src.getPageIndices());
      for (const p of pages) out.addPage(p);
    } catch {
      skipped.push(part.name);
    }
  }
  const bytes = await out.save();
  return { blob: new Blob([bytes as BlobPart], { type: "application/pdf" }), skipped };
}
