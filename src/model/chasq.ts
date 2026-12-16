/**
 * CHASQ-SI on the Vprašalniki tab (plan P13): the Slovenian "Vprašalnik o
 * zadovoljstvu s sluhom, izgledom in govorom" (Cleft Hearing, Appearance and
 * Speech Questionnaire), 15 items, each 10 (very satisfied) … 0.
 *
 * The item wording is copied from the team's three templates and must stay as
 * it is there:
 *   - CHASQ_SI_za_mladostnike_v1            (adolescent);
 *   - CHASQ_SI_za_starše_v1                 (parent);
 *   - CHASQ_SI_za_mladostnike_v1_edit_CranSin (adolescent, craniosynostosis:
 *     "videz" in the introduction and "kraniosinostoza" in item 15).
 * There is no parent template with the craniosynostosis wording, so a parent
 * of a child with craniosynostosis gets the parent form without item 15.
 * Item 15 asks about the condition itself and is not asked without one.
 *
 * The adolescent and up to two parents may answer at the same examination,
 * so the record keeps one list of answers for each. Who the parents are is in
 * the shared parents record (parents.ts).
 *
 * Scoring follows CHASQ_vrednotenje.xlsx:
 *   - "Značilnosti 1. vrste" = items 1–6, 8, 13, 15 (9 items);
 *   - "Značilnosti 2. vrste" = items 7, 9–12, 14 (6 items);
 *   - raw value = the sum of the answered items;
 *   - value adjusted for missing answers = raw ÷ (answered ÷ items in the
 *     group); the total is the sum of the two groups.
 * An item that was not asked (item 15) counts as missing, so its group is
 * prorated from 8 items (× 9/8), as the craniosynostosis study did for its
 * controls. Where the workbook shows 0 or a division error for a group with
 * no answer, the platform gives no value.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession } from "./types";
import { congenitalOf } from "./congenital";

export type ChasqRespondent = "adolescent" | "parent1" | "parent2";
export type ChasqCondition = "cleft" | "craniosynostosis" | "none";
export const CHASQ_RESPONDENTS: ChasqRespondent[] = ["adolescent", "parent1", "parent2"];
export const CHASQ_CONDITIONS: ChasqCondition[] = ["cleft", "craniosynostosis", "none"];
export const CHASQ_RESPONDENT_LABELS: Record<ChasqRespondent, string> = { adolescent: "Mladostnik", parent1: "Starš 1", parent2: "Starš 2" };
export const CHASQ_CONDITION_LABELS: Record<ChasqCondition, string> = { cleft: "Shiza", craniosynostosis: "Kraniosinostoza", none: "Brez" };

export const CHASQ_ITEM_COUNT = 15;
export const CHASQ_MIN = 0;
export const CHASQ_MAX = 10;
/** The answers as printed on the form, 10 on the left. */
export const CHASQ_SCALE: number[] = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

/** Item numbers (1-based) of the two groups in the scoring workbook. */
export const CHASQ_GROUP1 = [1, 2, 3, 4, 5, 6, 8, 13, 15];
export const CHASQ_GROUP2 = [7, 9, 10, 11, 12, 14];
export const CHASQ_GROUP1_LABEL = "Značilnosti 1. vrste";
export const CHASQ_GROUP2_LABEL = "Značilnosti 2. vrste";

export const CHASQ_TITLE = "CHASQ-SI: zadovoljstvo s sluhom, izgledom in govorom";
export const CHASQ_SOURCE =
  "Vprašalnik o zadovoljstvu s sluhom, izgledom in govorom – slovenski prevod (CHASQ-SI). Izvirnik razvil: Cleft Psychology Special Interest Group, revidirano l. 2015.";

export interface ChasqData {
  /** The condition the forms are worded for, as chosen here; Anamneza comes first (effectiveChasq). null = not chosen */
  condition: ChasqCondition | null;
  /** The adolescent's 15 answers, 0–10; null = not answered */
  adolescent: (number | null)[];
  /** The first parent's 15 answers */
  parent1: (number | null)[];
  /** The second parent's 15 answers */
  parent2: (number | null)[];
}

const blank = (): (number | null)[] => new Array(CHASQ_ITEM_COUNT).fill(null);

export function makeDefaultChasq(): ChasqData {
  return { condition: null, adolescent: blank(), parent1: blank(), parent2: blank() };
}

// ── Wording ───────────────────────────────────────────────────────

export type ChasqTemplate = "adolescent" | "parent" | "adolescentCraniosynostosis";

export interface ChasqItemText {
  /** The line the item continues, as on the form ("Kako zadovoljen(a) si s svojim:"), or "" */
  lead: string;
  text: string;
  /** Anchor of 10 */
  high: string;
  /** Anchor of 0 */
  low: string;
}

export interface ChasqForm {
  template: ChasqTemplate;
  intro: string[];
  /** 15 items in order; with `item15` false the last one is not asked */
  items: ChasqItemText[];
  item15: boolean;
}

const SATISFIED = { high: "Zelo zadovoljen(a)", low: "Zelo nezadovoljen(a)" };
const NOTICEABLE = { high: "Povsem neopazna", low: "Zelo opazna" };
const FACE_PARTS = ["Nos:", "Ustnice:", "Brada:", "Zobje:", "Lica:", "Lasje:", "Ušesa:", "Oči:"];
const APPEARANCE = ["Izgledom obraza:", "Celotnim videzom:", "Izgledom obraza iz strani/profila:"];

interface TemplateText {
  intro: string[];
  leadAppearance: string;
  handsome: ChasqItemText;
  leadParts: string;
  speech: string;
  hearing: string;
  noticeable: string;
}

const ADOLESCENT: TemplateText = {
  intro: [
    "Nekateri mladi nam zaupajo, da so s svojim sluhom, izgledom in govorom zadovoljni, medtem ko drugi sporočajo, da so z njimi občasno manj zadovoljni.",
    "Kako bi ti ocenil(a) svoj sluh, izgled in govor?",
    "Ni pravilnih ali napačnih odgovorov.",
    "Prosim označi en kvadratek pri vsakem vprašanju.",
  ],
  leadAppearance: "Kako zadovoljen(a) si s svojim:",
  handsome: { lead: "", text: "Kako čeden(a) meniš da si?", high: "Zelo čeden(a)", low: "Sploh ne čeden(a)" },
  leadParts: "Kako zadovoljen(a) si z naslednjimi deli svojega obraza:",
  speech: "Kako zadovoljen(a) si s svojim govorom?",
  hearing: "Kako zadovoljen(a) si s svojim sluhom?",
  noticeable: "V splošnem, kako opazna drugim meniš, da je tvoja shiza?",
};

const PARENT: TemplateText = {
  intro: [
    "Nekateri mladi nam zaupajo, da so s svojim sluhom, izgledom in govorom zadovoljni, medtem ko drugi sporočajo, da so z njimi občasno manj zadovoljni.",
    "Kako bi vi ocenili njihov sluh, izgled in govor?",
    "Ni pravilnih ali napačnih odgovorov.",
    "Prosim označite en kvadratek pri vsakem vprašanju.",
  ],
  leadAppearance: "Kako zadovoljni ste z njihovim:",
  handsome: { lead: "", text: "Kako čeden/a menite da je mlada oseba?", high: "Zelo čeden(a)", low: "Sploh ni čeden(a)" },
  leadParts: "Kako zadovoljni ste z naslednjimi deli obraza mlade osebe:",
  speech: "Kako zadovoljni ste z njihovim govorom?",
  hearing: "Kako zadovoljni ste z njihovim sluhom?",
  noticeable: "V splošnem, kako opazna drugim menite, da je shiza pri mladi osebi?",
};

const ADOLESCENT_CRANIOSYNOSTOSIS: TemplateText = {
  ...ADOLESCENT,
  intro: [
    "Nekateri mladi nam zaupajo, da so s svojim sluhom, videzom in govorom zadovoljni, medtem ko drugi sporočajo, da so z njimi občasno manj zadovoljni.",
    "Kako bi ti ocenil(a) svoj sluh, videz in govor?",
    "Ni pravilnih ali napačnih odgovorov.",
    "Prosim označi en kvadratek pri vsakem vprašanju.",
  ],
  noticeable: "V splošnem, kako opazna drugim meniš, da je tvoja kraniosinostoza?",
};

const TEMPLATES: Record<ChasqTemplate, TemplateText> = {
  adolescent: ADOLESCENT,
  parent: PARENT,
  adolescentCraniosynostosis: ADOLESCENT_CRANIOSYNOSTOSIS,
};

function templateItems(t: TemplateText): ChasqItemText[] {
  return [
    ...APPEARANCE.map((text) => ({ lead: t.leadAppearance, text, ...SATISFIED })),
    t.handsome,
    ...FACE_PARTS.map((text) => ({ lead: t.leadParts, text, ...SATISFIED })),
    { lead: "", text: t.speech, ...SATISFIED },
    { lead: "", text: t.hearing, ...SATISFIED },
    { lead: "", text: t.noticeable, ...NOTICEABLE },
  ];
}

/** The form for a respondent; null until the condition is chosen. */
export function chasqForm(respondent: ChasqRespondent, condition: ChasqCondition | null): ChasqForm | null {
  if (!condition) return null;
  const template: ChasqTemplate = respondent !== "adolescent" ? "parent" : condition === "craniosynostosis" ? "adolescentCraniosynostosis" : "adolescent";
  // Item 15 names the condition: asked only where a template has the wording for it
  const item15 = condition === "cleft" || (condition === "craniosynostosis" && respondent === "adolescent");
  const t = TEMPLATES[template];
  return { template, intro: t.intro, items: templateItems(t), item15 };
}

/** Why item 15 is not on a respondent's form, for the examiner; "" when it is asked or no condition is chosen. */
export function chasqItem15Note(respondent: ChasqRespondent, condition: ChasqCondition | null): string {
  const f = chasqForm(respondent, condition);
  if (!f || f.item15) return "";
  return condition === "none"
    ? "15. vprašanje (opaznost shize ali kraniosinostoze) ni zastavljeno; šteje kot manjkajoč odgovor."
    : "Obrazca za starše z besedilom za kraniosinostozo ni: 15. vprašanje staršu ni zastavljeno in šteje kot manjkajoč odgovor.";
}

// ── Record ────────────────────────────────────────────────────────

const answer = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= CHASQ_MIN && v <= CHASQ_MAX ? v : null;

export function normalizeChasq(v: unknown): ChasqData {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const list = (a: unknown) => Array.from({ length: CHASQ_ITEM_COUNT }, (_, i) => answer(Array.isArray(a) ? a[i] : null));
  const d: ChasqData = {
    condition: CHASQ_CONDITIONS.includes(x.condition as ChasqCondition) ? (x.condition as ChasqCondition) : null,
    adolescent: list(x.adolescent),
    parent1: list(x.parent1),
    parent2: list(x.parent2),
  };
  // An answer to an item the form does not ask is dropped
  for (const r of CHASQ_RESPONDENTS) {
    const f = chasqForm(r, d.condition);
    if (f && !f.item15) d[r][CHASQ_ITEM_COUNT - 1] = null;
  }
  return d;
}

/** The respondents with at least one answer. */
export function chasqAnswered(d: ChasqData | undefined): ChasqRespondent[] {
  const x = normalizeChasq(d);
  return CHASQ_RESPONDENTS.filter((r) => x[r].some((v) => v !== null));
}

/** True when at least one item is answered by anyone. */
export function hasChasq(d: ChasqData | undefined): boolean {
  return chasqAnswered(d).length > 0;
}

/** True when anything was chosen or answered (the folded part opens). */
export function hasChasqEntry(d: ChasqData | undefined): boolean {
  return normalizeChasq(d).condition !== null || hasChasq(d);
}

/**
 * The condition as answered on Anamneza, which decides the form: a cleft,
 * craniosynostosis, or neither (both answered no). null when Anamneza leaves
 * it open or has both; then the examiner chooses here.
 */
export function chasqConditionFromAnamnesis(s: ExaminationSession): ChasqCondition | null {
  const c = congenitalOf(s);
  if (c.cleft && c.craniosynostosis) return null;
  if (c.cleft) return "cleft";
  if (c.craniosynostosis) return "craniosynostosis";
  return c.cleft === false && c.craniosynostosis === false ? "none" : null;
}

/**
 * The questionnaire as it applies to the session: with the condition from
 * Anamneza when it gives one, and without an item-15 answer the form does not
 * ask. A copy; the stored answers are not touched.
 */
export function effectiveChasq(s: ExaminationSession): ChasqData {
  return normalizeChasq({ ...s.chasq, condition: chasqConditionFromAnamnesis(s) ?? s.chasq?.condition });
}

/**
 * While Anamneza has no answer: a cleft recorded on the 3D record or with
 * Huddart–Bodenham, as a suggestion; the examiner chooses.
 */
export function suggestChasqCondition(s: ExaminationSession): ChasqCondition | null {
  const c = congenitalOf(s);
  if (c.cleft !== null || c.craniosynostosis) return null;
  const c3d = s.scans3d?.intraoral?.cleft;
  const hb = (s.occlusion as { hbCleftSide?: unknown } | undefined)?.hbCleftSide;
  return (!!c3d && c3d !== "none") || hb === "right" || hb === "left" || hb === "bilateral" ? "cleft" : null;
}

// ── Scores ────────────────────────────────────────────────────────

export interface ChasqGroupScore {
  /** Items of the group in the scoring workbook (9 and 6) */
  items: number;
  answered: number;
  max: number;
  /** Sum of the answered items; null when none is answered */
  raw: number | null;
  /** raw ÷ (answered ÷ items); null when none is answered */
  adjusted: number | null;
}

export interface ChasqScores {
  g1: ChasqGroupScore;
  g2: ChasqGroupScore;
  total: ChasqGroupScore;
  /** Items the respondent's form asks (15 or 14) */
  asked: number;
}

function groupScore(answers: (number | null)[], group: number[]): ChasqGroupScore {
  const vals = group.map((n) => answers[n - 1]).filter((v): v is number => v !== null && v !== undefined);
  const raw = vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  return {
    items: group.length,
    answered: vals.length,
    max: group.length * CHASQ_MAX,
    raw,
    adjusted: raw === null ? null : vals.length === group.length ? raw : raw / (vals.length / group.length),
  };
}

/** One respondent's scores. */
export function chasqScores(v: ChasqData | undefined, respondent: ChasqRespondent): ChasqScores {
  const d = normalizeChasq(v);
  const g1 = groupScore(d[respondent], CHASQ_GROUP1);
  const g2 = groupScore(d[respondent], CHASQ_GROUP2);
  const f = chasqForm(respondent, d.condition);
  return {
    g1,
    g2,
    total: {
      items: CHASQ_ITEM_COUNT,
      answered: g1.answered + g2.answered,
      max: CHASQ_ITEM_COUNT * CHASQ_MAX,
      raw: g1.raw === null && g2.raw === null ? null : (g1.raw ?? 0) + (g2.raw ?? 0),
      // As in the workbook, there is no adjusted total while a whole group is unanswered
      adjusted: g1.adjusted === null || g2.adjusted === null ? null : g1.adjusted + g2.adjusted,
    },
    asked: f && !f.item15 ? CHASQ_ITEM_COUNT - 1 : CHASQ_ITEM_COUNT,
  };
}

/** A score as shown: at most two decimals, decimal comma; "—" for no value. */
export function chasqNum(n: number | null): string {
  return n === null ? "—" : String(Math.round(n * 100) / 100).replace(".", ",");
}

/** One respondent's two groups and total, one line each, for the tab and the report. */
export function chasqScoreLines(v: ChasqData | undefined, respondent: ChasqRespondent): { label: string; text: string }[] {
  const sc = chasqScores(v, respondent);
  const adjusted = (g: ChasqGroupScore) =>
    `${chasqNum(g.adjusted)} od ${g.max}` +
    (g.answered < g.items ? ` (prilagojeno za manjkajoče odgovore; surova vrednost ${g.raw}, odgovorjenih ${g.answered} od ${g.items})` : "");
  const line = (g: ChasqGroupScore) => (g.raw === null ? `ni odgovorov (0 od ${g.items})` : adjusted(g));
  const t = sc.total;
  return [
    { label: CHASQ_GROUP1_LABEL, text: line(sc.g1) },
    { label: CHASQ_GROUP2_LABEL, text: line(sc.g2) },
    {
      label: "Skupaj",
      text:
        t.raw === null
          ? `ni odgovorov (0 od ${t.items})`
          : t.adjusted === null
            ? `ni izračunano: ena skupina nima odgovora (surova vrednost ${t.raw}, odgovorjenih ${t.answered} od ${t.items})`
            : adjusted(t),
    },
  ];
}

/** Short text for the folded part's header: each respondent who answered, with the total and the count. */
export function chasqSummary(v: ChasqData | undefined): string {
  return chasqAnswered(v)
    .map((r) => {
      const sc = chasqScores(v, r);
      return `${CHASQ_RESPONDENT_LABELS[r].toLowerCase()} ${chasqNum(sc.total.adjusted)} / ${sc.total.max} (${sc.total.answered}/${sc.asked})`;
    })
    .join(" · ");
}

/** The condition the forms were worded for, for the report. */
export function chasqConditionText(v: ChasqData | undefined): string {
  const c = normalizeChasq(v).condition;
  return `Oblika vprašalnika: ${c === null ? "ni izbrana" : c === "none" ? "brez shize ali kraniosinostoze" : CHASQ_CONDITION_LABELS[c].toLowerCase()}.`;
}

// ── Workbook columns ──────────────────────────────────────────────

/** Column infix per respondent: chasq_pt_… (the person examined), chasq_p1_…, chasq_p2_… (the parents); the same as for RS-14. */
const INFIX: Record<ChasqRespondent, string> = { adolescent: "pt", parent1: "p1", parent2: "p2" };
const itemColumns = (r: ChasqRespondent) => Array.from({ length: CHASQ_ITEM_COUNT }, (_, i) => `chasq_${INFIX[r]}_${i + 1}`);
const COMPUTED = ["answered", "g1_n", "g2_n", "g1_raw", "g2_raw", "total_raw", "g1_adj", "g2_adj", "total_adj"];

/** Entered items, read back on load. */
export const CHASQ_INPUT_COLUMNS = ["chasq_condition", ...CHASQ_RESPONDENTS.flatMap(itemColumns)];

/** Derived, never read back. */
export const CHASQ_COMPUTED_COLUMNS = CHASQ_RESPONDENTS.flatMap((r) => COMPUTED.map((c) => `chasq_${INFIX[r]}_${c}`));

export const CHASQ_COLUMNS = [...CHASQ_INPUT_COLUMNS, ...CHASQ_COMPUTED_COLUMNS];

export function chasqRow(v: ChasqData | undefined): (number | string | null)[] {
  const d = normalizeChasq(v);
  const cells: Record<string, number | string | null> = { chasq_condition: d.condition || "" };
  for (const r of CHASQ_RESPONDENTS) {
    const p = `chasq_${INFIX[r]}_`;
    const sc = chasqScores(d, r);
    const any = sc.total.answered > 0;
    itemColumns(r).forEach((c, i) => { cells[c] = d[r][i]; });
    // A form nobody filled in leaves its counts empty, not 0
    cells[p + "answered"] = any ? sc.total.answered : null;
    cells[p + "g1_n"] = any ? sc.g1.answered : null;
    cells[p + "g2_n"] = any ? sc.g2.answered : null;
    cells[p + "g1_raw"] = sc.g1.raw;
    cells[p + "g2_raw"] = sc.g2.raw;
    cells[p + "total_raw"] = sc.total.raw;
    cells[p + "g1_adj"] = sc.g1.adjusted;
    cells[p + "g2_adj"] = sc.g2.adjusted;
    cells[p + "total_adj"] = sc.total.adjusted;
  }
  return CHASQ_COLUMNS.map((c) => cells[c] ?? null);
}

/** Rebuild from the input columns; `str`/`num` read one cell by column name. */
export function chasqFromRow(str: (name: string) => string, num: (name: string) => number | null): ChasqData {
  return normalizeChasq({
    condition: str("chasq_condition"),
    adolescent: itemColumns("adolescent").map((c) => num(c)),
    parent1: itemColumns("parent1").map((c) => num(c)),
    parent2: itemColumns("parent2").map((c) => num(c)),
  });
}
