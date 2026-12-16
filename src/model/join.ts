/**
 * Joining examinations of one person into one more complete examination
 * (Jakob, 2026-12-16): several specialists each did their own limited one.
 *
 * The originals are never changed; the result is a new examination that
 * records what came from where (join-record.ts).
 *
 * By unit (data-units.ts):
 *  - recorded in one examination only: taken from it;
 *  - recorded in several and "fields": the answers complete each other. Ticks
 *    and lists are added together, free texts are written one after the other;
 *    two different answers to the same question are a conflict;
 *  - recorded in several and "whole" (charts, measurements, questionnaires,
 *    scans): never mixed, so anything but equal is a conflict.
 * For a conflict the user says whose record counts; where that one has no
 * answer, the others still fill in. Nothing is decided silently, with these
 * exceptions, each of them reported in `notes`: the age (it follows the date),
 * the FDI answers that the app computes, and a second photo for the same place
 * (it goes among the extra ones).
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession, FdiToothNumber, RadiographData, RadiographFigure, ToothLossCause, ToothLossCauseData } from "./types";
import { SessionState, createBlankSession, normalizeSession } from "./session";
import { DATA_UNITS, DataUnit, PARENTS_UNIT, PATIENT_UNIT, TEETH_UNIT, expandPath, getAt, isEntered, sameValue, setAt, unitHasData, unitLeaves } from "./data-units";
import { JoinSource } from "./join-record";
import { applyAnamnesisToFdi, normalizeAnamnesis } from "./anamnesis";
import { SETTLEMENT_LABELS, SEX_LABELS, effectiveAge, fdiAgeBand, normalizeDemographics } from "./demographics";
import { normalizeScans3D, stageForDentition } from "./scans3d";
import { applyCongenital } from "./congenital-links";
import { makeDefaultCongenital } from "./congenital";
import { normalizeRadiographs } from "./radiographs";
import { RADIOGRAPH_JAW_TEETH } from "./constants";
import { PHOTO_SLOTS, PhotosData, cleanLabel, photoTitle } from "./photos";
import { isImplantCode } from "./tooth-status";
import { TOOTH_LOSS_CAUSE_LABELS, setLossCause } from "./tooth-loss";
import { DENTITION_LABELS } from "./dentition";
import { PARENT_RELATION_LABELS } from "./parents";
import { examText } from "./exam";
import { CompId } from "./components";

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

// ── Preparing ─────────────────────────────────────────────────────

/** A copy in the current shape, with every record present. */
export function prepareForJoin(s: ExaminationSession): ExaminationSession {
  const x = clone(s);
  normalizeSession(x);
  const blank = createBlankSession();
  for (const k of Object.keys(blank) as (keyof ExaminationSession)[]) if (x[k] === undefined || x[k] === null) (x as unknown as Record<string, unknown>)[k] = blank[k];
  x.demographics = normalizeDemographics(SessionState.over(x).getDemographics());
  x.anamnesis = normalizeAnamnesis(x.anamnesis);
  x.scans3d = normalizeScans3D(x.scans3d);
  x.radiographs = normalizeRadiographs(x.radiographs);
  return x;
}

/**
 * Two parents may have been entered in the other order. When the first parents
 * are different people, the second examination's parents change places.
 */
function alignParents(sessions: ExaminationSession[]): void {
  const fold = (t: string) => t.trim().toLowerCase();
  const differ = (a: ExaminationSession, ka: "parent1" | "parent2", b: ExaminationSession, kb: "parent1" | "parent2") => {
    const p = a.parents![ka], q = b.parents![kb];
    return (!!p.relation && !!q.relation && p.relation !== q.relation) || (["name", "code", "birthDate"] as const).some((f) => !!p[f].trim() && !!q[f].trim() && fold(p[f]) !== fold(q[f]));
  };
  for (const s of sessions.slice(1)) {
    const a = sessions[0];
    const straight = differ(a, "parent1", s, "parent1") || differ(a, "parent2", s, "parent2");
    const crossed = differ(a, "parent1", s, "parent2") || differ(a, "parent2", s, "parent1");
    if (!straight || crossed) continue;
    for (const rec of [s.parents, s.chasq, s.rs14] as unknown as Record<string, unknown>[]) [rec.parent1, rec.parent2] = [rec.parent2, rec.parent1];
  }
}

// ── Is it the same person? ────────────────────────────────────────

export interface PersonCheck {
  /** different: something that identifies the person disagrees; unknown: nothing in common to compare; same: at least one thing agrees */
  verdict: "same" | "unknown" | "different";
  reasons: string[];
  /** Days between the first and the last examination; null without dates */
  days: number | null;
}

const foldName = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function checkPerson(sessions: ExaminationSession[]): PersonCheck {
  const reasons: string[] = [];
  let unknown = false;
  const facts = sessions.map((s) => ({
    code: foldName(s.patient.code || ""),
    // Both orders of name and surname read the same
    name: s.patient.firstName && s.patient.lastName ? [foldName(s.patient.firstName), foldName(s.patient.lastName)].sort().join(" ") : "",
    birth: s.demographics?.birthDate || "",
    sex: s.demographics?.sex || "",
  }));
  const add = (t: string) => { if (!reasons.includes(t)) reasons.push(t); };
  // Every examination has to be tied to another one by something that identifies the person
  const group = facts.map((_, i) => i);
  for (let i = 0; i < facts.length; i++)
    for (let j = i + 1; j < facts.length; j++) {
      const a = facts[i], b = facts[j];
      if (a.code && b.code && a.code !== b.code) add("različna koda");
      if (a.name && b.name && a.name !== b.name) add("različno ime in priimek");
      if (a.birth && b.birth && a.birth !== b.birth) add("različen datum rojstva");
      if (a.sex && b.sex && a.sex !== b.sex) add("različen spol");
      if ((a.code && a.code === b.code) || (a.name && a.name === b.name)) {
        const from = group[j], to = group[i];
        group.forEach((g, k) => { if (g === from) group[k] = to; });
      }
    }
  if (new Set(group).size > 1) unknown = true;
  const times = sessions.map((s) => Date.parse(s.patient.date)).filter((t) => !Number.isNaN(t));
  return {
    verdict: reasons.length ? "different" : unknown ? "unknown" : "same",
    reasons,
    days: times.length > 1 ? Math.round((Math.max(...times) - Math.min(...times)) / 86400000) : null,
  };
}

// ── Planning ──────────────────────────────────────────────────────

/** one: only one has it; same: equal everywhere; merged: they complete each other; conflict: the user decides. */
export type JoinState = "one" | "same" | "merged" | "conflict";

export interface UnitJoin {
  unit: DataUnit;
  state: JoinState;
  /** Examinations with data in the unit */
  from: number[];
  /** Fields or teeth that disagree */
  differs: string[];
}

export interface JoinPlan {
  /** Prepared copies, in the order given */
  sessions: ExaminationSession[];
  blank: ExaminationSession;
  person: PersonCheck;
  /** Units with data, in the order of the app */
  units: UnitJoin[];
}

/** Strings that are a value, not a text to be written one after the other. */
const NOT_TEXT = /^(patient|demographics|parents|ceph|scans3d)\.|(Date|Start|End|\.icd10|\.lahshal|healthRating|appearanceRating|\.country)$/;
/** Several choices kept in one string, "a+b". */
const PLUS_LIST = /^oncology\.values\.(reminAgents|ornSites|referrals)$/;
/** Follows from the date of the examination or from other tabs: never a conflict. */
const FOLLOWS = /^(demographics\.ageYears|caries\.mode|fdiQuestionnaire\.(?!country))/;

type Merge = { value: unknown; conflict: boolean };

/** One field from several examinations; `vals` are the entered values, the one that counts first. */
function mergeField(path: string, blank: unknown, vals: unknown[]): Merge {
  const first = vals[0];
  if (vals.every((v) => sameValue(v, first))) return { value: first, conflict: false };
  if (vals.every((v) => typeof v === "string")) {
    const texts = vals as string[];
    if (PLUS_LIST.test(path)) return { value: Array.from(new Set(texts.flatMap((t) => t.split("+")))).filter(Boolean).join("+"), conflict: false };
    if ((blank === "" || /\.note$/.test(path)) && !NOT_TEXT.test(path)) {
      // A text contained in another adds nothing
      const kept = texts.filter((t, i) => !texts.some((u, j) => j !== i && u.trim().toLowerCase().includes(t.trim().toLowerCase()) && (u.length > t.length || j < i)));
      return { value: kept.map((t) => t.trim()).join(/^notes\./.test(path) || kept.some((t) => t.includes("\n")) ? "\n\n" : "; "), conflict: false };
    }
  }
  // A list that grows is added together; one of fixed length is a set of answers
  if (vals.every(Array.isArray) && !(Array.isArray(blank) && blank.length)) {
    const out: unknown[] = [];
    for (const v of (vals as unknown[][]).flat()) if (!out.some((o) => sameValue(o, v))) out.push(v);
    return { value: out, conflict: false };
  }
  return { value: first, conflict: true };
}

interface FieldResult {
  path: string;
  value: unknown;
  conflict: boolean;
}

/** Merge the fields of a unit; `order` lists the examinations, the one that counts first. */
function mergeUnit(u: DataUnit, sessions: ExaminationSession[], blank: ExaminationSession, order: number[]): FieldResult[] {
  const leaves = unitLeaves(u, sessions);
  const under = (p: string, root: string) => p === root || p.startsWith(`${root}.`);
  const groups = (u.atomic || []).map((roots) => leaves.filter((l) => roots.some((r) => under(l, r))));
  const grouped = new Set(groups.flat());
  const out: FieldResult[] = [];
  for (const paths of groups) {
    const having = order.filter((i) => paths.some((p) => isEntered(getAt(sessions[i], p), getAt(blank, p))));
    if (!having.length) continue;
    const conflict = having.slice(1).some((i) => paths.some((p) => !sameValue(getAt(sessions[i], p), getAt(sessions[having[0]], p))));
    for (const p of paths) out.push({ path: p, value: getAt(sessions[having[0]], p), conflict });
  }
  for (const p of leaves) {
    if (grouped.has(p)) continue;
    const b = getAt(blank, p);
    const vals = order.map((i) => getAt(sessions[i], p)).filter((v) => isEntered(v, b));
    if (!vals.length) continue;
    const m = mergeField(p, b, vals);
    out.push({ path: p, value: m.value, conflict: m.conflict && !FOLLOWS.test(p) });
  }
  return out;
}

function sameWhole(u: DataUnit, sessions: ExaminationSession[], blank: ExaminationSession): boolean {
  const paths = unitLeaves(u, sessions);
  // Report pictures and the like differ from device to device
  const val = (s: ExaminationSession, p: string) => { const v = getAt(s, p); return isEntered(v, getAt(blank, p)) ? v : null; };
  return paths.every((p) => /\.(snapshots|report|dataUrl)(\.|$)/.test(p) || sessions.slice(1).every((s) => sameValue(val(s, p), val(sessions[0], p))));
}

// Teeth -------------------------------------------------------------

interface ToothState {
  plaque: boolean;
  bleeding: boolean;
  probing: boolean;
  status: string;
  code: string | null;
}

function toothState(s: ExaminationSession, t: string): ToothState {
  const k = Number(t) as FdiToothNumber;
  const i = s.icdas[k];
  return { plaque: s.plaque[k]?.present !== false, bleeding: s.bleeding[k]?.present !== false, probing: s.probing[k]?.present !== false, status: i?.status || "normal", code: i?.specialCode ?? null };
}
const plainTooth = (x: ToothState) => x.plaque && x.bleeding && x.probing && x.status === "normal";

/** Teeth something was recorded on, and by which kind of chart. */
function recordedTeeth(s: ExaminationSession, blank: ExaminationSession): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const u of DATA_UNITS) {
    if (u === TEETH_UNIT || /^(occlusion|hb|scans|ceph|photos|furcation|rootCaries)/.test(u.id)) continue;
    for (const p of unitLeaves(u, [s])) {
      const t = /\.([1-8][1-8])(\.|$)/.exec(p)?.[1];
      if (t && isEntered(getAt(s, p), getAt(blank, p))) (out.get(t) || out.set(t, new Set()).get(t)!).add(u.id);
    }
  }
  return out;
}

interface ToothJoin {
  tooth: string;
  /** Index of the examination whose state of the tooth counts; null = an ordinary tooth */
  from: number | null;
  conflict: boolean;
}

function joinTeeth(sessions: ExaminationSession[], blank: ExaminationSession, order: number[], recorded: Map<string, Set<string>>[]): ToothJoin[] {
  const out: ToothJoin[] = [];
  for (const t of Object.keys(blank.plaque)) {
    const states = sessions.map((s) => toothState(s, t));
    const marked = order.filter((i) => !plainTooth(states[i]));
    if (!marked.length) continue;
    // An examination that recorded something on the tooth says it is there, unless the mark allows it (a crown; plaque on an implant)
    const there = (i: number, mark: ToothState) =>
      plainTooth(states[i]) && Array.from(recorded[i].get(t) || []).some((u) => (isImplantCode(mark.code) ? !["vpi", "gbi", "icdas", "silnessLoe", "ipmp", "isk", "treatmentPlan"].includes(u) : !mark.probing));
    const against = order.filter((i) => there(i, states[marked[0]]));
    const differs = marked.some((i) => !sameValue(states[i], states[marked[0]])) || against.length > 0;
    const lead = order.find((i) => marked.includes(i) || against.includes(i))!;
    out.push({ tooth: t, from: marked.includes(lead) ? lead : null, conflict: differs });
  }
  return out;
}

const causeOf = (s: ExaminationSession, t: string) => (s.toothLossCause as Record<string, string> | undefined)?.[t];

/** How an examination describes a tooth, for the list of disagreements. */
export function toothStateText(s: ExaminationSession, t: string): string {
  const x = toothState(s, t);
  if (plainTooth(x)) return "prisoten";
  if (x.code && isImplantCode(x.code)) return `vsadek (${x.code})`;
  return `${x.probing || x.plaque ? "posebna koda" : "manjka"}${x.code ? ` (${x.code})` : ""}`;
}

// Pictures ----------------------------------------------------------

const films = (r: RadiographData) => [...r.upper, ...r.lower].filter((f) => !f.skip && (f.image || f.annotation.trim()));

/** Single films are laid side by side in the order of the teeth; a composite picture cannot be. */
function joinRadiographs(rs: RadiographData[]): RadiographData | null {
  const pictures = rs.filter((r) => r.composite || films(r).length);
  const composites = pictures.filter((r) => r.composite);
  if (composites.length > 1 || (composites.length && pictures.length > 1)) return null;
  const opinion = mergeField("radiographs.opinion", "", rs.map((r) => r.opinion).filter((t) => t.trim()));
  const base = clone(composites[0] || pictures[0] || rs[0]);
  base.opinion = typeof opinion.value === "string" ? opinion.value : "";
  if (pictures.length > 1) {
    for (const jaw of ["upper", "lower"] as const) {
      const at = (f: RadiographFigure) => { const i = f.toothFrom === null ? -1 : RADIOGRAPH_JAW_TEETH[jaw].indexOf(f.toothFrom); return i < 0 ? 99 : i; };
      const all: RadiographFigure[] = [];
      for (const f of pictures.flatMap((r) => r[jaw])) if (!f.skip && !all.some((x) => sameValue(x, f))) all.push(clone(f));
      base[jaw] = all.map((f, i) => ({ f, i })).sort((a, b) => at(a.f) - at(b.f) || a.i - b.i).map((x) => x.f);
    }
    base.unlocked = rs.some((r) => r.unlocked);
  }
  return base;
}

/** One photo per place; a second, different one moves to a free extra place. null when there is no room left. */
function joinPhotos(ps: PhotosData[]): { photos: PhotosData; moved: number } | null {
  const out: PhotosData = clone(ps[0]);
  let moved = 0;
  const texts = mergeField("photos.note", "", ps.map((p) => p.note).filter((t) => t.trim()));
  out.note = typeof texts.value === "string" ? texts.value : "";
  out.takenDate = ps.map((p) => p.takenDate).find(Boolean) || "";
  for (const p of ps.slice(1))
    for (const [id, item] of Object.entries(p.items)) {
      const all = Object.values(out.items);
      if (all.some((x) => x.image.sha256 === item.image.sha256)) continue;
      if (!out.items[id]) { out.items[id] = clone(item); continue; }
      const free = PHOTO_SLOTS.find((x) => x.group === "extra" && !out.items[x.id]);
      if (!free) return null;
      out.items[free.id] = { ...clone(item), caption: cleanLabel(photoTitle(id, item)) };
      moved++;
    }
  return { photos: out, moved };
}

// The plan ----------------------------------------------------------

/** Latest examination first: the order in which they fill in, unless the user says otherwise. */
function defaultOrder(sessions: ExaminationSession[]): number[] {
  return sessions.map((_, i) => i).sort((a, b) => (sessions[b].patient.date || "").localeCompare(sessions[a].patient.date || "") || a - b);
}

export function planJoin(input: ExaminationSession[]): JoinPlan {
  const sessions = input.map(prepareForJoin);
  alignParents(sessions);
  const blank = createBlankSession();
  const order = defaultOrder(sessions);
  const recorded = sessions.map((s) => recordedTeeth(s, blank));
  const units: UnitJoin[] = [];
  for (const unit of DATA_UNITS) {
    let from: number[];
    let differs: string[] = [];
    let equal = false;
    if (unit === TEETH_UNIT) {
      const joined = joinTeeth(sessions, blank, order, recorded);
      from = sessions.map((_, i) => i).filter((i) => joined.some((j) => !plainTooth(toothState(sessions[i], j.tooth))) || Object.keys(sessions[i].toothLossCause || {}).length > 0);
      const causes = mergeUnit({ ...unit, paths: ["toothLossCause"] }, sessions, blank, order);
      differs = [...joined.filter((j) => j.conflict).map((j) => j.tooth), ...causes.filter((c) => c.conflict).map((c) => c.path.split(".")[1])].filter((t, i, a) => a.indexOf(t) === i);
      equal = joined.every((j) => sessions.every((s) => sameValue(toothState(s, j.tooth), toothState(sessions[0], j.tooth)))) && sessions.every((s) => sameValue(s.toothLossCause || {}, sessions[0].toothLossCause || {}));
    } else {
      from = sessions.map((_, i) => i).filter((i) => unitHasData(unit, sessions[i], blank));
      const having = from.map((i) => sessions[i]);
      if (from.length > 1) {
        equal = sameWhole(unit, having, blank);
        if (!equal) {
          if (unit.id === "radiographs") differs = joinRadiographs(having.map((s) => s.radiographs)) ? [] : ["radiographs"];
          else if (unit.id === "photos") differs = joinPhotos(having.map((s) => s.photos!)) ? [] : ["photos"];
          else if (unit.mode === "whole") differs = [unit.id];
          else differs = mergeUnit(unit, sessions, blank, order).filter((f) => f.conflict).map((f) => f.path);
        }
      }
    }
    if (!from.length) continue;
    units.push({ unit, from, differs, state: differs.length ? "conflict" : from.length === 1 ? "one" : equal ? "same" : "merged" });
  }
  return { sessions, blank, person: checkPerson(sessions), units };
}

// ── Joining ───────────────────────────────────────────────────────

export interface JoinResult {
  session: ExaminationSession;
  /** Things decided along the way that the user should know */
  notes: string[];
}

export const examinerText = (s: ExaminationSession): string => [s.examiner?.firstName, s.examiner?.lastName].filter(Boolean).join(" ");

/** `choices`: unit id → the examination that counts. Every conflict needs one. */
export function joinSessions(plan: JoinPlan, choices: Record<string, number>): JoinResult {
  const { sessions, blank } = plan;
  const open = plan.units.filter((u) => u.state === "conflict" && choices[u.unit.id] === undefined);
  if (open.length) throw new Error(`Izberite, kateri pregled velja: ${open.map((u) => u.unit.label).join(", ")}.`);
  const base = defaultOrder(sessions);
  const orderFor = (id: string) => (choices[id] === undefined ? base : [choices[id], ...base.filter((i) => i !== choices[id])]);
  const notes: string[] = [];
  const r = createBlankSession();
  const used = sessions.map(() => new Set<string>());

  // Header
  const latest = sessions[base[0]];
  r.patient.date = latest.patient.date || r.patient.date;
  const same = <T>(f: (s: ExaminationSession) => T): T | undefined => (sessions.every((s) => sameValue(f(s), f(sessions[0]))) ? f(sessions[0]) : undefined);
  // Different kinds of examination together make a comprehensive one
  const types = Array.from(new Set(sessions.map((s) => s.patient.examType).filter(Boolean)));
  r.patient.examType = types.length > 1 ? "celostni" : types[0] ?? null;
  r.patient.checkup = same((s) => s.patient.checkup) ?? null;
  const examiner = same((s) => s.examiner);
  if (examiner) r.examiner = clone(examiner);

  for (const { unit, from, state } of plan.units) {
    const order = orderFor(unit.id);
    const having = order.filter((i) => from.includes(i));
    if (unit === TEETH_UNIT) continue;
    if (unit.id === "radiographs" && state === "merged") {
      r.radiographs = joinRadiographs(having.map((i) => sessions[i].radiographs))!;
      having.forEach((i) => used[i].add(unit.id));
    } else if (unit.id === "photos" && from.length > 1) {
      const joined = joinPhotos(having.map((i) => sessions[i].photos!));
      r.photos = joined ? joined.photos : clone(sessions[having[0]].photos);
      if (joined?.moved) notes.push(`Fotografije: ${joined.moved} za že zasedeno mesto je med dodatnimi fotografijami.`);
      if (!joined) notes.push("Fotografije: za vse ni prostora, zato so le iz izbranega pregleda.");
      (joined ? having : having.slice(0, 1)).forEach((i) => used[i].add(unit.id));
    } else if (unit.mode === "whole") {
      const s = sessions[having[0]];
      for (const p of unit.paths.flatMap((x) => expandPath(x, [s]))) setAt(r, p, clone(getAt(s, p)));
      used[having[0]].add(unit.id);
    } else {
      const fields = mergeUnit(unit, sessions, blank, order);
      for (const f of fields) {
        setAt(r, f.path, clone(f.value));
        having.forEach((i) => { const v = getAt(sessions[i], f.path); if (isEntered(v, getAt(blank, f.path)) && (sameValue(v, f.value) || typeof f.value === "string" || Array.isArray(f.value))) used[i].add(unit.id); });
      }
    }
  }

  // A site the chosen examination calls normal keeps no change from another one
  const mucosaLead = choices.softTissue;
  if (mucosaLead !== undefined && r.mucosa) {
    const sites = sessions[mucosaLead].mucosa!.sites as Record<string, string | null>;
    r.mucosa.changes = r.mucosa.changes.filter((c) => sites[c.site] !== "normal");
  }
  // Full chart wherever one was filled in
  if (r.caries) {
    const full = sessions.some((s) => s.caries?.mode !== "simple" && unitHasData(DATA_UNITS.find((u) => u.id === "icdas")!, s, blank));
    r.caries.mode = !full && sessions.some((s) => s.caries?.mode === "simple") ? "simple" : "full";
  }

  // The age belongs to the examination's date
  const demo = r.demographics;
  if (!demo.birthDate) demo.ageYears = base.map((i) => sessions[i].demographics.ageYears).find((a) => a !== null) ?? null;

  applyTeeth(r, plan, orderFor("teeth"), used);
  finish(r, sessions, notes);

  const sources: JoinSource[] = sessions.map((s, i) => ({
    sessionId: s.sessionId, date: s.patient.date || "", exam: examText(s.patient),
    examiner: examinerText(s) || (s.joined ? s.joined.sources.map((x) => x.examiner).filter(Boolean).join(", ") : ""),
    profile: s.profile?.names.join(" + ") || "", units: Array.from(used[i]),
  }));
  r.joined = { at: new Date().toISOString(), sources };
  stampJoined(r, sessions, plan);
  return { session: r, notes };
}

/** Presence, special codes and causes, then everything a missing tooth or an implant cannot carry goes. */
function applyTeeth(r: ExaminationSession, plan: JoinPlan, order: number[], used: Set<string>[]): void {
  const { sessions, blank } = plan;
  const recorded = sessions.map((s) => recordedTeeth(s, blank));
  const st = SessionState.over(r);
  const marks = joinTeeth(sessions, blank, order, recorded);
  for (const f of mergeUnit({ ...TEETH_UNIT, paths: ["toothLossCause"] }, sessions, blank, order)) setAt(r, f.path, f.value);
  const causes = { ...(r.toothLossCause || {}) } as ToothLossCauseData;
  for (const m of marks) {
    if (m.from === null) continue;
    const t = Number(m.tooth) as FdiToothNumber;
    const x = toothState(sessions[m.from], m.tooth);
    used[m.from].add("teeth");
    if (x.code && isImplantCode(x.code)) {
      st.setToothImplant(t, x.code as Parameters<SessionState["setToothImplant"]>[1]);
    } else if (!x.probing && !x.plaque) {
      st.setToothPresence(t, false);
      if (x.code) r.icdas[t].specialCode = x.code as ExaminationSession["icdas"][FdiToothNumber]["specialCode"];
    } else {
      // A crown, a retained root, a tooth that could not be examined: marked, but there
      r.icdas[t].status = x.status as ExaminationSession["icdas"][FdiToothNumber]["status"];
      r.icdas[t].specialCode = x.code as ExaminationSession["icdas"][FdiToothNumber]["specialCode"];
      r.plaque[t].present = x.plaque;
      r.bleeding[t].present = x.bleeding;
      r.probing[t].present = x.probing;
    }
  }
  for (const t of Object.keys(r.plaque)) {
    const k = Number(t) as FdiToothNumber;
    if (causes[k]) {
      r.toothLossCause = { ...(r.toothLossCause || {}) };
      setLossCause(r, k, causes[k]!);
      order.forEach((i) => { if (causeOf(sessions[i], t) === causes[k]) used[i].add("teeth"); });
    }
    // A chart taken over from an examination where this tooth was missing has no numbers for it
    if (!r.probing[k].present) continue;
    const furcation = r.furcationInvolvement?.[k] as (number | null)[] | undefined;
    if (furcation) furcation.forEach((v, i) => { if (v === null) furcation[i] = 0; });
    const roots = r.icdasRootCaries?.[k] as unknown as Record<string, number | null> | undefined;
    if (roots) for (const site of Object.keys(roots)) if (roots[site] === null) roots[site] = 0;
  }
}

/** Everything that follows from other answers is brought in line with the joined ones. */
function finish(r: ExaminationSession, sessions: ExaminationSession[], notes: string[]): void {
  normalizeSession(r);
  r.anamnesis = normalizeAnamnesis(r.anamnesis);
  r.demographics = normalizeDemographics(r.demographics);
  // FDI: answers the app computes are computed again where the examinations disagree
  const fdi = r.fdiQuestionnaire as unknown as Record<string, unknown>;
  const reset = Object.keys(fdi).filter((k) => k !== "country" && new Set(sessions.map((s) => (s.fdiQuestionnaire as unknown as Record<string, unknown>)?.[k] ?? null).filter((v) => v !== null)).size > 1);
  reset.forEach((k) => { fdi[k] = null; });
  applyAnamnesisToFdi(r.anamnesis, r.fdiQuestionnaire);
  const age = effectiveAge(r.demographics);
  if (r.demographics.sex) r.fdiQuestionnaire.gender = r.demographics.sex;
  if (age !== null) r.fdiQuestionnaire.age = fdiAgeBand(age);
  if (reset.length) notes.push("Vprašalnik FDI: odgovori, ki se med pregledi razlikujejo, se izračunajo znova iz združenih podatkov.");
  // 3D: the list of points follows the dentition and the cleft
  r.scans3d = normalizeScans3D(r.scans3d);
  r.scans3d.intraoral.stage = stageForDentition(r.demographics.dentition);
  applyCongenital(r, makeDefaultCongenital());
  r.scans3d = normalizeScans3D(r.scans3d);
}

/** "Not assessed" only where every examination says so and nothing was recorded. */
function stampJoined(r: ExaminationSession, sessions: ExaminationSession[], plan: JoinPlan): void {
  if (sessions.some((s) => !s.profile)) return;
  const all = (f: (s: ExaminationSession) => string[]) => Array.from(new Set(sessions.flatMap(f)));
  const withData = new Set<CompId>(plan.units.flatMap((u) => u.unit.comps));
  r.profile = {
    ids: all((s) => s.profile!.ids), names: all((s) => s.profile!.names),
    hidden: sessions[0].profile!.hidden.filter((c) => !withData.has(c) && sessions.every((s) => s.profile!.hidden.includes(c))),
  };
}

// ── Texts for the choice ──────────────────────────────────────────

const PATIENT_LABELS: Record<string, string> = {
  "patient.firstName": "Ime", "patient.lastName": "Priimek", "patient.code": "Koda",
  "demographics.sex": "Spol", "demographics.birthDate": "Datum rojstva", "demographics.ageYears": "Starost", "demographics.residence": "Kraj bivanja",
  "demographics.municipality": "Občina", "demographics.settlement": "Okolje bivanja", "demographics.region": "Regija", "demographics.dentition": "Zobovje",
  "demographics.sursType": "Tip naselja", "demographics.degurba": "Stopnja urbanizacije", "demographics.settlementCode": "Šifra naselja", "demographics.settlementDataYear": "Leto podatkov o naselju",
};
const VALUE_LABELS: Record<string, string> = { ...SEX_LABELS, ...SETTLEMENT_LABELS, ...DENTITION_LABELS, ...PARENT_RELATION_LABELS };
const PARENT_LABELS: Record<string, string> = { relation: "razmerje", name: "ime", surname: "priimek", code: "šifra", birthDate: "datum rojstva" };

/**
 * A conflict in words, one line per disagreement, for the units the report
 * does not print (the patient, the parents, the teeth); null for the others,
 * which are shown as in the report.
 */
export function conflictLines(plan: JoinPlan, u: UnitJoin): { label: string; values: string[] }[] | null {
  const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : VALUE_LABELS[String(v)] || String(v));
  if (u.unit === TEETH_UNIT)
    return u.differs.map((t) => ({ label: `Zob ${t}`, values: plan.sessions.map((s) => toothStateText(s, t) + (causeOf(s, t) ? `, vzrok izgube: ${TOOTH_LOSS_CAUSE_LABELS[causeOf(s, t) as ToothLossCause] || causeOf(s, t)}` : "")) }));
  if (u.unit === PATIENT_UNIT || u.unit === PARENTS_UNIT)
    return u.differs.map((p) => {
      const parent = /^parents\.parent([12])\.(\w+)$/.exec(p);
      return { label: parent ? `Starš ${parent[1]}, ${PARENT_LABELS[parent[2]] || parent[2]}` : PATIENT_LABELS[p] || p, values: plan.sessions.map((s) => show(getAt(s, p))) };
    });
  return null;
}
