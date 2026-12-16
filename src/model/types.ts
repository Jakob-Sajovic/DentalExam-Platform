import { Scans3DData } from "./scans3d";
import type { DemographicsData } from "./demographics";
import type { AnamnesisData } from "./anamnesis";
import type { StagingData } from "./staging";
import type { FindingsData } from "./findings";
import type { OncologyData } from "./oncology";
import type { PatientMaterial } from "./materials";

// All FDI tooth numbers (permanent dentition)
export type FdiToothNumber =
  | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18
  | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28
  | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38
  | 41 | 42 | 43 | 44 | 45 | 46 | 47 | 48
  // Primary teeth
  | 51 | 52 | 53 | 54 | 55 | 61 | 62 | 63 | 64 | 65
  | 71 | 72 | 73 | 74 | 75 | 81 | 82 | 83 | 84 | 85;

// Surface identifiers for plaque/bleeding (4 surfaces)
export type PBSurface = "mesial" | "distal" | "buccal" | "lingual";

// Surface identifiers for ICDAS (5 surfaces)
export type ICDASSurface = "mesial" | "distal" | "buccal" | "lingual" | "occlusal";

// Restoration codes 0–8
export type RestorationCode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

// Caries codes 0–6
export type CariesCode = 0 | 1 | 2 | 3 | 4 | 5 | 6;

// Special case codes (whole-tooth)
export type SpecialCaseCode = "60" | "90" | "91" | "92" | "93" | "96" | "97" | "98" | "99" | "06";

// Plaque/Bleeding: per-tooth data (4 surfaces, boolean toggle each)
export interface PBToothData {
  present: boolean;
  mesial: boolean;
  distal: boolean;
  buccal: boolean;
  lingual: boolean;
}

// Full plaque/bleeding records
export type PlaqueData = Record<FdiToothNumber, PBToothData>;
export type BleedingData = Record<FdiToothNumber, PBToothData>;

// ICDAS: per-surface data (two codes per surface)
export interface ICDASSurfaceData {
  restoration: RestorationCode | null;
  caries: CariesCode | null;
}

// ICDAS: per-tooth data
export interface ICDASToothData {
  status: "normal" | "special";
  surfaces: Record<ICDASSurface, ICDASSurfaceData>;
  specialCode: SpecialCaseCode | null;
}

export type ICDASData = Record<FdiToothNumber, ICDASToothData>;

// Patient identification
export interface PatientData {
  date: string; // ISO date string YYYY-MM-DD
  firstName: string;
  lastName: string;
  code: string;
  /** Kind of examination (kontrolni, ortodontski specialistični, …); null until chosen. */
  examType: import("./exam").ExamType | null;
  /** Sequence number of the examination; optional (null). */
  checkup: number | null;
}

// OHIP-49: 49 item scores, 0–4 Likert or null (unanswered)
export type OhipScore = 0 | 1 | 2 | 3 | 4;
export type OhipData = (OhipScore | null)[];

// OHIP companion items: two one-word self-ratings asked before item 1,
// and the closing free-text message
export interface OhipExtraData {
  healthRating: string;
  appearanceRating: string;
  comment: string;
}

// Probing depth measurement sites (6 per tooth)
export type ProbingSite = "distoBuccal" | "buccal" | "mesioBuccal"
  | "distoLingual" | "lingual" | "mesioLingual";

// Probing depth data per tooth
export interface ProbingToothData {
  present: boolean;
  distoBuccal: number | null;   // mm, 0–25
  buccal: number | null;
  mesioBuccal: number | null;
  distoLingual: number | null;
  lingual: number | null;
  mesioLingual: number | null;
  furcation: number | null;     // 0–3 furcation grade
}

export type ProbingData = Record<FdiToothNumber, ProbingToothData>;

// Gingival recession per probing site, mm from the cemento-enamel junction to
// the gingival margin: positive = margin apical to the CEJ (root exposed),
// negative = margin coronal to it (overgrowth), −5…+15. Sparse: only sites
// with a value are stored; absent = not measured.
export type RecessionToothData = Partial<Record<ProbingSite, number>>;
export type RecessionData = Partial<Record<FdiToothNumber, RecessionToothData>>;

// Tooth mobility (Miller 0–3) per tooth; sparse, absent = not recorded
export type MobilityGrade = 0 | 1 | 2 | 3;
export type MobilityData = Partial<Record<FdiToothNumber, MobilityGrade>>;

// Why a tooth is missing (plan decision Q-S3); sparse, absent = not given
export type ToothLossCause = "perio" | "caries" | "trauma" | "ortho" | "agenesis" | "unknown";
export type ToothLossCauseData = Partial<Record<FdiToothNumber, ToothLossCause>>;

// Root caries (0 = healthy, 1 = initial, 2 = cavitated) — legacy, kept for backwards compat
export type RootCariesScore = 0 | 1 | 2;
export type RootCariesData = Partial<Record<FdiToothNumber, (RootCariesScore | null)[]>>;

// Furcation involvement (Prizadetost razcepišč) — replaces root caries in probing tab
export type FurcationScore = 0 | 1 | 2 | 3;
export type FurcationInvolvementData = Partial<Record<FdiToothNumber, (FurcationScore | null)[]>>;

// Calculus (zobni kamen) or another plaque-retentive factor, per CPITN sextant
// S1–S6 (see model/cpitn.ts); null = not recorded
export type CalculusData = (boolean | null)[];

// Bleeding on Probing (BOP) — checkbox per probing site
export interface BOPToothData {
  distoBuccal: boolean;
  buccal: boolean;
  mesioBuccal: boolean;
  distoLingual: boolean;
  lingual: boolean;
  mesioLingual: boolean;
}
export type BOPData = Record<FdiToothNumber, BOPToothData>;

// ICDAS Root Caries (Koreninski karies) — 6 sites per tooth, values 0/1/2
export type ICDASRootCariesScore = 0 | 1 | 2;
export interface ICDASRootCariesToothData {
  distoBuccal: ICDASRootCariesScore | null;
  buccal: ICDASRootCariesScore | null;
  mesioBuccal: ICDASRootCariesScore | null;
  distoLingual: ICDASRootCariesScore | null;
  lingual: ICDASRootCariesScore | null;
  mesioLingual: ICDASRootCariesScore | null;
}
export type ICDASRootCariesData = Record<FdiToothNumber, ICDASRootCariesToothData>;

// ── Radiographs ──────────────────────────────────────────────────
// Two ways of recording a patient's X-rays:
//  - "composite": one image covering the whole mouth (e.g. a panoramic scan)
//  - "partial":   any number of films in two rows, upper row = upper jaw,
//                 lower row = lower jaw, viewer's left = patient's right.
export type RadiographMode = "composite" | "partial";
export type RadiographJaw = "upper" | "lower";

export interface RadiographImage {
  dataUrl: string;   // compressed JPEG data URL, rotation already baked in
  fileName: string;
  width: number;
  height: number;
}

// One position in a partial-mode row. A skipped position holds no film; it
// only shifts the films after it so they line up with the opposite jaw.
export interface RadiographFigure {
  skip: boolean;
  image: RadiographImage | null;
  toothFrom: FdiToothNumber | null;  // location: first tooth on the film
  toothTo: FdiToothNumber | null;    // location: last tooth (null = single tooth)
  annotation: string;
}

// Film ids of the fixed 10-slot mount used before the two modes existed.
// Kept only to migrate sessions saved with it.
export type LegacyRadiographSlotId =
  | "T1" | "T2" | "T3" | "T4" | "T5"
  | "B1" | "B2" | "B3" | "B4" | "B5";

export interface LegacyRadiographImage extends RadiographImage {
  caption: string;
}

export interface RadiographData {
  mode: RadiographMode | null;       // null until the operator picks one
  composite: RadiographImage | null;
  upper: RadiographFigure[];
  lower: RadiographFigure[];
  opinion: string;                   // overall radiographic diagnosis / opinion
  // Required fields (figure location, or the opinion in composite mode) are
  // flagged until filled in, unless the operator unlocks them for this patient.
  unlocked: boolean;
  // Legacy 10-slot mount; folded into `upper`/`lower` by normalizeRadiographs().
  images?: Partial<Record<LegacyRadiographSlotId, LegacyRadiographImage>>;
}

// Free-text notes
export interface NotesData {
  diagnosticNotes: string;
  qualitativeNotes: string;
  /** Patient information leaflets appended to the report PDF; absent in older sessions. */
  materials?: PatientMaterial[];
}

// Examiner identification
export interface ExaminerData {
  firstName: string;
  lastName: string;
  /** From the profile (P16), e.g. "zobozdravnik"; absent in sessions saved before */
  position?: string;
  institution?: string;
}

// FDI Periodontal Disease Profile questionnaire
export interface FdiQuestionnaireData {
  gender: "male" | "female" | "rather_not_say" | null;
  age: "lt35" | "35to44" | "45to64" | "gt64" | null;
  smoking: "no" | "lt10" | "10to15" | "gt15" | null;
  diabetes: "no" | "well_controlled" | "poorly_controlled" | null;
  toothLoss: "no" | "yes" | null;
  plaque: "lt10" | "10to50" | "gt50" | null;
  bleeding: "lt10" | "10to50" | "gt50" | null;
  probingDepth: "lt4" | "4to5" | "localized_gt5" | "generalized_gt5" | null;
  country: string;
}

// Complete examination session
export interface ExaminationSession {
  sessionId: string;
  schemaVersion: number;
  createdAt: string;
  modifiedAt: string;
  patient: PatientData;
  examiner: ExaminerData;
  plaque: PlaqueData;
  bleeding: BleedingData;
  icdas: ICDASData;
  probing: ProbingData;
  rootCaries: RootCariesData; // legacy — kept for backwards compat
  bop: BOPData;
  furcationInvolvement: FurcationInvolvementData;
  icdasRootCaries: ICDASRootCariesData;
  notes: NotesData;
  radiographs: RadiographData;
  ohip: OhipData;
  ohipExtra: OhipExtraData;
  fdiQuestionnaire: FdiQuestionnaireData;
  scans3d: Scans3DData;
  demographics: DemographicsData;
  /** Absent in sessions saved before it existed */
  calculus?: CalculusData;
  /** Absent in sessions saved before recession was recorded */
  recession?: RecessionData;
  /** Absent in sessions saved before mobility was recorded */
  mobility?: MobilityData;
  /** Absent in sessions saved before the cause of tooth loss was recorded */
  toothLossCause?: ToothLossCauseData;
  /** Absent in sessions saved before the Anamneza tab existed */
  anamnesis?: AnamnesisData;
  /** Absent in sessions saved before Stomatološka anamneza had its own items (P3) */
  dentalHistory?: import("./dental-history").DentalHistoryData;
  /** Absent in sessions saved before Ekstraoralni pregled had its own items (P4) */
  extraoral?: import("./extraoral").ExtraoralData;
  /** Absent in sessions saved before Okluzija had its own items (P5) */
  occlusion?: import("./occlusion").OcclusionData;
  /** Absent in sessions saved before the simplified caries / KEP chart existed (P6) */
  caries?: import("./dmft").CariesSimpleData;
  /** Absent in sessions saved before BEWE erosive wear was recorded (P6) */
  bewe?: import("./bewe").BeweData;
  /** Absent in sessions saved before the Endodontija record existed (P7) */
  endo?: import("./endo").EndoData;
  /** Absent in sessions saved before suppuration, per-tooth bone loss and prognosis (P8) */
  perioDx?: import("./perio-dx").PerioDxData;
  /** Absent in sessions saved before Kennedy, dentures, ridge and freeway space were recorded (P9) */
  prostho?: import("./prostho").ProsthoData;
  /** Absent in sessions saved before the mucosa grid, changes and site items were recorded (P10) */
  mucosa?: import("./mucosa").MucosaData;
  /** Absent in sessions saved before the Silness–Löe, IPMP and ISK indices were recorded (P11) */
  plaqueIndices?: import("./plaque-indices").PlaqueIndicesData;
  /** Absent in sessions saved before caries risk was recorded (P12) */
  cariesRisk?: import("./caries-risk").CariesRiskData;
  /** Absent in sessions saved before the CHASQ questionnaire was recorded (P13) */
  chasq?: import("./chasq").ChasqData;
  /** Absent in sessions saved before the RS-14 scale was recorded (P13) */
  rs14?: import("./rs14").Rs14Data;
  /** The parents who answer questionnaires; absent in sessions saved before P13 */
  parents?: import("./parents").ParentsData;
  /** Absent in sessions saved before the treatment plan was recorded (P14) */
  treatmentPlan?: import("./treatment-plan").TreatmentPlanData;
  /** Absent in sessions saved before the staging panel existed */
  staging?: StagingData;
  /** Absent in sessions saved before the Klinični izvid tab existed */
  findings?: FindingsData;
  /** Absent in sessions saved before the Onkologija tab existed */
  oncology?: OncologyData;
  /** Absent in sessions saved before the Telerentgen tab existed */
  ceph?: import("./ceph").CephData;
  photos?: import("./photos").PhotosData;
  /** The profiles it was edited with (P16); absent in sessions saved before */
  profile?: import("./profiles").ProfileStamp;
  /** The examinations it was joined from */
  joined?: import("./join-record").JoinRecord;
}
