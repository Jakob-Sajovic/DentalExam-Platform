/**
 * Pure serialization between an ExaminationSession and the flat
 * DentalExam_Data / DentalExam_Slike sheet layout.
 *
 * Deliberately free of any Excel or DOM dependency: the Office add-in drives it
 * through the Excel JavaScript API, and the standalone PWA drives it through
 * SheetJS, so both produce and consume byte-compatible .xlsx files.
 */

import {
  ExaminationSession,
  FdiToothNumber,
  PBSurface,
  ICDASSurface,
  PBToothData,
  ProbingSite,
  FurcationScore,
  ICDASRootCariesScore,
  RadiographData,
  RadiographImage,
  LegacyRadiographSlotId,
  LegacyRadiographImage,
} from "../model/types";
import { ALL_TEETH, SCHEMA_VERSION, PROBING_ALL_SITES, ROOT_CARIES_ALL_TEETH, rootCariesEntryCount, LEGACY_RADIOGRAPH_SLOTS } from "../model/constants";
import { computePerioWound } from "../model/perio-wound";
import { CPITN_COLUMNS, CPITN_SEXTANTS, cpitnRow } from "../model/cpitn";
import { getRecession, setRecession, cleanRecession } from "../model/recession";
import { TOOTH_LOSS_COLUMNS, toothLossRow, getMobility, setMobility, getLossCause, setLossCause, normalizeLossCauses } from "../model/tooth-loss";
import { PERIO_SUMMARY_COLUMNS, perioSummaryRow, computeBopStats, countPresentTeeth, legacyFurcationGrade } from "../model/perio-summary";
import { normalizeExamType } from "../model/exam";
import { STORED_TEETH, sessionTeeth, sessionDentition, normalizeDentition } from "../model/dentition";
import { normalizeDemographics, effectiveAge, Sex, Settlement, StatRegion, SursSettlementType, DEGURBA_LABELS } from "../model/demographics";
import { ANAMNESIS_COLUMNS, anamnesisRow, anamnesisFromRow } from "../model/anamnesis";
import { DENTAL_HISTORY_COLUMNS, dentalHistoryRow, dentalHistoryFromRow } from "../model/dental-history";
import { EXTRAORAL_COLUMNS, extraoralRow, extraoralFromRow } from "../model/extraoral";
import { OCCLUSION_COLUMNS, occlusionRow, occlusionFromRow } from "../model/occlusion";
import { DMFT_COLUMNS, dmftRow, dmftFromRow } from "../model/dmft";
import { BEWE_COLUMNS, beweRow, beweFromRow } from "../model/bewe";
import { ENDO_COLUMNS, endoRow, endoFromRow } from "../model/endo";
import { PROSTHO_COLUMNS, prosthoRow, prosthoFromRow } from "../model/prostho";
import { MUCOSA_COLUMNS, mucosaRow, mucosaFromRow } from "../model/mucosa";
import { PLAQUE_INDICES_COLUMNS, plaqueIndicesRow, plaqueIndicesFromRow } from "../model/plaque-indices";
import { CARIES_RISK_COLUMNS, cariesRiskRow, cariesRiskFromRow } from "../model/caries-risk";
import { PROFILE_COLUMNS, profileRow, stampFromRow } from "../model/profiles";
import { JOIN_COLUMNS, joinFromRow, joinRow } from "../model/join-record";
import { CHASQ_COLUMNS, chasqRow, chasqFromRow, effectiveChasq } from "../model/chasq";
import { RS14_COLUMNS, rs14Row, rs14FromRow } from "../model/rs14";
import { PARENTS_COLUMNS, parentsRow, parentsFromRow } from "../model/parents";
import { TREATMENT_PLAN_COLUMNS, treatmentPlanRow, treatmentPlanFromRow } from "../model/treatment-plan";
import { PERIO_DX_COLUMNS, perioDxRow, perioDxFromRow } from "../model/perio-dx";
import { STAGING_COLUMNS, stagingRow, stagingFromRow } from "../model/staging";
import { ONCOLOGY_COLUMNS, oncologyRow, oncologyFromRow, makeDefaultOncology } from "../model/oncology";
import { ONC_PLAN_COLUMNS, oncPlanRow, oncToothColumns, oncToothCells } from "../model/oncology-plan";
import { CEPH_COLUMNS, cephRow, cephFromRow, normalizeCeph } from "../model/ceph";
import { materialsCell, materialsFromCell } from "../model/materials";
import { PHOTO_COLUMNS, PHOTO_SLOTS, normalizePhotos, photoRow, photosFromRow, syncPhotos3D } from "../model/photos";
import { FINDINGS_COLUMNS, findingsRow, findingsFromRow, findingsToothColumns, findingsToothCells } from "../model/findings";
import {
  RADIOGRAPH_JAWS,
  normalizeRadiographs,
  figuresToFlatText,
  flatTextToFigures,
  makeFigure,
} from "../model/radiographs";
import {
  makeDefaultProbingData,
  addMissingTeeth,
  makeDefaultRootCariesData,
  makeDefaultFdiQuestionnaire,
  makeDefaultBOPData,
  makeDefaultFurcationInvolvementData,
  makeDefaultICDASRootCariesData,
  makeDefaultRadiographs,
  makeDefaultOhipExtra,
  makeDefaultCalculus,
} from "../model/session";
import {
  SCAN_KINDS,
  allLandmarks,
  Scans3DData,
  ScanSnapshot,
  allMeasurements,
  activeSet,
  DENTITION_STAGES,
  DentitionStage,
  CLEFT_TYPES,
  affectedEyeDifference,
  CleftType,
  ScanUnit,
  SCAN_UNIT_TO_MM,
  Vec3,
  computeMeasurements,
  makeDefaultScans3D,
  normalizeScans3D,
  encodeTeeth,
  decodeTeeth,
} from "../model/scans3d";

export const SHEET_NAME = "DentalExam_Data";
export const IMAGE_SHEET_NAME = "DentalExam_Slike";

// Excel caps a single cell at 32 767 characters. Base64 image payloads are
// split across rows of the image sheet at a comfortable margin below that.
export const MAX_CELL_CHARS = 32767;
export const IMAGE_CHUNK_CHARS = 30000;

export const IMAGE_HEADERS = [
  "session_id", "slot", "part", "parts",
  "file_name", "width", "height", "caption", "data",
];
const PB_SURFACES: PBSurface[] = ["mesial", "distal", "buccal", "lingual"];
const ICDAS_SURFACES: ICDASSurface[] = ["mesial", "distal", "buccal", "lingual", "occlusal"];
// ── Column definition ─────────────────────────────────────────────

export function getColumnHeaders(): string[] {
  const h: string[] = [];

  // Meta
  h.push("session_id", "schema_version", "created_at", "modified_at");

  // Patient
  h.push("patient_date", "patient_firstName", "patient_lastName", "patient_code", "patient_checkup", "patient_examType");
  // Demographics; demo_age_years is the age used (from the birth date when given)
  h.push("demo_sex", "demo_birth_date", "demo_age_years", "demo_residence", "demo_settlement", "demo_region", "demo_dentition");
  // Settlement lookup: občina, SURS settlement code and type, DEGURBA (the label is derived, never read back)
  h.push("demo_municipality", "demo_settlement_code", "demo_settlement_data_year", "demo_surs_type", "demo_degurba", "demo_degurba_label");
  // Anamnesis: entered items (read back), then derived BMI bands, education
  // level and Marhl codes, FDI Q3/Q4 answers (never read back)
  h.push(...ANAMNESIS_COLUMNS);
  // Stomatološka anamneza: entered items (read back), then derived values (never read back)
  h.push(...DENTAL_HISTORY_COLUMNS);
  // Ekstraoralni pregled: entered items (read back), then derived flags (never read back)
  h.push(...EXTRAORAL_COLUMNS);

  // Examiner
  h.push("examiner_firstName", "examiner_lastName");

  // Computed scores
  h.push("vpi_score_pct", "gbi_score_pct", "bop_score_pct", "ohip_total", "present_teeth_count");
  // Periodontal wound (Skalerič 2012), mm² — computed, never read back
  h.push("perio_wound_mm2", "perio_burden_mm2", "perio_bleeding_wound_mm2", "perio_wound_sex_basis");
  // Periodontal summaries (PPD bands, furcation, 28-tooth basis) — computed, never read back
  h.push(...PERIO_SUMMARY_COLUMNS);
  // Mobility and lost teeth by cause — computed, never read back
  h.push(...TOOTH_LOSS_COLUMNS);
  // Staging: clinician inputs and final choice (read back), then the suggestion (never read back)
  h.push(...STAGING_COLUMNS);
  // P8: suppuration per site, bone loss per tooth (M / D), prognosis 1–4 (read back), then counts (never read back)
  h.push(...PERIO_DX_COLUMNS);
  // Klinični izvid, per patient: entered (read back), then computed (never read back)
  h.push(...FINDINGS_COLUMNS);
  // Okluzija (P5): entered (read back; grids as "position:value"), then computed (never read back)
  h.push(...OCCLUSION_COLUMNS);
  // KEP / DMFT (P6): mode and simplified entries (read back), then the chart and totals from ICDAS + entries (never read back)
  h.push(...DMFT_COLUMNS);
  // BEWE erosive wear (P6): scores per surface as "16:b1o0l2" (read back), then sextants, sum, risk (never read back)
  h.push(...BEWE_COLUMNS);
  h.push(...ENDO_COLUMNS);
  // Protetika (P9): Kennedy override, dentures, ridge, freeway space (read back), then the Kennedy class (never read back)
  h.push(...PROSTHO_COLUMNS);
  // Ustna sluznica (P10): sites, changes ("site:side:type:colour:size" + notes), site items, gingiva (read back), then counts (never read back)
  h.push(...MUCOSA_COLUMNS);
  // Plaque indices (P11): Silness–Löe "16:m0d1b0o2", IPMP / ISK "17/16:1, 16/15:0" (read back), then index values (never read back)
  h.push(...PLAQUE_INDICES_COLUMNS);
  // Caries risk (P12): new lesions in the last year, the examiner's level, note (read back), then the suggestion and what it read (never read back)
  h.push(...CARIES_RISK_COLUMNS);
  // Vprašalniki (P13): the two parents' basic data (read back); CHASQ condition and 15 answers of the adolescent and of each parent
  // (read back), then each one's scores (never read back); RS-14: 14 answers of the person examined and of each parent (read back),
  // then each one's number answered and total
  h.push(...PARENTS_COLUMNS);
  h.push(...CHASQ_COLUMNS);
  h.push(...RS14_COLUMNS);
  // Treatment plan (P14): one cell per column of the grid "16:scaling+overhang, 17:scaling", notes, prosthesis per jaw, general part (read back),
  // then counts and the Kennedy class beside a partial prosthesis (never read back)
  h.push(...TREATMENT_PLAN_COLUMNS);
  // Onkologija (head and neck): entered (read back), then computed (never read back)
  h.push(...ONCOLOGY_COLUMNS);
  h.push(...ONC_PLAN_COLUMNS);
  // Telerentgen: file reference, calibration and landmarks (read back), then measurements (never read back)
  h.push(...CEPH_COLUMNS);
  // Fotografije: per slot file, calibration and measurements (read back), then values (never read back)
  h.push(...PHOTO_COLUMNS);
  // CPITN per sextant, modified (code 2 from API) and true (from calculus) — computed, never read back
  h.push(...CPITN_COLUMNS);

  // Plaque per tooth
  for (const t of STORED_TEETH) {
    h.push(`plaque_${t}_present`);
    for (const s of PB_SURFACES) h.push(`plaque_${t}_${s}`);
  }

  // Bleeding per tooth
  for (const t of STORED_TEETH) {
    h.push(`bleeding_${t}_present`);
    for (const s of PB_SURFACES) h.push(`bleeding_${t}_${s}`);
  }

  // ICDAS per tooth
  for (const t of STORED_TEETH) {
    h.push(`icdas_${t}_status`, `icdas_${t}_specialCode`);
    for (const s of ICDAS_SURFACES) {
      h.push(`icdas_${t}_${s}_rest`, `icdas_${t}_${s}_caries`);
    }
  }

  // Probing per tooth
  for (const t of STORED_TEETH) {
    h.push(`probing_${t}_present`);
    for (const s of PROBING_ALL_SITES) h.push(`probing_${t}_${s}`);
    h.push(`probing_${t}_furcation`);
  }

  // Root caries per measured tooth (legacy)
  for (const t of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(t);
    for (let i = 0; i < count; i++) h.push(`rootcaries_${t}_${i}`);
  }

  // BOP per tooth (6 sites each)
  for (const t of STORED_TEETH) {
    for (const s of PROBING_ALL_SITES) h.push(`bop_${t}_${s}`);
  }

  // Furcation involvement per measured tooth
  for (const t of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(t);
    for (let i = 0; i < count; i++) h.push(`furcation_${t}_${i}`);
  }

  // Calculus per CPITN sextant: 1 / 0 / empty = not recorded
  for (const sx of CPITN_SEXTANTS) h.push(`calculus_${sx.id}`);

  // Recession per site, mm (−5…+15; empty = not measured)
  for (const t of STORED_TEETH) {
    for (const s of PROBING_ALL_SITES) h.push(`rec_${t}_${s}`);
  }

  // Mobility (Miller 0–3) and cause of tooth loss per tooth (empty = not recorded)
  for (const t of STORED_TEETH) h.push(`mob_${t}`);
  for (const t of STORED_TEETH) h.push(`loss_cause_${t}`);
  // Klinični izvid per tooth: fracture, non-vital, wear 0–3, inadequate prosthetics
  for (const t of STORED_TEETH) h.push(...findingsToothColumns(t));
  // Onkologija per tooth: extraction before RT (reason), plan after treatment, high-dose field
  for (const t of STORED_TEETH) h.push(...oncToothColumns(t));

  // ICDAS root caries per tooth (6 sites each)
  for (const t of STORED_TEETH) {
    for (const s of PROBING_ALL_SITES) h.push(`ircaries_${t}_${s}`);
  }

  // Notes
  // Patient leaflets appended to the PDF: "lib:<id>|<title> || up:<sha256>|<size>|<name>" (read back)
  h.push("notes_diagnostic", "notes_qualitative", "notes_materials");

  // OHIP 1–49
  for (let i = 1; i <= 49; i++) h.push(`ohip_${i}`);
  h.push("ohip_a_health", "ohip_b_appearance", "ohip_comment");

  // FDI questionnaire
  h.push("fdi_gender", "fdi_age", "fdi_smoking", "fdi_diabetes",
    "fdi_toothLoss", "fdi_plaque", "fdi_bleeding", "fdi_probingDepth", "fdi_country");

  // Radiographs — text only; the image payloads live on DentalExam_Slike.
  // Each jaw's films share one cell: "18–16: annotation | — | 15–13: …"
  h.push("radio_mode", "radio_opinion", "radio_unlocked", "radio_composite_file", "radio_upper", "radio_lower");

  // 3D scans — file references, landmark coordinates (file units) and the
  // computed measurements (mm / degrees). The meshes themselves are not stored.
  // Every list's points and measurements get columns (each id once), so a
  // column means the same thing whichever list a patient was measured with.
  for (const kind of SCAN_KINDS) {
    h.push(`s3_${kind}_parts`, `s3_${kind}_unit`, `s3_${kind}_unit_confirmed`, `s3_${kind}_set`, `s3_${kind}_note`);
    if (kind === "intraoral") h.push(`s3_${kind}_stage`, `s3_${kind}_cleft`);
    for (const lm of allLandmarks(kind)) h.push(`s3_${kind}_lm_${lm.id}_x`, `s3_${kind}_lm_${lm.id}_y`, `s3_${kind}_lm_${lm.id}_z`);
    for (const m of allMeasurements(kind)) h.push(`s3_${kind}_m_${m.id}`);
    if (kind === "intraoral") h.push(`s3_${kind}_teeth`);
    // Derived: needs the affected side from Anamneza
    else h.push(`s3_${kind}_m_eye_affected`);
  }

  // Profiles it was edited with, the examiner's position, the examinations it was joined from (P16)
  h.push("examiner_position", "examiner_institution", ...PROFILE_COLUMNS, ...JOIN_COLUMNS);

  // Full JSON backup for reliable reload, split over several cells
  h.push(...JSON_COLUMNS);

  return h;
}

// ── Serialize session → row values ────────────────────────────────

export function sessionToRow(s: ExaminationSession): (string | number | boolean | null)[] {
  const row: (string | number | boolean | null)[] = [];

  // Meta
  row.push(s.sessionId, s.schemaVersion, s.createdAt, s.modifiedAt);

  // Patient
  row.push(s.patient.date, s.patient.firstName, s.patient.lastName, s.patient.code, s.patient.checkup ?? null, s.patient.examType || "");

  // Demographics
  const demo = normalizeDemographics(s.demographics);
  row.push(demo.sex || "", demo.birthDate, effectiveAge(demo), demo.residence, demo.settlement || "", demo.region || "", sessionDentition(s));
  row.push(demo.municipality, demo.settlementCode, demo.settlementDataYear, demo.sursType || "", demo.degurba, demo.degurba ? DEGURBA_LABELS[demo.degurba] : "");

  // Anamnesis
  row.push(...anamnesisRow(s));
  row.push(...dentalHistoryRow(s));
  row.push(...extraoralRow(s));

  // Examiner
  const examiner: ExaminationSession["examiner"] = s.examiner || { firstName: "", lastName: "" };
  row.push(examiner.firstName, examiner.lastName);

  // Computed scores
  row.push(calcPBPct(s, s.plaque), calcPBPct(s, s.bleeding), computeBopStats(s).pct, calcOhipTotal(s.ohip), countPresentTeeth(s));
  const wound = computePerioWound(s);
  row.push(wound ? wound.total : null, wound ? wound.burden : null, wound ? wound.bleeding : null, wound ? wound.basis : "");
  row.push(...perioSummaryRow(s));
  row.push(...toothLossRow(s));
  row.push(...stagingRow(s));
  row.push(...perioDxRow(s));
  row.push(...findingsRow(s));
  row.push(...occlusionRow(s));
  row.push(...dmftRow(s));
  row.push(...beweRow(s));
  row.push(...endoRow(s));
  row.push(...prosthoRow(s));
  row.push(...mucosaRow(s.mucosa));
  row.push(...plaqueIndicesRow(s));
  row.push(...cariesRiskRow(s));
  row.push(...parentsRow(s.parents));
  row.push(...chasqRow(effectiveChasq(s)));
  row.push(...rs14Row(s.rs14));
  row.push(...treatmentPlanRow(s));
  row.push(...oncologyRow(s.oncology || makeDefaultOncology(), s.patient.date));
  row.push(...oncPlanRow(s));
  row.push(...cephRow(normalizeCeph(s.ceph)));
  // A photo scaled from a 3D pair follows the current 3D points
  row.push(...photoRow(syncPhotos3D(normalizePhotos(s.photos), s.scans3d)));
  row.push(...cpitnRow(s));

  // Plaque
  for (const t of STORED_TEETH) {
    const td = s.plaque[t];
    row.push(td.present);
    for (const sf of PB_SURFACES) row.push(td[sf]);
  }

  // Bleeding
  for (const t of STORED_TEETH) {
    const td = s.bleeding[t];
    row.push(td.present);
    for (const sf of PB_SURFACES) row.push(td[sf]);
  }

  // ICDAS
  for (const t of STORED_TEETH) {
    const td = s.icdas[t];
    row.push(td.status, td.specialCode);
    for (const sf of ICDAS_SURFACES) {
      const sd = td.surfaces[sf];
      row.push(sd.restoration, sd.caries);
    }
  }

  // Probing
  for (const t of STORED_TEETH) {
    const pt = s.probing[t];
    row.push(pt.present);
    for (const site of PROBING_ALL_SITES) row.push(pt[site]);
    // Legacy column: the highest furcation entrance grade
    row.push(legacyFurcationGrade(s, t));
  }

  // Root caries (legacy)
  const rc = s.rootCaries || {};
  for (const t of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(t);
    const entries = rc[t] || new Array(count).fill(null);
    for (let i = 0; i < count; i++) row.push(entries[i]);
  }

  // BOP
  const bop = s.bop || {};
  for (const t of STORED_TEETH) {
    for (const site of PROBING_ALL_SITES) {
      const td = bop[t];
      row.push(td ? (td as unknown as Record<string, boolean>)[site] : false);
    }
  }

  // Furcation involvement
  const fi = s.furcationInvolvement || {};
  for (const t of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(t);
    const entries = fi[t] || new Array(count).fill(0);
    for (let i = 0; i < count; i++) row.push(entries[i]);
  }

  // Calculus
  const calc = Array.isArray(s.calculus) ? s.calculus : makeDefaultCalculus();
  for (let i = 0; i < CPITN_SEXTANTS.length; i++) row.push(calc[i] === true ? 1 : calc[i] === false ? 0 : null);

  // Recession
  for (const t of STORED_TEETH) {
    for (const site of PROBING_ALL_SITES) row.push(getRecession(s, t, site));
  }

  // Mobility, cause of tooth loss
  for (const t of STORED_TEETH) row.push(getMobility(s, t));
  for (const t of STORED_TEETH) row.push(getLossCause(s, t) ?? "");
  for (const t of STORED_TEETH) row.push(...findingsToothCells(s, t));
  for (const t of STORED_TEETH) row.push(...oncToothCells(s, t));

  // ICDAS root caries
  const icRC = s.icdasRootCaries || {};
  for (const t of STORED_TEETH) {
    for (const site of PROBING_ALL_SITES) {
      const td = icRC[t];
      row.push(td ? (td as unknown as Record<string, number | null>)[site] : null);
    }
  }

  // Notes
  row.push(s.notes.diagnosticNotes, s.notes.qualitativeNotes, materialsCell(s.notes.materials));

  // OHIP
  for (let i = 0; i < 49; i++) row.push(s.ohip[i]);
  const ohipExtra = s.ohipExtra || makeDefaultOhipExtra();
  row.push(ohipExtra.healthRating, ohipExtra.appearanceRating, ohipExtra.comment);

  // FDI questionnaire
  const fdi = s.fdiQuestionnaire || { gender: null, age: null, smoking: null, diabetes: null, toothLoss: null, plaque: null, bleeding: null, probingDepth: null, country: "" };
  row.push(fdi.gender, fdi.age, fdi.smoking, fdi.diabetes,
    fdi.toothLoss, fdi.plaque, fdi.bleeding, fdi.probingDepth, fdi.country);

  // Radiographs — mode, opinion and film locations; images go to their own sheet
  const radio = normalizeRadiographs(s.radiographs);
  row.push(
    radio.mode || "",
    radio.opinion || "",
    radio.unlocked,
    radio.composite ? radio.composite.fileName : "",
    figuresToFlatText(radio.upper),
    figuresToFlatText(radio.lower)
  );

  // 3D scans
  const scans = normalizeScans3D(s.scans3d);
  for (const kind of SCAN_KINDS) {
    const rec = scans[kind];
    row.push(
      rec.parts.length ? JSON.stringify(rec.parts) : "",
      rec.parts.length ? rec.unit : "",
      rec.unitConfirmed,
      rec.landmarkSet,
      rec.note
    );
    if (kind === "intraoral") row.push(rec.stage, rec.cleft);
    for (const lm of allLandmarks(kind)) {
      const p = rec.landmarks[lm.id];
      row.push(p ? p[0] : null, p ? p[1] : null, p ? p[2] : null);
    }
    // Only the active list's measurements are filled; the others stay empty
    const active = new Set(activeSet(kind, rec).measurements.map((m) => m.id));
    for (const m of computeMeasurements(kind, rec, allMeasurements(kind))) row.push(active.has(m.def.id) ? m.value : null);
    if (kind === "intraoral") row.push(encodeTeeth(rec.teeth));
    else row.push(affectedEyeDifference(s, rec));
  }

  row.push(examiner.position || "", examiner.institution || "", ...profileRow(s.profile), ...joinRow(s.joined));

  // JSON backup. Image data URLs are excluded (they live on the image sheet);
  // the rest is split over the _json columns, one cell's limit each.
  row.push(...splitJson(buildJsonBackup(s)));

  return row;
}

/**
 * Serialize the session for the `_json` backup cell with image payloads
 * stripped. If the result would still exceed Excel's per-cell limit the cell is
 * left empty rather than written truncated — the flat columns alongside it
 * carry the same data and the readers already fall back to them.
 */
function buildJsonBackup(s: ExaminationSession): string {
  const radio = normalizeRadiographs(s.radiographs);
  const slim = (img: RadiographImage | null): RadiographImage | null =>
    img ? { dataUrl: "", fileName: img.fileName, width: img.width, height: img.height } : null;

  const slimRadio: RadiographData = {
    ...radio,
    composite: slim(radio.composite),
    upper: radio.upper.map((f) => ({ ...f, image: slim(f.image) })),
    lower: radio.lower.map((f) => ({ ...f, image: slim(f.image) })),
  };
  // 3D snapshots go to the image sheet, like the films
  const scans = normalizeScans3D(s.scans3d);
  const slimScans = {} as Scans3DData;
  for (const kind of SCAN_KINDS) {
    const snaps: Record<string, ScanSnapshot> = {};
    for (const [id, snap] of Object.entries(scans[kind].snapshots)) snaps[id] = { ...snap, dataUrl: "" };
    slimScans[kind] = { ...scans[kind], snapshots: snaps };
  }
  // The ceph report picture goes to the image sheet too
  const ceph = s.ceph ? { ...normalizeCeph(s.ceph), report: null } : undefined;
  // and so do the photo report pictures
  let photos = s.photos ? normalizePhotos(s.photos) : undefined;
  if (photos) photos = { ...photos, items: Object.fromEntries(Object.entries(photos.items).map(([k, it]) => [k, { ...it, report: null }])) };
  const copy = { ...s, radiographs: slimRadio, scans3d: slimScans, ...(ceph ? { ceph } : {}), ...(photos ? { photos } : {}) };
  const json = JSON.stringify(copy);
  if (json.length > MAX_CELL_CHARS * JSON_COLUMNS.length) {
    // eslint-disable-next-line no-console
    console.warn(`_json backup is ${json.length} chars, over ${JSON_COLUMNS.length} cells — omitted.`);
    return "";
  }
  return json;
}

/**
 * The JSON backup's cells. "_json" holds the start (older readers find it
 * there); "_json_2" … continue it. An older reader parsing only "_json" fails
 * on a split backup and falls back to the flat columns, as intended.
 */
export const JSON_COLUMNS = ["_json", "_json_2", "_json_3", "_json_4", "_json_5", "_json_6"];

function splitJson(json: string): string[] {
  return JSON_COLUMNS.map((_, i) => json.slice(i * MAX_CELL_CHARS, (i + 1) * MAX_CELL_CHARS));
}

/** The session from the JSON backup cells of a row, or null if absent or unreadable. */
export function readJsonBackup(headers: string[], values: unknown[]): ExaminationSession | null {
  let json = "";
  for (const name of JSON_COLUMNS) {
    const i = headers.indexOf(name);
    if (i < 0) break;
    const v = values[i];
    if (typeof v !== "string" || !v) break;
    json += v;
  }
  if (!json) return null;
  try {
    const s = JSON.parse(json) as ExaminationSession;
    // Backups written before primary teeth were charted
    if (s && s.plaque) addMissingTeeth(s);
    return s;
  } catch {
    return null;
  }
}

function calcPBPct(s: ExaminationSession, data: Record<FdiToothNumber, PBToothData>): number {
  let total = 0;
  let active = 0;
  for (const t of sessionTeeth(s)) {
    const td = data[t];
    if (!td.present) continue;
    for (const sf of PB_SURFACES) {
      total++;
      if (td[sf]) active++;
    }
  }
  return total > 0 ? Math.round((active / total) * 1000) / 10 : 0;
}

function calcOhipTotal(ohip: (number | null)[]): number {
  let total = 0;
  for (const v of ohip) { if (v !== null) total += v; }
  return total;
}

// ── Radiograph images: chunked base64 on a dedicated sheet ────────
// Each image is keyed in the "slot" column: "C" for the composite image,
// "U<n>" / "L<n>" for the n-th position (1-based, skipped positions counted)
// of the upper / lower row. Files from the old 10-slot mount use T1–T5, B1–B5.

const COMPOSITE_KEY = "C";
const JAW_KEY: Record<"upper" | "lower", string> = { upper: "U", lower: "L" };

interface ImageChunkRow {
  key: string;
  part: number;
  parts: number;
  fileName: string;
  width: number;
  height: number;
  caption: string;
  data: string;
}

export interface StoredRadiographImage {
  image: RadiographImage;
  caption: string;
}

/** Images read off the image sheet, by slot key. */
export type StoredRadiographImages = Record<string, StoredRadiographImage>;

/** Split each stored image into cell-sized base64 chunks, one chunk per row. */
export function radiographsToImageRows(s: ExaminationSession): (string | number)[][] {
  if (!s.radiographs) return [];
  const radio = normalizeRadiographs(s.radiographs);

  const entries: { key: string; img: RadiographImage; caption: string }[] = [];
  if (radio.composite) entries.push({ key: COMPOSITE_KEY, img: radio.composite, caption: "" });
  for (const jaw of RADIOGRAPH_JAWS) {
    radio[jaw].forEach((f, i) => {
      if (f.image) entries.push({ key: `${JAW_KEY[jaw]}${i + 1}`, img: f.image, caption: f.annotation || "" });
    });
  }

  // 3D snapshots share the sheet, keyed S3_<kind>_<view>
  const scans = normalizeScans3D(s.scans3d);
  for (const kind of SCAN_KINDS) {
    for (const [id, snap] of Object.entries(scans[kind].snapshots)) {
      entries.push({
        key: `${SNAPSHOT_KEY}${kind}_${id}`,
        img: { dataUrl: snap.dataUrl, fileName: "", width: snap.width, height: snap.height },
        caption: snap.label,
      });
    }
  }

  // Telerentgen report picture, keyed P2_ceph
  const cephPic = s.ceph?.report;
  if (cephPic?.dataUrl)
    entries.push({ key: CEPH_PICTURE_KEY, img: { dataUrl: cephPic.dataUrl, fileName: "", width: cephPic.width, height: cephPic.height }, caption: cephPic.stamp });
  // Photo report pictures, keyed P3_<slot>
  for (const [id, it] of Object.entries(s.photos?.items || {}))
    if (it.report?.dataUrl)
      entries.push({ key: `${PHOTO_PICTURE_KEY}${id}`, img: { dataUrl: it.report.dataUrl, fileName: "", width: it.report.width, height: it.report.height }, caption: it.report.stamp });

  const rows: (string | number)[][] = [];
  for (const { key, img, caption } of entries) {
    if (!img.dataUrl) continue;
    const parts = Math.max(1, Math.ceil(img.dataUrl.length / IMAGE_CHUNK_CHARS));
    for (let i = 0; i < parts; i++) {
      rows.push([
        s.sessionId,
        key,
        i + 1,
        parts,
        img.fileName || "",
        img.width || 0,
        img.height || 0,
        i === 0 ? caption : "",
        img.dataUrl.slice(i * IMAGE_CHUNK_CHARS, (i + 1) * IMAGE_CHUNK_CHARS),
      ]);
    }
  }
  return rows;
}

/** Reassemble chunk rows belonging to one session back into images, by slot key. */
export function imageRowsToRadiographs(
  headers: string[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rows: any[][],
  sessionId: string
): StoredRadiographImages {
  const idx = (name: string) => headers.indexOf(name);
  const cSession = idx("session_id");
  const cSlot = idx("slot");
  const cPart = idx("part");
  const cParts = idx("parts");
  const cFile = idx("file_name");
  const cWidth = idx("width");
  const cHeight = idx("height");
  const cCaption = idx("caption");
  const cData = idx("data");
  if (cSession < 0 || cSlot < 0 || cData < 0) return {};

  const byKey: Record<string, ImageChunkRow[]> = {};
  for (const r of rows) {
    if (String(r[cSession] ?? "") !== sessionId) continue;
    const key = String(r[cSlot] ?? "").trim();
    if (!key) continue;
    (byKey[key] = byKey[key] || []).push({
      key,
      part: Number(r[cPart] ?? 1) || 1,
      parts: Number(r[cParts] ?? 1) || 1,
      fileName: String(r[cFile] ?? ""),
      width: Number(r[cWidth] ?? 0) || 0,
      height: Number(r[cHeight] ?? 0) || 0,
      caption: String(r[cCaption] ?? ""),
      data: String(r[cData] ?? ""),
    });
  }

  const images: StoredRadiographImages = {};
  for (const key of Object.keys(byKey)) {
    const chunks = byKey[key].sort((a, b) => a.part - b.part);
    // A partially written image (interrupted save) is dropped rather than shown broken.
    if (chunks.length !== chunks[0].parts) continue;
    images[key] = {
      image: {
        dataUrl: chunks.map((c) => c.data).join(""),
        fileName: chunks[0].fileName,
        width: chunks[0].width,
        height: chunks[0].height,
      },
      caption: chunks[0].caption,
    };
  }
  return images;
}

/**
 * Put the images read off the image sheet back into a loaded session's
 * radiograph data (whose text came from _json or the flat columns), and
 * upgrade data saved with the old 10-slot mount. Image records the sheet did
 * not supply are dropped, since without pixels they cannot be shown.
 */
const SNAPSHOT_KEY = "S3_";
const CEPH_PICTURE_KEY = "P2_ceph";
const PHOTO_PICTURE_KEY = "P3_";

/** Photo report pictures from the image sheet (each caption carries its stamp). */
function restorePhotoPictures(s: ExaminationSession, stored: StoredRadiographImages): void {
  if (!s.photos) return;
  for (const slot of PHOTO_SLOTS) {
    const it = s.photos.items[slot.id];
    if (!it) continue;
    const got = stored[`${PHOTO_PICTURE_KEY}${slot.id}`];
    it.report = got ? { dataUrl: got.image.dataUrl, width: got.image.width, height: got.image.height, stamp: got.caption } : null;
  }
}

/** The ceph report picture from the image sheet (the caption carries its stamp). */
function restoreCephPicture(s: ExaminationSession, stored: StoredRadiographImages): void {
  if (!s.ceph) return;
  const got = stored[CEPH_PICTURE_KEY];
  s.ceph.report = got ? { dataUrl: got.image.dataUrl, width: got.image.width, height: got.image.height, stamp: got.caption } : null;
}

/** 3D snapshots from the image sheet; those without pixels (from _json) are dropped. */
function restoreScanSnapshots(s: ExaminationSession, stored: StoredRadiographImages): void {
  s.scans3d = normalizeScans3D(s.scans3d);
  for (const kind of SCAN_KINDS) {
    const snaps = s.scans3d[kind].snapshots;
    const prefix = `${SNAPSHOT_KEY}${kind}_`;
    for (const key of Object.keys(stored)) {
      if (!key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      const { image, caption } = stored[key];
      // The _json backup keeps the camera and stamp; the sheet the pixels
      snaps[id] = { ...(snaps[id] || {}), label: caption, dataUrl: image.dataUrl, width: image.width, height: image.height };
    }
    for (const id of Object.keys(snaps)) if (!snaps[id].dataUrl) delete snaps[id];
  }
}

export function restoreRadiographs(s: ExaminationSession, stored: StoredRadiographImages): void {
  restoreScanSnapshots(s, stored);
  restoreCephPicture(s, stored);
  restorePhotoPictures(s, stored);
  const radio = s.radiographs || ({} as RadiographData);

  // Old 10-slot mount: merge sheet images into the legacy map, then migrate
  const legacyIds = LEGACY_RADIOGRAPH_SLOTS.map((d) => d.id);
  for (const id of legacyIds) {
    const got = stored[id];
    if (!got) continue;
    const images = (radio.images = radio.images || {});
    const prev = images[id];
    images[id] = { ...got.image, caption: prev?.caption || got.caption };
  }
  if (radio.images) {
    for (const id of Object.keys(radio.images) as LegacyRadiographSlotId[]) {
      const img = radio.images[id] as LegacyRadiographImage;
      if (!stored[id]) img.dataUrl = "";
    }
  }
  s.radiographs = normalizeRadiographs(radio);
  const r = s.radiographs;

  // Records carried over without pixels (the _json backup holds none) are dropped
  const keep = (img: RadiographImage | null) => (img && img.dataUrl ? img : null);
  r.composite = stored[COMPOSITE_KEY] ? stored[COMPOSITE_KEY].image : keep(r.composite);
  for (const jaw of RADIOGRAPH_JAWS) {
    const figures = r[jaw];
    figures.forEach((f, i) => {
      const got = stored[`${JAW_KEY[jaw]}${i + 1}`];
      f.image = f.skip ? null : got ? got.image : keep(f.image);
    });
    // Images beyond the known positions (flat-column fallback lost them): append
    for (const key of Object.keys(stored)) {
      const m = new RegExp(`^${JAW_KEY[jaw]}(\\d+)$`).exec(key);
      if (!m) continue;
      const i = Number(m[1]) - 1;
      if (i < figures.length) continue;
      while (figures.length < i) figures.push(makeFigure());
      figures.push({ ...makeFigure(stored[key].image), annotation: stored[key].caption });
    }
  }
}

// ── Row → Session reconstruction (fallback) ───────────────────────

export function rowToSession(
  headers: string[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  values: any[]
): ExaminationSession | null {
  const col = (name: string) => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? values[idx] : null;
  };

  const str = (name: string): string => String(col(name) ?? "");
  const num = (name: string): number | null => {
    const v = col(name);
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return isNaN(n) ? null : n;
  };
  const bool = (name: string): boolean => {
    const v = col(name);
    return v === true || v === 1 || v === "1" || v === "TRUE";
  };

  const session: ExaminationSession = {
    sessionId: str("session_id") || "imported",
    schemaVersion: num("schema_version") ?? SCHEMA_VERSION,
    createdAt: str("created_at") || new Date().toISOString(),
    modifiedAt: str("modified_at") || new Date().toISOString(),
    patient: {
      date: str("patient_date"),
      firstName: str("patient_firstName"),
      lastName: str("patient_lastName"),
      code: str("patient_code"),
      checkup: num("patient_checkup"),
      examType: normalizeExamType(str("patient_examType")),
    },
    examiner: {
      firstName: str("examiner_firstName"),
      lastName: str("examiner_lastName"),
      position: str("examiner_position"),
      institution: str("examiner_institution"),
    },
    profile: stampFromRow(str),
    joined: joinFromRow(str),
    demographics: normalizeDemographics({
      sex: (str("demo_sex") || null) as Sex | null,
      birthDate: str("demo_birth_date"),
      ageYears: num("demo_age_years"),
      residence: str("demo_residence"),
      settlement: (str("demo_settlement") || null) as Settlement | null,
      region: (str("demo_region") || null) as StatRegion | null,
      municipality: str("demo_municipality"),
      // A spreadsheet may hold the code as a number, without its leading zeros
      settlementCode: /^\d{1,6}$/.test(str("demo_settlement_code")) ? str("demo_settlement_code").padStart(6, "0") : "",
      settlementDataYear: str("demo_settlement_data_year"),
      sursType: (str("demo_surs_type") || null) as SursSettlementType | null,
      degurba: num("demo_degurba"),
      dentition: normalizeDentition(str("demo_dentition") || null),
    }),
    anamnesis: anamnesisFromRow(str, num),
    dentalHistory: dentalHistoryFromRow(str, num),
    extraoral: extraoralFromRow(str, num),
    staging: stagingFromRow(str, num),
    perioDx: perioDxFromRow(str),
    findings: findingsFromRow(str, num, STORED_TEETH),
    occlusion: occlusionFromRow(str, num),
    caries: dmftFromRow(str),
    bewe: beweFromRow(str),
    endo: endoFromRow(str),
    prostho: prosthoFromRow(str, num),
    mucosa: mucosaFromRow(str, num),
    plaqueIndices: plaqueIndicesFromRow(str),
    cariesRisk: cariesRiskFromRow(str, num),
    chasq: chasqFromRow(str, num),
    rs14: rs14FromRow(num),
    parents: parentsFromRow(str),
    treatmentPlan: treatmentPlanFromRow(str, num),
    oncology: oncologyFromRow(col, STORED_TEETH),
    ceph: cephFromRow(col),
    photos: photosFromRow(col),
    plaque: {} as ExaminationSession["plaque"],
    bleeding: {} as ExaminationSession["bleeding"],
    icdas: {} as ExaminationSession["icdas"],
    probing: makeDefaultProbingData(),
    rootCaries: makeDefaultRootCariesData(),
    bop: makeDefaultBOPData(),
    furcationInvolvement: makeDefaultFurcationInvolvementData(),
    icdasRootCaries: makeDefaultICDASRootCariesData(),
    notes: {
      diagnosticNotes: str("notes_diagnostic"),
      qualitativeNotes: str("notes_qualitative"),
      materials: materialsFromCell(col("notes_materials")),
    },
    radiographs: makeDefaultRadiographs(),
    ohip: [],
    ohipExtra: makeDefaultOhipExtra(),
    fdiQuestionnaire: makeDefaultFdiQuestionnaire(),
    scans3d: makeDefaultScans3D(),
  };

  // 3D scans — measurements are recomputed from the landmarks, never read back
  for (const kind of SCAN_KINDS) {
    const rec = session.scans3d[kind];
    try {
      const parts = JSON.parse(str(`s3_${kind}_parts`) || "[]");
      if (Array.isArray(parts)) rec.parts = parts;
    } catch {
      /* unreadable part list: the landmarks below still load */
    }
    const unit = str(`s3_${kind}_unit`);
    if (unit in SCAN_UNIT_TO_MM) rec.unit = unit as ScanUnit;
    rec.unitConfirmed = bool(`s3_${kind}_unit_confirmed`);
    rec.landmarkSet = str(`s3_${kind}_set`) || rec.landmarkSet;
    rec.note = str(`s3_${kind}_note`);
    if (kind === "intraoral") {
      const stage = str(`s3_${kind}_stage`);
      if (DENTITION_STAGES.includes(stage as DentitionStage)) rec.stage = stage as DentitionStage;
      const cleft = str(`s3_${kind}_cleft`);
      if (CLEFT_TYPES.includes(cleft as CleftType)) rec.cleft = cleft as CleftType;
    }
    for (const lm of allLandmarks(kind)) {
      const x = num(`s3_${kind}_lm_${lm.id}_x`);
      const y = num(`s3_${kind}_lm_${lm.id}_y`);
      const z = num(`s3_${kind}_lm_${lm.id}_z`);
      if (x !== null && y !== null && z !== null) rec.landmarks[lm.id] = [x, y, z] as Vec3;
    }
    if (kind === "intraoral") rec.teeth = decodeTeeth(str(`s3_${kind}_teeth`));
  }

  // Radiograph text columns — image payloads are restored from the image sheet
  const radio = session.radiographs;
  const mode = str("radio_mode");
  radio.mode = mode === "composite" || mode === "partial" ? mode : null;
  radio.opinion = str("radio_opinion");
  radio.unlocked = bool("radio_unlocked");
  for (const jaw of RADIOGRAPH_JAWS) {
    radio[jaw] = flatTextToFigures(jaw, str(jaw === "upper" ? "radio_upper" : "radio_lower"));
  }
  // Files saved with the old 10-slot mount
  for (const slot of LEGACY_RADIOGRAPH_SLOTS) {
    const fileName = str(`radio_${slot.id}_file`);
    const caption = str(`radio_${slot.id}_caption`);
    if (!fileName && !caption) continue;
    radio.images = radio.images || {};
    radio.images[slot.id] = { dataUrl: "", fileName, width: 0, height: 0, caption };
  }

  // Plaque & bleeding
  for (const t of STORED_TEETH) {
    // Workbooks from before primary teeth were charted lack their columns: keep defaults
    if (headers.indexOf(`plaque_${t}_present`) < 0) continue;
    session.plaque[t] = {
      present: bool(`plaque_${t}_present`),
      mesial: bool(`plaque_${t}_mesial`),
      distal: bool(`plaque_${t}_distal`),
      buccal: bool(`plaque_${t}_buccal`),
      lingual: bool(`plaque_${t}_lingual`),
    };
    session.bleeding[t] = {
      present: bool(`bleeding_${t}_present`),
      mesial: bool(`bleeding_${t}_mesial`),
      distal: bool(`bleeding_${t}_distal`),
      buccal: bool(`bleeding_${t}_buccal`),
      lingual: bool(`bleeding_${t}_lingual`),
    };
  }

  // ICDAS
  for (const t of STORED_TEETH) {
    // Workbooks from before primary teeth were charted lack their columns: keep defaults
    if (headers.indexOf(`plaque_${t}_present`) < 0) continue;
    const status = str(`icdas_${t}_status`);
    session.icdas[t] = {
      status: status === "special" ? "special" : "normal",
      specialCode: str(`icdas_${t}_specialCode`) || null,
      surfaces: {} as ExaminationSession["icdas"][FdiToothNumber]["surfaces"],
    } as ExaminationSession["icdas"][FdiToothNumber];

    for (const sf of ICDAS_SURFACES) {
      (session.icdas[t].surfaces as Record<string, { restoration: number | null; caries: number | null }>)[sf] = {
        restoration: num(`icdas_${t}_${sf}_rest`),
        caries: num(`icdas_${t}_${sf}_caries`),
      };
    }
  }

  // Probing
  for (const t of STORED_TEETH) {
    const hasProbingCol = headers.indexOf(`probing_${t}_present`) >= 0;
    if (hasProbingCol) {
      session.probing[t] = {
        present: bool(`probing_${t}_present`),
        distoBuccal: num(`probing_${t}_distoBuccal`),
        buccal: num(`probing_${t}_buccal`),
        mesioBuccal: num(`probing_${t}_mesioBuccal`),
        distoLingual: num(`probing_${t}_distoLingual`),
        lingual: num(`probing_${t}_lingual`),
        mesioLingual: num(`probing_${t}_mesioLingual`),
        furcation: num(`probing_${t}_furcation`),
      };
    }
  }

  // Root caries (legacy)
  for (const t of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(t);
    const hasCol = headers.indexOf(`rootcaries_${t}_0`) >= 0;
    if (hasCol) {
      const entries: (number | null)[] = [];
      for (let i = 0; i < count; i++) entries.push(num(`rootcaries_${t}_${i}`));
      session.rootCaries[t] = entries as ExaminationSession["rootCaries"][typeof t];
    }
  }

  // BOP
  for (const t of STORED_TEETH) {
    const hasCol = headers.indexOf(`bop_${t}_distoBuccal`) >= 0;
    if (hasCol) {
      for (const site of PROBING_ALL_SITES) {
        (session.bop[t] as unknown as Record<string, boolean>)[site] = bool(`bop_${t}_${site}`);
      }
    }
  }

  // Furcation involvement
  for (const t of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(t);
    const hasCol = headers.indexOf(`furcation_${t}_0`) >= 0;
    if (hasCol) {
      const entries: number[] = [];
      for (let i = 0; i < count; i++) entries.push((num(`furcation_${t}_${i}`) ?? 0) as FurcationScore);
      session.furcationInvolvement[t] = entries as FurcationScore[];
    }
  }

  // Calculus
  session.calculus = CPITN_SEXTANTS.map((sx) => {
    const v = num(`calculus_${sx.id}`);
    return v === 1 ? true : v === 0 ? false : null;
  });

  // Recession (absent columns: an older sheet, nothing measured)
  session.recession = {};
  for (const t of STORED_TEETH) {
    for (const site of PROBING_ALL_SITES) {
      const v = cleanRecession(num(`rec_${t}_${site}`));
      if (v !== null) setRecession(session, t, site, v);
    }
  }

  // Mobility, cause of tooth loss (absent columns: an older sheet)
  session.mobility = {};
  session.toothLossCause = {};
  for (const t of STORED_TEETH) {
    const m = num(`mob_${t}`);
    if (m === 0 || m === 1 || m === 2 || m === 3) setMobility(session, t, m);
    const c = normalizeLossCauses({ [t]: str(`loss_cause_${t}`).trim() })[t];
    if (c) setLossCause(session, t, c);
  }

  // ICDAS root caries
  for (const t of STORED_TEETH) {
    const hasCol = headers.indexOf(`ircaries_${t}_distoBuccal`) >= 0;
    if (hasCol) {
      for (const site of PROBING_ALL_SITES) {
        (session.icdasRootCaries[t] as unknown as Record<string, number | null>)[site] = num(`ircaries_${t}_${site}`);
      }
    }
  }

  // OHIP
  for (let i = 1; i <= 49; i++) {
    session.ohip.push(num(`ohip_${i}`) as ExaminationSession["ohip"][number]);
  }
  session.ohipExtra = {
    healthRating: str("ohip_a_health"),
    appearanceRating: str("ohip_b_appearance"),
    comment: str("ohip_comment"),
  };

  // FDI questionnaire
  session.fdiQuestionnaire = {
    gender: (str("fdi_gender") || null) as ExaminationSession["fdiQuestionnaire"]["gender"],
    age: (str("fdi_age") || null) as ExaminationSession["fdiQuestionnaire"]["age"],
    smoking: (str("fdi_smoking") || null) as ExaminationSession["fdiQuestionnaire"]["smoking"],
    diabetes: (str("fdi_diabetes") || null) as ExaminationSession["fdiQuestionnaire"]["diabetes"],
    toothLoss: (str("fdi_toothLoss") || null) as ExaminationSession["fdiQuestionnaire"]["toothLoss"],
    plaque: (str("fdi_plaque") || null) as ExaminationSession["fdiQuestionnaire"]["plaque"],
    bleeding: (str("fdi_bleeding") || null) as ExaminationSession["fdiQuestionnaire"]["bleeding"],
    probingDepth: (str("fdi_probingDepth") || null) as ExaminationSession["fdiQuestionnaire"]["probingDepth"],
    country: str("fdi_country"),
  };

  addMissingTeeth(session);
  return session;
}

