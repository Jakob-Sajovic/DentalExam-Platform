/**
 * What an examination keeps about the examinations it was joined from
 * (join.ts). Pure module: no DOM.
 */

export interface JoinSource {
  sessionId: string;
  /** Date of that examination, yyyy-mm-dd */
  date: string;
  /** "2. kontrolni pregled" */
  exam: string;
  examiner: string;
  profile: string;
  /** Data units (data-units.ts) taken from it, fully or in part */
  units: string[];
}

export interface JoinRecord {
  at: string;
  sources: JoinSource[];
}

export function normalizeJoinRecord(v: unknown): JoinRecord | undefined {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const text = (t: unknown) => (typeof t === "string" ? t : "");
  const sources = (Array.isArray(x.sources) ? x.sources : [])
    .filter((s): s is Record<string, unknown> => !!s && typeof s === "object" && !!text((s as Record<string, unknown>).sessionId))
    .map((s) => ({
      sessionId: text(s.sessionId), date: text(s.date), exam: text(s.exam), examiner: text(s.examiner), profile: text(s.profile),
      units: (Array.isArray(s.units) ? s.units : []).filter((u): u is string => typeof u === "string"),
    }));
  return sources.length ? { at: text(x.at), sources } : undefined;
}

/** "Ana Novak (Parodontologija), 12. 12. 2026" */
export function joinSourceText(s: JoinSource): string {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.date);
  const who = [s.examiner || "izvajalec ni vpisan", s.profile ? `(${s.profile})` : ""].filter(Boolean).join(" ");
  return `${who}, ${d ? `${Number(d[3])}. ${Number(d[2])}. ${d[1]}` : "brez datuma"}`;
}

/** Workbook: the record as JSON (read back), the number of examinations, and the sources as text. */
export const JOIN_COLUMNS = ["joined_from", "joined_count", "joined_text"];
export function joinRow(j: JoinRecord | undefined): (string | number | null)[] {
  return j ? [JSON.stringify(j), j.sources.length, j.sources.map(joinSourceText).join("; ")] : ["", null, ""];
}
export function joinFromRow(str: (name: string) => string): JoinRecord | undefined {
  try {
    return normalizeJoinRecord(JSON.parse(str("joined_from") || "null"));
  } catch {
    return undefined;
  }
}
