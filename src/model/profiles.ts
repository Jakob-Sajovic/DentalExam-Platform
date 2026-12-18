/**
 * Profiles (plan P16, docs/PLAN_profiles_and_tabs.md §4): which tabs and
 * components are shown, the order of the tabs and of the components inside a
 * tab, what a new examination starts with, and who the examiner is.
 *
 * - A tab has no switch of its own: it is shown while any of its components
 *   is. Začetek, Preiskovanec and Shrani are always shown.
 * - Only what is hidden is stored, so a part added by a later version of the
 *   app appears in every profile until it is hidden there.
 * - Hiding removes the entry and the report part. Data already entered stay,
 *   and so does everything computed from them.
 * - Every examination records the profiles it was edited with (ProfileStamp):
 *   an empty field of a part that was hidden reads "not assessed".
 *
 * - A profile of one's own can have a password (P16c, crypto/lockbox.ts): it
 *   locks the examinations saved on the device and every .dentx, which is then
 *   the only file the profile saves. The lock never leaves with the profile's
 *   file or its copy.
 *
 * Pure module: no DOM, no storage (profile-store.ts).
 */

import { TABS, TabId } from "./constants";
import { COMPONENTS, CompId, ComponentDef, REQUIRED_TABS, checkHidden, componentsOfTab, currentComps } from "./components";
import type { ExaminationSession } from "./types";
import { ProfileLock, normalizeLock } from "../crypto/lockbox";
import { StudyKey, normalizeStudyKey } from "../crypto/study-key";

export interface ProfileIdentity {
  firstName: string;
  lastName: string;
  /** "zobozdravnik", "specializantka", "študent 6. letnika" */
  position: string;
  institution: string;
}

export interface ProfileOptions {
  /** New examinations start with the simplified caries entry (KEP) instead of the full ICDAS chart */
  simplifiedCaries: boolean;
  /** New examinations start marked as oncological (head and neck), so the Onkologija tab shows */
  oncologyPatient: boolean;
}

export interface Profile {
  id: string;
  name: string;
  /** Built in: cannot be edited, only copied */
  preset?: true;
  /** One line under the name (presets) */
  note?: string;
  /** All tabs in their order; tabs unknown to the profile keep their usual place */
  order: TabId[];
  /** Every component once, tab by tab; only the order inside a tab has a meaning */
  compOrder: CompId[];
  hidden: CompId[];
  options: ProfileOptions;
  identity: ProfileIdentity;
  /** Has a password; only the standalone app can use it */
  lock?: ProfileLock;
  /** The study whose coordinator can open this profile's locked files as well */
  study?: StudyKey;
}

export const emptyIdentity = (): ProfileIdentity => ({ firstName: "", lastName: "", position: "", institution: "" });
const NO_OPTIONS: ProfileOptions = { simplifiedCaries: false, oncologyPatient: false };
const TAB_IDS = TABS.map((t) => t.id);

// ── Presets ───────────────────────────────────────────────────────

/** A preset is written as what it shows, by tab; "*" is the whole tab. */
type Shown = Partial<Record<TabId, "*" | CompId[]>>;

function preset(id: string, name: string, note: string, shown: Shown | "*", options: Partial<ProfileOptions> = {}): Profile {
  const on = (tab: TabId, c: CompId) => shown === "*" || shown[tab] === "*" || (Array.isArray(shown[tab]) && (shown[tab] as CompId[]).includes(c));
  return {
    id, name, note, preset: true,
    order: [...TAB_IDS],
    compOrder: cleanCompOrder(null),
    hidden: COMPONENTS.filter((c) => !on(c.tab, c.id)).map((c) => c.id),
    options: { ...NO_OPTIONS, ...options },
    identity: emptyIdentity(),
  };
}

const HEALTH: CompId[] = ["smoking", "diabetes", "systemic", "systemicExtra", "allergies", "safety", "medication"];

export const DEFAULT_PROFILE_ID = "preset-all";
export const PRESETS: Profile[] = [
  preset(DEFAULT_PROFILE_ID, "COMFORTage raziskava", "Vsi zavihki in vsi deli.", "*"),
  preset("preset-general", "Splošni pregled", "Anamneza, sluznica, plak, karies (poenostavljeno), parodont, načrt.", {
    anamnesis: HEALTH,
    "dental-history": ["complaint", "pain", "treatmentHistory", "trauma", "hygiene", "diet", "parafunctions", "childHabits"],
    extraoral: ["face", "nodesGlands", "tmjJoint", "chewMuscles", "trismus"],
    mucosa: ["softTissue", "gingiva", "dryMouth", "xerostomiaInventory"],
    "plaque-bleeding": ["vpi", "gbi"],
    icdas: ["icdas", "dmft", "cariesRisk"],
    preservation: ["toothFindings", "patientFindings"],
    probing: "*",
    prostho: ["prosthetics", "dentures"],
    occlusion: ["occSagittal", "occOverjet", "occMidline"],
    radiographs: "*", "treatment-plan": "*", notes: "*",
  }, { simplifiedCaries: true }),
  preset("preset-perio", "Parodontologija", "Plak in krvavitev, parodontalni status in diagnoza, RTG, FDI.", {
    anamnesis: ["bodyMeasures", ...HEALTH],
    "dental-history": ["complaint", "pain", "treatmentHistory", "trauma", "hygiene", "parafunctions", "childHabits", "familyHistory"],
    mucosa: ["softTissue", "gingiva"],
    "plaque-bleeding": "*",
    icdas: ["icdas", "dmft"],
    preservation: ["toothFindings", "patientFindings"],
    probing: "*", "perio-dx": "*",
    prostho: ["prosthetics", "dentures"],
    occlusion: ["occSagittal", "occOverjet", "occMidline"],
    radiographs: "*", questionnaires: ["fdi"], "treatment-plan": "*", notes: "*",
  }, { simplifiedCaries: true }),
  preset("preset-restorative", "Zobne bolezni in endodontija", "Bolečina, zalivke, ICDAS, tveganje za karies, obraba, endodontija, RTG.", {
    anamnesis: HEALTH,
    "dental-history": ["complaint", "pain", "treatmentHistory", "trauma", "hygiene", "diet", "parafunctions", "childHabits"],
    mucosa: ["softTissue", "dryMouth", "xerostomiaInventory"],
    "plaque-bleeding": ["vpi", "gbi"],
    fillings: "*", icdas: "*", preservation: "*", endo: "*",
    radiographs: "*", "treatment-plan": "*", notes: "*",
  }),
  preset("preset-prostho", "Protetika", "Sklep in mišice, greben, proteze, okluzija, parodontalni status, OHIP.", {
    anamnesis: HEALTH,
    "dental-history": ["complaint", "pain", "treatmentHistory", "trauma", "hygiene", "parafunctions", "childHabits"],
    extraoral: ["face", "nodesGlands", "tmjJoint", "chewMuscles", "trismus"],
    mucosa: "*",
    icdas: ["icdas", "dmft"],
    preservation: ["toothFindings", "patientFindings"],
    probing: ["probing", "furcation"],
    prostho: "*",
    occlusion: ["occSagittal", "occOverjet", "occMidline", "occlusionTeeth"],
    radiographs: "*", questionnaires: ["ohip"], "treatment-plan": "*", notes: "*",
  }, { simplifiedCaries: true }),
  preset("preset-ortho", "Ortodontija", "Razvoj in razvade, obraz, okluzija, telerentgen, fotografije, 3D.", {
    anamnesis: ["bodyMeasures", "systemic", "systemicExtra", "congenital", "allergies", "safety", "medication"],
    "dental-history": ["complaint", "treatmentHistory", "trauma", "hygiene", "parafunctions", "childHabits", "familyHistory", "development"],
    extraoral: ["face", "tmjJoint", "chewMuscles", "trismus", "orofacial"],
    mucosa: ["oralStructures", "gingiva"],
    icdas: ["icdas", "dmft"],
    preservation: ["toothFindings", "patientFindings"],
    occlusion: ["occSagittal", "occOverjet", "occMidline", "occCrowding", "archForm", "occlusionTeeth", "dentalAge", "orthoDiagnosis"],
    radiographs: "*", ceph: "*", photos: "*", scans3d: "*", "treatment-plan": ["planGeneral"], notes: "*",
  }, { simplifiedCaries: true }),
  preset("preset-cleft", "Shize in kraniosinostoze", "Prirojene nepravilnosti, govor, okluzija s Huddart–Bodenham, telerentgen, fotografije, 3D, CHASQ, RS-14.", {
    anamnesis: ["bodyMeasures", "systemic", "systemicExtra", "congenital", "allergies", "safety", "medication"],
    "dental-history": ["complaint", "treatmentHistory", "trauma", "hygiene", "parafunctions", "childHabits", "familyHistory", "development"],
    extraoral: ["face", "tmjJoint", "chewMuscles", "trismus", "orofacial"],
    mucosa: ["softTissue", "oralStructures"],
    icdas: ["icdas", "dmft"],
    preservation: ["toothFindings", "patientFindings"],
    occlusion: "*",
    radiographs: "*", ceph: "*", photos: "*", scans3d: "*", questionnaires: ["chasq", "rs14"], "treatment-plan": ["planGeneral"], notes: "*",
  }, { simplifiedCaries: true }),
  preset("preset-oncology", "Onkologija (glava in vrat)", "Novi pregledi so že označeni kot onkološki: zdravljenje, sluznica, kserostomija, trizmus, karies, RTG.", {
    anamnesis: HEALTH,
    "dental-history": ["complaint", "pain", "treatmentHistory", "trauma", "hygiene"],
    extraoral: ["face", "nodesGlands", "tmjJoint", "chewMuscles", "trismus"],
    mucosa: "*",
    "plaque-bleeding": ["vpi", "gbi"],
    icdas: "*",
    preservation: ["toothFindings", "patientFindings"],
    endo: "*",
    probing: ["probing", "furcation", "perioSummary"],
    prostho: ["prosthetics", "dentures"],
    oncology: "*", radiographs: "*", "treatment-plan": "*", notes: "*",
  }, { oncologyPatient: true }),
];

// ── Cleaning ──────────────────────────────────────────────────────

const text = (v: unknown, max = 120): string => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Every tab once: the stored order, with tabs it does not know put after the one they follow in the app. The first two and the last stay where they are. */
export function cleanOrder(v: unknown): TabId[] {
  const out = (Array.isArray(v) ? v : []).filter((x, i, a): x is TabId => TAB_IDS.includes(x as TabId) && a.indexOf(x) === i && !REQUIRED_TABS.includes(x as TabId));
  TAB_IDS.forEach((id, i) => {
    if (REQUIRED_TABS.includes(id) || out.includes(id)) return;
    const before = out.indexOf(TAB_IDS[i - 1]);
    out.splice(before + 1, 0, id);
  });
  return ["landing", "patient", ...out, "save-report"];
}

/**
 * Every component once, tab by tab: the stored order inside each tab, with the
 * components it does not know put after the one they follow in the app.
 */
export function cleanCompOrder(v: unknown): CompId[] {
  const got = currentComps(Array.isArray(v) ? v : []).filter((x, i, a) => a.indexOf(x) === i);
  const out: CompId[] = [];
  for (const tab of TAB_IDS) {
    const own = componentsOfTab(tab).map((c) => c.id);
    const list = got.filter((x): x is CompId => own.includes(x as CompId));
    own.forEach((id, i) => {
      if (!list.includes(id)) list.splice(i ? list.indexOf(own[i - 1]) + 1 : 0, 0, id);
    });
    out.push(...list);
  }
  return out;
}

export function normalizeProfile(v: unknown): Profile | null {
  const x = obj(v);
  const name = text(x.name, 60).trim();
  const id = text(x.id, 60);
  if (!name || !id) return null;
  const o = obj(x.options);
  const who = obj(x.identity);
  let lock: ProfileLock | undefined;
  try {
    lock = normalizeLock(x.lock);
  } catch {
    return null; // a damaged lock must not turn into a profile without a password
  }
  const study = normalizeStudyKey(x.study);
  return {
    id, name,
    order: cleanOrder(x.order),
    compOrder: cleanCompOrder(x.compOrder),
    hidden: cleanHidden(x.hidden),
    options: { simplifiedCaries: o.simplifiedCaries === true, oncologyPatient: o.oncologyPatient === true },
    identity: { firstName: text(who.firstName), lastName: text(who.lastName), position: text(who.position), institution: text(who.institution) },
    ...(lock ? { lock } : {}),
    ...(study ? { study } : {}),
  };
}

export function cleanHidden(v: unknown): CompId[] {
  const got = new Set(currentComps(Array.isArray(v) ? v : []));
  return COMPONENTS.filter((c) => got.has(c.id)).map((c) => c.id);
}

const newId = (): string => `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** An editable copy of a profile, without its password. */
export function copyProfile(p: Profile, name = `${p.name} (kopija)`): Profile {
  return normalizeProfile({ ...JSON.parse(JSON.stringify(p)), id: newId(), name, lock: undefined }) as Profile;
}

// ── What a profile shows ──────────────────────────────────────────

/** A tab is shown while any of its components is; the required ones always. */
export function tabShown(p: Pick<Profile, "hidden">, tab: TabId): boolean {
  return REQUIRED_TABS.includes(tab) || componentsOfTab(tab).some((c) => !p.hidden.includes(c.id));
}

/** Move a tab by one shown place; the required tabs stay. */
export function moveTab(order: TabId[], tab: TabId, dir: -1 | 1): TabId[] {
  const i = order.indexOf(tab);
  const j = i + dir;
  if (REQUIRED_TABS.includes(tab) || i < 0 || REQUIRED_TABS.includes(order[j])) return order;
  const out = [...order];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** The components of a tab in the profile's order. */
export function compsInOrder(p: Pick<Profile, "compOrder">, tab: TabId): ComponentDef[] {
  const at = (c: ComponentDef) => p.compOrder.indexOf(c.id);
  return componentsOfTab(tab).sort((a, b) => at(a) - at(b));
}

/** Move a component by one place inside its tab. */
export function moveComp(compOrder: CompId[], comp: CompId, dir: -1 | 1): CompId[] {
  const order = cleanCompOrder(compOrder);
  const i = order.indexOf(comp);
  const j = i + dir;
  const tabOf = (id: CompId | undefined) => COMPONENTS.find((c) => c.id === id)?.tab;
  if (i < 0 || !order[j] || tabOf(order[j]) !== tabOf(comp)) return order;
  [order[i], order[j]] = [order[j], order[i]];
  return order;
}

/** Blocking problems (the profile cannot be saved) and warnings for the editor. */
export function profileProblems(p: Profile, others: Profile[] = []): { blocking: string[]; warnings: string[] } {
  const { blocking, warnings } = checkHidden(p.hidden);
  if (!p.name.trim()) blocking.unshift("Vpišite ime profila.");
  else if (others.some((x) => x.id !== p.id && x.name.trim().toLowerCase() === p.name.trim().toLowerCase())) blocking.unshift("Profil s tem imenom že obstaja.");
  if (p.options.oncologyPatient && !tabShown(p, "oncology")) warnings.push("Novi pregledi bodo označeni kot onkološki, zavihek Onkologija pa je skrit.");
  return { blocking, warnings };
}

// ── The file ──────────────────────────────────────────────────────

const FILE_FORMAT = "dentalexam-profile";

/** The profile as a file to share: never its password, the examiner's data only when asked for. */
export function profileToFile(p: Profile, withIdentity: boolean): string {
  const { name, order, compOrder, hidden, options, study } = p;
  return JSON.stringify({ format: FILE_FORMAT, version: 1, name, order, compOrder, hidden, options, ...(study ? { study } : {}), ...(withIdentity ? { identity: p.identity } : {}) }, null, 2);
}

/** A profile from a file, as a new one with a free name; throws with a reason. */
export function profileFromFile(content: string, existing: Profile[]): Profile {
  let x: Record<string, unknown>;
  try {
    x = obj(JSON.parse(content));
  } catch {
    throw new Error("Datoteka ni veljaven profil.");
  }
  if (x.format !== FILE_FORMAT) throw new Error("Datoteka ni profil te aplikacije.");
  if (typeof x.version === "number" && x.version > 1) throw new Error("Profil je ustvarila novejša različica aplikacije. Posodobite aplikacijo.");
  const p = normalizeProfile({ ...x, id: newId(), lock: undefined });
  if (!p) throw new Error("Profil v datoteki nima imena.");
  const taken = new Set(existing.map((e) => e.name.trim().toLowerCase()));
  const base = p.name;
  for (let i = 2; taken.has(p.name.trim().toLowerCase()); i++) p.name = `${base} (${i})`;
  return p;
}

// ── Examinations ──────────────────────────────────────────────────

/** What an examination keeps about the profiles it was edited with. */
export interface ProfileStamp {
  ids: string[];
  names: string[];
  /** Hidden in every one of those profiles: not assessed, unless it holds data */
  hidden: CompId[];
}

export const profileStamp = (p: Profile): ProfileStamp => ({ ids: [p.id], names: [p.name], hidden: [...p.hidden] });

export function normalizeStamp(v: unknown): ProfileStamp | undefined {
  const x = obj(v);
  const list = (a: unknown) => (Array.isArray(a) ? a.filter((y): y is string => typeof y === "string" && !!y) : []);
  const names = list(x.names);
  return names.length ? { ids: list(x.ids), names, hidden: cleanHidden(x.hidden) } : undefined;
}

/** A new examination under a profile: the examiner, the starting options and the stamp. */
export function startWithProfile(s: ExaminationSession, p: Profile): void {
  s.profile = profileStamp(p);
  Object.assign(s.examiner, p.identity);
  if (p.options.simplifiedCaries && s.caries) s.caries.mode = "simple";
  if (p.options.oncologyPatient && s.oncology) s.oncology.flagged = true;
}

/**
 * An examination edited under a profile. Only what is hidden in all its
 * profiles stays "not assessed". One saved before profiles has no stamp and
 * gets none: nothing is known about what was shown.
 */
export function stampEdit(s: ExaminationSession, p: Profile): void {
  const st = s.profile;
  if (!st) return;
  if (!st.ids.includes(p.id)) {
    st.ids.push(p.id);
    if (!st.names.includes(p.name)) st.names.push(p.name);
  }
  if (st.hidden.some((c) => !p.hidden.includes(c))) st.hidden = st.hidden.filter((c) => p.hidden.includes(c));
}

/** Workbook columns. */
export const PROFILE_COLUMNS = ["profile", "profile_ids", "profile_hidden"];
export function profileRow(st: ProfileStamp | undefined): string[] {
  return st ? [st.names.join(" + "), st.ids.join("+"), st.hidden.join("+")] : ["", "", ""];
}
export function stampFromRow(str: (name: string) => string): ProfileStamp | undefined {
  const split = (t: string, sep: string) => t.split(sep).map((x) => x.trim()).filter(Boolean);
  return normalizeStamp({ names: split(str("profile"), " + "), ids: split(str("profile_ids"), "+"), hidden: split(str("profile_hidden"), "+") });
}
