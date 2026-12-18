/**
 * Components: the pieces of a tab a profile can hide (plan P1,
 * docs/PLAN_profiles_and_tabs.md §4). Every component has one element
 * `[data-comp="<id>"]` in its tab's panel and is named by the report map
 * (REPORT_SECTIONS), so hiding it hides both the entry and the report part.
 *
 * Ids do not carry the tab: a component keeps its id when it moves to another
 * tab, so saved profiles stay valid. A tab with one component uses the tab's
 * own name for it.
 *
 * A component is one block that means something by itself (Jakob, 2026-12-18:
 * "anything that is an item on its own, e.g. Okluzija - sagitalni odnosi"): a
 * headed block of questions or a whole chart, never a single tooth. A
 * component that was split gives up its id (RETIRED_COMPS): what was saved
 * with the old id stands for all the parts it became.
 *
 * Pure module: no DOM.
 */

import { TABS, TabId } from "./constants";

export type CompId =
  | "bodyMeasures" | "social" | "smoking" | "diabetes" | "systemic" | "systemicExtra" | "congenital" | "allergies" | "safety" | "medication"
  | "complaint" | "pain" | "treatmentHistory" | "trauma" | "hygiene" | "diet" | "parafunctions" | "childHabits" | "familyHistory" | "development"
  | "vitalSigns" | "face" | "nodesGlands" | "tmjJoint" | "chewMuscles" | "trismus" | "orofacial"
  | "softTissue" | "oralStructures" | "gingiva" | "dryMouth" | "xerostomiaInventory"
  | "vpi" | "gbi" | "silnessLoe" | "ipmp" | "isk"
  | "fillings"
  | "icdas" | "dmft" | "rootCaries" | "cariesRisk"
  | "toothFindings" | "patientFindings" | "bewe"
  | "vitality" | "endoKep"
  | "probing" | "perioWound" | "perioSummary" | "furcation"
  | "boneLoss" | "staging" | "cpitn" | "prognosis"
  | "kennedy" | "prosthetics" | "dentures" | "ridge" | "freeway"
  | "occSagittal" | "occOverjet" | "occMidline" | "occCrowding" | "archForm" | "occlusionTeeth" | "hb" | "dentalAge" | "orthoDiagnosis"
  | "oncDiagnosis" | "oncSurgery" | "oncRadiation" | "oncChemo" | "oncCare" | "oncPhase" | "oncToothPlan" | "oncPrevention" | "oncComplications" | "oncOpinion"
  | "radiographs" | "ceph" | "photos" | "scans3d"
  | "notes" | "materials"
  | "ohip" | "fdi" | "chasq" | "rs14"
  | "planTeeth" | "planRemovable" | "planGeneral";

export interface ComponentDef {
  id: CompId;
  tab: TabId;
  /** Slovenian, as in the picker. */
  label: string;
  /** Marks teeth missing (shared tooth presence); a profile keeps at least one of these. */
  presence?: true;
  /** What stops working by itself when the component is hidden (picker warning, Slovenian). */
  hiddenEffect?: string;
}

export const COMPONENTS: ComponentDef[] = [
  { id: "bodyMeasures", tab: "anamnesis", label: "Telesne mere" },
  { id: "social", tab: "anamnesis", label: "Socialni podatki" },
  { id: "smoking", tab: "anamnesis", label: "Kajenje", hiddenEffect: "Vprašanje 3 vprašalnika FDI in stopnja parodontitisa ne dobita podatka o kajenju." },
  { id: "diabetes", tab: "anamnesis", label: "Sladkorna bolezen", hiddenEffect: "Vprašanje 4 vprašalnika FDI in stopnja parodontitisa ne dobita podatka o sladkorni bolezni." },
  { id: "systemic", tab: "anamnesis", label: "Sistemske bolezni", hiddenEffect: "Oznaka »onkološki bolnik« je na tem delu; brez nje se zavihek Onkologija ne prikaže." },
  { id: "systemicExtra", tab: "anamnesis", label: "Razširjen seznam bolezni" },
  { id: "congenital", tab: "anamnesis", label: "Prirojene nepravilnosti (shiza, kraniosinostoza, sindromi)", hiddenEffect: "CHASQ, Huddart–Bodenham, 3D skeni in Telerentgen ne dobijo diagnoze; stanje in stran razcepa izberete tam." },
  { id: "allergies", tab: "anamnesis", label: "Alergije" },
  { id: "safety", tab: "anamnesis", label: "Varnostna vprašanja" },
  { id: "medication", tab: "anamnesis", label: "Zdravila", hiddenEffect: "Tveganje za MRONJ na zavihku Onkologija se ne prebere iz zdravil." },
  { id: "complaint", tab: "dental-history", label: "Glavna težava in sedanja bolezen" },
  { id: "pain", tab: "dental-history", label: "Anamneza bolečine" },
  { id: "treatmentHistory", tab: "dental-history", label: "Dosedanje zdravljenje" },
  { id: "trauma", tab: "dental-history", label: "Poškodbe zob, čeljusti ali glave" },
  { id: "hygiene", tab: "dental-history", label: "Ustna higiena in oskrba" },
  { id: "diet", tab: "dental-history", label: "Prehrana" },
  { id: "parafunctions", tab: "dental-history", label: "Navade in parafunkcije" },
  { id: "childHabits", tab: "dental-history", label: "Navade v otroštvu (dojenje, steklenička, duda, sesanje prsta)" },
  { id: "familyHistory", tab: "dental-history", label: "Družinska anamneza" },
  { id: "development", tab: "dental-history", label: "Razvoj in otroške bolezni" },
  { id: "vitalSigns", tab: "extraoral", label: "Vitalni znaki" },
  { id: "face", tab: "extraoral", label: "Obraz" },
  { id: "nodesGlands", tab: "extraoral", label: "Vrat in žleze" },
  { id: "tmjJoint", tab: "extraoral", label: "Čeljustni sklep in pot odpiranja ust" },
  { id: "chewMuscles", tab: "extraoral", label: "Žvečne mišice" },
  { id: "trismus", tab: "extraoral", label: "Gibi čeljusti in trizmus" },
  { id: "orofacial", tab: "extraoral", label: "Orofacialne funkcije" },
  { id: "softTissue", tab: "mucosa", label: "Sluznica po predelih in spremembe" },
  { id: "oralStructures", tab: "mucosa", label: "Posebnosti po predelih (frenulumi, nebo, nebnici, jezik, ustno dno)" },
  { id: "gingiva", tab: "mucosa", label: "Dlesen (fenotip, površina, obloge)" },
  { id: "dryMouth", tab: "mucosa", label: "Kserostomija (občutek, znaki CODS, pretok sline)" },
  { id: "xerostomiaInventory", tab: "mucosa", label: "Vprašalnik o kserostomiji (XI)" },
  { id: "vpi", tab: "plaque-bleeding", label: "Plak (VPI)", presence: true, hiddenEffect: "Vprašanje 6 vprašalnika FDI in prirejeni CPITN se ne izračunata sama." },
  { id: "gbi", tab: "plaque-bleeding", label: "Krvavitev (GBI)", presence: true },
  { id: "silnessLoe", tab: "plaque-bleeding", label: "Indeks plaka (Silness–Löe)" },
  { id: "ipmp", tab: "plaque-bleeding", label: "IPMP (plak v medzobnih prostorih)" },
  { id: "isk", tab: "plaque-bleeding", label: "ISK (sulkusna krvavitev)" },
  { id: "fillings", tab: "fillings", label: "Zalivke" },
  { id: "icdas", tab: "icdas", label: "ICDAS ocena", presence: true, hiddenEffect: "Vzrok izgube zob (vprašanje 5 FDI, stadij) in predlog »neustrezne zalivke« iz kode 7 se ne vnašata." },
  { id: "dmft", tab: "icdas", label: "KEP (DMFT) in poenostavljen karies", presence: true },
  { id: "rootCaries", tab: "icdas", label: "Koreninski karies" },
  { id: "cariesRisk", tab: "icdas", label: "Tveganje za karies" },
  { id: "toothFindings", tab: "preservation", label: "Zobje (fraktura, obraba)" },
  { id: "patientFindings", tab: "preservation", label: "Ugotovitve" },
  { id: "bewe", tab: "preservation", label: "Erozivna obraba (BEWE)" },
  { id: "vitality", tab: "endo", label: "Endodontski izvid po zobeh (vitalnost, testi, PAI, diagnoza)" },
  { id: "endoKep", tab: "endo", label: "KEP (povzetek z zavihka ICDAS)" },
  { id: "probing", tab: "probing", label: "Globine, recesija, BOP, supuracija, majavost", presence: true, hiddenEffect: "Stadij, CPITN, parodontalni povzetek in vprašanji 7 in 8 FDI nimajo podatkov." },
  { id: "perioWound", tab: "probing", label: "Parodontalna rana" },
  { id: "perioSummary", tab: "probing", label: "Parodontalni povzetek" },
  { id: "furcation", tab: "probing", label: "Prizadetost razcepišč", hiddenEffect: "Predlog stadija ne upošteva razcepišč." },
  { id: "boneLoss", tab: "perio-dx", label: "RTG izguba kosti po zobeh", hiddenEffect: "Stadij in stopnja dobita izgubo kosti le iz prejšnjega enotnega vnosa (če obstaja)." },
  { id: "staging", tab: "perio-dx", label: "Stadij in stopnja parodontitisa" },
  { id: "cpitn", tab: "perio-dx", label: "CPITN" },
  { id: "prognosis", tab: "perio-dx", label: "Prognoza po zobeh" },
  { id: "kennedy", tab: "prostho", label: "Kennedyjev razred" },
  { id: "prosthetics", tab: "prostho", label: "Neustrezna protetika po zobeh" },
  { id: "dentures", tab: "prostho", label: "Obstoječe proteze" },
  { id: "ridge", tab: "prostho", label: "Brezzobi greben" },
  { id: "freeway", tab: "prostho", label: "Interokluzalni prostor" },
  { id: "occSagittal", tab: "occlusion", label: "Sagitalni odnosi (Angleov razred, končna ravnina)" },
  { id: "occOverjet", tab: "occlusion", label: "Sagitalna stopnica in incizalni previs" },
  { id: "occMidline", tab: "occlusion", label: "Središčnica in vodenje" },
  { id: "occCrowding", tab: "occlusion", label: "Prostor in menjava zob" },
  { id: "archForm", tab: "occlusion", label: "Oblika zobnih lokov" },
  { id: "occlusionTeeth", tab: "occlusion", label: "Odnosi po zobeh (križni griz, sagitalno, transverzalno, odprt griz)" },
  { id: "hb", tab: "occlusion", label: "Huddart–Bodenham" },
  { id: "dentalAge", tab: "occlusion", label: "Zobna starost" },
  { id: "orthoDiagnosis", tab: "occlusion", label: "Ortopan, diagnoza in nadaljnja obravnava" },
  { id: "oncDiagnosis", tab: "oncology", label: "Diagnoza (MKB-10, mesto, TNM, histologija)" },
  { id: "oncSurgery", tab: "oncology", label: "Operacija" },
  { id: "oncRadiation", tab: "oncology", label: "Obsevanje in dozimetrija", hiddenEffect: "Faza pregleda se ne predlaga iz datumov obsevanja." },
  { id: "oncChemo", tab: "oncology", label: "Kemoterapija" },
  { id: "oncCare", tab: "oncology", label: "Napotitev (oddelek, zdravnik, osebni zobozdravnik)" },
  { id: "oncPhase", tab: "oncology", label: "Faza tega pregleda" },
  { id: "oncToothPlan", tab: "oncology", label: "Načrt po zobeh (ekstrakcije, po zdravljenju, polje visoke doze)", hiddenEffect: "Načrt zdravljenja ne dobi predloga ekstrakcije in opozorila o polju visoke doze." },
  { id: "oncPrevention", tab: "oncology", label: "Preventiva" },
  { id: "oncComplications", tab: "oncology", label: "Zapleti" },
  { id: "oncOpinion", tab: "oncology", label: "Napotitve in mnenje" },
  { id: "radiographs", tab: "radiographs", label: "Rentgenske slike" },
  { id: "ceph", tab: "ceph", label: "Telerentgen" },
  { id: "photos", tab: "photos", label: "Fotografije" },
  { id: "scans3d", tab: "scans3d", label: "3D skeni", presence: true, hiddenEffect: "Namigi za griz na zavihku Okluzija in merilo fotografij iz 3D ne delujejo." },
  { id: "ohip", tab: "questionnaires", label: "OHIP-49" },
  { id: "fdi", tab: "questionnaires", label: "FDI vprašalnik" },
  { id: "chasq", tab: "questionnaires", label: "CHASQ (sluh, izgled, govor)" },
  { id: "rs14", tab: "questionnaires", label: "RS-14 (žilavost)" },
  { id: "planTeeth", tab: "treatment-plan", label: "Načrt po zobeh" },
  { id: "planRemovable", tab: "treatment-plan", label: "Načrt snemne protetike" },
  { id: "planGeneral", tab: "treatment-plan", label: "Sistemska faza, opis načrta in kontrola" },
  { id: "notes", tab: "notes", label: "Opombe" },
  { id: "materials", tab: "notes", label: "Gradiva za pacienta" },
];

/**
 * Components that were split on 2026-12-18, with the parts each became. The
 * old ids are never used again: in a saved profile, in an examination's stamp
 * and in the `profile_hidden` column an old id means all its parts.
 */
export const RETIRED_COMPS: Record<string, CompId[]> = {
  previousTreatment: ["treatmentHistory", "trauma"],
  habits: ["parafunctions", "childHabits"],
  tmj: ["tmjJoint", "chewMuscles"],
  xerostomia: ["dryMouth", "xerostomiaInventory"],
  occlusion: ["occSagittal", "occOverjet", "occMidline"],
  occlusionSpace: ["occCrowding", "archForm"],
  oncology: ["oncDiagnosis", "oncSurgery", "oncRadiation", "oncChemo", "oncCare", "oncPhase", "oncToothPlan", "oncPrevention", "oncComplications", "oncOpinion"],
  treatmentPlan: ["planTeeth", "planRemovable"],
};

/** Ids as they are today: a retired one becomes its parts, in its place. */
export function currentComps(ids: Iterable<unknown>): unknown[] {
  const out: unknown[] = [];
  Array.from(ids).forEach((id) => out.push(...(typeof id === "string" && RETIRED_COMPS[id] ? RETIRED_COMPS[id] : [id])));
  return out;
}

/** Tabs a profile can never hide: the start screen, the patient header and saving. */
export const REQUIRED_TABS: readonly TabId[] = ["landing", "patient", "save-report"];

export function componentDef(id: CompId): ComponentDef | undefined {
  return COMPONENTS.find((c) => c.id === id);
}

export function componentsOfTab(tab: TabId): ComponentDef[] {
  return COMPONENTS.filter((c) => c.tab === tab);
}

/** A predicate for the report and the panels: is this component shown? */
export type ShowComp = (id: CompId) => boolean;

export const SHOW_ALL: ShowComp = () => true;

export function showFrom(hidden: Iterable<CompId | string> | null | undefined): ShowComp {
  const h = new Set(currentComps(hidden || []));
  return h.size ? (id) => !h.has(id) : SHOW_ALL;
}

/**
 * Problems with a set of hidden components, for the picker (P16): blocking
 * ones (no way left to mark a missing tooth) and warnings (what stops filling
 * itself in).
 */
export function checkHidden(hidden: Iterable<CompId>, hiddenTabs: Iterable<TabId> = []): { blocking: string[]; warnings: string[] } {
  const h = new Set(hidden);
  const ht = new Set(hiddenTabs);
  const off = (c: ComponentDef) => h.has(c.id) || ht.has(c.tab);
  const blocking: string[] = [];
  if (COMPONENTS.filter((c) => c.presence).every(off)) blocking.push("Vsaj en del, na katerem se označi manjkajoč zob (VPI/GBI, ICDAS, KEP, Globine ali 3D), mora ostati prikazan.");
  for (const t of REQUIRED_TABS) if (ht.has(t)) blocking.push(`Zavihka »${TABS.find((x) => x.id === t)?.label ?? t}« ni mogoče skriti.`);
  const warnings = COMPONENTS.filter((c) => off(c) && c.hiddenEffect).map((c) => `${c.label}: ${c.hiddenEffect}`);
  return { blocking, warnings };
}
