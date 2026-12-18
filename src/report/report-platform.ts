/**
 * Report sections added by the platform: demographics in the header, the
 * anamnesis,
 * fillings, the periodontal wound and summaries, and the 3D scans (measurements, tooth
 * labels, snapshots). Each returns "" when there is nothing to show, so a
 * session without these data prints as before.
 */

import { computeMobility, computeToothLoss, TOOTH_LOSS_CAUSES, TOOTH_LOSS_CAUSE_LABELS } from "../model/tooth-loss";
import {
  ANGLE_LABELS, PATIENT_FLAGS, PATIENT_FLAG_LABELS, biteHintsFrom3D, biteHintsText, code7Teeth, hasOralFunction,
  inadequateFillingsEffective, normalizeFindings, summarizeFindings,
} from "../model/findings";
import { CODS_BAND_LABELS, CODS_SIGNS, TRISMUS_BAND_LABELS, codsBand, codsScore, trismusResult, xiAnswered, xiTotal } from "../model/oral-function";
import { RIDGE_LABELS, STAGING_FLAGS, STAGING_FLAG_LABELS, boneLossForStaging, normalizeStaging, stagingText, suggestStaging } from "../model/staging";
import { PROGNOSES, PROGNOSIS_LABELS, boneToothText, getBoneTooth, sitesText, summarizePerioDx, suppText } from "../model/perio-dx";
import { JAWS, JAW_SHORT, dentureText, effectiveKennedy, kennedyText, normalizeProstho, ridgeText } from "../model/prostho";
import { hasMucosaGrid, mucosaSiteRows, normalizeMucosa } from "../model/mucosa";
import {
  PI_SCORES, PI_SCORE_LABELS, PI_SURFACES, SPACE_INDICES, SPACE_INDEX_SHORT, decimal, normalizePlaqueIndices, piSummary, piText,
  piToothScore, spaceShare, spaceText,
} from "../model/plaque-indices";
import { PB_SURFACE_TOOLTIPS } from "../model/constants";
import {
  MUCOSITIS_LABELS, ONC_FIELD, ONC_PHASE_LABELS, OncPhase, dosePerFraction, monthsSinceRtEnd, normalizeOncology, oncMulti, oncologyWarnings, suggestPhase, tnmText,
} from "../model/oncology";
import { congenitalRows } from "../model/congenital";
import { mronjRiskFromAnamnesis, oncCareWarnings, radiationCariesHint } from "../model/oncology-care";
import { PHOTO_3D_PLANE_NOTE, PHOTO_SLOTS, hasPhotoData, normalizePhotos, photoScale, photoTitle, photoValue, ref3dInfo, syncPhotos3D } from "../model/photos";
import { CEPH_ANALYSIS_LABELS, activeLandmarks, anbClass, cephValues, cephWarnings, growthPattern, hasCephData, measuresIn, mmPerPixel, normalizeCeph, placedCount } from "../model/ceph";
import { AFTER_LABELS, EXTRACT_REASONS, EXTRACT_REASON_LABELS, ExtractReason, oncPlanWarnings, summarizeOncPlan } from "../model/oncology-plan";
import { ExaminationSession, FdiToothNumber } from "../model/types";
import { filledMedications, medicationLine } from "../model/drugs";
import { RESTORATION_LABELS } from "../model/constants";
import {
  SEX_LABELS,
  SETTLEMENT_LABELS,
  SURS_SETTLEMENT_TYPE_LABELS,
  DEGURBA_LABELS,
  effectiveAge,
  formatAge,
  normalizeDemographics,
} from "../model/demographics";
import {
  KLASIUS_LEVELS,
  OCCUPATION_LABELS,
  MARITAL_LABELS,
  SMOKING_LABELS,
  DIABETES_TYPE_LABELS,
  MEASURE_SOURCE_LABELS,
  SYSTEMIC_CONDITIONS,
  SYSTEMIC_LABELS,
  MEDICATION_CLASSES,
  MEDICATION_LABELS,
  MEDICATION_WARNINGS,
  FREQUENCY_LABELS,
  FLUORIDE_LABELS,
  AnamnesisData,
  ENDOCARDITIS_GROUP,
  ENDOCARDITIS_NOTE,
  EXTRA_CONDITIONS,
  EXTRA_CONDITION_LABELS,
  HANDEDNESS_LABELS,
  SAFETY_ITEMS,
  SAFETY_LABELS,
  allergenList,
  bmiBand,
  computeBmi,
  hasAnamnesis,
  klasiusLabel,
  klasiusLevel,
  normalizeAnamnesis,
} from "../model/anamnesis";
import {
  CHILD_DISEASES, CHILD_DISEASE_LABELS, CHILD_HABITS, CHILD_HABIT_LABELS, ChildHabitAnswer, DURATION_UNIT_FORMS, FAMILY_ITEMS, FAMILY_ITEM_LABELS,
  ORTHO_APPLIANCE_LABELS, PAIN_CHARACTERS, PAIN_CHARACTER_LABELS, PAIN_FREQUENCY_LABELS, PAIN_LOCALISATION_LABELS, PAIN_QUALITY_LABELS,
  PAIN_RELIEFS, PAIN_RELIEF_LABELS, PAIN_STATUS_LABELS, PAIN_TRIGGERS, PAIN_TRIGGER_LABELS, PERIODONTAL_ROW_LABEL, PREVIOUS_TREATMENTS,
  PREVIOUS_TREATMENT_LABELS, RELATIVE_LABELS, countForm, familyAny, familyRelatives, normalizeDentalHistory, painHasDetails,
} from "../model/dental-history";
import {
  BREATHING_LABELS, CHEWING_LABELS, FACE_PROFILE_LABELS, FACE_SHAPES, FACE_SHAPE_LABELS, FORCED_BITE_LABELS, MUSCLE_TONE_LABELS, NODE_LABELS,
  OPENING_PATH_LABELS, ORAL_HABITS, ORAL_HABIT_LABELS, SIDES, SIDE_LABELS, SOUND_GROUPS, SOUND_GROUP_LABELS, SWALLOWING_LABELS, Side,
  THYROID_LABELS, TMJ_SIGNS, TMJ_SIGN_LABELS, bpRaised, normalizeExtraoral,
} from "../model/extraoral";
import {
  CLASS2_DIVISION_LABELS, CLEFT_SIDE_LABELS, CROSSBITE_ROWS, DENTAL_AGE_METHOD_LABELS, GUIDANCE_LABELS, HB_VERSION_LABELS, JAWS as OC_JAWS, JAW_LABELS,
  LOWER_ARCH_LABELS, OPEN_BITE_ROWS, OVERBITE_CAT_LABELS, OVERJET_CAT_LABELS, QUADRANTS, SAGITTAL_ROWS, SEGMENTS, SEGMENT_SHORT, SEVERITY_LABELS,
  SIDES as OC_SIDES, SIDE_CLASS_LABELS, SIDE_LABELS as OC_SIDE_LABELS, SPACE_SPOTS, SPACE_SPOT_LABELS, Side as OcSide, TERMINAL_PLANE_LABELS,
  TOOTH_EXCHANGE_LABELS, TRANSVERSE_ROWS, TRIAGE_LABELS, UPPER_ARCH_LABELS, dentalAgeGap, hbResult, hbUnits, midlineDiscrepancyEffective,
  normalizeOcclusion, overbiteCatEffective, overjetCatEffective, positionLabel, worseMolarClass,
} from "../model/occlusion";
import { chartJaws, sessionDentition } from "../model/dentition";
import { RESTORATION_BRUSHES, SURFACE_ABBR, summarizeRestorations } from "../model/restorations";
import { computePerioWound } from "../model/perio-wound";
import { computePerioSummary, BandCount, ToothShare } from "../model/perio-summary";
import { computeCpitn, CpitnResult, CPITN_SEXTANTS } from "../model/cpitn";
import { CompId, SHOW_ALL, ShowComp } from "../model/components";
import { DMFT_D_THRESHOLD, KEP_ACTIVITY_LABELS, KepTotals, kepActivityTeeth, kepChartOrder, kepTooth, kepTotals } from "../model/dmft";
import { RISK_HIGH_LESIONS, SUGAR_FREQUENT_ABOVE, hasCariesRisk, normalizeCariesRisk, riskLevelText, riskMissingText, suggestCariesRisk } from "../model/caries-risk";
import {
  CHASQ_GROUP1, CHASQ_GROUP2, CHASQ_GROUP1_LABEL, CHASQ_GROUP2_LABEL, CHASQ_RESPONDENT_LABELS, CHASQ_TITLE,
  chasqAnswered, chasqConditionText, chasqForm, chasqItem15Note, chasqScoreLines, effectiveChasq,
} from "../model/chasq";
import {
  RS14_CREDIT, RS14_HIGH_ANCHOR, RS14_ITEM_COUNT, RS14_LOW_ANCHOR, RS14_RESPONDENT_LABELS, RS14_TITLE, RS14_TOTAL_MAX, RS14_TOTAL_MIN,
  normalizeRs14, rs14Answered, rs14Score,
} from "../model/rs14";
import { normalizeParents, parentLine } from "../model/parents";
import {
  PLAN_CODES, PLAN_GROUPS, PLAN_GROUP_LABELS, getPlanTooth, hasPlanGeneral, normalizeTreatmentPlan, planGroupText, planRemovableText, planWarnings, recallText, summarizePlan,
} from "../model/treatment-plan";
import { BEWE_RISK_LABELS, BEWE_SEXTANT_LABELS, BEWE_SURFACES, BEWE_SURFACE_SHORT, BeweTooth, beweResult, normalizeBewe } from "../model/bewe";
import { endoAllowed, endoDxText, getEndoTooth, summarizeEndo, vitalAnswer, vitality } from "../model/endo";
import {
  SCAN_KINDS,
  SCAN_KIND_LABELS,
  SCAN_VIEW_LABELS,
  SCAN_VIEWS,
  SNAPSHOT_PLAN,
  DENTITION_STAGE_LABELS,
  AFFECTED_EYE_LABEL,
  affectedEyeDifference,
  scanCleftText,
  ScanKind,
  activeSet,
  computeMeasurements,
  measurementDecimals,
  swappedSides,
  landmarkSetTag,
  normalizeScans3D,
  hasScanContent,
} from "../model/scans3d";

function esc(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const num = (v: number, digits = 1) => v.toFixed(digits).replace(".", ",");

// ── Header ────────────────────────────────────────────────────────

/** Demographics as header spans, only those filled in. */
export function buildDemographicsMeta(s: ExaminationSession): string {
  const d = normalizeDemographics(s.demographics);
  const age = effectiveAge(d);
  const items: [string, string][] = [];
  if (d.sex) items.push(["Spol:", SEX_LABELS[d.sex]]);
  if (age !== null) items.push(["Starost:", formatAge(age)]);
  if (d.residence) items.push(["Kraj bivanja:", d.residence]);
  if (d.municipality) items.push(["Občina:", d.municipality]);
  if (d.settlement) items.push(["Okolje:", SETTLEMENT_LABELS[d.settlement]]);
  if (d.region) items.push(["Statistična regija:", d.region]);
  if (d.sursType) items.push(["Tip naselja:", SURS_SETTLEMENT_TYPE_LABELS[d.sursType]]);
  if (d.degurba) items.push(["Stopnja urbanizacije:", DEGURBA_LABELS[d.degurba]]);
  return items.map(([k, v]) => `<span><strong>${k}</strong> ${esc(v)}</span>`).join("");
}

// ── Anamnesis ─────────────────────────────────────────────────────

const short = (v: number) => (Number.isInteger(v) ? String(v) : num(v));
const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function historyTable(title: string, rows: [string, string][]): string {
  return `
  <section class="section">
    <h2>${title}</h2>
    <table class="pb-table"><tbody>
      ${rows.map(([k, v]) => `<tr><td class="surface-label-cell">${k}</td><td style="text-align:left;">${esc(v)}</td></tr>`).join("")}
    </tbody></table>
  </section>`;
}

/** Filled items of Anamneza only; "" when nothing was entered. */
export function buildAnamnesisSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const a = normalizeAnamnesis(s.anamnesis);
  const rows: [string, string][] = [];
  const src = (v: keyof typeof MEASURE_SOURCE_LABELS | null) => (v ? ` (${MEASURE_SOURCE_LABELS[v]})` : "");
  if (show("bodyMeasures")) {
  if (a.heightCm !== null) rows.push(["Telesna višina", `${short(a.heightCm)} cm${src(a.heightSource)}`]);
  if (a.weightKg !== null) rows.push(["Telesna masa", `${short(a.weightKg)} kg${src(a.weightSource)}`]);
  const bmi = computeBmi(a);
  if (bmi !== null) rows.push(["ITM (BMI)", `${num(bmi)} kg/m² — ${bmiBand(bmi)}`]);
  }
  if (show("social")) {
  if (a.education) {
    const level = KLASIUS_LEVELS.find((l) => l.level === klasiusLevel(a.education));
    rows.push(["Izobrazba", `${klasiusLabel(a.education)} (raven ${level?.level})`]);
  }
  if (a.occupationStatus || a.occupation) {
    rows.push(["Zaposlitev", [a.occupationStatus ? OCCUPATION_LABELS[a.occupationStatus] : "", a.occupation].filter(Boolean).join(" — ")]);
  }
  if (a.maritalStatus) rows.push(["Zakonski stan", MARITAL_LABELS[a.maritalStatus]]);
  }
  if (show("smoking") && a.smoking) {
    const parts = [SMOKING_LABELS[a.smoking]];
    if (a.cigarettesPerDay !== null) parts.push(`${num(a.cigarettesPerDay, 0)} cigaret na dan${a.smoking === "former" ? " (prej)" : ""}`);
    if (a.smokingYears !== null) parts.push(`${num(a.smokingYears, 0)} let kajenja`);
    if (a.yearsSinceQuit !== null) parts.push(`prenehal/-a pred ${short(a.yearsSinceQuit)} leti`);
    rows.push(["Kajenje", parts.join(", ")]);
  }
  if (show("diabetes") && a.diabetes !== null) {
    const parts = [a.diabetes ? "Da" : "Ne"];
    if (a.diabetesType) parts.push(DIABETES_TYPE_LABELS[a.diabetesType]);
    if (a.diabetesControlled !== null) parts.push(a.diabetesControlled ? "urejena" : "neurejena");
    if (a.hba1cPct !== null) parts.push(`HbA1c ${num(a.hba1cPct)} %${a.hba1cDate ? ` (${a.hba1cDate})` : ""}`);
    rows.push(["Sladkorna bolezen", parts.join(", ")]);
  }
  if (show("diabetes") && a.glucoseEverMeasured !== null) rows.push(["Krvni sladkor kdaj izmerjen", a.glucoseEverMeasured ? "Da" : "Ne"]);
  if (show("systemic")) {
  const yes = SYSTEMIC_CONDITIONS.filter((c) => a.conditions[c] === true).map((c) => SYSTEMIC_LABELS[c]);
  const no = SYSTEMIC_CONDITIONS.filter((c) => a.conditions[c] === false).map((c) => SYSTEMIC_LABELS[c].toLowerCase());
  if (yes.length) rows.push(["Sistemske bolezni", yes.join(", ")]);
  if (no.length) rows.push([yes.length ? "Zanika" : "Sistemske bolezni", no.length === SYSTEMIC_CONDITIONS.length ? "Ne (nobene od naštetih)" : `Ne: ${no.join(", ")}`]);
  if (a.pregnant !== null) rows.push(["Nosečnost", a.pregnant ? `Da${a.dueDate ? `, predvideni datum poroda ${a.dueDate}` : ""}` : "Ne"]);
  if (a.otherDiseases.trim()) rows.push(["Druge bolezni", a.otherDiseases.trim()]);
  }
  if (show("systemicExtra")) {
    const yes = EXTRA_CONDITIONS.filter((c) => a.extraConditions[c] === true);
    const no = EXTRA_CONDITIONS.filter((c) => a.extraConditions[c] === false);
    if (yes.length) rows.push(["Bolezni z razširjenega seznama", yes.map((c) => EXTRA_CONDITION_LABELS[c]).join(", ")]);
    if (no.length) {
      rows.push([
        yes.length ? "Zanika (razširjeni seznam)" : "Bolezni z razširjenega seznama",
        no.length === EXTRA_CONDITIONS.length ? "Ne (nobene od naštetih)" : `Ne: ${no.map((c) => lowerFirst(EXTRA_CONDITION_LABELS[c])).join(", ")}`,
      ]);
    }
    const heart = ENDOCARDITIS_GROUP.filter((c) => a.extraConditions[c] === true);
    if (heart.length) rows.push(["Pozor", `${heart.map((c) => EXTRA_CONDITION_LABELS[c]).join(", ")}: ${ENDOCARDITIS_NOTE}`]);
  }
  if (show("congenital")) rows.push(...congenitalRows(a.congenital));
  if (show("allergies") && a.allergies !== null) {
    const what = [...allergenList(a), a.allergyText.trim()].filter(Boolean).join(", ");
    rows.push(["Alergije", a.allergies ? `Da${what ? ` — ${what}` : ""}` : "Ne"]);
  }
  if (show("safety")) {
    for (const c of SAFETY_ITEMS) {
      if (a.safety[c] === true) rows.push([SAFETY_LABELS[c], `Da${a.safetyText[c].trim() ? ` — ${a.safetyText[c].trim()}` : ""}`]);
    }
    const no = SAFETY_ITEMS.filter((c) => a.safety[c] === false);
    if (no.length) rows.push(["Varnostna vprašanja — ne", no.map((c) => lowerFirst(SAFETY_LABELS[c])).join("; ")]);
  }
  if (show("medication")) {
  if (a.medications !== null) {
    rows.push(["Zdravila", a.medications ? `Da${a.medicationCount !== null ? `, število: ${short(a.medicationCount)}` : ""}` : "Ne"]);
    const classes = MEDICATION_CLASSES.filter((c) => a.medicationClasses[c]);
    if (classes.length) {
      rows.push(["Skupine zdravil", classes.map((c) => MEDICATION_LABELS[c] + (MEDICATION_WARNINGS[c] ? ` (pozor: ${MEDICATION_WARNINGS[c]})` : "")).join(", ")]);
    }
    const listed = filledMedications(a.medicationList);
    if (listed.length) rows.push(["Zdravila (seznam)", listed.map(medicationLine).join("; ")]);
    if (a.medicationNames.trim()) rows.push([listed.length ? "Druga zdravila" : "Imena in odmerki", a.medicationNames.trim()]);
  }
  if (a.medicationNotes.trim()) rows.push(["Opombe o zdravilih", a.medicationNotes.trim()]);
  }
  if (!rows.length || !hasAnamnesis(a)) return "";
  return historyTable("Anamneza", rows);
}

function hygieneRows(a: AnamnesisData): [string, string][] {
  const rows: [string, string][] = [];
  if (a.brushingPerDay !== null) rows.push(["Umivanje zob", `${short(a.brushingPerDay)}x na dan`]);
  if (a.fluorideToothpaste) rows.push(["Zobna pasta s fluoridom", FLUORIDE_LABELS[a.fluorideToothpaste]]);
  if (a.mouthwash) rows.push(["Ustna voda", FREQUENCY_LABELS[a.mouthwash]]);
  if (a.interdentalBrush) rows.push(["Medzobna ščetka", FREQUENCY_LABELS[a.interdentalBrush]]);
  if (a.floss) rows.push(["Zobna nitka", FREQUENCY_LABELS[a.floss]]);
  if (a.dentistOnlyWhenNeeded) rows.push(["Obiski zobozdravnika", "samo ob težavah"]);
  else if (a.dentistVisitsPerYear !== null) rows.push(["Obiski zobozdravnika", `${short(a.dentistVisitsPerYear)}x na leto`]);
  if (a.cleaningsPerYear !== null) rows.push(["Profesionalna čiščenja", `${short(a.cleaningsPerYear)}x na leto`]);
  if (a.gpVisitsPerYear !== null) rows.push(["Obiski družinskega zdravnika", `${short(a.gpVisitsPerYear)}x na leto`]);
  if (a.handedness) rows.push(["Ročnost", HANDEDNESS_LABELS[a.handedness]]);
  return rows;
}

/** An age in years as "7 let" / "1 leta" (genitive, after "v starosti" and "do starosti"). */
const ageYearsText = (v: number) => `${short(v)} ${v === 1 || !Number.isInteger(v) ? "leta" : "let"}`;

function childHabitText(label: string, h: ChildHabitAnswer): string {
  if (h.had === false) return `${lowerFirst(label)}: ne`;
  if (h.ongoing) return `${lowerFirst(label)}: še traja`;
  if (h.until === null) return `${lowerFirst(label)}: da`;
  return `${lowerFirst(label)}: do starosti ${h.unit === "months" ? `${short(h.until)} mes.` : ageYearsText(h.until)}`;
}

/**
 * Stomatološka anamneza in the order of its tab: complaint, pain, previous
 * treatment, oral hygiene (AnamnesisData), diet, habits (bruxism is the
 * findings flag), family history, development. Filled items only; "" when
 * nothing was entered.
 */
export function buildDentalHistorySection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const a = normalizeAnamnesis(s.anamnesis);
  const d = normalizeDentalHistory(s.dentalHistory);
  const rows: [string, string][] = [];
  const yesNo = (v: boolean) => (v ? "Da" : "Ne");

  if (show("complaint")) {
    if (d.chiefComplaint.trim()) rows.push(["Glavna težava", d.chiefComplaint.trim()]);
    if (d.presentIllness.trim()) rows.push(["Sedanja bolezen", d.presentIllness.trim()]);
    if (a.complaintYears !== null) rows.push(["Trajanje težav", `${short(a.complaintYears)} let`]);
  }

  if (show("pain")) {
    const p = d.pain;
    if (p.status) rows.push(["Status", PAIN_STATUS_LABELS[p.status]]);
    if (p.frequency) {
      const parts = [PAIN_FREQUENCY_LABELS[p.frequency]];
      if (painHasDetails(p)) {
        if (p.intensity !== null) parts.push(`jakost ${p.intensity}/10`);
        if (p.quality) parts.push(PAIN_QUALITY_LABELS[p.quality].toLowerCase());
        if (p.localisation) parts.push(PAIN_LOCALISATION_LABELS[p.localisation].toLowerCase());
        parts.push(...PAIN_CHARACTERS.filter((c) => p.character[c]).map((c) => PAIN_CHARACTER_LABELS[c].toLowerCase()));
      }
      rows.push(["Bolečina", parts.join(", ")]);
    }
    if (painHasDetails(p)) {
      if (p.site.trim()) rows.push(["Mesto bolečine", p.site.trim()]);
      if (p.duration !== null && p.durationUnit) rows.push(["Trajanje bolečine", `${short(p.duration)} ${countForm(p.duration, DURATION_UNIT_FORMS[p.durationUnit])}`]);
      const trig = PAIN_TRIGGERS.filter((c) => p.triggers[c]).map((c) => PAIN_TRIGGER_LABELS[c].toLowerCase());
      if (trig.length) rows.push(["Bolečino izzove", trig.join(", ")]);
      const rel = PAIN_RELIEFS.filter((c) => p.relief[c]).map((c) => PAIN_RELIEF_LABELS[c].toLowerCase());
      if (rel.length) rows.push(["Bolečino ublaži", rel.join(", ")]);
      if (p.notes.trim()) rows.push(["Opombe o bolečini", p.notes.trim()]);
    }
  }

  if (show("treatmentHistory")) {
    const yes: string[] = [];
    const no: string[] = [];
    const add = (label: string, had: boolean | null, detail: string) => {
      if (had === true) yes.push(lowerFirst(label) + (detail ? ` (${detail})` : ""));
      else if (had === false) no.push(lowerFirst(label));
    };
    for (const t of PREVIOUS_TREATMENTS) {
      const detail = [t === "orthodontic" && d.orthoAppliance ? `${ORTHO_APPLIANCE_LABELS[d.orthoAppliance].toLowerCase()} aparat` : "", d.previous[t].text.trim()];
      add(PREVIOUS_TREATMENT_LABELS[t], d.previous[t].had, detail.filter(Boolean).join("; "));
      // The periodontist row follows oral surgery, as on the tab
      if (t === "oralSurgery") add(PERIODONTAL_ROW_LABEL, a.periodontistBefore, d.periodontalText.trim());
    }
    if (yes.length) rows.push(["Dosedanje zdravljenje", yes.join("; ")]);
    if (no.length) rows.push(["Dosedanje zdravljenje — ne", no.join("; ")]);
  }

  if (show("trauma")) {
    if (d.trauma.had !== null) {
      const detail = [d.trauma.ageYears !== null ? `v starosti ${ageYearsText(d.trauma.ageYears)}` : "", d.trauma.text.trim()].filter(Boolean).join(" — ");
      rows.push(["Poškodbe zob, čeljusti ali glave", d.trauma.had ? `Da${detail ? `, ${detail}` : ""}` : "Ne"]);
    }
  }

  if (show("hygiene")) rows.push(...hygieneRows(a));

  if (show("diet")) {
    const parts: string[] = [];
    if (d.mealsPerDay !== null) parts.push(`glavni obroki: ${short(d.mealsPerDay)}`);
    if (d.sugarSnacksPerDay !== null) parts.push(`sladki prigrizki med obroki: ${short(d.sugarSnacksPerDay)}`);
    if (d.sweetDrinksPerDay !== null) parts.push(`sladke ali kisle pijače: ${short(d.sweetDrinksPerDay)}`);
    if (parts.length) rows.push(["Prehrana (na dan)", parts.join("; ")]);
    if (d.dietNotes.trim()) rows.push(["Opombe o prehrani", d.dietNotes.trim()]);
  }

  if (show("parafunctions")) {
    const bx = normalizeFindings(s.findings).flags.bruxism;
    if (bx !== null) {
      const when = [d.bruxismNight ? "nočno" : "", d.bruxismDay ? "dnevno" : ""].filter(Boolean).join(", ");
      rows.push([PATIENT_FLAG_LABELS.bruxism, bx ? `Da${when ? ` (${when})` : ""}` : "Ne"]);
    }
    if (d.nailBiting !== null) rows.push(["Grizenje nohtov", yesNo(d.nailBiting)]);
    if (d.otherHabits.trim()) rows.push(["Druge razvade", d.otherHabits.trim()]);
  }

  if (show("childHabits")) {
    const child = CHILD_HABITS.filter((h) => d.childHabits[h].had !== null).map((h) => childHabitText(CHILD_HABIT_LABELS[h], d.childHabits[h]));
    if (child.length) rows.push(["Navade v otroštvu", child.join("; ")]);
  }

  if (show("familyHistory")) {
    const names = (item: (typeof FAMILY_ITEMS)[number], answer: boolean) => familyRelatives(d, item, answer).map((r) => RELATIVE_LABELS[r].toLowerCase()).join(", ");
    if (familyAny(d) === false) rows.push(["Družinska anamneza", "Ne (nič od naštetega pri materi, očetu, sestrah in bratih)"]);
    else {
      for (const f of FAMILY_ITEMS) {
        const yes = names(f, true);
        const no = names(f, false);
        if (yes || no) rows.push([FAMILY_ITEM_LABELS[f], [yes ? `da: ${yes}` : "", no ? `ne: ${no}` : ""].filter(Boolean).join("; ")]);
      }
    }
    const counts = [
      d.sistersCount !== null ? `sestre: ${d.sistersCount}` : "",
      d.brothersCount !== null ? `bratje: ${d.brothersCount}` : "",
      d.childrenInFamily !== null ? `otrok v družini: ${d.childrenInFamily}` : "",
    ].filter(Boolean);
    if (counts.length) rows.push(["Družina", counts.join(", ")]);
    if (d.familyNotes.trim()) rows.push(["Opombe o družini", d.familyNotes.trim()]);
  }

  if (show("development")) {
    if (d.firstPrimaryToothMonths !== null) rows.push(["Izrast prvega mlečnega zoba", `v starosti ${short(d.firstPrimaryToothMonths)} mes.`]);
    if (d.firstPermanentIncisorYears !== null) rows.push(["Izrast prvega stalnega sekalca", `v starosti ${ageYearsText(d.firstPermanentIncisorYears)}`]);
    const colds = [
      d.coldsPreschool !== null ? `v predšolskem obdobju: ${d.coldsPreschool}` : "",
      d.coldsLastYear !== null ? `v zadnjem letu: ${d.coldsLastYear}` : "",
    ].filter(Boolean);
    if (colds.length) rows.push(["Prehladna obolenja (število)", colds.join("; ")]);
    for (const [label, ev] of [["Odstranitev žrelnice", d.adenoidectomy], ["Odstranitev mandljev", d.tonsillectomy]] as const) {
      if (ev.had !== null) rows.push([label, ev.had ? `Da${ev.ageYears !== null ? `, v starosti ${ageYearsText(ev.ageYears)}` : ""}` : "Ne"]);
    }
    const diseases = [...CHILD_DISEASES.filter((c) => d.childDiseases[c]).map((c) => CHILD_DISEASE_LABELS[c].toLowerCase()), d.childDiseasesOther.trim()].filter(Boolean);
    if (d.childDiseasesUnknown) rows.push(["Otroške bolezni", "Ne ve"]);
    else if (diseases.length) rows.push(["Otroške bolezni", diseases.join(", ")]);
    if (d.schoolHobbies.trim()) rows.push(["Šola in prostočasne dejavnosti", d.schoolHobbies.trim()]);
  }

  return rows.length ? historyTable("Stomatološka anamneza", rows) : "";
}

// ── Fillings ──────────────────────────────────────────────────────

export function buildFillingsSection(s: ExaminationSession): string {
  const sum = summarizeRestorations(s);
  if (!sum.byTooth.length) return "";
  const label = (code: number) => RESTORATION_BRUSHES.find((b) => b.code === code)?.label || RESTORATION_LABELS[code];
  const codes = RESTORATION_BRUSHES.filter((b) => sum.perCode.get(b.code));
  const perCode = codes
    .map((b) => `<tr><td>${b.code}</td><td class="surface-label-cell">${esc(RESTORATION_LABELS[b.code])}</td><td>${sum.perCode.get(b.code)}</td></tr>`)
    .join("");
  const perTooth = sum.byTooth
    .map(
      ({ tooth, items }) =>
        `<tr><td>${tooth}</td><td class="surface-label-cell">${items
          .map((it) => `${esc(label(it.code))}: ${it.surfaces.map((x) => SURFACE_ABBR[x]).join(", ")}`)
          .join("; ")}</td></tr>`
    )
    .join("");
  return `
  <section class="section">
    <h2>Zalivke in druge restavracije</h2>
    <p class="score"><strong>${sum.fillingSurfaces}</strong> ploskev z zalivko · <strong>${sum.sealedTeeth}</strong> zob z zalitimi fisurami</p>
    <table><thead><tr><th>Koda</th><th>Restavracija</th><th>Ploskve</th></tr></thead><tbody>${perCode}</tbody></table>
    <h3>Po zobeh</h3>
    <table><thead><tr><th>Zob</th><th>Restavracije (M, D, B, L, O)</th></tr></thead><tbody>${perTooth}</tbody></table>
  </section>`;
}

// ── Periodontal wound ─────────────────────────────────────────────

export function buildWoundSection(s: ExaminationSession): string {
  const w = computePerioWound(s);
  if (!w) return "";
  const row = (label: string, mm2: number) =>
    `<tr><td class="surface-label-cell">${label}</td><td>${num(mm2)}</td><td>${num(mm2 / 100, 2)}</td></tr>`;
  const basis =
    w.basis === "mean"
      ? "Spol ni izpolnjen — uporabljeno povprečje obsegov zobnega vratu obeh spolov."
      : `Obsegi zobnega vratu za ${w.basis === "male" ? "moške" : "ženske"}.`;
  return `
  <section class="section">
    <h2>Parodontalna rana</h2>
    <table><thead><tr><th></th><th>mm²</th><th>cm²</th></tr></thead><tbody>
      ${row("Parodontalna rana (vsa mesta)", w.total)}
      ${row("Vnetna obremenitev (krvavitev ali > 2 mm)", w.burden)}
      ${row("Krvaveča (aktivna) rana", w.bleeding)}
    </tbody></table>
    <p class="report-note">${basis} Izmerjenih ${w.sitesMeasured} od ${w.sitesPossible} mest. Metoda: Skalerič E, Petelin M,
      Gašpirc B, Skalerič U. Acta Odontol Scand 2012;70:520–528.</p>
  </section>`;
}

// ── Periodontal summaries ─────────────────────────────────────────

export function buildPerioSummarySection(s: ExaminationSession): string {
  const p = computePerioSummary(s);
  const f = p.furcation;
  const marked = (x: ToothShare | null) => !!x && x.teeth > 0;
  const mob = computeMobility(s);
  const loss = computeToothLoss(s);
  if (p.sitesMeasured === 0 && p.rec.sites === 0 && mob.recorded === 0 && !loss.lost.length && f.teethAffected === 0 && !marked(p.api) && !marked(p.sbi)) return "";
  const band = (label: string, x: BandCount) =>
    `<tr><td class="surface-label-cell">${label}</td><td>${x.count}</td><td>${num(x.pct)} %</td></tr>`;
  const ppd =
    p.sitesMeasured > 0
      ? `
    <p class="score">Povprečna globina <strong>${num(p.ppdMean as number, 2)} mm</strong> · največja <strong>${num(p.ppdMax as number)} mm</strong>
      · izmerjenih ${p.sitesMeasured} od ${p.sitesPossible} mest · BOP (FMBS) ${num(p.bop.pct)} %</p>
    <table><thead><tr><th>Globina sondiranja</th><th>Mest</th><th>Delež</th></tr></thead><tbody>
      ${band("&lt; 4 mm", p.bands.lt4)}
      ${band("4 do &lt; 6 mm", p.bands.from4to6)}
      ${band("&#8805; 6 mm", p.bands.ge6)}
      ${band("&#8805; 5 mm", p.bands.ge5)}
      ${band("&#8805; 5,5 mm (CPITN 4)", p.bands.ge5_5)}
    </tbody></table>`
      : "";
  const mm = (v: number | null, d = 1) => (v === null ? "–" : `<strong>${num(v, d).replace(/^-/, "−")} mm</strong>`);
  const recCal =
    p.rec.sites > 0
      ? `
    <p class="score">Recesije: povprečje ${mm(p.rec.mean, 2)} · največ ${mm(p.rec.max)} · izmerjenih ${p.rec.sites} mest</p>
    <p class="score">CAL (globina + recesija): ${
      p.cal.sites > 0
        ? `povprečje ${mm(p.cal.mean, 2)} · največ ${mm(p.cal.max)} · interdentalno največ ${mm(p.calInterdentalMax)}${
            p.calInterdentalMaxTooth !== null ? ` (zob ${p.calInterdentalMaxTooth})` : ""
          } · ${p.cal.sites} mest z obema meritvama`
        : "ni mest z vpisano globino in recesijo"
    }</p>`
      : "";
  const mobLine = mob.recorded
    ? `<p class="score">Majavost (Miller): ocenjenih ${mob.recorded} zob · stopnja 1: <strong>${mob.grade[1]}</strong> · stopnja 2: <strong>${mob.grade[2]}</strong>
      · stopnja 3: <strong>${mob.grade[3]}</strong>${mob.ge2Teeth.length ? ` · zobje s stopnjo &#8805; 2: ${mob.ge2Teeth.join(", ")}` : ""}</p>`
    : "";
  const causes = TOOTH_LOSS_CAUSES.filter((c) => loss.byCause[c].length).map(
    (c) => `${TOOTH_LOSS_CAUSE_LABELS[c]} <strong>${loss.byCause[c].length}</strong> (${loss.byCause[c].join(", ")})`
  );
  if (loss.noCause.length) causes.push(`brez navedenega vzroka <strong>${loss.noCause.length}</strong> (${loss.noCause.join(", ")})`);
  const lossLine = loss.lost.length
    ? `<p class="score">Izgubljeni stalni zobje: <strong>${loss.lost.length}</strong> · ${causes.join(" · ")}</p>`
    : "";
  const furc = f.teethAffected
    ? `<p class="score">Razcepišča: vhodov stopnje 1: <strong>${f.grade1}</strong> · stopnje 2: <strong>${f.grade2}</strong>
      · stopnje 3: <strong>${f.grade3}</strong> · zob s prizadetostjo: <strong>${f.teethAffected}</strong></p>`
    : "";
  const share = (x: ToothShare | null) => (x ? `<strong>${num(x.pct)} %</strong> (${x.teeth} od ${x.of} zob)` : "–");
  const apiSbi =
    p.api || p.sbi
      ? `<p class="score">API (aproksimalni plak, iz VPI): ${share(p.api)} · SBI (zobje s krvavitvijo dlesni, iz GBI): ${share(p.sbi)}</p>`
      : "";
  const t28 = p.teethPresent28 !== null ? ` · brez tretjih molarjev (osnova 28): ${p.teethPresent28} prisotnih, ${p.teethMissing28} manjka` : "";
  return `
  <section class="section">
    <h2>Parodontalni povzetek</h2>
    ${ppd}
    ${recCal}
    ${mobLine}
    ${lossLine}
    ${furc}
    ${apiSbi}
    <p class="report-note">Zobje: ${p.teethPresent} prisotnih${t28}. Mesta na manjkajočih zobeh in vsadkih niso šteta.</p>
  </section>`;
}

// ── Klinični izvid (slice 10), split over three tabs on 2026-12-02 ─────

const row2 = (k: string, v: string) => `<tr><td class="surface-label-cell">${k}</td><td>${v}</td></tr>`;

const teethList = (ts: number[]) => (ts.length ? `<strong>${ts.length}</strong> (${ts.join(", ")})` : "0");

/** Per-patient flags printed under Ohranjenost; bruxism and soft tissue moved to other tabs in P2. */
const PRESERVATION_FLAGS = PATIENT_FLAGS.filter((k) => k !== "bruxism" && k !== "softTissue");

/** Ohranjenost/anomalije: fracture and wear per tooth, and the per-patient findings. */
export function buildPreservationSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const f = normalizeFindings(s.findings);
  const x = summarizeFindings(s);
  const c7 = code7Teeth(s);
  const eff = inadequateFillingsEffective(s);
  const teeth = teethList;
  const toothLines = !show("toothFindings") ? "" :
    x.fracture.length || x.wearRecorded
      ? `<p class="score">Fraktura: ${teeth(x.fracture)}</p>
    ${x.wearRecorded ? `<p class="score">Obraba (0–3): ocenjenih ${x.wearRecorded} zob · stopnja 1: ${teeth(x.wear[1])} · stopnja 2: ${teeth(x.wear[2])} · stopnja 3: ${teeth(x.wear[3])}</p>` : ""}`
      : "";
  const rows: string[] = [];
  if (show("patientFindings")) {
  if (eff !== null)
    rows.push(row2(PATIENT_FLAG_LABELS.inadequateFillings, `${eff ? "da" : "ne"}${
      f.flags.inadequateFillings === null ? " (iz ICDAS kode 7)" : ""}${c7.length ? ` · koda 7: ${c7.join(", ")}` : ""}`));
  for (const k of PRESERVATION_FLAGS) {
    if (k === "inadequateFillings" || f.flags[k] === null) continue;
    rows.push(row2(PATIENT_FLAG_LABELS[k], f.flags[k] ? "da" : "ne"));
  }
  }
  if (!toothLines && !rows.length) return "";
  return `
  <section class="section">
    <h2>Ohranjenost zob in anomalije</h2>
    ${toothLines}
    ${rows.length ? `<table><tbody>${rows.join("")}</tbody></table>` : ""}
  </section>`;
}

/** KEP / DMFT (P6): totals for permanent and primary teeth, the K / E / P teeth, activity, and where the values came from. */
export function buildDmftSection(s: ExaminationSession, _show: ShowComp = SHOW_ALL): string {
  const perm = kepTotals(s, false), prim = kepTotals(s, true);
  if (!perm && !prim) return "";
  const act = kepActivityTeeth(s);
  const actOf = new Map<number, string>();
  for (const a of ["active", "inactive"] as const) for (const t of act[a]) actOf.set(t, KEP_ACTIVITY_LABELS[a]);
  const withAct = (ts: number[]) => (ts.length ? `<strong>${ts.length}</strong> (${ts.map((t) => (actOf.has(t) ? `${t} ${actOf.get(t)}` : String(t))).join(", ")})` : "0");
  const rows: string[] = [];
  const block = (name: string, x: KepTotals, l: [string, string, string]) => {
    rows.push(row2(name, `<strong>${x.dmft}</strong> (${l[0]} ${x.d}, ${l[1]} ${x.m}, ${l[2]} ${x.f}); ocenjenih zob ${x.assessed}`));
    if (x.d) rows.push(row2(`${l[0]} — kariozni`, withAct(x.teeth.D)));
    if (x.m) rows.push(row2(`${l[1]} — manjkajoči zaradi kariesa`, teethList(x.teeth.M)));
    if (x.f) rows.push(row2(`${l[2]} — zaliti`, teethList(x.teeth.F)));
  };
  if (perm) block("KEP (stalni zobje)", perm, ["K", "E", "P"]);
  if (prim) block("kep (mlečni zobje)", prim, ["k", "e", "p"]);
  const order = kepChartOrder(s);
  const fromIcdas = order.filter((t) => kepTooth(s, t).from === "icdas").length;
  const fromSimple = order.filter((t) => kepTooth(s, t).from === "simple").length;
  const src = [fromIcdas ? `iz ICDAS ${fromIcdas} zob (K = koda kariesa ${DMFT_D_THRESHOLD} ali več)` : "", fromSimple ? `poenostavljen vnos ${fromSimple} zob` : ""].filter(Boolean).join("; ");
  if (src) rows.push(row2("Vir", src));
  return `
  <section class="section">
    <h2>KEP (DMFT)</h2>
    <table><tbody>${rows.join("")}</tbody></table>
  </section>`;
}

/**
 * Caries risk (P12): the examiner's level beside the program's suggestion and
 * what it read. Printed only when the examiner entered something, so an
 * unreviewed suggestion never reaches a report on its own.
 */
export function buildCariesRiskSection(s: ExaminationSession, _show: ShowComp = SHOW_ALL): string {
  const d = normalizeCariesRisk(s.cariesRisk);
  if (!hasCariesRisk(d)) return "";
  const g = suggestCariesRisk(s);
  const differs = d.level !== null && g.level !== null && d.level !== g.level;
  const missing = riskMissingText(g.missing);
  return `
  <section class="section">
    <h2>Tveganje za karies</h2>
    <p class="score">Ocena izvajalca: <strong>${d.level ? `${riskLevelText(d.level)} tveganje` : "ni izbrana"}</strong>${differs ? " (razlikuje se od predloga)" : ""}</p>
    <p class="score">Predlog programa: ${g.level ? `<strong>${riskLevelText(g.level)} tveganje</strong>` : "ni predloga"}. ${esc(g.rule)}</p>
    ${g.facts.length ? `<ul class="report-list">${g.facts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${missing ? `<p class="report-note">${esc(missing)}</p>` : ""}
    ${d.note.trim() ? `<p class="report-note">Opomba: ${esc(d.note.trim())}</p>` : ""}
    <p class="report-note">Predlog: visoko pri ${RISK_HIGH_LESIONS} ali več lezijah (novih v zadnjem letu ali zob s kariesom zdaj) ali pri lezijah ob pogostih sladkih vnosih (več kot ${SUGAR_FREQUENT_ABOVE} na dan); srednje pri eni ali dveh lezijah ali le pri pogostih sladkih vnosih; nizko brez obojega.</p>
  </section>`;
}

/** Item numbers as a list for a sentence: "1–6, 8, 13, 15". */
function itemRanges(ns: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < ns.length; i++) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    out.push(j - i >= 2 ? `${ns[i]}–${ns[j]}` : ns.slice(i, j + 1).join(", "));
    i = j;
  }
  return out.join(", ");
}

/** Heading of one respondent's block; a parent's basic data follow on their own line when entered. */
function respondentHeading(s: ExaminationSession, r: string, label: string): string {
  const parents = normalizeParents(s.parents);
  const line = r === "parent1" || r === "parent2" ? parentLine(parents[r]) : "";
  return `<h3>${esc(label)}</h3>${line ? `<p class="report-note">${esc(line)}</p>` : ""}`;
}

/** CHASQ-SI (P13): per respondent the two group scores and the total as in the scoring workbook, and the answers. Printed once an item is answered. */
export function buildChasqSection(s: ExaminationSession, _show: ShowComp = SHOW_ALL): string {
  const d = effectiveChasq(s);
  const who = chasqAnswered(d);
  if (!who.length) return "";
  const blocks = who.map((r) => {
    const form = chasqForm(r, d.condition);
    const asked = d[r].filter((_, i) => i < d[r].length - 1 || !form || form.item15);
    return `
    ${respondentHeading(s, r, CHASQ_RESPONDENT_LABELS[r])}
    <table><tbody>
      ${chasqScoreLines(d, r).map((l) => row2(esc(l.label), esc(l.text))).join("")}
      ${row2("Odgovori (0–10; 10 je najugodnejši odgovor)", asked.map((v, i) => `${i + 1}: ${v === null ? "—" : v}`).join(", "))}
    </tbody></table>`;
  });
  const notes = who.map((r) => chasqItem15Note(r, d.condition)).filter((n, i, all) => n && all.indexOf(n) === i);
  return `
  <section class="section">
    <h2>${esc(CHASQ_TITLE)}</h2>
    <p class="score">${esc(chasqConditionText(d))}</p>
    ${blocks.join("")}
    ${notes.map((n) => `<p class="report-note">${esc(n)}</p>`).join("")}
    <p class="report-note">${esc(CHASQ_GROUP1_LABEL)}: vprašanja ${itemRanges(CHASQ_GROUP1)}. ${esc(CHASQ_GROUP2_LABEL)}: vprašanja ${itemRanges(CHASQ_GROUP2)}. Pri manjkajočih odgovorih je vsota skupine preračunana na polno število njenih vprašanj.</p>
  </section>`;
}

/** RS-14 (P13): per respondent the total once all 14 statements are answered, and the answers. No score bands. */
export function buildRs14Section(s: ExaminationSession, _show: ShowComp = SHOW_ALL): string {
  const d = normalizeRs14(s.rs14);
  const who = rs14Answered(d);
  if (!who.length) return "";
  const blocks = who.map((r) => {
    const sc = rs14Score(d, r);
    const total = sc.total !== null
      ? `<strong>${sc.total}</strong> (možno ${RS14_TOTAL_MIN}–${RS14_TOTAL_MAX})`
      : `ni izračunano: odgovorjenih ${sc.answered} od ${RS14_ITEM_COUNT} trditev; rezultat se izračuna, ko so odgovorjene vse`;
    return `
    ${respondentHeading(s, r, RS14_RESPONDENT_LABELS[r])}
    <table><tbody>
      ${row2("Skupaj", total)}
      ${row2(`Odgovori (1 ${esc(RS14_LOW_ANCHOR)}, 7 ${esc(RS14_HIGH_ANCHOR)})`, d[r].map((v, i) => `${i + 1}: ${v === null ? "—" : v}`).join(", "))}
    </tbody></table>`;
  });
  return `
  <section class="section">
    <h2>${esc(RS14_TITLE)}</h2>
    ${blocks.join("")}
    <p class="report-note">Višji rezultat pomeni večjo žilavost. Rezultat ni razvrščen v razrede. ${esc(RS14_CREDIT)}</p>
  </section>`;
}

/** BEWE (P6): sextant scores, the sum with its risk level, and the scored teeth. */
export function buildBeweSection(s: ExaminationSession, _show: ShowComp = SHOW_ALL): string {
  const d = normalizeBewe(s.bewe);
  const r = beweResult({ ...s, bewe: d });
  if (!r) return "";
  const sx = BEWE_SEXTANT_LABELS.map((l, i) => `${l}: ${r.sextants[i] ?? (r.withTeeth[i] ? "ni ocene" : "brez zob")}`).join(" · ");
  const teeth = Object.keys(d.teeth).map(Number).filter((t) => {
    const x = d.teeth[t as keyof typeof d.teeth] as BeweTooth;
    return BEWE_SURFACES.some((sf) => (x[sf] ?? 0) > 0);
  });
  const toothText = (t: number) => {
    const x = d.teeth[t as keyof typeof d.teeth] as BeweTooth;
    return `${t} ${BEWE_SURFACES.filter((sf) => x[sf] !== undefined).map((sf) => `${BEWE_SURFACE_SHORT[sf]} ${x[sf]}`).join(", ")}`;
  };
  const rows = [
    row2("Sekstanti", sx),
    row2("Vsota", r.sum !== null ? `<strong>${r.sum}</strong> (0–18) — ${BEWE_RISK_LABELS[r.risk!]}` : "ni ocenjen vsak sekstant z zobmi"),
    row2("Zobje z obrabo", teeth.length ? kepOrder(s, teeth).map(toothText).join("; ") : "ni zob z oceno nad 0"),
  ];
  return `
  <section class="section">
    <h2>Erozivna obraba (BEWE)</h2>
    <table><tbody>${rows.join("")}</tbody></table>
  </section>`;
}

/**
 * Načrt zdravljenja (P14): the paper grid with the planned teeth only and the
 * columns in use, the meaning of the codes used, the prosthesis per jaw, and
 * the general part.
 */
export function buildTreatmentPlanSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const d = normalizeTreatmentPlan(s.treatmentPlan);
  const s2 = { ...s, treatmentPlan: d };
  const x = summarizePlan(s2);
  let body = "";
  if (show("planTeeth") && x.teeth.length) {
    const teeth = kepOrder(s2, x.teeth) as FdiToothNumber[];
    const groups = PLAN_GROUPS.filter((g) => x.byGroup[g].length);
    const notes = teeth.some((t) => getPlanTooth(s2, t).note);
    const used = new Set(teeth.map((t) => getPlanTooth(s2, t).codes || []).reduce((a, b) => a.concat(b), []));
    const legend = groups
      .map((g) => `${PLAN_GROUP_LABELS[g]}: ${PLAN_CODES.filter((c) => c.group === g && used.has(c.code)).map((c) => `${c.short} ${c.label}`).join(", ")}`)
      .join(". ");
    body += `<table><thead><tr><th>Zob</th>${groups.map((g) => `<th>${PLAN_GROUP_LABELS[g]}</th>`).join("")}${notes ? "<th>Opombe</th>" : ""}</tr></thead><tbody>${teeth
      .map((t) => {
        const e = getPlanTooth(s2, t);
        return `<tr><td>${t}</td>${groups.map((g) => `<td>${planGroupText(e, g)}</td>`).join("")}${notes ? `<td>${esc(e.note || "")}</td>` : ""}</tr>`;
      })
      .join("")}</tbody></table>`;
    if (legend) body += `<p class="report-note">${legend}.</p>`;
  }
  const rows: string[] = [];
  if (show("planRemovable")) {
    for (const j of JAWS) {
      const r = planRemovableText(s2, j);
      if (r) rows.push(row2(`Snemna protetika, ${JAW_SHORT[j]}`, r));
    }
  }
  if (show("planGeneral") && hasPlanGeneral(d)) {
    if (d.systemic.trim()) rows.push(row2("Sistemska faza", esc(d.systemic.trim()).replace(/\n/g, " <br>")));
    if (d.text.trim()) rows.push(row2("Opis načrta", esc(d.text.trim()).replace(/\n/g, " <br>")));
    if (d.recall !== null) rows.push(row2("Kontrola", recallText(d.recall)));
  }
  if (rows.length) body += `<table><tbody>${rows.join("")}</tbody></table>`;
  if (!body) return "";
  // The warning about a complete prosthesis belongs to the prosthesis, the others to the teeth
  const warnings = planWarnings(s2).filter((w) => show(/^(ZTP|STP)/.test(w) ? "planRemovable" : "planTeeth"));
  return `
  <section class="section">
    <h2>Načrt zdravljenja</h2>
    ${body}
    ${warnings.map((w) => `<p class="report-note">Opozorilo: ${w}</p>`).join("")}
  </section>`;
}

/** Teeth in the chart's reading order. */
function kepOrder(s: ExaminationSession, ts: number[]): number[] {
  const set = new Set(ts);
  return kepChartOrder(s).filter((t) => set.has(t));
}

/** Okluzija (P5): rows in the tab's order; the single Angle class and bite of slice 10 print while the new entries are empty. */
export function buildOcclusionSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const f = normalizeFindings(s.findings);
  const d = normalizeOcclusion(s.occlusion);
  const rows: string[] = [];
  const add = (k: string, v: string) => rows.push(row2(k, esc(v)));
  const sdec = (v: number) => num(v).replace(/^-/, "−");
  const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const bySide = <T extends string>(r: Record<OcSide, T | null>, labels: Record<T, string>, low = false) =>
    OC_SIDES.filter((x) => r[x]).map((x) => `${OC_SIDE_LABELS[x]} ${low ? lower(labels[r[x] as T]) : labels[r[x] as T]}`).join(", ");
  let hint = "";

  if (show("occSagittal")) {
    if (d.molar.right || d.molar.left) {
      const w = worseMolarClass(d);
      add("Molarni odnos (Angle)", bySide(d.molar, SIDE_CLASS_LABELS) +
        (d.molar.right && d.molar.left && d.molar.right !== d.molar.left ? (w ? `; bolnikova vrednost (slabša stran) ${SIDE_CLASS_LABELS[w]}` : "; strani v nasprotni smeri") : ""));
    } else if (f.angleClass) add("Angleov razred", `${ANGLE_LABELS[f.angleClass]} (en razred za obe strani)`);
    if (d.class2Division) add("Razdelek razreda II", CLASS2_DIVISION_LABELS[d.class2Division]);
    if (d.canine.right || d.canine.left) add("Odnos podočnikov", bySide(d.canine, SIDE_CLASS_LABELS));
    if (d.terminalPlane.right || d.terminalPlane.left) add("Končna ravnina mlečnih molarjev", bySide(d.terminalPlane, TERMINAL_PLANE_LABELS, true));
  }

  if (show("occOverjet")) {
    const ojCat = overjetCatEffective(d), obCat = overbiteCatEffective(d);
    if (d.overjetMm !== null) add("Sagitalna stopnica", `${sdec(d.overjetMm)} mm, ${lower(OVERJET_CAT_LABELS[ojCat!])}`);
    else if (ojCat) add("Sagitalna stopnica", lower(OVERJET_CAT_LABELS[ojCat]));
    if (d.overbiteMm !== null) add("Incizalni previs", `${sdec(d.overbiteMm)} mm, ${lower(OVERBITE_CAT_LABELS[obCat!])}`);
    else if (obCat) add("Incizalni previs", lower(OVERBITE_CAT_LABELS[obCat]));
    else {
      if (f.openBiteMm !== null) add("Odprti griz", `${num(f.openBiteMm)} mm`);
      if (f.deepBiteMm !== null) add("Globoki griz", `${num(f.deepBiteMm)} mm`);
    }
    const h = biteHintsFrom3D(s);
    if (h) hint = `<p class="report-note">Iz 3D posnetka: ${esc(biteHintsText(h, sdec))}.</p>`;
  }

  if (show("occMidline")) {
    const shift = (label: string, m: { side: OcSide | null; mm: number | null }) =>
      m.mm === null && !m.side ? "" : m.mm === 0 ? `${label} na sredini` : `${label}${m.side ? ` v ${OC_SIDE_LABELS[m.side]}` : ""}${m.mm !== null ? ` ${num(m.mm)} mm` : ""}`;
    const disc = midlineDiscrepancyEffective(d);
    const mid = [shift("zgornja", d.midlineUpper), shift("spodnja", d.midlineLower),
      disc !== null ? `neskladje ${num(disc)} mm${d.midlineDiscrepancyMm === null ? " (iz zamikov)" : ""}` : ""].filter(Boolean);
    if (mid.length) add("Središčnica", mid.join("; "));
    if (d.guidance.right || d.guidance.left) add("Vodenje", bySide(d.guidance, GUIDANCE_LABELS, true));
  }

  if (show("occCrowding")) {
    const crowd = OC_JAWS.flatMap((j) => SEGMENTS.filter((g) => d.crowding[j][g]).map((g) => `${JAW_LABELS[j]} ${SEGMENT_SHORT[g]} ${lower(SEVERITY_LABELS[d.crowding[j][g]!])}`));
    if (crowd.length) add("Tesnoba", crowd.join(", "));
    const gaps = SPACE_SPOTS.filter((k) => d.spacing[k]).map((k) => lower(SPACE_SPOT_LABELS[k]));
    if (gaps.length) add("Vrzeli", gaps.join(", "));
    const col = QUADRANTS.filter((q) => d.collapsedSupport[q]);
    if (col.length) add("Kolabirana podporna cona", `kvadrant ${col.join(", ")}`);
    if (d.toothExchange) add("Potek menjave zob", lower(TOOTH_EXCHANGE_LABELS[d.toothExchange]));
  }

  if (show("archForm")) {
    if (d.archUpper) add("Oblika zgornjega loka", lower(UPPER_ARCH_LABELS[d.archUpper]));
    if (d.archLower) add("Oblika spodnjega loka", lower(LOWER_ARCH_LABELS[d.archLower]));
  }

  if (show("occlusionTeeth")) {
    const lab = (p: number) => positionLabel(s, p);
    const [up, low] = CROSSBITE_ROWS;
    const pairs = up.flatMap((u, i) => (d.crossbite[String(u)] || d.crossbite[String(low[i])] ? [`${lab(u)}/${lab(low[i])}`] : []));
    if (pairs.length) add("Križni griz v IKS", `${pairs.length} (${pairs.join(", ")})`);
    const grid = (rowsOf: number[][], m: Record<string, string | number>, fmt: (v: string | number) => string) =>
      rowsOf.flat().filter((p) => m[String(p)] !== undefined).map((p) => `${lab(p)} ${fmt(m[String(p)])}`).join(", ");
    const sag = grid(SAGITTAL_ROWS, d.sagittal, String);
    if (sag) add("Sagitalno (D / S / M)", sag);
    const tr = grid(TRANSVERSE_ROWS, d.transverse, String);
    if (tr) add("Transverzalno (S / K / BN / ON)", tr);
    const ob = grid(OPEN_BITE_ROWS, d.openBite, (v) => `${num(v as number)} mm`);
    if (ob) add("Odprt griz po zobeh", ob);
  }

  if (show("hb")) {
    const r = hbResult(s, d);
    if (r && r.total.scored) {
      const hbv = (v: number) => (v > 0 ? `+${v}` : String(v).replace("-", "−"));
      const part = (label: string, x: { value: number | null; scored: number; units: number; min: number; max: number } | null) =>
        !x ? "" : `${label} ${x.value !== null ? hbv(x.value) : `ocenjenih ${x.scored} od ${x.units}`} (razpon ${hbv(x.min)} do ${hbv(x.max)})`;
      const side = r.cleft === "right" || r.cleft === "left" ? OC_SIDE_LABELS[r.cleft] : "";
      add(`Huddart–Bodenham, ${lower(HB_VERSION_LABELS[r.version])}`, [part("skupaj", r.total), part("spredaj", r.anterior), part("zadaj", r.posterior),
        part(`zadaj na strani razcepa (${side})`, r.posteriorCleft), part("zadaj na drugi strani", r.posteriorNonCleft)].filter(Boolean).join("; "));
      if (r.cleft) add("Stran razcepa", lower(CLEFT_SIDE_LABELS[r.cleft]) + (r.cleftSource === "scan" ? " (iz zavihka 3D)" : r.cleftSource === "anamnesis" ? " (iz anamneze)" : ""));
      const units = hbUnits(sessionDentition(s), r.version).filter((p) => d.hbScores[String(p)] !== undefined);
      add("HB po zobeh", units.map((p) => `${positionLabel(s, p)} ${hbv(d.hbScores[String(p)])}`).join(", "));
    }
  }

  if (show("dentalAge") && d.dentalAgeYears !== null) {
    const g = dentalAgeGap(s, d);
    add("Zobna starost", `${num(d.dentalAgeYears)} let${d.dentalAgeMethod ? ` (${DENTAL_AGE_METHOD_LABELS[d.dentalAgeMethod]})` : ""}${
      g ? `; kronološka ${num(g.age)} let; razlika ${g.gap > 0 ? "+" : ""}${sdec(g.gap)} leta` : ""}`);
  }

  if (show("orthoDiagnosis")) {
    if (d.panoramicNotes.trim()) add("Ortopan: druge nepravilnosti", d.panoramicNotes.trim());
    if (d.summaryDiagnosis.trim()) add("Povzetek diagnoze", d.summaryDiagnosis.trim());
    if (f.functionalDiagnosis.trim()) add("Funkcijska diagnoza", f.functionalDiagnosis.trim());
    if (d.triage) add("Nadaljnja obravnava", lower(TRIAGE_LABELS[d.triage]) + (d.triage === "mild" && d.triageEf.trim() ? ` (EF = ${d.triageEf.trim()})` : ""));
  }

  if (!rows.length && !hint) return "";
  return `
  <section class="section">
    <h2>Okluzija</h2>
    ${rows.length ? `<table><tbody>${rows.join("")}</tbody></table>` : ""}
    ${hint}
  </section>`;
}

/** Endodontija (P7): counts, then one row per tooth with an entry, in chart order. */
export function buildEndoSection(s: ExaminationSession, _show: ShowComp = SHOW_ALL): string {
  const teeth = kepChartOrder(s).filter((t) => endoAllowed(s, t) && (Object.keys(getEndoTooth(s, t)).length > 0 || vitalAnswer(s, t) !== undefined));
  if (!teeth.length) return "";
  const x = summarizeEndo(s);
  const pm = (v: boolean) => (v ? "+" : "−");
  const rows: string[] = [];
  if (x.nonVital.length) rows.push(row2("Avitalni zobje", teethList(x.nonVital) + (x.nonVitalFromTests.length ? `; iz testov: ${x.nonVitalFromTests.join(", ")}` : "")));
  if (x.vital.length) rows.push(row2("Vitalni zobje", teethList(x.vital)));
  if (x.percussionPos.length) rows.push(row2("Perkusija pozitivna", teethList(x.percussionPos)));
  if (x.palpationPos.length) rows.push(row2("Apikalna palpacija pozitivna", teethList(x.palpationPos)));
  if (x.rootFilled.length) rows.push(row2("Koreninsko polnjeni", teethList(x.rootFilled)));
  if (x.lesion.length) rows.push(row2("Periapikalna lezija", teethList(x.lesion)));
  if (x.paiTeeth) rows.push(row2("PAI", `ocenjen na ${x.paiTeeth} zob${x.paiTeeth === 1 ? "u" : "eh"}; največji <strong>${x.paiMax}</strong>${x.paiFrom3.length ? `; 3 ali več: ${x.paiFrom3.join(", ")}` : ""}`));
  for (const t of teeth) {
    const e = getEndoTooth(s, t);
    const v = vitality(s, t);
    const parts = [
      v.vital === null ? "" : `${v.vital ? "vitalen" : "avitalen"}${v.from === "tests" ? " (iz testov)" : ""}`,
      e.cold !== undefined ? `hladno ${pm(e.cold)}` : "",
      e.ept !== undefined ? (e.ept === "none" ? "EPT brez odziva" : `EPT ${String(e.ept).replace(".", ",")}`) : "",
      e.percussion !== undefined ? `perkusija ${pm(e.percussion)}` : "",
      e.palpation !== undefined ? `apikalna palpacija ${pm(e.palpation)}` : "",
      e.rootFilled ? "koreninsko polnjen" : "",
      e.lesion !== undefined ? (e.lesion ? "periapikalna lezija" : "brez periapikalne lezije") : "",
      e.pai !== undefined ? `PAI ${e.pai}` : "",
      endoDxText(e) ? `diagnoza: ${endoDxText(e)}` : "",
    ].filter(Boolean);
    rows.push(row2(`Zob ${t}`, parts.join("; ")));
  }
  return `
  <section class="section">
    <h2>Endodontija</h2>
    <table><tbody>${rows.join("")}</tbody></table>
  </section>`;
}

/** KEP totals on Endodontija (P7): printed only when the KEP chart on ICDAS is not printed. */
export function buildEndoKepSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  if (show("dmft")) return "";
  const perm = kepTotals(s, false), prim = kepTotals(s, true);
  const line = (name: string, x: KepTotals | null, l: [string, string, string]) =>
    x ? row2(name, `<strong>${x.dmft}</strong> (${l[0]} ${x.d}, ${l[1]} ${x.m}, ${l[2]} ${x.f}); ocenjenih zob ${x.assessed}`) : "";
  const rows = line("KEP (stalni zobje)", perm, ["K", "E", "P"]) + line("kep (mlečni zobje)", prim, ["k", "e", "p"]);
  if (!rows) return "";
  return `
  <section class="section">
    <h2>KEP</h2>
    <table><tbody>${rows}</tbody></table>
  </section>`;
}

/** Protetika: inadequate prosthetic work per tooth (moved from Ohranjenost in P2). */
/** Protetika: Kennedy class, inadequate prosthetics, dentures, ridge, freeway space (P9). */
export function buildProsthoSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const d = normalizeProstho(s.prostho);
  const rows: string[] = [];
  const notes: string[] = [];
  if (show("kennedy")) {
    const eff = JAWS.map((j) => effectiveKennedy(s, j));
    // Two jaws without a gap (computed) say nothing worth printing
    if (eff.some((e) => e.kennedy && (e.source === "override" || e.kennedy.cls !== "none"))) {
      JAWS.forEach((j) => {
        const t = kennedyText(s, j);
        if (t) rows.push(row2(`Kennedyjev razred, ${JAW_SHORT[j]}`, esc(t)));
      });
      if (eff.some((e) => e.computed)) notes.push("Kennedyjev razred je izračunan iz zobne karte po Applegatovih pravilih: manjkajoči tretji molarji se ne upoštevajo, vsadki in mostovni členi štejejo kot zobje.");
    }
  }
  if (show("prosthetics")) {
    const x = summarizeFindings(s);
    if (x.inadequateProsthetic.length) rows.push(row2("Neustrezna protetika", teethList(x.inadequateProsthetic)));
  }
  if (show("dentures")) {
    for (const j of JAWS) {
      const t = dentureText(d.denture[j]);
      if (t) rows.push(row2(`Proteza, ${JAW_SHORT[j]}`, esc(t)));
    }
  }
  if (show("ridge")) {
    for (const j of JAWS) {
      const t = ridgeText(d.ridge[j]);
      if (t) rows.push(row2(`Brezzobi greben, ${JAW_SHORT[j]}`, esc(t)));
    }
  }
  if (show("freeway") && d.freewayMm !== null) rows.push(row2("Interokluzalni prostor v mirovnem položaju", `${String(d.freewayMm).replace(".", ",")} mm`));
  if (!rows.length) return "";
  return `
  <section class="section">
    <h2>Protetika</h2>
    <table><tbody>${rows.join("")}</tbody></table>
    ${notes.map((n) => `<p class="report-note">${n}</p>`).join("")}
  </section>`;
}

/** Ekstraoralni pregled: trismus and jaw movements (from Kserostomija/Trizmus in P2). */
export function buildExtraoralSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const d = normalizeExtraoral(s.extraoral);
  const rows: string[] = [];
  const add = (k: string, v: string) => rows.push(row2(k, esc(v)));
  const answer = (a: { had: boolean | null; text: string }) => (a.had ? `Da${a.text.trim() ? ` — ${a.text.trim()}` : ""}` : "Ne");
  const sidesOf = (r: Record<Side, boolean>) => SIDES.filter((x) => r[x]).map((x) => SIDE_LABELS[x]).join(", ");

  if (show("vitalSigns")) {
    if (d.systolic !== null && d.diastolic !== null) {
      add("Krvni tlak", `${d.systolic}/${d.diastolic} mmHg${bpRaised(d) ? " — povišan (140/90 mmHg ali več); meritev ponoviti" : ""}`);
    } else if (d.systolic !== null) add("Krvni tlak", `sistolični ${d.systolic} mmHg`);
    else if (d.diastolic !== null) add("Krvni tlak", `diastolični ${d.diastolic} mmHg`);
    if (d.pulse !== null) add("Pulz", `${d.pulse}/min`);
    if (d.temperatureC !== null) add("Telesna temperatura", `${num(d.temperatureC)} °C`);
  }

  if (show("face")) {
    const shape = FACE_SHAPES.filter((f) => d.faceShape[f]).map((f) => FACE_SHAPE_LABELS[f].toLowerCase());
    if (shape.length) add("Oblika obraza", shape.join(", "));
    if (d.asymmetry.had !== null) add("Asimetrija obraza", answer(d.asymmetry));
    if (d.profile) add("Obrazni profil", FACE_PROFILE_LABELS[d.profile].toLowerCase());
    if (d.otherFindings.trim()) add("Druge ugotovitve", d.otherFindings.trim());
  }

  if (show("nodesGlands")) {
    if (d.lymphNodes) add("Bezgavke", NODE_LABELS[d.lymphNodes].toLowerCase() + (d.lymphNodesText.trim() ? ` — ${d.lymphNodesText.trim()}` : ""));
    if (d.thyroid) add("Ščitnica", THYROID_LABELS[d.thyroid].toLowerCase());
    if (d.salivaryGlands) add("Velike žleze slinavke", NODE_LABELS[d.salivaryGlands].toLowerCase() + (d.salivaryGlandsText.trim() ? ` — ${d.salivaryGlandsText.trim()}` : ""));
    if (d.swelling.had !== null) add("Ekstraoralna oteklina", answer(d.swelling));
    if (d.fistula.had !== null) add("Ekstraoralna fistula", answer(d.fistula));
  }

  if (show("tmjJoint")) {
    const signs = TMJ_SIGNS.filter((t) => sidesOf(d.tmj[t])).map((t) => `${TMJ_SIGN_LABELS[t].toLowerCase()}: ${sidesOf(d.tmj[t])}`);
    const joint = [signs.length ? signs.join("; ") : d.tmjNormal ? "brez posebnosti" : "", d.tmjText.trim()].filter(Boolean).join(" — ");
    if (joint) add("Čeljustni sklep", joint);
    if (d.openingPath) {
      add("Pot odpiranja ust", OPENING_PATH_LABELS[d.openingPath].toLowerCase() + (d.openingPathSide ? `, v ${SIDE_LABELS[d.openingPathSide]}` : ""));
    }
  }

  if (show("chewMuscles")) {
    const muscles = [
      d.muscleTone ? `tonus ${MUSCLE_TONE_LABELS[d.muscleTone].toLowerCase()}` : "",
      sidesOf(d.musclesTender) ? `boleče na otip: ${sidesOf(d.musclesTender)}` : "",
      d.musclesText.trim(),
    ].filter(Boolean);
    if (muscles.length) add("Žvečne mišice", muscles.join("; "));
  }

  if (show("trismus")) {
    const tr = normalizeFindings(s.findings).trismus;
    const t = trismusResult(tr);
    const extra = [
      tr.protrusionMm !== null ? `protruzija ${num(tr.protrusionMm)} mm` : "",
      tr.retrusionMm !== null ? `retruzija ${num(tr.retrusionMm)} mm` : "",
      tr.lateralRMm !== null ? `laterotruzija desno ${num(tr.lateralRMm)} mm` : "",
      tr.lateralLMm !== null ? `levo ${num(tr.lateralLMm)} mm` : "",
      tr.painOnOpening !== null ? `bolečina ob odpiranju: ${tr.painOnOpening ? "da" : "ne"}` : "",
    ].filter(Boolean).join(" · ");
    if (t.band) {
      rows.push(row2("Trizmus", `${TRISMUS_BAND_LABELS[t.band]} (${
        t.basis === "mio" ? `MIO ${num(tr.mioMm as number)} mm` : `test treh prstov: ${tr.fingers === 0 ? "< 1" : tr.fingers}, približno`})${extra ? ` · ${extra}` : ""}`));
    } else if (extra) rows.push(row2("Gibljivost čeljusti", extra));
  }

  if (show("orofacial")) {
    const yesNo = (v: boolean) => (v ? "Da" : "Ne");
    if (d.lipClosure !== null) add("Stik ustnic v mirovanju", yesNo(d.lipClosure));
    if (d.breathing) add("Dihanje", BREATHING_LABELS[d.breathing].toLowerCase());
    if (d.openMouthPosture !== null) add("Drža odprtih ust", yesNo(d.openMouthPosture));
    if (d.swallowing) add("Požiranje", SWALLOWING_LABELS[d.swallowing].toLowerCase());
    if (d.chewing) add("Žvečenje", CHEWING_LABELS[d.chewing].toLowerCase());
    if (d.speechDisorder !== null) {
      const sounds = SOUND_GROUPS.filter((g) => d.speechSounds[g]).map((g) => SOUND_GROUP_LABELS[g]).join("; ");
      add("Izreka", d.speechDisorder ? `motena${sounds ? ` (glasovi ${sounds})` : ""}` : "brez motenj");
    }
    const habits = [...ORAL_HABITS.filter((h) => d.oralHabits[h]).map((h) => ORAL_HABIT_LABELS[h].toLowerCase()), d.oralHabitsOther.trim()].filter(Boolean);
    if (habits.length) add("Razvade", habits.join(", "));
    if (d.forcedBite) add("Vsiljen griz", FORCED_BITE_LABELS[d.forcedBite].toLowerCase());
  }

  if (!rows.length) return "";
  return `
  <section class="section">
    <h2>Ekstraoralni pregled</h2>
    <table><tbody>${rows.join("")}</tbody></table>
  </section>`;
}

/**
 * Silness–Löe Plaque Index (P11): the index, then per jaw row with a scored
 * tooth the scores per surface and the tooth score. "" when nothing is scored.
 */
export function buildSilnessLoeSection(s: ExaminationSession): string {
  const p = piSummary(s);
  if (p.mean === null) return "";
  const d = normalizePlaqueIndices(s.plaqueIndices);
  const tables = chartJaws(sessionDentition(s)).map((j) => {
    const teeth = j.slots.filter((t): t is FdiToothNumber => t !== null);
    if (!teeth.some((t) => d.pi[t])) return "";
    const cell = (t: FdiToothNumber, v: string) => (s.plaque[t]?.present ? `<td>${v}</td>` : `<td class="missing-cell">—</td>`);
    const rows = PI_SURFACES.map((sf, i) =>
      `<tr><td class="surface-label-cell">${PB_SURFACE_TOOLTIPS[sf]}</td>${teeth.map((t) => cell(t, d.pi[t]?.[i] == null ? "" : String(d.pi[t][i]))).join("")}</tr>`);
    const mean = `<tr><td class="surface-label-cell"><strong>Zob</strong></td>${teeth.map((t) => {
      const sc = piToothScore(d.pi[t]);
      return cell(t, sc === null ? "" : `<strong>${decimal(sc, 2)}</strong>`);
    }).join("")}</tr>`;
    return `<table class="pb-table"><thead><tr class="jaw-label-row"><td colspan="${teeth.length + 1}">${j.label}</td></tr>
      <tr><th class="surface-label-cell"></th>${teeth.map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${rows.join("")}${mean}</tbody></table>`;
  });
  const unscored = p.total * 4 - p.surfaces;
  return `
  <section class="section">
    <h2>Indeks plaka (Silness–Löe)</h2>
    <p class="score"><strong>PI ${piText(p)}</strong>${unscored > 0 ? ` · neocenjenih ploskev: ${unscored}` : ""}</p>
    ${tables.join("")}
    <p class="report-note">Lestvica: ${PI_SCORES.map((sc) => `${sc} ${PI_SCORE_LABELS[sc].toLowerCase()}`).join("; ")}. Ocena zoba je povprečje njegovih ploskev, indeks je povprečje zob.</p>
  </section>`;
}

/**
 * IPMP and ISK (P11): % of the interdental spaces assessed, with the positive
 * spaces. "" when neither shown index has a scored space.
 */
export function buildInterdentalSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const labels = { ipmp: "IPMP (plak v medzobnih prostorih)", isk: "ISK (sulkusna krvavitev)" };
  const rows: string[] = [];
  for (const which of SPACE_INDICES) {
    if (!show(which)) continue;
    const x = spaceShare(s, which);
    if (x.pct === null) continue;
    const rest = x.total - x.scored;
    const parts = [spaceText(x), x.positive.length ? `pozitivni: ${x.positive.join(", ")}` : "", rest > 0 ? `neocenjenih: ${rest}` : ""].filter(Boolean);
    rows.push(row2(labels[which], esc(parts.join(" · "))));
  }
  if (!rows.length) return "";
  return `
  <section class="section">
    <h2>Medzobni indeksi ${SPACE_INDICES.filter((w) => show(w)).map((w) => SPACE_INDEX_SHORT[w]).join(" in ")}</h2>
    <table><tbody>${rows.join("")}</tbody></table>
    <p class="report-note">Delež pozitivnih med ocenjenimi medzobnimi prostori (medzobni prostor je med sosednjima zoboma iste čeljusti).</p>
  </section>`;
}

/**
 * Ustna sluznica: mucosa by site with its changes, the site items and the
 * gingiva (P10), then xerostomia. An exam without the grid prints the old
 * soft-tissue answer and text as before.
 */
export function buildMucosaSection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  const f = normalizeFindings(s.findings);
  const m = normalizeMucosa(s.mucosa);
  const xe = f.xerostomia;
  const rows: string[] = [];
  const grid = show("softTissue");
  const text = f.softTissueText.trim();
  for (const [k, v] of mucosaSiteRows(m, { grid, items: show("oralStructures"), gingiva: show("gingiva") })) rows.push(row2(k, esc(v)));
  if (grid) {
    // Exams saved before the grid print the old answer and text as before
    if (!hasMucosaGrid(m) && f.flags.softTissue !== null) rows.push(row2(PATIENT_FLAG_LABELS.softTissue, `${f.flags.softTissue ? "da" : "ne"}${text ? ` — ${esc(text)}` : ""}`));
    else if (text) rows.push(row2(hasMucosaGrid(m) ? "Opis in opombe" : PATIENT_FLAG_LABELS.softTissue, esc(text)));
  }
  if (show("dryMouth")) {
  if (xe.dryMouth !== null || xe.severity !== null)
    rows.push(row2("Občutek suhih ust", `${xe.dryMouth === null ? "–" : xe.dryMouth ? "da" : "ne"}${xe.severity !== null ? ` · izrazitost ${xe.severity}/10` : ""}`));
  const sc = codsScore(xe);
  if (sc !== null) {
    const signs = CODS_SIGNS.filter((_, i) => xe.cods[i]).map((c) => c.toLowerCase());
    rows.push(row2("CODS (Challacombe)", `${sc}/10, ${CODS_BAND_LABELS[codsBand(sc)!]}${signs.length ? ` — ${signs.join("; ")}` : ""}`));
  }
  if (xe.flowUnstimulated !== null || xe.flowStimulated !== null)
    rows.push(row2("Pretok sline", [
      xe.flowUnstimulated !== null ? `nestimulirana ${num(xe.flowUnstimulated, 2)} ml/min` : "",
      xe.flowStimulated !== null ? `stimulirana ${num(xe.flowStimulated, 2)} ml/min` : "",
    ].filter(Boolean).join(" · ")));
  }
  if (show("xerostomiaInventory")) {
  const xt = xiTotal(xe);
  if (xiAnswered(xe)) rows.push(row2("Vprašalnik o kserostomiji (XI)", xt !== null ? `${xt} (11–55)` : `odgovorjenih ${xiAnswered(xe)} od 11`));
  }
  if (!rows.length) return "";
  return `
  <section class="section">
    <h2>Ustna sluznica</h2>
    <table><tbody>${rows.join("")}</tbody></table>
  </section>`;
}

// ── Onkologija (slice 10a) ────────────────────────────────────────

export function buildOncologySection(s: ExaminationSession, show: ShowComp = SHOW_ALL): string {
  if (!s.oncology || !s.oncology.flagged) return "";
  const o = normalizeOncology(s.oncology);
  const v = o.values;
  const exam = s.patient.date;
  const label = (key: string) => {
    const x = v[key];
    if (x === null || x === "") return "";
    const f = ONC_FIELD(key);
    return f.kind === "choice" ? f.options!.find((op) => op.value === x)!.label : String(x);
  };
  const date = (key: string) => {
    const x = String(v[key] || "");
    return x ? `${+x.slice(8, 10)}. ${+x.slice(5, 7)}. ${x.slice(0, 4)}` : "";
  };
  const gy = (key: string) => (typeof v[key] === "number" ? `${num(v[key] as number)} Gy` : "");
  const join = (parts: string[]) => parts.filter(Boolean).join(" · ");
  const span = (a: string, b: string) => (a || b ? `${a || "?"} – ${b || "?"}` : "");
  // Every row belongs to one block of the tab (a component), so a profile can leave it out
  const rows: [string, string, CompId][] = [];
  const block = (comp: CompId, list: [string, string][]) => list.forEach(([k, x]) => rows.push([k, x, comp]));
  block("oncDiagnosis", [
    ["Diagnoza", join([v.icd10 ? `MKB-10 ${esc(String(v.icd10))}` : "", esc(label("site"))])],
    ["TNM", esc(tnmText(o))],
    ["Histologija", join([esc(label("histology")), esc(String(v.histologyText || ""))])],
    ["p16 / HPV", esc(label("p16"))],
  ]);
  block("oncSurgery", [
    ["Operacija", join([esc(label("surgeryStatus")), date("surgeryDate"), esc(String(v.surgeryType || ""))])],
  ]);
  block("oncRadiation", [
    ["Obsevanje", join([
      esc(label("rtStatus")), span(date("rtStart"), date("rtEnd")), gy("rtDoseGy"),
      typeof v.rtFractions === "number" ? `${v.rtFractions} frakcij` : "",
      dosePerFraction(o) !== null ? `${num(dosePerFraction(o)!, 2)} Gy/frakcijo` : "", esc(label("rtTechnique")),
    ])],
    ["Doze na organe", join([
      v.rtMandibleMeanGy !== null || v.rtMandibleMaxGy !== null ? `spodnja čeljust povp. ${gy("rtMandibleMeanGy") || "–"}, najv. ${gy("rtMandibleMaxGy") || "–"}` : "",
      v.rtParotidRMeanGy !== null || v.rtParotidLMeanGy !== null ? `obušesni slinavki povp. D ${gy("rtParotidRMeanGy") || "–"}, L ${gy("rtParotidLMeanGy") || "–"}` : "",
      v.rtOralCavityMeanGy !== null ? `ustna votlina povp. ${gy("rtOralCavityMeanGy")}` : "",
    ])],
  ]);
  block("oncChemo", [
    ["Kemoterapija", join([esc(label("chemoStatus")), esc(String(v.chemoAgent || "")), esc(label("chemoTiming")), span(date("chemoStart"), date("chemoEnd"))])],
  ]);
  block("oncCare", [
    ["Napotitev", join([esc(String(v.referringDept || "")), esc(String(v.referringPhysician || ""))])],
    ["Osebni zobozdravnik", esc(String(v.personalDentist || ""))],
  ]);
  const sug = suggestPhase(o, exam);
  const months = monthsSinceRtEnd(o, exam);
  const phase = join([
    v.phase ? `<strong>${ONC_PHASE_LABELS[v.phase as OncPhase]}</strong>` : "",
    sug && sug !== v.phase ? `predlog iz datumov: ${ONC_PHASE_LABELS[sug]}` : "",
    months !== null ? `${num(months)} mesecev po koncu obsevanja` : "",
  ]);
  if (phase) block("oncPhase", [["Faza pregleda", phase]]);
  // Plan charts (slice 10b)
  const x = summarizeOncPlan(s);
  const plan: [string, string][] = [];
  plan.push(["Ekstrakcije pred obsevanjem", EXTRACT_REASONS
    .map((r) => [r, x.extract.filter((e) => e.reason === r).map((e) => e.tooth)] as [ExtractReason, number[]])
    .filter(([, ts]) => ts.length).map(([r, ts]) => `${ts.join(", ")} (${EXTRACT_REASON_LABELS[r]})`).join("; ")]);
  plan.push(["Načrt po zdravljenju", x.afterTeeth.map((t) => `${t} ${(o.teeth[t]?.after || []).map((a) => AFTER_LABELS[a]).join(" + ")}`).join("; ")]);
  plan.push([`V polju visoke doze${typeof v.hdThresholdGy === "number" ? ` (≥ ${num(v.hdThresholdGy, 0)} Gy)` : ""}`, x.highDose.join(", ")]);
  block("oncToothPlan", plan);
  // Prevention and complications (slice 10c)
  const phaseInUse = (v.phase as OncPhase | null) || sug;
  const multi = (key: string) => {
    const f = ONC_FIELD(key);
    return oncMulti(o, key).map((m) => f.options!.find((op) => op.value === m)!.label).join(", ");
  };
  block("oncPrevention", [
    ["Remineralizacija", join([esc(multi("reminAgents")), esc(String(v.reminText || ""))])],
    ["Navodila za preventivo podana", esc(label("instructionGiven"))],
  ]);
  const comp: [string, string][] = [];
  comp.push(["Oralni mukozitis (WHO)", typeof v.mucositis === "string" ? `${v.mucositis} — ${MUCOSITIS_LABELS[v.mucositis as keyof typeof MUCOSITIS_LABELS]}` : ""]);
  comp.push(["Osteoradionekroza", join([esc(label("ornPresent")), esc(multi("ornSites")), v.ornStage ? `Notani ${esc(String(v.ornStage))}` : ""])]);
  comp.push(["Kandidoza", esc(label("candidiasis"))]);
  comp.push(["Sprememba okusa", esc(label("tasteChange"))]);
  if (mronjRiskFromAnamnesis(s)) comp.push(["MRONJ", "antiresorptivi v anamnezi — tveganje za osteonekrozo čeljusti"]);
  const rc = radiationCariesHint(s, phaseInUse);
  if (rc) comp.push(["Karies na gladkih ploskvah po obsevanju", `${rc.smooth.join(", ")}${rc.cavitated.length ? ` (koda 3 ali več: ${rc.cavitated.join(", ")})` : ""} — namig iz ICDAS`]);
  block("oncComplications", comp);
  block("oncOpinion", [
    ["Napotitve", join([esc(multi("referrals")), esc(String(v.referralText || ""))])],
    ["Mnenje in navodila", esc(String(v.opinion || "")).replace(/\n/g, " <br>")], // the PDF walker reads cell text: keep a space between lines
  ]);
  const shown = rows.filter(([, x, c]) => x && show(c));
  // Warnings stand where the tab shows them: with the phase, the tooth plan and the complications
  const warn = [
    ...(show("oncPhase") ? oncologyWarnings(o, exam) : []),
    ...(show("oncToothPlan") ? oncPlanWarnings(s, exam, phaseInUse) : []),
    ...(show("oncComplications") ? oncCareWarnings(o, phaseInUse) : []),
  ];
  return `
  <section class="section">
    <h2>Onkološki bolnik — glava in vrat</h2>
    ${shown.length ? `<table><tbody>${shown.map(([k, x]) => `<tr><td class="surface-label-cell">${k}</td><td>${x}</td></tr>`).join("")}</tbody></table>` : `<p class="report-note">Onkološki podatki niso vpisani.</p>`}
    ${warn.length ? `<p class="report-note">Preverite: ${warn.map(esc).join(" ")}</p>` : ""}
  </section>`;
}

// ── Fotografije (slice 14) ────────────────────────────────────────

export function buildPhotoSection(s: ExaminationSession): string {
  if (!hasPhotoData(s.photos)) return "";
  const p = syncPhotos3D(normalizePhotos(s.photos), s.scans3d);
  const ids = PHOTO_SLOTS.map((x) => x.id).filter((id) => p.items[id]);
  const shown = ids.filter((id) => p.items[id].inReport);
  const meta: string[] = [];
  if (p.takenDate) meta.push(`fotografirano ${+p.takenDate.slice(8, 10)}. ${+p.takenDate.slice(5, 7)}. ${p.takenDate.slice(0, 4)}`);
  meta.push(`fotografij ${ids.length}`);
  if (shown.length < ids.length) meta.push(`v poročilu ${shown.length} (druge izpuščene na željo)`);
  const pics = shown.filter((id) => p.items[id].report?.dataUrl);
  const grid = pics.length
    ? `<div class="s3-r-grid" data-cols="2" style="grid-template-columns: repeat(2, 1fr)">${pics.map((id) =>
      `<div class="s3-r-cell"><div class="s3-r-frame"><img src="${p.items[id].report!.dataUrl}" alt="${esc(photoTitle(id, p.items[id]))}" /></div><div class="s3-r-label">${esc(photoTitle(id, p.items[id]))}</div></div>`).join("")}</div>`
    : "";
  const missingPic = shown.filter((id) => !p.items[id].report?.dataUrl);
  const rows = shown.flatMap((id) => {
    const it = p.items[id];
    const sc = photoScale(it);
    return it.measures.map((m, i) => {
      const v = photoValue(it, m);
      const val = v.value !== null ? `${num(v.value)} ${v.unit}` : v.missing ? "nedokončana" : v.needsCalibration ? "brez kalibracije" : "–";
      return `<tr><td>${i === 0 ? esc(photoTitle(id, it)) + (sc !== null ? ` <br><span class="report-note">${num(it.calibration.mm!)} mm ${it.ref3d ? `iz 3D: ${esc(ref3dInfo(s.scans3d, it.ref3d).label)}` : "na ravnilu"}</span>` : "") : ""}</td><td>${i + 1}. ${esc(m.label)}</td><td>${val}</td></tr>`;
    });
  });
  return `
  <section class="section">
    <h2>Fotografije</h2>
    <p class="report-note">${esc(meta.join(" · "))}</p>
    ${grid}
    ${missingPic.length ? `<p class="report-note">Brez slike v poročilu (izvirnika ni v napravi): ${missingPic.map((id) => esc(photoTitle(id, p.items[id]))).join(", ")}.</p>` : ""}
    ${rows.length ? `<table><thead><tr><th>Fotografija</th><th>Meritev</th><th>Vrednost</th></tr></thead><tbody>${rows.join("")}</tbody></table>
    <p class="report-note">Koti in razmerja ne potrebujejo merila; razdalje v mm veljajo v ravnini ravnila.${shown.some((id) => p.items[id].ref3d && photoScale(p.items[id]) !== null) ? " " + PHOTO_3D_PLANE_NOTE : ""}</p>` : ""}
    ${p.note.trim() ? `<div class="notes-content">${esc(p.note.trim())}</div>` : ""}
  </section>`;
}

// ── Telerentgen (slice 11) ────────────────────────────────────────

export function buildCephSection(s: ExaminationSession): string {
  if (!hasCephData(s.ceph)) return "";
  const c = normalizeCeph(s.ceph);
  const scale = mmPerPixel(c);
  const meta: string[] = [];
  if (c.takenDate) meta.push(`posnetek ${+c.takenDate.slice(8, 10)}. ${+c.takenDate.slice(5, 7)}. ${c.takenDate.slice(0, 4)}`);
  if (c.image) meta.push(`${c.image.name} (${c.image.width} × ${c.image.height} px)`);
  meta.push(scale !== null ? `kalibracija na ravnilu ${num(c.calibration.mm!)} mm = ${num(scale, 4)} mm/piksel` : "brez kalibracije (razdalje v mm niso izračunane)");
  meta.push(`analize: ${c.analyses.map((a) => CEPH_ANALYSIS_LABELS[a]).join(", ")}`);
  meta.push(`točk ${placedCount(c)}/${activeLandmarks(c).length}`);
  const all = cephValues(c);
  const normText = (n: number | null, sd: number | undefined, unit: string, note?: string) =>
    n === null ? note || "–" : `${num(n, n % 1 ? 1 : 0)}${sd ? ` ± ${num(sd, sd % 1 ? 1 : 0)}` : ""} ${unit}`;
  const tables = c.analyses.map((an) => {
    const ids = new Set(measuresIn(an).map((m) => m.id));
    const vals = all.filter((v) => ids.has(v.m.id) && v.value !== null);
    if (!vals.length) return `<h3>${esc(CEPH_ANALYSIS_LABELS[an])}</h3><p class="report-note">Meritve niso izračunane (manjkajo točke ali kalibracija).</p>`;
    const rows = vals.map((v) => `<tr><td>${esc(v.m.label)}</td><td>${num(v.value!)} ${v.m.unit}${v.deviation === "high" ? " (nad normo)" : v.deviation === "low" ? " (pod normo)" : ""}</td><td>${esc(normText(v.m.norm, v.m.sd, v.m.unit, v.m.normNote))}</td></tr>`).join("");
    return `<h3>${esc(CEPH_ANALYSIS_LABELS[an])}</h3><table><thead><tr><th>Meritev</th><th>Vrednost</th><th>Norma</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join("");
  const cls = c.analyses.includes("steiner") ? anbClass(c) : null;
  const growth = c.analyses.includes("bjork") ? growthPattern(c) : [];
  const warn = cephWarnings(c);
  const pic = c.report?.dataUrl
    ? `<div class="s3-r-grid" data-cols="1" style="grid-template-columns: 1fr"><div class="s3-r-cell"><div class="s3-r-frame"><img src="${c.report.dataUrl}" alt="Telerentgen" /></div><div class="s3-r-label">Telerentgen s kefalometričnimi točkami</div></div></div>`
    : "";
  return `
  <section class="section">
    <h2>Telerentgen — kefalometrična analiza</h2>
    <p class="report-note">${esc(meta.join(" · "))}</p>
    ${tables}
    ${cls ? `<p class="score">${esc(cls)}</p>` : ""}
    ${growth.map((g) => `<p class="score">${esc(g)}</p>`).join("")}
    <p class="report-note">Razdalje so pozitivne v smeri obraza. Norme so za odrasle.${c.analyses.includes("cleft") ? " Meritve za razcep in kraniosinostozo nimajo enotne norme; primerjajo se s kontrolami iste starosti." : ""}</p>
    ${warn.length ? `<p class="report-note">Preverite: ${warn.map(esc).join(" ")}</p>` : ""}
    ${c.note.trim() ? `<div class="notes-content">${esc(c.note.trim())}</div>` : ""}
    ${pic}
  </section>`;
}

// ── Staging (slice 9) ─────────────────────────────────────────────

export function buildStagingSection(s: ExaminationSession): string {
  const d = normalizeStaging(s.staging);
  const g = suggestStaging(s);
  const used = boneLossForStaging(s);
  const entered = used.pct !== null || d.ridgeDefect !== null || STAGING_FLAGS.some((f) => d[f] !== null);
  const finalText = stagingText(d.stage, d.extent, d.grade);
  if (!finalText && !g.stage && !entered) return "";
  const suggested = stagingText(g.stage, g.extent, g.grade);
  const differs = !!finalText && finalText !== suggested;
  const li = (xs: string[]) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
  const inputs: string[] = [];
  if (used.from === "teeth") inputs.push(`RTG izguba kosti po zobeh: največ ${used.pct} % (zob ${used.tooth})`);
  else if (used.from === "manual") inputs.push(`RTG izguba kosti ${used.pct} %${used.tooth !== null ? ` (zob ${used.tooth})` : ""}, prejšnji enotni vnos`);
  if (d.ridgeDefect !== null) inputs.push(`defekt grebena: ${RIDGE_LABELS[d.ridgeDefect]}`);
  for (const f of STAGING_FLAGS) if (d[f] !== null) inputs.push(`${STAGING_FLAG_LABELS[f].toLowerCase()}: ${d[f] ? "da" : "ne"}`);
  inputs.push(`${g.inputs.naturalTeeth} naravnih stalnih zob, ${g.inputs.opposingPairs} nasprotnih parov`);
  return `
  <section class="section">
    <h2>Stadij in stopnja parodontitisa (AAP/EFP 2018)</h2>
    <p class="score">Končna ocena: <strong>${finalText || "ni izbrana"}</strong>${differs ? " (izbral klinik, razlikuje se od predloga)" : ""}</p>
    <p class="score">Predlog programa: ${suggested ? `<strong>${suggested}</strong>` : "ni predloga"}</p>
    <ul class="report-list">${li(g.stageReasons)}${g.stage ? li(g.extentReasons) + li(g.gradeReasons) : ""}</ul>
    ${g.notes.length ? `<p class="report-note">Opombe: ${g.notes.map(esc).join(" ")}</p>` : ""}
    <p class="report-note">Podatki: ${inputs.map(esc).join(" · ")}.</p>
  </section>`;
}

/** RTG bone loss per tooth (P8), before staging; teeth in chart order. */
export function buildBoneLossSection(s: ExaminationSession): string {
  const x = summarizePerioDx(s);
  if (!x.boneTeeth.length) return "";
  const rows: string[] = [];
  if (x.boneWorst) rows.push(row2("Največja izguba kosti", `<strong>${x.boneWorst.pct} %</strong> (zob ${x.boneWorst.tooth}, ${x.boneWorst.side === "m" ? "mezialno" : "distalno"})`));
  if (x.boneVertical.length) rows.push(row2("Vertikalna izguba kosti", teethList(x.boneVertical)));
  const set = new Set<number>(x.boneTeeth);
  for (const t of kepChartOrder(s).filter((t) => set.has(t))) rows.push(row2(`Zob ${t}`, esc(boneToothText(getBoneTooth(s, t)))));
  return `
  <section class="section">
    <h2>RTG izguba kosti po zobeh</h2>
    <table><tbody>${rows.join("")}</tbody></table>
    <p class="report-note">M mezialno, D distalno; resorpcija v % dolžine korenine; H horizontalna, V vertikalna.</p>
  </section>`;
}

/** Prognosis per tooth (P8), after CPITN: teeth by level, then overhangs. */
export function buildPrognosisSection(s: ExaminationSession): string {
  const x = summarizePerioDx(s);
  if (!x.prognosisTeeth && !x.overhang.length) return "";
  const rows = PROGNOSES.filter((p) => x.prognosis[p].length).map((p) => row2(`${p} ${PROGNOSIS_LABELS[p]}`, teethList(x.prognosis[p])));
  if (x.overhang.length) rows.push(row2("Previsni rob zalivke ali prevleke", teethList(x.overhang)));
  return `
  <section class="section">
    <h2>Prognoza po zobeh</h2>
    <table><tbody>${rows.join("")}</tbody></table>
    ${x.prognosisTeeth ? `<p class="report-note">Prognozo je določil klinik (1 dobra, 2 ugodna, 3 slaba, 4 brezupna; merila protokola Parodontologija).</p>` : ""}
  </section>`;
}

/** Suppuration per site (P8), on Parodontalni status after BOP. */
export function buildSuppurationSection(s: ExaminationSession): string {
  const x = summarizePerioDx(s);
  if (!x.suppSites) return "";
  return `
  <section class="section">
    <h2>Supuracija ob sondiranju</h2>
    <p class="score"><strong>${String(x.suppPct).replace(".", ",")} %</strong> (${sitesText(x.suppSites)} od ${x.suppBase} mest) na ${x.suppTeeth.length} zob${x.suppTeeth.length === 1 ? "u" : "eh"}</p>
    <p>${esc(suppText(s, x.suppTeeth))}</p>
    <p class="report-note">DB disto-bukalno, B bukalno, MB mezio-bukalno, DL disto-lingvalno (palatinalno), L lingvalno (palatinalno), ML mezio-lingvalno (palatinalno).</p>
  </section>`;
}

const TN_TEXT: Record<string, string> = {
  "TN 0": "TN 0 (ni potrebe)",
  "TN 1": "TN 1 (navodila za ustno higieno)",
  "TN 2": "TN 2 (navodila, odstranjevanje oblog in kamna)",
  "TN 3": "TN 3 (kompleksno zdravljenje)",
};

/** CPITN, on Parodontalna diagnoza since P2 (it was a block of the periodontal summary). */
export function buildCpitnSection(s: ExaminationSession): string {
  const c = computeCpitn(s);
  if (!c) return "";
  const code = (r: CpitnResult | null, i: number) => (r ? (r.sextants[i] === null ? "X" : String(r.sextants[i])) : "–");
  const cell = (i: number, label: string) =>
    `<td><strong>${CPITN_SEXTANTS[i].id}</strong> ${label}<br>pravi ${code(c.true, i)} · prir. ${code(c.modified, i)}</td>`;
  const person = (r: CpitnResult | null, missing: string) => (r && r.max !== null ? `koda ${r.max}, ${TN_TEXT[r.tn as string]}` : missing);
  return `
  <section class="section">
    <h2>CPITN</h2>
    <table><tbody>
      <tr>${cell(0, "17–14")}${cell(1, "13–23")}${cell(2, "24–27")}</tr>
      <tr>${cell(5, "47–44")}${cell(4, "43–33")}${cell(3, "34–37")}</tr>
    </tbody></table>
    <p class="score">CPITN (zobni kamen): <strong>${person(c.true, "zobni kamen ni vnesen za vse sekstante")}</strong>
      · prirejeni CPITN: <strong>${person(c.modified, "–")}</strong></p>
    <p class="report-note">Prirejeni CPITN kot kodo 2 vzame aproksimalni plak (API) namesto zobnega kamna, kot v epidemiološki študiji;
      zato ga ni mogoče neposredno primerjati z objavljenimi raziskavami CPITN. Koda 4 = žep &#8805; 5,5 mm, 3 = 4–5,4 mm;
      X = sekstant z manj kot 2 zoboma${c.reassigned ? `; osamljeni zobje, pripisani sosednjemu sekstantu (pravilo WHO): ${c.reassigned}` : ""}.</p>
  </section>`;
}

// ── 3D scans ──────────────────────────────────────────────────────

function buildScanKind(kind: ScanKind, s: ExaminationSession): string {
  const rec = normalizeScans3D(s.scans3d)[kind];
  if (!hasScanContent(rec) && !Object.keys(rec.snapshots).length) return "";
  const set = activeSet(kind, rec);

  const meta: string[] = [];
  if (kind === "intraoral") meta.push(`${DENTITION_STAGE_LABELS[rec.stage]}, ${lowerFirst(scanCleftText(s, rec))}`);
  meta.push(`seznam točk ${landmarkSetTag(set)}${set.draft ? " (osnutek)" : ""}`);
  if (rec.parts.length) meta.push(`datoteke: ${rec.parts.map((p) => p.mesh.name).join(", ")}`);
  meta.push(`enota ${rec.unit}${rec.unitConfirmed ? "" : " (ni preverjena)"}`);

  // The head list is long and seldom placed in full, so only its filled values are printed
  const values = computeMeasurements(kind, rec).filter((m) => kind !== "head" || m.value !== null);
  const swapped = kind === "head" ? swappedSides(rec.landmarks) : [];
  const notes: string[] = [];
  if (kind === "head" && values.length) {
    notes.push("Desno in levo sta bolnikova stran.");
    const affected = affectedEyeDifference(s, rec);
    if (affected !== null) notes.push(`${AFFECTED_EYE_LABEL}: ${num(affected)} mm.`);
    if (values.some((m) => m.def.kind === "difference")) notes.push("Razlika med desno in levo do približno 1 mm je v okviru napake pri postavljanju točk.");
    if (swapped.length) notes.push(`Opozorilo: desna in leva točka sta videti zamenjani (${swapped.join(", ")}).`);
  }
  const rows = SCAN_VIEWS[kind]
    .map((view) => {
      const inView = values.filter((m) => m.def.view === view);
      if (!inView.length) return "";
      const head = SCAN_VIEWS[kind].length > 1 ? `<tr class="jaw-label-row"><td colspan="2">${esc(SCAN_VIEW_LABELS[view])}</td></tr>` : "";
      return (
        head +
        inView
          .map(
            (m, i) =>
              (m.def.group && m.def.group !== inView[i - 1]?.def.group ? `<tr class="jaw-label-row"><td colspan="2">${esc(m.def.group)}</td></tr>` : "") +
              `<tr><td class="surface-label-cell">${esc(m.def.label)}</td><td>${m.value === null ? "—" : `${num(m.value, measurementDecimals(m.def))} ${m.unit}`.trim()}</td></tr>`
          )
          .join("")
      );
    })
    .join("");
  const measured = values.filter((m) => m.value !== null).length;

  const teeth = Object.keys(rec.teeth).sort();
  const snaps = SNAPSHOT_PLAN[kind].filter((p) => rec.snapshots[p.id]?.dataUrl);
  // Head: four views side by side; intraoral: the two jaws, then the three bite views
  const grid = (ids: string[], cols: number) => {
    const cells = snaps.filter((p) => ids.includes(p.id));
    if (!cells.length) return "";
    return `<div class="s3-r-grid" data-cols="${cols}" style="grid-template-columns: repeat(${cols}, 1fr)">${cells
      .map(
        (p) =>
          `<div class="s3-r-cell"><div class="s3-r-frame"><img src="${rec.snapshots[p.id].dataUrl}" alt="${esc(p.label)}" /></div><div class="s3-r-label">${esc(p.label)}</div></div>`
      )
      .join("")}</div>`;
  };
  const pictures =
    kind === "head"
      ? grid(["right", "front", "left", "back"], 2)
      : grid(["upper", "lower"], 2) + grid(["bite_right", "bite_front", "bite_left"], 3);

  return `
    <h3>${esc(SCAN_KIND_LABELS[kind])}</h3>
    <p class="report-note">${esc(meta.join(" · "))}</p>
    ${measured ? `<table><thead><tr><th>Meritev</th><th>Vrednost</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
    ${notes.length ? `<p class="report-note">${esc(notes.join(" "))}</p>` : ""}
    ${teeth.length ? `<p class="report-note">Na skenu označeni zobje (${teeth.length}): ${teeth.join(", ")}</p>` : ""}
    ${rec.note.trim() ? `<div class="notes-content">${esc(rec.note.trim())}</div>` : ""}
    ${pictures}`;
}

export function buildScans3DSection(s: ExaminationSession): string {
  const body = SCAN_KINDS.map((k) => buildScanKind(k, s)).join("");
  if (!body.trim()) return "";
  return `
  <section class="section page-break">
    <h2>3D skeni</h2>
    ${body}
  </section>`;
}

export const REPORT_PLATFORM_CSS = `
.report-note { font-size: 9.5px; color: #555; margin: 2px 0 6px; }
.s3-r-grid { display: grid; gap: 6px; margin: 6px 0 10px; }
.s3-r-cell { display: flex; flex-direction: column; align-items: center; }
.s3-r-frame { width: 100%; aspect-ratio: 4 / 3; background: #f3f4f6; border: 1px solid #ccc;
  display: flex; align-items: center; justify-content: center; overflow: hidden; }
.s3-r-frame img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
.s3-r-label { font-size: 8pt; color: #333; text-align: center; margin-top: 2px; }
`;
