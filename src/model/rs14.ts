/**
 * RS-14 on the Vprašalniki tab (plan P13): "Lestvica za samooceno žilavosti
 * (RS-14)", the 14-item Resilience Scale (Wagnild and Young) in the Slovenian
 * translation by Selič, Miroševič and Klemenc Ketiš. 14 statements, each
 * 1 (sploh se ne strinjam) … 7 (popolnoma se strinjam); total 14–98.
 *
 * The wording is copied from the team's template ("Lestvica za samooceno
 * žilavosti (RS-14)_končna.pdf") and must stay as it is there.
 *
 * It is a self-rating scale: the person examined and up to two parents each
 * rate themselves, so the record keeps one list of answers for each. Who the
 * parents are is in the shared parents record (parents.ts).
 *
 * The total is given only when all 14 statements are answered (the form asks
 * for every statement; a partial sum would read as a low total). No score
 * bands: they come from the RS-14 user guide, which the platform does not have.
 *
 * Pure module: no DOM.
 */

export const RS14_TITLE = "Lestvica za samooceno žilavosti (RS-14)";
export const RS14_INSTRUCTION =
  "Pozorno preberite vsako trditev in obkrožite številko na desni strani vsake trditve, katera najbolje opisuje vaše občutke o trditvi. Odgovorite na vse trditve.";
export const RS14_LOW_ANCHOR = "sploh se ne strinjam";
export const RS14_HIGH_ANCHOR = "popolnoma se strinjam";
export const RS14_CREDIT =
  "© 2009 Gail M. Wagnild in Heather M. Young. Vse pravice pridržane. Avtorji prevoda in priredbe: Polona Selič, Špela Miroševič in Zalika Klemenc Ketiš.";

export const RS14_ITEMS: string[] = [
  "Ponavadi mi uspe, tako ali drugače.",
  "Ponosen(a) sem, ker mi je v življenju marsikaj uspelo.",
  "Stvari običajno sprejemam mirno.",
  "Sam(a) sebi sem prijatelj(ica).",
  "Verjamem, da lahko počnem več stvari hkrati.",
  "Sem odločen/odločna.",
  "V težkih trenutkih mi ni hudo, saj sem se s težavami že srečeval(a).",
  "Samodisciplina je pomembna.",
  "Ko me kaj zanima, pri tem vztrajam.",
  "Običajno najdem kaj, čemur se lahko nasmejim.",
  "V težkih trenutkih mi pomaga, da verjamem vase.",
  "V nujnih primerih se ljudje običajno lahko zanesejo name.",
  "Moje življenje ima smisel.",
  "Ponavadi najdem izhod iz težavnega položaja.",
];

export const RS14_ITEM_COUNT = RS14_ITEMS.length;
export const RS14_MIN = 1;
export const RS14_MAX = 7;
export const RS14_SCALE: number[] = [1, 2, 3, 4, 5, 6, 7];
export const RS14_TOTAL_MIN = RS14_ITEM_COUNT * RS14_MIN;
export const RS14_TOTAL_MAX = RS14_ITEM_COUNT * RS14_MAX;

export type Rs14Respondent = "patient" | "parent1" | "parent2";
export const RS14_RESPONDENTS: Rs14Respondent[] = ["patient", "parent1", "parent2"];
export const RS14_RESPONDENT_LABELS: Record<Rs14Respondent, string> = { patient: "Preiskovanec", parent1: "Starš 1", parent2: "Starš 2" };

/** For each respondent 14 answers, 1–7; null = not answered */
export type Rs14Data = Record<Rs14Respondent, (number | null)[]>;

const blank = (): (number | null)[] => new Array(RS14_ITEM_COUNT).fill(null);

export function makeDefaultRs14(): Rs14Data {
  return { patient: blank(), parent1: blank(), parent2: blank() };
}

const answer = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= RS14_MIN && v <= RS14_MAX ? v : null;

export function normalizeRs14(v: unknown): Rs14Data {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const list = (a: unknown) => Array.from({ length: RS14_ITEM_COUNT }, (_, i) => answer(Array.isArray(a) ? a[i] : null));
  return { patient: list(x.patient), parent1: list(x.parent1), parent2: list(x.parent2) };
}

/** The respondents with at least one answer. */
export function rs14Answered(d: Rs14Data | undefined): Rs14Respondent[] {
  const x = normalizeRs14(d);
  return RS14_RESPONDENTS.filter((r) => x[r].some((v) => v !== null));
}

/** True when at least one statement is answered by anyone. */
export function hasRs14(d: Rs14Data | undefined): boolean {
  return rs14Answered(d).length > 0;
}

export interface Rs14Score {
  answered: number;
  /** Sum of all 14 answers; null while any is unanswered */
  total: number | null;
}

/** One respondent's score. */
export function rs14Score(v: Rs14Data | undefined, respondent: Rs14Respondent): Rs14Score {
  const vals = normalizeRs14(v)[respondent].filter((x): x is number => x !== null);
  return { answered: vals.length, total: vals.length === RS14_ITEM_COUNT ? vals.reduce((a, b) => a + b, 0) : null };
}

/** One respondent's result as a sentence, for the tab and the report; "" when nothing is answered. */
export function rs14ResultText(v: Rs14Data | undefined, respondent: Rs14Respondent): string {
  const sc = rs14Score(v, respondent);
  if (sc.answered === 0) return "";
  return sc.total !== null
    ? `Skupaj: ${sc.total} (možno ${RS14_TOTAL_MIN}–${RS14_TOTAL_MAX})`
    : `Skupaj: ni izračunano. Odgovorjenih ${sc.answered} od ${RS14_ITEM_COUNT} trditev; rezultat se izračuna, ko so odgovorjene vse.`;
}

/** Short text for the folded part's header: each respondent who answered, with the total or the count. */
export function rs14Summary(v: Rs14Data | undefined): string {
  return rs14Answered(v)
    .map((r) => {
      const sc = rs14Score(v, r);
      return `${RS14_RESPONDENT_LABELS[r].toLowerCase()} ${sc.total !== null ? `${sc.total} / ${RS14_TOTAL_MAX}` : `${sc.answered}/${RS14_ITEM_COUNT}`}`;
    })
    .join(" · ");
}

// ── Workbook columns ──────────────────────────────────────────────

/** Column infix per respondent: rs14_pt_… (the person examined), rs14_p1_…, rs14_p2_… (the parents); the same as for CHASQ. */
const INFIX: Record<Rs14Respondent, string> = { patient: "pt", parent1: "p1", parent2: "p2" };
const itemColumns = (r: Rs14Respondent) => Array.from({ length: RS14_ITEM_COUNT }, (_, i) => `rs14_${INFIX[r]}_${i + 1}`);

/** Entered items, read back on load. */
export const RS14_INPUT_COLUMNS = RS14_RESPONDENTS.flatMap(itemColumns);

/** Derived, never read back. */
export const RS14_COMPUTED_COLUMNS = RS14_RESPONDENTS.flatMap((r) => [`rs14_${INFIX[r]}_answered`, `rs14_${INFIX[r]}_total`]);

export const RS14_COLUMNS = [...RS14_INPUT_COLUMNS, ...RS14_COMPUTED_COLUMNS];

export function rs14Row(v: Rs14Data | undefined): (number | string | null)[] {
  const d = normalizeRs14(v);
  const cells: Record<string, number | null> = {};
  for (const r of RS14_RESPONDENTS) {
    const sc = rs14Score(d, r);
    itemColumns(r).forEach((c, i) => { cells[c] = d[r][i]; });
    // A scale nobody filled in leaves its count empty, not 0
    cells[`rs14_${INFIX[r]}_answered`] = sc.answered > 0 ? sc.answered : null;
    cells[`rs14_${INFIX[r]}_total`] = sc.total;
  }
  return RS14_COLUMNS.map((c) => cells[c] ?? null);
}

/** Rebuild from the input columns; `num` reads one cell by column name. */
export function rs14FromRow(num: (name: string) => number | null): Rs14Data {
  return normalizeRs14(Object.fromEntries(RS14_RESPONDENTS.map((r) => [r, itemColumns(r).map((c) => num(c))])));
}
