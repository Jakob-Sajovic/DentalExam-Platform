/**
 * Which part of an examination record belongs to which component: the map
 * behind "this part holds data" (profiles) and behind joining several
 * examinations of one person (join.ts).
 *
 * Every path of the record is in exactly one unit, or in OUTSIDE_UNITS. A
 * component without a unit holds no data of its own (DERIVED_COMPS).
 *
 * Path syntax: dotted; `*` stands for every key (usually teeth); `{a,b}` for
 * the listed keys. A path names the whole subtree under it.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession } from "./types";
import type { CompId } from "./components";
import { ONC_FIELDS, OncField } from "./oncology";

/**
 * fields: every field by itself ("not answered" is told apart from an answer);
 * whole: the unit is one assessment and is never mixed from two exams (charts
 * where an unmarked place means "none", measurements, questionnaires, scans).
 */
export type UnitMode = "fields" | "whole";

export interface DataUnit {
  id: string;
  label: string;
  comps: CompId[];
  mode: UnitMode;
  paths: string[];
  /** Groups of paths that are one statement: they are taken together, never mixed */
  atomic?: string[][];
}

const unit = (id: CompId, label: string, mode: UnitMode, paths: string[], extra: Partial<DataUnit> = {}): DataUnit => ({ id, label, comps: [id], mode, paths, ...extra });
const an = (keys: string) => `anamnesis.{${keys}}`;
const dh = (keys: string) => `dentalHistory.{${keys}}`;
const eo = (keys: string) => `extraoral.{${keys}}`;
const oc = (keys: string) => `occlusion.{${keys}}`;
/** The oncology answers of the given blocks of its tab (the field table's `section`). */
const onc = (...sections: OncField["section"][]) => `oncology.values.{${ONC_FIELDS.filter((f) => sections.includes(f.section)).map((f) => f.key).join(",")}}`;
const SITES = "{distoBuccal,buccal,mesioBuccal,distoLingual,lingual,mesioLingual}";
const SURFACES = "{mesial,distal,buccal,lingual}";

/** Tooth presence and special codes, shared by every chart. */
export const TEETH_UNIT: DataUnit = {
  id: "teeth", label: "Zobje (manjkajoči, vsadki, posebne kode, vzrok izgube)", comps: [], mode: "fields",
  paths: ["plaque.*.present", "bleeding.*.present", "probing.*.present", "icdas.*.{status,specialCode}", "toothLossCause"],
};
export const PATIENT_UNIT: DataUnit = {
  id: "patient", label: "Podatki o preiskovancu", comps: [], mode: "fields",
  paths: ["patient.{firstName,lastName,code}", "demographics"],
  // The place and what the settlement list filled in from it
  atomic: [["residence", "settlementCode", "settlementDataYear", "municipality", "region", "sursType", "degurba", "settlement"].map((k) => `demographics.${k}`)],
};
export const PARENTS_UNIT: DataUnit = { id: "parents", label: "Podatki o starših", comps: [], mode: "fields", paths: ["parents"] };

export const DATA_UNITS: DataUnit[] = [
  PATIENT_UNIT,
  TEETH_UNIT,
  // Anamneza
  unit("bodyMeasures", "Telesne mere", "fields", [an("heightCm,heightSource,weightKg,weightSource")],
    { atomic: [["anamnesis.heightCm", "anamnesis.heightSource"], ["anamnesis.weightKg", "anamnesis.weightSource"]] }),
  unit("social", "Socialni podatki", "fields", [an("education,occupationStatus,occupation,maritalStatus")]),
  unit("smoking", "Kajenje", "fields", [an("smoking,cigarettesPerDay,smokingYears,yearsSinceQuit")]),
  unit("diabetes", "Sladkorna bolezen", "fields", [an("diabetes,diabetesType,diabetesControlled,hba1cPct,hba1cDate,glucoseEverMeasured")],
    { atomic: [["anamnesis.hba1cPct", "anamnesis.hba1cDate"]] }),
  // The mark "onkološki bolnik" is given here; it shows the Onkologija tab
  unit("systemic", "Sistemske bolezni", "fields", [an("conditions,pregnant,dueDate,otherDiseases"), "oncology.flagged"]),
  unit("systemicExtra", "Razširjen seznam bolezni", "fields", [an("extraConditions")]),
  unit("congenital", "Prirojene nepravilnosti", "fields", [an("congenital")],
    { atomic: [["anamnesis.congenital.cleftClass", "anamnesis.congenital.cleftSide", "anamnesis.congenital.lahshal"], ["anamnesis.congenital.sutures"]] }),
  unit("allergies", "Alergije", "fields", [an("allergies,allergens,allergyText")]),
  unit("safety", "Varnostna vprašanja", "fields", [an("safety,safetyText")]),
  unit("medication", "Zdravila", "fields", [an("medications,medicationCount,medicationClasses,medicationList,medicationNames,medicationNotes")]),
  // Stomatološka anamneza
  unit("complaint", "Glavna težava in sedanja bolezen", "fields", [dh("chiefComplaint,presentIllness"), an("complaintYears")]),
  unit("pain", "Anamneza bolečine", "fields", [dh("pain")], { atomic: [["dentalHistory.pain.duration", "dentalHistory.pain.durationUnit"]] }),
  unit("treatmentHistory", "Dosedanje zdravljenje", "fields", [dh("previous,orthoAppliance,periodontalText"), an("periodontistBefore")]),
  unit("trauma", "Poškodbe zob, čeljusti ali glave", "fields", [dh("trauma")]),
  unit("hygiene", "Ustna higiena in oskrba", "fields",
    [an("brushingPerDay,fluorideToothpaste,mouthwash,interdentalBrush,floss,dentistVisitsPerYear,dentistOnlyWhenNeeded,cleaningsPerYear,gpVisitsPerYear,handedness")],
    { atomic: [["anamnesis.dentistVisitsPerYear", "anamnesis.dentistOnlyWhenNeeded"]] }),
  unit("diet", "Prehrana", "fields", [dh("mealsPerDay,sugarSnacksPerDay,sweetDrinksPerDay,dietNotes")]),
  unit("parafunctions", "Navade in parafunkcije", "fields", [dh("bruxismNight,bruxismDay,nailBiting,otherHabits"), "findings.flags.bruxism"]),
  unit("childHabits", "Navade v otroštvu", "fields", [dh("childHabits")],
    { atomic: ["breastfeeding", "bottle", "pacifier", "thumbSucking"].map((h) => [`dentalHistory.childHabits.${h}`]) }),
  unit("familyHistory", "Družinska anamneza", "fields", [dh("family,sistersCount,brothersCount,childrenInFamily,familyNotes")]),
  unit("development", "Razvoj in otroške bolezni", "fields",
    [dh("firstPrimaryToothMonths,firstPermanentIncisorYears,coldsPreschool,coldsLastYear,adenoidectomy,tonsillectomy,childDiseases,childDiseasesUnknown,childDiseasesOther,schoolHobbies")]),
  // Ekstraoralni pregled
  unit("vitalSigns", "Vitalni znaki", "fields", [eo("systolic,diastolic,pulse,temperatureC")], { atomic: [["extraoral.systolic", "extraoral.diastolic"]] }),
  unit("face", "Obraz", "fields", [eo("faceShape,asymmetry,profile,otherFindings")], { atomic: [["extraoral.faceShape"]] }),
  unit("nodesGlands", "Vrat in žleze", "fields", [eo("lymphNodes,lymphNodesText,thyroid,salivaryGlands,salivaryGlandsText,swelling,fistula")]),
  unit("tmjJoint", "Čeljustni sklep in pot odpiranja ust", "fields", [eo("tmjNormal,tmj,tmjText,openingPath,openingPathSide")],
    { atomic: [["extraoral.tmjNormal", "extraoral.tmj"], ["extraoral.openingPath", "extraoral.openingPathSide"]] }),
  unit("chewMuscles", "Žvečne mišice", "fields", [eo("muscleTone,musclesTender,musclesText")]),
  unit("trismus", "Gibi čeljusti in trizmus", "fields", ["findings.trismus"]),
  unit("orofacial", "Orofacialne funkcije", "fields",
    [eo("lipClosure,breathing,openMouthPosture,swallowing,chewing,speechDisorder,speechSounds,oralHabits,oralHabitsOther,forcedBite")]),
  // Ustna sluznica
  unit("softTissue", "Sluznica po predelih in spremembe", "fields", ["mucosa.{sites,changes}", "findings.flags.softTissue", "findings.softTissueText"]),
  unit("oralStructures", "Posebnosti po predelih", "fields",
    ["mucosa.{frenulumUpper,frenulumLower,buccalVariants,torusPalatinus,incisivePapilla,softPalate,gagReflex,tonsils,tongueSize,tongueSigns,tonguePapillae,lingualFrenulum,torusMandibularis,floorPalpation}"],
    { atomic: [["mucosa.floorPalpation"]] }),
  unit("gingiva", "Dlesen", "fields", ["mucosa.{gingivaPhenotype,gingivaSurface,gingivaDeposits}"]),
  unit("dryMouth", "Kserostomija (občutek, znaki, pretok sline)", "fields", ["findings.xerostomia.{dryMouth,severity,cods,codsChecked,flowUnstimulated,flowStimulated}"],
    { atomic: [["findings.xerostomia.cods", "findings.xerostomia.codsChecked"]] }),
  unit("xerostomiaInventory", "Vprašalnik o kserostomiji (XI)", "whole", ["findings.xerostomia.xi"]),
  // VPI/GBI
  unit("vpi", "Plak (VPI)", "whole", [`plaque.*.${SURFACES}`]),
  unit("gbi", "Krvavitev (GBI)", "whole", [`bleeding.*.${SURFACES}`]),
  unit("silnessLoe", "Indeks plaka (Silness–Löe)", "whole", ["plaqueIndices.pi"]),
  unit("ipmp", "IPMP", "whole", ["plaqueIndices.ipmp"]),
  unit("isk", "ISK", "whole", ["plaqueIndices.isk"]),
  // Teeth
  { id: "icdas", label: "ICDAS in zalivke", comps: ["icdas", "fillings"], mode: "fields", paths: ["icdas.*.surfaces"] },
  unit("dmft", "KEP (DMFT) in poenostavljen karies", "fields", ["caries"]),
  unit("rootCaries", "Koreninski karies", "whole", ["icdasRootCaries", "rootCaries"]),
  unit("cariesRisk", "Tveganje za karies", "fields", ["cariesRisk"]),
  unit("toothFindings", "Zobje (fraktura, obraba)", "fields", ["findings.teeth.*.{fracture,wear}"]),
  unit("patientFindings", "Ugotovitve", "fields", ["findings.flags.{inadequateFillings,erosion,abrasion,fistula,positionAnomalies,crowding,occlusalTrauma}"]),
  unit("bewe", "Erozivna obraba (BEWE)", "whole", ["bewe"]),
  unit("vitality", "Endodontski izvid po zobeh", "fields", ["endo", "findings.teeth.*.nonVital"]),
  // Periodontium
  unit("probing", "Globine, recesija, BOP, supuracija, majavost", "whole", [`probing.*.${SITES}`, "bop", "recession", "mobility", "perioDx.suppuration"]),
  unit("furcation", "Prizadetost razcepišč", "whole", ["probing.*.furcation", "furcationInvolvement"]),
  unit("boneLoss", "RTG izguba kosti po zobeh", "fields", ["perioDx.bone"]),
  unit("staging", "Stadij in stopnja parodontitisa", "fields", ["staging"], { atomic: [["staging.stage", "staging.extent", "staging.grade"]] }),
  unit("cpitn", "Zobni kamen po sekstantih (CPITN)", "whole", ["calculus"]),
  unit("prognosis", "Prognoza po zobeh", "fields", ["perioDx.{prognosis,overhang}"]),
  // Prosthetics, occlusion
  unit("kennedy", "Kennedyjev razred", "fields", ["prostho.kennedyOverride"], { atomic: [["prostho.kennedyOverride.upper"], ["prostho.kennedyOverride.lower"]] }),
  unit("prosthetics", "Neustrezna protetika po zobeh", "fields", ["findings.teeth.*.inadequateProsthetic"]),
  unit("dentures", "Obstoječe proteze", "fields", ["prostho.denture"]),
  unit("ridge", "Brezzobi greben", "fields", ["prostho.ridge"]),
  unit("freeway", "Interokluzalni prostor", "fields", ["prostho.freewayMm"]),
  unit("occSagittal", "Sagitalni odnosi (Angleov razred, končna ravnina)", "fields", [oc("molar,canine,class2Division,terminalPlane"), "findings.angleClass"]),
  unit("occOverjet", "Sagitalna stopnica in incizalni previs", "fields", [oc("overjetMm,overjetCat,overbiteMm,overbiteCat"), "findings.{openBiteMm,deepBiteMm}"],
    { atomic: [["occlusion.overjetMm", "occlusion.overjetCat"], ["occlusion.overbiteMm", "occlusion.overbiteCat"]] }),
  unit("occMidline", "Središčnica in vodenje", "fields", [oc("midlineUpper,midlineLower,midlineDiscrepancyMm,guidance")],
    { atomic: [["occlusion.midlineUpper"], ["occlusion.midlineLower"]] }),
  unit("occCrowding", "Prostor in menjava zob", "fields", [oc("crowding,spacing,collapsedSupport,toothExchange")]),
  unit("archForm", "Oblika zobnih lokov", "fields", [oc("archUpper,archLower")]),
  unit("occlusionTeeth", "Odnosi po zobeh", "fields", [oc("crossbite,sagittal,transverse,openBite")]),
  unit("hb", "Huddart–Bodenham", "whole", [oc("hbVersion,hbCleftSide,hbScores")]),
  unit("dentalAge", "Zobna starost", "whole", [oc("dentalAgeYears,dentalAgeMethod")]),
  unit("orthoDiagnosis", "Ortopan, diagnoza in nadaljnja obravnava", "fields", [oc("panoramicNotes,summaryDiagnosis,triage,triageEf"), "findings.functionalDiagnosis"]),
  // Oncology, imaging
  unit("oncDiagnosis", "Onkologija: diagnoza", "fields", [onc("diagnosis")]),
  unit("oncSurgery", "Onkologija: operacija", "fields", [onc("surgery")]),
  unit("oncRadiation", "Onkologija: obsevanje in dozimetrija", "fields", [onc("rt", "dosimetry")]),
  unit("oncChemo", "Onkologija: kemoterapija", "fields", [onc("chemo")]),
  unit("oncCare", "Onkologija: napotitev", "fields", [onc("care")]),
  unit("oncPhase", "Onkologija: faza pregleda", "fields", [onc("phase")]),
  unit("oncToothPlan", "Onkologija: načrt po zobeh", "fields", [onc("plan"), "oncology.teeth"]),
  unit("oncPrevention", "Onkologija: preventiva", "fields", [onc("prevention")]),
  unit("oncComplications", "Onkologija: zapleti", "fields", [onc("complications", "orn")]),
  unit("oncOpinion", "Onkologija: napotitve in mnenje", "fields", [onc("instructions")]),
  unit("radiographs", "Rentgenske slike", "whole", ["radiographs"]),
  unit("ceph", "Telerentgen", "whole", ["ceph"]),
  unit("photos", "Fotografije", "fields", ["photos"]),
  { id: "scansHead", label: "3D sken glave", comps: ["scans3d"], mode: "whole", paths: ["scans3d.head"] },
  { id: "scansIntraoral", label: "Intraoralni 3D skeni", comps: ["scans3d"], mode: "whole", paths: ["scans3d.intraoral"] },
  // Questionnaires
  { id: "ohip", label: "OHIP-49", comps: ["ohip"], mode: "whole", paths: ["ohip", "ohipExtra"] },
  unit("fdi", "FDI vprašalnik", "fields", ["fdiQuestionnaire"]),
  PARENTS_UNIT,
  { id: "chasqCondition", label: "CHASQ: stanje", comps: ["chasq"], mode: "fields", paths: ["chasq.condition"] },
  { id: "chasqAdolescent", label: "CHASQ: mladostnik", comps: ["chasq"], mode: "whole", paths: ["chasq.adolescent"] },
  { id: "chasqParent1", label: "CHASQ: starš 1", comps: ["chasq"], mode: "whole", paths: ["chasq.parent1"] },
  { id: "chasqParent2", label: "CHASQ: starš 2", comps: ["chasq"], mode: "whole", paths: ["chasq.parent2"] },
  { id: "rs14Patient", label: "RS-14: preiskovanec", comps: ["rs14"], mode: "whole", paths: ["rs14.patient"] },
  { id: "rs14Parent1", label: "RS-14: starš 1", comps: ["rs14"], mode: "whole", paths: ["rs14.parent1"] },
  { id: "rs14Parent2", label: "RS-14: starš 2", comps: ["rs14"], mode: "whole", paths: ["rs14.parent2"] },
  // Plan, notes
  unit("planTeeth", "Načrt po zobeh", "fields", ["treatmentPlan.teeth"]),
  unit("planRemovable", "Načrt snemne protetike", "fields", ["treatmentPlan.removable"]),
  unit("planGeneral", "Sistemska faza, opis načrta in kontrola", "fields", ["treatmentPlan.{systemic,text,recall}"]),
  unit("notes", "Opombe", "fields", ["notes.{diagnosticNotes,qualitativeNotes}"]),
  unit("materials", "Gradiva za pacienta", "fields", ["notes.materials"]),
];

/** Components that only show values computed from others. */
export const DERIVED_COMPS: CompId[] = ["perioWound", "perioSummary", "endoKep"];

/** The header of a record: handled one by one, never as data of a component. */
export const OUTSIDE_UNITS = ["sessionId", "schemaVersion", "createdAt", "modifiedAt", "patient.{date,examType,checkup}", "examiner", "profile", "joined"];

// ── Paths ─────────────────────────────────────────────────────────

type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => !!v && typeof v === "object" && !Array.isArray(v);

export const getAt = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((x, k) => (x === null || x === undefined ? undefined : (x as Bag)[k]), o);

export function setAt(o: unknown, path: string, v: unknown): void {
  const keys = path.split(".");
  let x = o as Bag;
  for (const k of keys.slice(0, -1)) {
    if (!isBag(x[k]) && !Array.isArray(x[k])) x[k] = {};
    x = x[k] as Bag;
  }
  const last = keys[keys.length - 1];
  if (v === undefined) delete x[last];
  else x[last] = v;
}

/** The paths a pattern stands for, over the keys any of the records has. */
export function expandPath(pattern: string, records: unknown[]): string[] {
  // Split on dots outside the braces
  const parts = pattern.match(/\{[^}]*\}|[^.{}]+/g) || [];
  let found: string[] = [""];
  for (const p of parts) {
    const next: string[] = [];
    for (const base of found) {
      const keys =
        p === "*"
          ? Array.from(new Set(records.flatMap((r) => { const v = base ? getAt(r, base) : r; return isBag(v) ? Object.keys(v) : []; })))
          : p[0] === "{" ? p.slice(1, -1).split(",") : [p];
      for (const k of keys) next.push(base ? `${base}.${k}` : k);
    }
    found = next;
  }
  return found;
}

/** The single fields under a unit's paths; a list of values is one field. */
export function unitLeaves(u: DataUnit, records: unknown[]): string[] {
  const out: string[] = [];
  const walk = (path: string) => {
    const vals = records.map((r) => getAt(r, path));
    const bags = vals.filter(isBag);
    if (!bags.length) {
      if (vals.some((v) => v !== undefined)) out.push(path);
      return;
    }
    const keys = Array.from(new Set(bags.flatMap((b) => Object.keys(b))));
    for (const k of keys) walk(`${path}.${k}`);
  };
  for (const p of u.paths) for (const x of expandPath(p, records)) walk(x);
  return out;
}

/** Equal in content; the order of keys does not matter. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (isBag(a) && isBag(b)) {
    const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
    return keys.every((k) => sameValue(a[k], b[k]));
  }
  return false;
}

/** Whether a value says anything beyond the blank record's. */
export function isEntered(v: unknown, blank: unknown): boolean {
  if (v === undefined || v === null || v === "") return false;
  // "No" is an answer where the blank record has none; where the blank is false it is just an unticked box
  if (v === false) return blank === null || blank === undefined;
  if (Array.isArray(v)) return Array.isArray(blank) && blank.length === v.length ? v.some((x, i) => isEntered(x, blank[i])) : v.length > 0;
  return !sameValue(v, blank);
}

/** Parts of a whole record that are set by themselves and say nothing alone (the list of points, the analyses switched on, the way of entry …). */
const SETTINGS = /^(scans3d\.\w+\.(unit|unitConfirmed|landmarkSet|stage|cleft|display|snapshots)|ceph\.(analyses|setVersion|report)|radiographs\.(mode|unlocked)|caries\.mode)(\.|$)/;

/** Whether the unit holds anything entered in `s`. */
export function unitHasData(u: DataUnit, s: ExaminationSession, blank: ExaminationSession): boolean {
  return unitLeaves(u, [s]).some((p) => !SETTINGS.test(p) && isEntered(getAt(s, p), getAt(blank, p)));
}

/** The components that hold entered data, in no particular order. */
export function componentsWithData(s: ExaminationSession, blank: ExaminationSession): Set<CompId> {
  const out = new Set<CompId>();
  for (const u of DATA_UNITS) {
    if (!u.comps.length || !unitHasData(u, s, blank)) continue;
    // Answers the app copies into the FDI questionnaire from Preiskovanec and Anamneza do not make it a filled one
    if (u.id === "fdi" && !unitLeaves(u, [s]).some((p) => !/\.(gender|age|smoking|diabetes)$/.test(p) && isEntered(getAt(s, p), getAt(blank, p)))) continue;
    u.comps.forEach((c) => out.add(c));
  }
  return out;
}
