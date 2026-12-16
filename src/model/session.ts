import {
  ExaminationSession,
  ExaminerData,
  FdiToothNumber,
  FdiQuestionnaireData,
  PlaqueData,
  BleedingData,
  ICDASData,
  ICDASToothData,
  PBToothData,
  ProbingData,
  ProbingToothData,
  ProbingSite,
  RootCariesData,
  BOPData,
  BOPToothData,
  FurcationScore,
  FurcationInvolvementData,
  ICDASRootCariesData,
  ICDASRootCariesToothData,
  PatientData,
  OhipData,
  OhipExtraData,
  NotesData,
  RadiographData,
  CalculusData,
  SpecialCaseCode,
} from "./types";
import { normalizeMaterials } from "./materials";
import { makeDefaultRadiographs as createDefaultRadiographs, normalizeRadiographs } from "./radiographs";
import { ALL_TEETH, SCHEMA_VERSION, ROOT_CARIES_ALL_TEETH, PROBING_ALL_SITES, rootCariesEntryCount } from "./constants";
import { isImplantCode } from "./tooth-status";
import { Scans3DData, makeDefaultScans3D, normalizeScans3D } from "./scans3d";
import { DemographicsData, makeDefaultDemographics, normalizeDemographics } from "./demographics";
import { AnamnesisData, makeDefaultAnamnesis, normalizeAnamnesis } from "./anamnesis";
import { DentalHistoryData, makeDefaultDentalHistory, normalizeDentalHistory } from "./dental-history";
import { ExtraoralData, makeDefaultExtraoral, normalizeExtraoral } from "./extraoral";
import { OcclusionData, makeDefaultOcclusion, normalizeOcclusion } from "./occlusion";
import { CariesSimpleData, makeDefaultCaries, normalizeCaries, syncToothCaries } from "./dmft";
import { BeweData, makeDefaultBewe, normalizeBewe, syncToothBewe } from "./bewe";
import { EndoData, makeDefaultEndo, normalizeEndo, syncToothEndo } from "./endo";
import { PerioDxData, makeDefaultPerioDx, normalizePerioDx, syncToothPerioDx } from "./perio-dx";
import { ProsthoData, makeDefaultProstho, normalizeProstho } from "./prostho";
import { MucosaData, makeDefaultMucosa, normalizeMucosa } from "./mucosa";
import { PlaqueIndicesData, makeDefaultPlaqueIndices, normalizePlaqueIndices, syncToothIndices } from "./plaque-indices";
import { CariesRiskData, makeDefaultCariesRisk, normalizeCariesRisk } from "./caries-risk";
import { Profile, normalizeStamp, startWithProfile, stampEdit } from "./profiles";
import { normalizeJoinRecord } from "./join-record";
import { ChasqData, makeDefaultChasq, normalizeChasq } from "./chasq";
import { Rs14Data, makeDefaultRs14, normalizeRs14 } from "./rs14";
import { ParentsData, makeDefaultParents, normalizeParents } from "./parents";
import { StagingData, makeDefaultStaging, normalizeStaging } from "./staging";
import { FindingsData, makeDefaultFindings, normalizeFindings, syncToothFindings } from "./findings";
import { syncOncologyTooth } from "./oncology-plan";
import { TreatmentPlanData, makeDefaultTreatmentPlan, normalizeTreatmentPlan, syncToothTreatmentPlan } from "./treatment-plan";
import { OncologyData, makeDefaultOncology, normalizeOncology } from "./oncology";
import { CephData, makeDefaultCeph, normalizeCeph } from "./ceph";
import { PhotosData, makeDefaultPhotos, normalizePhotos } from "./photos";
import { Dentition, STORED_TEETH, sessionDentition, sessionTeeth } from "./dentition";
import { stageForDentition } from "./scans3d";
import { clearToothRecession, normalizeRecession } from "./recession";
import { clearToothMobility, normalizeLossCauses, normalizeMobility, syncLossCause } from "./tooth-loss";

type ChangeListener = () => void;

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function createDefaultPBTooth(): PBToothData {
  return { present: true, mesial: false, distal: false, buccal: false, lingual: false };
}

function createDefaultICDASTooth(): ICDASToothData {
  return {
    status: "normal",
    specialCode: null,
    surfaces: {
      mesial: { restoration: null, caries: null },
      distal: { restoration: null, caries: null },
      buccal: { restoration: null, caries: null },
      lingual: { restoration: null, caries: null },
      occlusal: { restoration: null, caries: null },
    },
  };
}

function createDefaultPBData(): PlaqueData {
  const data: Partial<PlaqueData> = {};
  for (const tooth of STORED_TEETH) {
    data[tooth] = createDefaultPBTooth();
  }
  return data as PlaqueData;
}

function createDefaultProbingTooth(): ProbingToothData {
  return {
    present: true,
    distoBuccal: null, buccal: null, mesioBuccal: null,
    distoLingual: null, lingual: null, mesioLingual: null,
    furcation: null,
  };
}

function createDefaultProbingData(): ProbingData {
  const data: Partial<ProbingData> = {};
  for (const tooth of STORED_TEETH) {
    data[tooth] = createDefaultProbingTooth();
  }
  return data as ProbingData;
}

export function makeDefaultProbingData(): ProbingData {
  return createDefaultProbingData();
}

function createDefaultRootCariesData(): RootCariesData {
  const data: RootCariesData = {};
  for (const tooth of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(tooth);
    data[tooth] = new Array(count).fill(null);
  }
  return data;
}

export function makeDefaultRootCariesData(): RootCariesData {
  return createDefaultRootCariesData();
}

function createDefaultBOPTooth(): BOPToothData {
  return {
    distoBuccal: false, buccal: false, mesioBuccal: false,
    distoLingual: false, lingual: false, mesioLingual: false,
  };
}

function createDefaultBOPData(): BOPData {
  const data: Partial<BOPData> = {};
  for (const tooth of STORED_TEETH) {
    data[tooth] = createDefaultBOPTooth();
  }
  return data as BOPData;
}

export function makeDefaultBOPData(): BOPData {
  return createDefaultBOPData();
}

function createDefaultFurcationInvolvementData(): FurcationInvolvementData {
  const data: FurcationInvolvementData = {};
  for (const tooth of ROOT_CARIES_ALL_TEETH) {
    const count = rootCariesEntryCount(tooth);
    data[tooth] = new Array(count).fill(0) as FurcationScore[];
  }
  return data;
}

export function makeDefaultFurcationInvolvementData(): FurcationInvolvementData {
  return createDefaultFurcationInvolvementData();
}

function createDefaultICDASRootCariesTooth(): ICDASRootCariesToothData {
  return {
    distoBuccal: 0, buccal: 0, mesioBuccal: 0,
    distoLingual: 0, lingual: 0, mesioLingual: 0,
  };
}

function createDefaultICDASRootCariesData(): ICDASRootCariesData {
  const data: Partial<ICDASRootCariesData> = {};
  for (const tooth of STORED_TEETH) {
    data[tooth] = createDefaultICDASRootCariesTooth();
  }
  return data as ICDASRootCariesData;
}

export function makeDefaultICDASRootCariesData(): ICDASRootCariesData {
  return createDefaultICDASRootCariesData();
}

function createDefaultICDASData(): ICDASData {
  const data: Partial<ICDASData> = {};
  for (const tooth of STORED_TEETH) {
    data[tooth] = createDefaultICDASTooth();
  }
  return data as ICDASData;
}

function createDefaultFdiQuestionnaire(): FdiQuestionnaireData {
  return {
    gender: null, age: null, smoking: null, diabetes: null,
    toothLoss: null, plaque: null, bleeding: null, probingDepth: null,
    country: "",
  };
}

export function makeDefaultFdiQuestionnaire(): FdiQuestionnaireData {
  return createDefaultFdiQuestionnaire();
}

export function makeDefaultOhipExtra(): OhipExtraData {
  return { healthRating: "", appearanceRating: "", comment: "" };
}

export function makeDefaultRadiographs(): RadiographData {
  return createDefaultRadiographs();
}

export function createBlankSession(): ExaminationSession {
  const now = new Date().toISOString();
  return {
    sessionId: generateId(),
    schemaVersion: SCHEMA_VERSION,
    createdAt: now,
    modifiedAt: now,
    patient: { date: new Date().toISOString().split("T")[0], firstName: "", lastName: "", code: "", examType: null, checkup: null },
    examiner: { firstName: "", lastName: "", position: "", institution: "" },
    plaque: createDefaultPBData(),
    bleeding: createDefaultPBData(),
    icdas: createDefaultICDASData(),
    probing: createDefaultProbingData(),
    rootCaries: createDefaultRootCariesData(),
    bop: createDefaultBOPData(),
    furcationInvolvement: createDefaultFurcationInvolvementData(),
    icdasRootCaries: createDefaultICDASRootCariesData(),
    notes: { diagnosticNotes: "", qualitativeNotes: "" },
    radiographs: createDefaultRadiographs(),
    ohip: new Array(49).fill(null) as OhipData,
    ohipExtra: makeDefaultOhipExtra(),
    fdiQuestionnaire: createDefaultFdiQuestionnaire(),
    scans3d: makeDefaultScans3D(),
    demographics: makeDefaultDemographics(),
    calculus: makeDefaultCalculus(),
    recession: {},
    mobility: {},
    toothLossCause: {},
    anamnesis: makeDefaultAnamnesis(),
    dentalHistory: makeDefaultDentalHistory(),
    extraoral: makeDefaultExtraoral(),
    occlusion: makeDefaultOcclusion(),
    caries: makeDefaultCaries(),
    bewe: makeDefaultBewe(),
    endo: makeDefaultEndo(),
    perioDx: makeDefaultPerioDx(),
    prostho: makeDefaultProstho(),
    mucosa: makeDefaultMucosa(),
    plaqueIndices: makeDefaultPlaqueIndices(),
    cariesRisk: makeDefaultCariesRisk(),
    chasq: makeDefaultChasq(),
    rs14: makeDefaultRs14(),
    parents: makeDefaultParents(),
    treatmentPlan: makeDefaultTreatmentPlan(),
    staging: makeDefaultStaging(),
    findings: makeDefaultFindings(),
    oncology: makeDefaultOncology(),
    ceph: makeDefaultCeph(),
    photos: makeDefaultPhotos(),
  };
}

/** Calculus per CPITN sextant S1–S6, none recorded. */
export function makeDefaultCalculus(): CalculusData {
  return [null, null, null, null, null, null];
}

/**
 * Sessions saved before primary teeth were charted have entries for the 32
 * permanent teeth only; give the primary teeth their defaults.
 */
export function addMissingTeeth(s: ExaminationSession): void {
  for (const t of STORED_TEETH) {
    if (s.plaque && !s.plaque[t]) s.plaque[t] = createDefaultPBTooth();
    if (s.bleeding && !s.bleeding[t]) s.bleeding[t] = createDefaultPBTooth();
    if (s.icdas && !s.icdas[t]) s.icdas[t] = createDefaultICDASTooth();
    if (s.probing && !s.probing[t]) s.probing[t] = createDefaultProbingData()[t];
    if (s.bop && !s.bop[t]) s.bop[t] = createDefaultBOPData()[t];
    if (s.icdasRootCaries && !s.icdasRootCaries[t]) s.icdasRootCaries[t] = createDefaultICDASRootCariesData()[t];
  }
}

export { sessionDentition, sessionTeeth };


/** Bring a session saved by any earlier version into the current shape, in place. Records it never had stay absent. */
export function normalizeSession(data: ExaminationSession): void {
  addMissingTeeth(data);
  if (data.recession !== undefined) data.recession = normalizeRecession(data.recession);
  if (data.mobility !== undefined) data.mobility = normalizeMobility(data.mobility);
  if (data.toothLossCause !== undefined) data.toothLossCause = normalizeLossCauses(data.toothLossCause);
  if (data.staging !== undefined) data.staging = normalizeStaging(data.staging);
  if (data.findings !== undefined) data.findings = normalizeFindings(data.findings);
  if (data.dentalHistory !== undefined) data.dentalHistory = normalizeDentalHistory(data.dentalHistory);
  if (data.extraoral !== undefined) data.extraoral = normalizeExtraoral(data.extraoral);
  if (data.occlusion !== undefined) data.occlusion = normalizeOcclusion(data.occlusion);
  if (data.caries !== undefined) data.caries = normalizeCaries(data.caries);
  if (data.bewe !== undefined) data.bewe = normalizeBewe(data.bewe);
  if (data.endo !== undefined) data.endo = normalizeEndo(data.endo);
  if (data.perioDx !== undefined) data.perioDx = normalizePerioDx(data.perioDx);
  if (data.prostho !== undefined) data.prostho = normalizeProstho(data.prostho);
  if (data.mucosa !== undefined) data.mucosa = normalizeMucosa(data.mucosa);
  if (data.plaqueIndices !== undefined) data.plaqueIndices = normalizePlaqueIndices(data.plaqueIndices);
  if (data.cariesRisk !== undefined) data.cariesRisk = normalizeCariesRisk(data.cariesRisk);
  if (data.chasq !== undefined) data.chasq = normalizeChasq(data.chasq);
  if (data.rs14 !== undefined) data.rs14 = normalizeRs14(data.rs14);
  if (data.parents !== undefined) data.parents = normalizeParents(data.parents);
  if (data.treatmentPlan !== undefined) data.treatmentPlan = normalizeTreatmentPlan(data.treatmentPlan);
  if (data.oncology !== undefined) data.oncology = normalizeOncology(data.oncology);
  if (data.ceph !== undefined) data.ceph = normalizeCeph(data.ceph);
  if (data.photos !== undefined) data.photos = normalizePhotos(data.photos);
  if (data.profile !== undefined) data.profile = normalizeStamp(data.profile);
  if (data.joined !== undefined) data.joined = normalizeJoinRecord(data.joined);
}

export class SessionState {
  private static instance: SessionState | null = null;

  private session: ExaminationSession | null = null;
  private listeners: ChangeListener[] = [];
  // VPI/GBI surfaces cleared when a tooth was marked missing, kept so that
  // choosing an implant code (90/91) afterwards brings them back. Entry order
  // on the ICDAS tab is "Poseben primer" (defaults to 97, clears) then the code.
  private clearedPB: Partial<Record<FdiToothNumber, { plaque: PBToothData; bleeding: PBToothData }>> = {};

  private constructor() {}

  static getInstance(): SessionState {
    if (!SessionState.instance) {
      SessionState.instance = new SessionState();
    }
    return SessionState.instance;
  }

  /** The active profile (P16): starts new examinations and is recorded in edited ones. */
  private profileSource: (() => Profile) | null = null;

  setProfileSource(source: () => Profile): void {
    this.profileSource = source;
  }

  // Create a new blank session
  newSession(): ExaminationSession {
    this.session = createBlankSession();
    if (this.profileSource) startWithProfile(this.session, this.profileSource());
    this.clearedPB = {};
    this.notifyListeners();
    return this.session;
  }

  // Load an existing session (e.g. from Excel)
  loadSession(data: ExaminationSession): void {
    normalizeSession(data);
    this.session = data;
    this.clearedPB = {};
    this.notifyListeners();
  }

  /** A session of its own for work outside the app's open one (joining examinations). */
  static over(data: ExaminationSession): SessionState {
    const s = new SessionState();
    s.session = data;
    return s;
  }

  // Reset to no active session
  resetSession(): void {
    this.session = null;
    this.clearedPB = {};
    this.notifyListeners();
  }

  // Check if a session is active
  hasSession(): boolean {
    return this.session !== null;
  }

  // Get the full session (throws if none)
  getSession(): ExaminationSession {
    if (!this.session) {
      throw new Error("No active session");
    }
    return this.session;
  }

  // Convenience accessors
  getPatient(): PatientData {
    return this.getSession().patient;
  }

  getExaminer(): ExaminerData {
    return this.getSession().examiner;
  }

  getPlaque(): PlaqueData {
    return this.getSession().plaque;
  }

  getBleeding(): BleedingData {
    return this.getSession().bleeding;
  }

  getIcdas(): ICDASData {
    return this.getSession().icdas;
  }

  getProbing(): ProbingData {
    return this.getSession().probing;
  }

  getRootCaries(): RootCariesData {
    return this.getSession().rootCaries;
  }

  getBop(): BOPData {
    return this.getSession().bop;
  }

  getFurcationInvolvement(): FurcationInvolvementData {
    return this.getSession().furcationInvolvement;
  }

  getICDASRootCaries(): ICDASRootCariesData {
    return this.getSession().icdasRootCaries;
  }

  getCalculus(): CalculusData {
    const s = this.getSession();
    // Sessions saved before calculus was recorded
    if (!Array.isArray(s.calculus) || s.calculus.length !== 6) s.calculus = makeDefaultCalculus();
    return s.calculus;
  }

  getAnamnesis(): AnamnesisData {
    const s = this.getSession();
    // Sessions saved before the anamnesis existed (or restored in an older shape)
    if (!s.anamnesis) s.anamnesis = normalizeAnamnesis(null);
    // ... or saved before a later slice added items
    else if (Object.keys(makeDefaultAnamnesis()).some((k) => !(k in s.anamnesis!))) s.anamnesis = normalizeAnamnesis(s.anamnesis);
    return s.anamnesis;
  }

  getDentalHistory(): DentalHistoryData {
    const s = this.getSession();
    // Sessions saved before Stomatološka anamneza had its own items
    if (!s.dentalHistory) s.dentalHistory = makeDefaultDentalHistory();
    return s.dentalHistory;
  }

  getExtraoral(): ExtraoralData {
    const s = this.getSession();
    // Sessions saved before Ekstraoralni pregled had its own items
    if (!s.extraoral) s.extraoral = makeDefaultExtraoral();
    return s.extraoral;
  }

  getOcclusion(): OcclusionData {
    const s = this.getSession();
    // Sessions saved before Okluzija had its own items
    if (!s.occlusion) s.occlusion = makeDefaultOcclusion();
    return s.occlusion;
  }

  getCaries(): CariesSimpleData {
    const s = this.getSession();
    // Sessions saved before the simplified caries / KEP chart (P6)
    if (!s.caries) s.caries = makeDefaultCaries();
    return s.caries;
  }

  getBewe(): BeweData {
    const s = this.getSession();
    // Sessions saved before BEWE (P6)
    if (!s.bewe) s.bewe = makeDefaultBewe();
    return s.bewe;
  }

  getEndo(): EndoData {
    const s = this.getSession();
    // Sessions saved before the Endodontija record (P7)
    if (!s.endo) s.endo = makeDefaultEndo();
    return s.endo;
  }

  getPerioDx(): PerioDxData {
    const s = this.getSession();
    // Sessions saved before suppuration, per-tooth bone loss and prognosis (P8)
    if (!s.perioDx) s.perioDx = makeDefaultPerioDx();
    return s.perioDx;
  }

  getProstho(): ProsthoData {
    const s = this.getSession();
    // Sessions saved before Kennedy, dentures, ridge and freeway space (P9)
    if (!s.prostho) s.prostho = makeDefaultProstho();
    return s.prostho;
  }

  getMucosa(): MucosaData {
    const s = this.getSession();
    // Sessions saved before the mucosa grid, changes and site items (P10)
    if (!s.mucosa) s.mucosa = makeDefaultMucosa();
    return s.mucosa;
  }

  getPlaqueIndices(): PlaqueIndicesData {
    const s = this.getSession();
    // Sessions saved before the Silness–Löe, IPMP and ISK indices (P11)
    if (!s.plaqueIndices) s.plaqueIndices = makeDefaultPlaqueIndices();
    return s.plaqueIndices;
  }

  getCariesRisk(): CariesRiskData {
    const s = this.getSession();
    // Sessions saved before caries risk (P12)
    if (!s.cariesRisk) s.cariesRisk = makeDefaultCariesRisk();
    return s.cariesRisk;
  }

  getChasq(): ChasqData {
    const s = this.getSession();
    // Sessions saved before the CHASQ questionnaire (P13)
    if (!s.chasq) s.chasq = makeDefaultChasq();
    return s.chasq;
  }

  getRs14(): Rs14Data {
    const s = this.getSession();
    // Sessions saved before the RS-14 scale (P13)
    if (!s.rs14) s.rs14 = makeDefaultRs14();
    return s.rs14;
  }

  getParents(): ParentsData {
    const s = this.getSession();
    // Sessions saved before parents could answer questionnaires (P13)
    if (!s.parents) s.parents = makeDefaultParents();
    return s.parents;
  }

  getTreatmentPlan(): TreatmentPlanData {
    const s = this.getSession();
    // Sessions saved before the treatment plan (P14)
    if (!s.treatmentPlan) s.treatmentPlan = makeDefaultTreatmentPlan();
    return s.treatmentPlan;
  }

  getFindings(): FindingsData {
    const s = this.getSession();
    // Sessions saved before the Klinični izvid tab existed
    if (!s.findings) s.findings = makeDefaultFindings();
    return s.findings;
  }

  getCeph(): CephData {
    const s = this.getSession();
    // Sessions saved before the Telerentgen tab existed
    if (!s.ceph) s.ceph = makeDefaultCeph();
    return s.ceph;
  }

  getPhotos(): PhotosData {
    const s = this.getSession();
    // Sessions saved before the Fotografije tab existed
    if (!s.photos) s.photos = makeDefaultPhotos();
    return s.photos;
  }

  getOncology(): OncologyData {
    const s = this.getSession();
    // Sessions saved before the Onkologija tab existed
    if (!s.oncology) s.oncology = makeDefaultOncology();
    return s.oncology;
  }

  getStaging(): StagingData {
    const s = this.getSession();
    // Sessions saved before the staging panel existed
    if (!s.staging) s.staging = makeDefaultStaging();
    return s.staging;
  }

  getNotes(): NotesData {
    const n = this.getSession().notes;
    // Also cleans sessions restored from an older shape or a hand-edited file
    n.materials = normalizeMaterials(n.materials);
    return n;
  }

  getRadiographs(): RadiographData {
    const s = this.getSession();
    // Also upgrades sessions restored from local storage in an older shape
    s.radiographs = normalizeRadiographs(s.radiographs);
    return s.radiographs;
  }

  getOhip(): OhipData {
    return this.getSession().ohip;
  }

  getOhipExtra(): OhipExtraData {
    const s = this.getSession();
    if (!s.ohipExtra) s.ohipExtra = makeDefaultOhipExtra();
    return s.ohipExtra;
  }

  getFdiQuestionnaire(): FdiQuestionnaireData {
    return this.getSession().fdiQuestionnaire;
  }

  /** Set the dentition; the 3D intraoral landmark list follows it. */
  setDentition(d: Dentition): void {
    this.getDemographics().dentition = d;
    this.getScans3D().intraoral.stage = stageForDentition(d);
    this.touch();
  }

  getDemographics(): DemographicsData {
    const s = this.getSession();
    // Sessions saved before demographics (or the dentition) existed: take the
    // dentition from the 3D list they were measured with, if any
    if (!s.demographics || !s.demographics.dentition) {
      const stage = s.scans3d?.intraoral?.stage;
      s.demographics = normalizeDemographics({
        ...(s.demographics || {}),
        dentition: stage === "infant" ? "infant" : stage === "deciduous" ? "primary" : "permanent",
      });
    }
    // Sessions saved before the settlement lookup: add its fields
    if (s.demographics.municipality === undefined) s.demographics = normalizeDemographics(s.demographics);
    return s.demographics;
  }

  getScans3D(): Scans3DData {
    const s = this.getSession();
    // Sessions saved before the 3D tab (or its tooth labels) existed lack
    // parts of scans3d. Only replaced when incomplete, so callers may hold on
    // to the records.
    const d = s.scans3d;
    if (!d || !d.head || !d.intraoral || !d.head.display || !d.intraoral.display) s.scans3d = normalizeScans3D(d);
    return s.scans3d;
  }

  // Sync tooth presence across all tabs (plaque, bleeding, icdas, probing)
  setToothPresence(tooth: FdiToothNumber, present: boolean): void {
    const s = this.getSession();

    // Remember the VPI/GBI surfaces being cleared (restored by setToothImplant)
    if (!present && s.plaque[tooth].present) {
      this.clearedPB[tooth] = { plaque: { ...s.plaque[tooth] }, bleeding: { ...s.bleeding[tooth] } };
    } else if (present) {
      delete this.clearedPB[tooth];
    }

    // Plaque
    s.plaque[tooth].present = present;
    if (!present) {
      s.plaque[tooth].mesial = false;
      s.plaque[tooth].distal = false;
      s.plaque[tooth].buccal = false;
      s.plaque[tooth].lingual = false;
    }

    // Bleeding
    s.bleeding[tooth].present = present;
    if (!present) {
      s.bleeding[tooth].mesial = false;
      s.bleeding[tooth].distal = false;
      s.bleeding[tooth].buccal = false;
      s.bleeding[tooth].lingual = false;
    }

    // Probing
    s.probing[tooth].present = present;
    if (!present) {
      for (const site of PROBING_ALL_SITES) {
        s.probing[tooth][site as ProbingSite] = null;
      }
      s.probing[tooth].furcation = null;
      clearToothRecession(s, tooth);
      clearToothMobility(s, tooth);
    }

    // BOP
    if (s.bop && s.bop[tooth]) {
      if (!present) {
        for (const site of PROBING_ALL_SITES) {
          (s.bop[tooth] as unknown as Record<string, boolean>)[site] = false;
        }
      }
    }

    // Furcation involvement — null when missing, 0 when becoming present
    if (s.furcationInvolvement) {
      const fiData = s.furcationInvolvement[tooth];
      if (fiData) {
        for (let i = 0; i < fiData.length; i++) fiData[i] = present ? 0 : null;
      }
    }

    // ICDAS root caries — null when missing/special, 0 when becoming present/normal
    if (s.icdasRootCaries && s.icdasRootCaries[tooth]) {
      const val = present ? 0 : null;
      for (const site of PROBING_ALL_SITES) {
        (s.icdasRootCaries[tooth] as unknown as Record<string, number | null>)[site] = val;
      }
    }

    // 3D tooth label — a missing tooth has nothing on the scan to label
    if (!present && s.scans3d?.intraoral?.teeth) delete s.scans3d.intraoral.teeth[String(tooth)];

    // ICDAS — a tooth marked missing from another tab becomes a plain missing
    // tooth (97) unless it already carries a non-implant special code.
    if (!present) {
      s.icdas[tooth].status = "special";
      if (!s.icdas[tooth].specialCode || isImplantCode(s.icdas[tooth].specialCode)) {
        s.icdas[tooth].specialCode = "97";
      }
    } else {
      s.icdas[tooth].status = "normal";
      s.icdas[tooth].specialCode = null;
    }
    // A cause of loss belongs to a lost-tooth code only
    syncLossCause(s, tooth);
    syncToothFindings(s, tooth);
    syncToothCaries(s, tooth);
    syncToothBewe(s, tooth);
    syncToothEndo(s, tooth);
    syncToothIndices(s, tooth);
    syncToothPerioDx(s, tooth);
    syncOncologyTooth(s, tooth);
    syncToothTreatmentPlan(s, tooth);

    this.touch();
  }

  // Mark a tooth as an implant (ICDAS code 90/91). The natural tooth is missing,
  // but plaque, bleeding and ICDAS surface codes stay recordable on the implant;
  // probing, BOP, furcation and root caries are cleared and disabled.
  setToothImplant(tooth: FdiToothNumber, code: SpecialCaseCode): void {
    const s = this.getSession();

    // Plaque / bleeding: the implant surfaces are examined — keep what is recorded,
    // and bring back what marking the tooth missing had cleared
    const stash = this.clearedPB[tooth];
    if (stash && !s.plaque[tooth].present) {
      s.plaque[tooth] = { ...stash.plaque, present: true };
      s.bleeding[tooth] = { ...stash.bleeding, present: true };
    } else {
      s.plaque[tooth].present = true;
      s.bleeding[tooth].present = true;
    }
    delete this.clearedPB[tooth];

    // Probing: not applicable to an implant
    s.probing[tooth].present = false;
    for (const site of PROBING_ALL_SITES) {
      s.probing[tooth][site as ProbingSite] = null;
    }
    s.probing[tooth].furcation = null;
    clearToothRecession(s, tooth);
    clearToothMobility(s, tooth);

    if (s.bop && s.bop[tooth]) {
      for (const site of PROBING_ALL_SITES) {
        (s.bop[tooth] as unknown as Record<string, boolean>)[site] = false;
      }
    }

    if (s.furcationInvolvement) {
      const fiData = s.furcationInvolvement[tooth];
      if (fiData) {
        for (let i = 0; i < fiData.length; i++) fiData[i] = null;
      }
    }

    if (s.icdasRootCaries && s.icdasRootCaries[tooth]) {
      for (const site of PROBING_ALL_SITES) {
        (s.icdasRootCaries[tooth] as unknown as Record<string, number | null>)[site] = null;
      }
    }

    // ICDAS: special code, surfaces kept for entry
    s.icdas[tooth].status = "special";
    s.icdas[tooth].specialCode = code;
    syncLossCause(s, tooth);
    syncToothFindings(s, tooth);
    syncToothCaries(s, tooth);
    syncToothBewe(s, tooth);
    syncToothEndo(s, tooth);
    syncToothIndices(s, tooth);
    syncToothPerioDx(s, tooth);
    syncOncologyTooth(s, tooth);
    syncToothTreatmentPlan(s, tooth);

    this.touch();
  }

  // Mark session as modified
  touch(): void {
    if (this.session) {
      this.session.modifiedAt = new Date().toISOString();
      if (this.profileSource) stampEdit(this.session, this.profileSource());
      this.notifyListeners();
    }
  }

  // Register a change listener
  onChange(listener: ChangeListener): void {
    this.listeners.push(listener);
  }

  // Remove a change listener
  offChange(listener: ChangeListener): void {
    this.listeners = this.listeners.filter((l) => l !== listener);
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
