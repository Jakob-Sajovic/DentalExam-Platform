/**
 * Head-and-neck cancer, part I (plan Part C, slice 10a; decisions Q-C2, Q-C3,
 * Q-C5, Q-C6). Shown as its own "Onkologija" tab once the patient is flagged
 * on Anamneza (on Preiskovanec before 2026-12-02).
 *
 *  - Diagnosis: ICD-10 code, site (filled in from the code while empty),
 *    TNM with prefix and AJCC edition, histology, p16/HPV.
 *  - Treatment: surgery, radiotherapy with full dosimetry, chemotherapy.
 *  - Referring department / physician, personal dentist. No patient contact
 *    data (Q-C6).
 *  - Phase of this exam (pre-treatment / during RT / after RT) as its own
 *    field (Q-C3), with a suggestion from the exam date and the RT dates, and
 *    the months since the end of RT.
 *
 * Every field is described once in ONC_FIELDS; normalising, the workbook
 * columns and the tab are driven from that list.
 *
 * The per-tooth plan charts (slice 10b) live in oncology-plan.ts and are
 * stored here as `teeth`.
 *
 * Prevention, complications, referrals and the opinion (slice 10c) are plain
 * fields here; what needs the rest of the session (MRONJ risk from the
 * anamnesis, a radiation-caries hint from ICDAS, the warnings) is in
 * oncology-care.ts.
 *
 * Pure module: no DOM.
 */

import { FdiToothNumber } from "./types";
import { OncTeeth, normalizeOncTeeth, oncTeethFromRow } from "./oncology-plan";

// ── Choice lists ──────────────────────────────────────────────────

export const ONC_SITES = [
  "lip", "oralCavity", "oropharynx", "nasopharynx", "hypopharynx", "larynx",
  "salivary", "sinonasal", "unknownPrimary", "other",
] as const;
export type OncSite = (typeof ONC_SITES)[number];
export const ONC_SITE_LABELS: Record<OncSite, string> = {
  lip: "Ustnica",
  oralCavity: "Ustna votlina",
  oropharynx: "Orofarinks",
  nasopharynx: "Nazofarinks",
  hypopharynx: "Hipofarinks",
  larynx: "Grlo (larinks)",
  salivary: "Velike žleze slinavke",
  sinonasal: "Nosna votlina, obnosni sinusi",
  unknownPrimary: "Neznan primarni tumor (vratne bezgavke)",
  other: "Drugo",
};

const opts = <K extends string>(keys: readonly K[], labels?: Record<K, string>) =>
  keys.map((k) => ({ value: k as string, label: labels ? labels[k] : (k as string) }));

export const TNM_PREFIXES = ["c", "p", "yp"] as const;
export const TNM_T = ["TX", "T0", "Tis", "T1", "T2", "T3", "T4", "T4a", "T4b"] as const;
export const TNM_N = ["NX", "N0", "N1", "N2", "N2a", "N2b", "N2c", "N3", "N3a", "N3b"] as const;
export const TNM_M = ["M0", "M1"] as const;
export const TNM_EDITIONS = ["8", "7"] as const;

export const HISTOLOGIES = [
  "scc", "adenoidCystic", "mucoepidermoid", "adenocarcinoma", "undifferentiated", "lymphoma", "melanoma", "sarcoma", "other",
] as const;
export const HISTOLOGY_LABELS: Record<(typeof HISTOLOGIES)[number], string> = {
  scc: "Ploščatocelični karcinom",
  adenoidCystic: "Adenoidnocistični karcinom",
  mucoepidermoid: "Mukoepidermoidni karcinom",
  adenocarcinoma: "Adenokarcinom",
  undifferentiated: "Nediferencirani karcinom",
  lymphoma: "Limfom",
  melanoma: "Melanom",
  sarcoma: "Sarkom",
  other: "Drugo",
};

export const P16_VALUES = ["positive", "negative", "notTested"] as const;
export const P16_LABELS: Record<(typeof P16_VALUES)[number], string> = {
  positive: "pozitiven", negative: "negativen", notTested: "ni testirano",
};

export const SURGERY_STATUSES = ["none", "planned", "done"] as const;
export const SURGERY_STATUS_LABELS: Record<(typeof SURGERY_STATUSES)[number], string> = {
  none: "ni", planned: "načrtovana", done: "opravljena",
};
export const COURSE_STATUSES = ["none", "planned", "ongoing", "finished"] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];
export const RT_STATUS_LABELS: Record<CourseStatus, string> = {
  none: "ni", planned: "načrtovano", ongoing: "poteka", finished: "zaključeno",
};
export const CHEMO_STATUS_LABELS: Record<CourseStatus, string> = {
  none: "ni", planned: "načrtovana", ongoing: "poteka", finished: "zaključena",
};

export const RT_TECHNIQUES = ["imrt", "vmat", "3dcrt", "proton", "brachy", "other"] as const;
export const RT_TECHNIQUE_LABELS: Record<(typeof RT_TECHNIQUES)[number], string> = {
  imrt: "IMRT", vmat: "VMAT", "3dcrt": "3D-CRT", proton: "Protonska", brachy: "Brahiterapija", other: "Drugo",
};

export const CHEMO_TIMINGS = ["induction", "concurrent", "adjuvant", "palliative"] as const;
export const CHEMO_TIMING_LABELS: Record<(typeof CHEMO_TIMINGS)[number], string> = {
  induction: "indukcijska", concurrent: "sočasna z RT", adjuvant: "adjuvantna", palliative: "paliativna",
};

export const ONC_PHASES = ["pre", "during", "after"] as const;
export type OncPhase = (typeof ONC_PHASES)[number];
export const ONC_PHASE_LABELS: Record<OncPhase, string> = {
  pre: "pred zdravljenjem", during: "med obsevanjem", after: "po obsevanju",
};

// Slice 10c: prevention, complications, referrals
export const REMIN_AGENTS = ["fluorideGelTrays", "toothpaste5000", "fluorideVarnish", "cppAcp", "chlorhexidine", "other"] as const;
export const REMIN_LABELS: Record<(typeof REMIN_AGENTS)[number], string> = {
  fluorideGelTrays: "fluoridni gel v nosilcih",
  toothpaste5000: "zobna pasta 5000 ppm F",
  fluorideVarnish: "fluoridni lak",
  cppAcp: "CPP-ACP",
  chlorhexidine: "klorheksidin",
  other: "drugo",
};

export const YES_NO = ["yes", "no"] as const;
export const YES_NO_LABELS: Record<(typeof YES_NO)[number], string> = { yes: "da", no: "ne" };

/** WHO oral toxicity scale */
export const MUCOSITIS_GRADES = ["0", "1", "2", "3", "4"] as const;
export const MUCOSITIS_LABELS: Record<(typeof MUCOSITIS_GRADES)[number], string> = {
  "0": "brez sprememb",
  "1": "bolečina, rdečina",
  "2": "rdečina, razjede; trdna hrana še mogoča",
  "3": "razjede; samo tekoča hrana",
  "4": "hranjenje skozi usta ni mogoče",
};

export const ORN_SITES = ["mandibleR", "mandibleL", "maxillaR", "maxillaL"] as const;
export const ORN_SITE_LABELS: Record<(typeof ORN_SITES)[number], string> = {
  mandibleR: "spodnja čeljust desno", mandibleL: "spodnja čeljust levo",
  maxillaR: "zgornja čeljust desno", maxillaL: "zgornja čeljust levo",
};

/** Notani et al. 2003 */
export const ORN_STAGES = ["I", "II", "III"] as const;
export const ORN_STAGE_LABELS: Record<(typeof ORN_STAGES)[number], string> = {
  I: "I — omejena na alveolni greben",
  II: "II — alveolni greben in/ali čeljust nad mandibularnim kanalom",
  III: "III — pod mandibularnim kanalom, kožna fistula ali patološki zlom",
};

/** CTCAE v5 dysgeusia grades 1 and 2 */
export const TASTE_CHANGES = ["none", "g1", "g2"] as const;
export const TASTE_LABELS: Record<(typeof TASTE_CHANGES)[number], string> = {
  none: "ne", g1: "da, prehrana nespremenjena", g2: "da, spremenjena prehrana",
};

export const REFERRALS = ["personalDentist", "oralSurgery", "oncology", "prosthodontics", "ent", "physiotherapy", "dietitian", "other"] as const;
export const REFERRAL_LABELS: Record<(typeof REFERRALS)[number], string> = {
  personalDentist: "osebni zobozdravnik",
  oralSurgery: "maksilofacialna / oralna kirurgija",
  oncology: "onkolog / radioterapevt",
  prosthodontics: "stomatološka protetika",
  ent: "otorinolaringologija",
  physiotherapy: "fizioterapija (trizmus)",
  dietitian: "klinični dietetik",
  other: "drugo",
};

// ── Field list ────────────────────────────────────────────────────

/** "multi" is several choices stored as one "+"-joined string in option order; "area" is long free text. */
export type OncFieldKind = "text" | "area" | "date" | "num" | "choice" | "multi";

export interface OncField {
  key: string;
  col: string;
  label: string;
  kind: OncFieldKind;
  /** Choice fields */
  options?: { value: string; label: string }[];
  /** Choice fields shown as buttons instead of a select */
  buttons?: boolean;
  /** Number fields */
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
  section: "diagnosis" | "surgery" | "rt" | "dosimetry" | "chemo" | "care" | "phase" | "plan"
    | "prevention" | "complications" | "orn" | "instructions";
}

const gy = (key: string, col: string, label: string): OncField => ({
  key, col, label, kind: "num", min: 0, max: 100, step: 0.1, unit: "Gy", section: "dosimetry",
});

export const ONC_FIELDS: OncField[] = [
  { key: "icd10", col: "onc_icd10", label: "MKB-10", kind: "text", hint: "npr. C02.1", section: "diagnosis" },
  { key: "site", col: "onc_site", label: "Mesto tumorja", kind: "choice", options: opts(ONC_SITES, ONC_SITE_LABELS), section: "diagnosis" },
  { key: "tnmPrefix", col: "onc_tnm_prefix", label: "TNM", kind: "choice", options: opts(TNM_PREFIXES), section: "diagnosis", hint: "c klinični, p patološki, yp po neoadjuvantnem zdravljenju" },
  { key: "t", col: "onc_t", label: "T", kind: "choice", options: opts(TNM_T), section: "diagnosis" },
  { key: "n", col: "onc_n", label: "N", kind: "choice", options: opts(TNM_N), section: "diagnosis" },
  { key: "m", col: "onc_m", label: "M", kind: "choice", options: opts(TNM_M), section: "diagnosis" },
  { key: "tnmEdition", col: "onc_tnm_edition", label: "Izdaja AJCC/UICC", kind: "choice", options: opts(TNM_EDITIONS), section: "diagnosis" },
  { key: "histology", col: "onc_histology", label: "Histologija", kind: "choice", options: opts(HISTOLOGIES, HISTOLOGY_LABELS), section: "diagnosis" },
  { key: "histologyText", col: "onc_histology_text", label: "Histologija — podrobnosti", kind: "text", section: "diagnosis" },
  { key: "p16", col: "onc_p16", label: "p16 / HPV", kind: "choice", options: opts(P16_VALUES, P16_LABELS), buttons: true, section: "diagnosis" },

  { key: "surgeryStatus", col: "onc_surgery_status", label: "Operacija", kind: "choice", options: opts(SURGERY_STATUSES, SURGERY_STATUS_LABELS), buttons: true, section: "surgery" },
  { key: "surgeryDate", col: "onc_surgery_date", label: "Datum operacije", kind: "date", section: "surgery" },
  { key: "surgeryType", col: "onc_surgery_type", label: "Vrsta operacije", kind: "text", hint: "npr. resekcija, disekcija vratu, rekonstrukcija", section: "surgery" },

  { key: "rtStatus", col: "onc_rt_status", label: "Obsevanje", kind: "choice", options: opts(COURSE_STATUSES, RT_STATUS_LABELS), buttons: true, section: "rt" },
  { key: "rtStart", col: "onc_rt_start", label: "Začetek obsevanja", kind: "date", section: "rt" },
  { key: "rtEnd", col: "onc_rt_end", label: "Konec obsevanja", kind: "date", section: "rt" },
  { key: "rtDoseGy", col: "onc_rt_dose_gy", label: "Skupna doza", kind: "num", min: 0, max: 100, step: 0.1, unit: "Gy", section: "rt" },
  { key: "rtFractions", col: "onc_rt_fractions", label: "Število frakcij", kind: "num", min: 0, max: 60, step: 1, section: "rt" },
  { key: "rtTechnique", col: "onc_rt_technique", label: "Tehnika", kind: "choice", options: opts(RT_TECHNIQUES, RT_TECHNIQUE_LABELS), section: "rt" },
  gy("rtMandibleMeanGy", "onc_rt_mandible_mean_gy", "Spodnja čeljust — povprečna"),
  gy("rtMandibleMaxGy", "onc_rt_mandible_max_gy", "Spodnja čeljust — največja"),
  gy("rtParotidRMeanGy", "onc_rt_parotid_r_mean_gy", "Obušesna slinavka desno — povprečna"),
  gy("rtParotidLMeanGy", "onc_rt_parotid_l_mean_gy", "Obušesna slinavka levo — povprečna"),
  gy("rtOralCavityMeanGy", "onc_rt_oral_cavity_mean_gy", "Ustna votlina — povprečna"),

  { key: "chemoStatus", col: "onc_chemo_status", label: "Kemoterapija", kind: "choice", options: opts(COURSE_STATUSES, CHEMO_STATUS_LABELS), buttons: true, section: "chemo" },
  { key: "chemoAgent", col: "onc_chemo_agent", label: "Zdravilo", kind: "text", hint: "npr. cisplatin, cetuksimab", section: "chemo" },
  { key: "chemoTiming", col: "onc_chemo_timing", label: "Vrsta", kind: "choice", options: opts(CHEMO_TIMINGS, CHEMO_TIMING_LABELS), section: "chemo" },
  { key: "chemoStart", col: "onc_chemo_start", label: "Začetek", kind: "date", section: "chemo" },
  { key: "chemoEnd", col: "onc_chemo_end", label: "Konec", kind: "date", section: "chemo" },

  { key: "referringDept", col: "onc_referring_dept", label: "Napotni oddelek", kind: "text", section: "care" },
  { key: "referringPhysician", col: "onc_referring_physician", label: "Napotni zdravnik", kind: "text", section: "care" },
  { key: "personalDentist", col: "onc_personal_dentist", label: "Osebni zobozdravnik", kind: "text", section: "care" },

  { key: "phase", col: "onc_phase", label: "Faza tega pregleda", kind: "choice", options: opts(ONC_PHASES, ONC_PHASE_LABELS), buttons: true, section: "phase" },

  { key: "hdThresholdGy", col: "onc_hd_threshold_gy", label: "Prag visoke doze", kind: "num", min: 0, max: 100, step: 1, unit: "Gy", hint: "po načrtu obsevanja, npr. 50 ali 60", section: "plan" },

  { key: "reminAgents", col: "onc_remin_agents", label: "Remineralizacijska sredstva", kind: "multi", options: opts(REMIN_AGENTS, REMIN_LABELS), section: "prevention" },
  { key: "reminText", col: "onc_remin_text", label: "Sredstva — podrobnosti", kind: "text", hint: "pripravek, pogostost", section: "prevention" },
  { key: "instructionGiven", col: "onc_instruction_given", label: "Navodila za preventivo podana", kind: "choice", options: opts(YES_NO, YES_NO_LABELS), buttons: true, section: "prevention" },

  { key: "mucositis", col: "onc_mucositis_who", label: "Oralni mukozitis (WHO)", kind: "choice", options: opts(MUCOSITIS_GRADES), buttons: true, section: "complications" },
  { key: "candidiasis", col: "onc_candidiasis", label: "Kandidoza", kind: "choice", options: opts(YES_NO, YES_NO_LABELS), buttons: true, section: "complications" },
  { key: "tasteChange", col: "onc_taste_change", label: "Sprememba okusa", kind: "choice", options: opts(TASTE_CHANGES, TASTE_LABELS), buttons: true, section: "complications" },
  { key: "ornPresent", col: "onc_orn", label: "Osteoradionekroza", kind: "choice", options: opts(YES_NO, YES_NO_LABELS), buttons: true, section: "complications" },
  { key: "ornSites", col: "onc_orn_sites", label: "Mesto ORN", kind: "multi", options: opts(ORN_SITES, ORN_SITE_LABELS), section: "orn" },
  { key: "ornStage", col: "onc_orn_stage", label: "Stadij ORN (Notani)", kind: "choice", options: opts(ORN_STAGES, ORN_STAGE_LABELS), section: "orn" },

  { key: "referrals", col: "onc_referrals", label: "Napotitve", kind: "multi", options: opts(REFERRALS, REFERRAL_LABELS), section: "instructions" },
  { key: "referralText", col: "onc_referral_text", label: "Napotitve — podrobnosti", kind: "text", section: "instructions" },
  { key: "opinion", col: "onc_opinion", label: "Mnenje in navodila", kind: "area", section: "instructions" },
];

export type OncValue = string | number | null;

export interface OncologyData {
  /** "Onkološki bolnik — glava in vrat", set on Anamneza; shows the tab */
  flagged: boolean;
  /** One entry per ONC_FIELDS key: "" for an empty text or date, null for an empty number or choice */
  values: Record<string, OncValue>;
  /** Per-tooth plan charts (slice 10b, oncology-plan.ts); sparse */
  teeth: OncTeeth;
}

const emptyOf = (f: OncField): OncValue => (f.kind === "num" || f.kind === "choice" ? null : "");

export function makeDefaultOncology(): OncologyData {
  const values: Record<string, OncValue> = {};
  for (const f of ONC_FIELDS) values[f.key] = emptyOf(f);
  return { flagged: false, values, teeth: {} };
}

export const ONC_FIELD = (key: string): OncField => {
  const f = ONC_FIELDS.find((x) => x.key === key);
  if (!f) throw new Error(`Unknown oncology field ${key}`);
  return f;
};

// ── Cleaners ──────────────────────────────────────────────────────

/** "C02.1", "c021", "C 02.1" → "C02.1"; anything else is kept trimmed and upper-cased. */
export function cleanIcd10(v: unknown): string {
  const s = String(v ?? "").trim().toUpperCase().replace(/\s+/g, "").replace(",", ".");
  const m = s.match(/^([A-Z])(\d{2})\.?(\d{1,2})?$/);
  if (!m) return s;
  return `${m[1]}${m[2]}${m[3] ? "." + m[3] : ""}`;
}

export const isIcd10 = (s: string): boolean => /^[A-Z]\d{2}(\.\d{1,2})?$/.test(s);

/** ISO date YYYY-MM-DD; an Excel serial number (1900 system) is converted; anything else gives "". */
export function cleanDate(v: unknown): string {
  if (typeof v === "number" && Number.isFinite(v) && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v ?? "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

function cleanNum(f: OncField, v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return null;
  const step = f.step ?? 1;
  const c = Math.max(f.min ?? -Infinity, Math.min(f.max ?? Infinity, n));
  const r = Math.round(c / step) * step;
  const d = step < 1 ? String(step).split(".")[1].length : 0;
  return Math.round(r * 10 ** d) / 10 ** d;
}

export function cleanOncValue(f: OncField, v: unknown): OncValue {
  switch (f.kind) {
    case "text":
      return f.key === "icd10" ? cleanIcd10(v) : String(v ?? "").slice(0, 500);
    case "area":
      return String(v ?? "").replace(/\r\n?/g, "\n").slice(0, 3000);
    case "multi": {
      const got = new Set((Array.isArray(v) ? v.map(String) : String(v ?? "").split("+")).map((x) => x.trim()));
      return f.options!.filter((o) => got.has(o.value)).map((o) => o.value).join("+");
    }
    case "date":
      return cleanDate(v);
    case "num":
      return cleanNum(f, v);
    case "choice": {
      const s = v === null || v === undefined ? "" : String(v);
      return f.options!.some((o) => o.value === s) ? s : null;
    }
  }
}

export function normalizeOncology(d: unknown): OncologyData {
  const out = makeDefaultOncology();
  if (!d || typeof d !== "object") return out;
  const x = d as Record<string, unknown>;
  out.flagged = x.flagged === true || x.flagged === 1 || x.flagged === "1";
  const vals = x.values && typeof x.values === "object" ? (x.values as Record<string, unknown>) : {};
  for (const f of ONC_FIELDS) out.values[f.key] = cleanOncValue(f, vals[f.key]);
  out.teeth = normalizeOncTeeth(x.teeth);
  return out;
}

/**
 * Set one field. Typing an ICD-10 code fills in the site while the site is
 * empty or still the one filled in from the previous code.
 */
export function setOncValue(o: OncologyData, key: string, raw: unknown): void {
  const f = ONC_FIELD(key);
  if (key === "icd10") {
    const before = siteFromIcd10(String(o.values.icd10 || ""));
    o.values.icd10 = cleanOncValue(f, raw);
    const after = siteFromIcd10(String(o.values.icd10));
    if (o.values.site === null || o.values.site === before) o.values.site = after;
    return;
  }
  o.values[key] = cleanOncValue(f, raw);
}

/** The values of a multi field, in option order. */
export const oncMulti = (o: OncologyData, key: string): string[] => {
  const x = o.values[key];
  return typeof x === "string" && x ? x.split("+") : [];
};

/** Turn one option of a multi field on or off. */
export function toggleOncMulti(o: OncologyData, key: string, value: string): void {
  const cur = oncMulti(o, key);
  setOncValue(o, key, cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]);
}

// ── Derived ───────────────────────────────────────────────────────

/** Site from an ICD-10 code (ICD-10 2019 chapter II, head and neck), null when not mapped. */
export function siteFromIcd10(code: string): OncSite | null {
  const m = code.match(/^C(\d{2})(?:\.(\d))?/);
  if (!m) return null;
  const c = +m[1], sub = m[2] === undefined ? null : +m[2];
  if (c === 0) return "lip";
  if (c === 1) return "oropharynx"; // base of tongue
  if (c === 2) return sub === 4 ? "oropharynx" : "oralCavity"; // C02.4 lingual tonsil
  if (c === 3 || c === 4 || c === 6) return "oralCavity";
  if (c === 5) return sub === 1 || sub === 2 ? "oropharynx" : "oralCavity"; // soft palate, uvula
  if (c === 7 || c === 8) return "salivary";
  if (c === 9 || c === 10) return "oropharynx";
  if (c === 11) return "nasopharynx";
  if (c === 12 || c === 13) return "hypopharynx";
  if (c === 14) return "other";
  if (c === 30 || c === 31) return "sinonasal";
  if (c === 32) return "larynx";
  if (c === 77 && sub === 0) return "unknownPrimary";
  return null;
}

const dayMs = 86400000;
const dayOf = (iso: string): number | null => (iso ? Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / dayMs : null);

/**
 * Phase suggested from the exam date and the RT dates; without dates, from
 * the RT status. Null when nothing points either way.
 */
export function suggestPhase(o: OncologyData, examDate: string): OncPhase | null {
  const v = o.values;
  const ex = dayOf(cleanDate(examDate));
  const st = dayOf(String(v.rtStart || "")), en = dayOf(String(v.rtEnd || ""));
  if (ex !== null && (st !== null || en !== null)) {
    if (en !== null && ex > en) return "after";
    if (st !== null && ex < st) return "pre";
    if (st !== null && ex >= st) return "during";
    if (en !== null && ex <= en) return v.rtStatus === "planned" ? "pre" : "during";
  }
  switch (v.rtStatus) {
    case "planned": return "pre";
    case "ongoing": return "during";
    case "finished": return "after";
    default: return null;
  }
}

/** Months from the end of RT to the exam (one decimal, 30.4375-day months); null before the end or without dates. */
export function monthsSinceRtEnd(o: OncologyData, examDate: string): number | null {
  const ex = dayOf(cleanDate(examDate)), en = dayOf(String(o.values.rtEnd || ""));
  if (ex === null || en === null || ex < en) return null;
  return Math.round(((ex - en) / 30.4375) * 10) / 10;
}

export function dosePerFraction(o: OncologyData): number | null {
  const d = o.values.rtDoseGy, n = o.values.rtFractions;
  return typeof d === "number" && typeof n === "number" && n > 0 ? Math.round((d / n) * 100) / 100 : null;
}

/** "cT2N1M0 (8. izdaja)"; "" when no T, N or M. */
export function tnmText(o: OncologyData): string {
  const v = o.values;
  if (!v.t && !v.n && !v.m) return "";
  return `${v.tnmPrefix || ""}${v.t || "T?"}${v.n || "N?"}${v.m || "M?"}${v.tnmEdition ? ` (${v.tnmEdition}. izdaja)` : ""}`;
}

/** Plausibility notes for the tab and the report. */
export function oncologyWarnings(o: OncologyData, examDate: string): string[] {
  const v = o.values, w: string[] = [];
  if (v.icd10 && !isIcd10(String(v.icd10))) w.push("Koda MKB-10 ni v obliki črka + dve števki (npr. C02.1).");
  const st = dayOf(String(v.rtStart || "")), en = dayOf(String(v.rtEnd || ""));
  if (st !== null && en !== null && en < st) w.push("Konec obsevanja je pred začetkom.");
  if (v.rtStatus === "finished" && !v.rtEnd) w.push("Obsevanje je zaključeno, datum konca ni vpisan (meseci po obsevanju se ne izračunajo).");
  if ((v.rtStatus === "none" || v.rtStatus === "planned") && en !== null && dayOf(cleanDate(examDate)) !== null && dayOf(cleanDate(examDate))! > en)
    w.push("Datum konca obsevanja je pred pregledom, stanje obsevanja pa ni »zaključeno«.");
  const dpf = dosePerFraction(o);
  if (dpf !== null && (dpf < 1 || dpf > 8)) w.push(`Doza na frakcijo ${String(dpf).replace(".", ",")} Gy je nenavadna — preverite dozo in število frakcij.`);
  const cs = dayOf(String(v.chemoStart || "")), ce = dayOf(String(v.chemoEnd || ""));
  if (cs !== null && ce !== null && ce < cs) w.push("Konec kemoterapije je pred začetkom.");
  return w;
}

export function hasOncologyData(o: OncologyData | undefined): boolean {
  if (!o) return false;
  return ONC_FIELDS.some((f) => {
    const x = o.values[f.key];
    return x !== null && x !== "";
  }) || Object.keys(o.teeth || {}).length > 0;
}

// ── Workbook ──────────────────────────────────────────────────────

export const ONCOLOGY_INPUT_COLUMNS = ["onc_flag", ...ONC_FIELDS.map((f) => f.col)];
export const ONCOLOGY_COMPUTED_COLUMNS = ["onc_tnm", "onc_phase_suggested", "onc_months_since_rt_end", "onc_rt_dose_per_fraction_gy", "onc_site_from_icd10"];
export const ONCOLOGY_COLUMNS = [...ONCOLOGY_INPUT_COLUMNS, ...ONCOLOGY_COMPUTED_COLUMNS];

export function oncologyRow(o: OncologyData, examDate: string): (number | string | null)[] {
  return [
    o.flagged ? 1 : 0,
    ...ONC_FIELDS.map((f) => {
      const x = o.values[f.key];
      return x === null ? null : x;
    }),
    tnmText(o), suggestPhase(o, examDate) || "", monthsSinceRtEnd(o, examDate), dosePerFraction(o), siteFromIcd10(String(o.values.icd10 || "")) || "",
  ];
}

export function oncologyFromRow(raw: (name: string) => unknown, teeth: FdiToothNumber[] = []): OncologyData {
  const values: Record<string, unknown> = {};
  for (const f of ONC_FIELDS) values[f.key] = raw(f.col);
  return normalizeOncology({ flagged: raw("onc_flag"), values, teeth: oncTeethFromRow(raw, teeth) });
}
