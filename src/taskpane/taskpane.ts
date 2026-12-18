/* global document, Office */

import "./taskpane.css";
import { SessionState } from "../model/session";
import { ProfileStore } from "../storage/profile-store";
import { wireProfiles } from "../tabs/profile-apply";
import { wireStartGuard } from "../tabs/start-guard";
import { TabManager } from "../tabs/tab-manager";
import { LandingTabController } from "../tabs/tab-landing";
import { PatientTabController } from "../tabs/tab-patient";
import { AnamnesisTabController } from "../tabs/tab-anamnesis";
import { makePlaqueBleedingTab } from "../tabs/tab-plaque-indices";
import { ICDASTabController } from "../tabs/tab-icdas";
import { FillingsTabController } from "../tabs/tab-fillings";
import { ProbingTabController } from "../tabs/tab-probing";
import { makePerioDxTab } from "../tabs/tab-perio-dx";
import { makeProsthoTab } from "../tabs/tab-prostho";
import { makeMucosaTab } from "../tabs/tab-mucosa";
import { CompositeTabController } from "../tabs/tab-composite";
import { DentalHistoryTabController } from "../tabs/tab-dental-history";
import { ExtraoralTabController } from "../tabs/tab-extraoral";
import { OcclusionTabController } from "../tabs/tab-occlusion";
import { FindingsTabController } from "../tabs/tab-findings";
import { BeweTabController } from "../tabs/tab-bewe";
import { EndoTabController } from "../tabs/tab-endo";
import { OncologyTabController, wireOncologyTab } from "../tabs/tab-oncology";
import { RadiographsTabController } from "../tabs/tab-radiographs";
import { NotesTabController } from "../tabs/tab-notes";
import { makeQuestionnairesTab } from "../tabs/tab-questionnaires";
import { TreatmentPlanTabController } from "../tabs/tab-treatment-plan";
import { SaveReportTabController } from "../tabs/tab-save-report";

let initialized = false;

function initApp() {
  if (initialized) return;
  initialized = true;
  const tabBar = document.getElementById("tab-bar") as HTMLElement;
  const panelContainer = document.getElementById("panel-container") as HTMLElement;

  const session = SessionState.getInstance();
  const tabManager = new TabManager(tabBar, panelContainer);

  // Create controllers
  // Excel saves the workbook unlocked, so profiles with a password are not used here
  const profiles = new ProfileStore(undefined, { passwords: false });
  const landingCtrl = new LandingTabController(session, undefined, profiles);
  landingCtrl.setTabManager(tabManager);

  const patientCtrl = new PatientTabController(session);
  const icdasCtrl = new ICDASTabController(session);
  const probingCtrl = new ProbingTabController(session);
  const radiographsCtrl = new RadiographsTabController(session);
  const notesCtrl = new NotesTabController(session);
  const saveReportCtrl = new SaveReportTabController(session, undefined, profiles);

  // Register controllers — each receives its panel via init()
  tabManager.registerController("landing", landingCtrl);
  tabManager.registerController("patient", patientCtrl);
  tabManager.registerController("anamnesis", new AnamnesisTabController(session, "medical"));
  tabManager.registerController("dental-history", new CompositeTabController([
    new DentalHistoryTabController(session, "top"), new AnamnesisTabController(session, "dental"), new DentalHistoryTabController(session, "bottom"),
  ]));
  tabManager.registerController("extraoral", new CompositeTabController([
    new ExtraoralTabController(session, "top"), new FindingsTabController(session, "extraoral"), new ExtraoralTabController(session, "bottom"),
  ]));
  tabManager.registerController("mucosa", makeMucosaTab(session));
  tabManager.registerController("plaque-bleeding", makePlaqueBleedingTab(session));
  tabManager.registerController("fillings", new FillingsTabController(session));
  tabManager.registerController("icdas", icdasCtrl);
  tabManager.registerController("preservation", new CompositeTabController([new FindingsTabController(session, "preservation"), new BeweTabController(session)]));
  tabManager.registerController("endo", new EndoTabController(session));
  tabManager.registerController("probing", probingCtrl);
  tabManager.registerController("perio-dx", makePerioDxTab(session));
  tabManager.registerController("prostho", makeProsthoTab(session));
  tabManager.registerController("occlusion", new OcclusionTabController(session));
  tabManager.registerController("oncology", new OncologyTabController(session));
  wireOncologyTab(tabManager, session);
  tabManager.registerController("radiographs", radiographsCtrl);
  tabManager.registerController("questionnaires", makeQuestionnairesTab(session));
  tabManager.registerController("treatment-plan", new TreatmentPlanTabController(session));
  tabManager.registerController("notes", notesCtrl);
  tabManager.registerController("save-report", saveReportCtrl);

  wireProfiles(tabManager, panelContainer, session, profiles);
  wireStartGuard(tabManager, panelContainer, session);

  // Start on Landing tab
  tabManager.switchTo("landing");
}

Office.onReady(() => { initApp(); });

// Fallback: if Office.onReady doesn't fire within 8 seconds, init anyway
setTimeout(() => {
  if (!initialized) {
    initApp();
  }
}, 8000);
