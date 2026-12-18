/* global document, window, navigator */

import "../taskpane/taskpane.css";
import "./pwa.css";
import { SessionState } from "../model/session";
import { TabManager } from "../tabs/tab-manager";
import { PwaLandingTabController } from "./tab-pwa-landing";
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
import { CephTabController } from "../tabs/tab-ceph";
import { PhotosTabController } from "../tabs/tab-photos";
import { RadiographsTabController } from "../tabs/tab-radiographs";
import { Scans3DTabController } from "../tabs/tab-scans3d";
import { NotesTabController } from "../tabs/tab-notes";
import { makeQuestionnairesTab } from "../tabs/tab-questionnaires";
import { TreatmentPlanTabController } from "../tabs/tab-treatment-plan";
import { SaveReportTabController } from "../tabs/tab-save-report";
import { ProfileStore } from "../storage/profile-store";
import { wireProfiles } from "../tabs/profile-apply";
import { wireStartGuard } from "../tabs/start-guard";
import { PwaStore } from "./pwa-store";
import { AppLock } from "./app-lock";
import { isIOS } from "../report/report-layer";

const AUTOSAVE_DEBOUNCE_MS = 1500;

// Injected by webpack's DefinePlugin; changes on every build.
declare const __PWA_BUILD_ID__: string;

/**
 * The whole app can be pinch-zoomed (Jakob, 2026-12-07), so the page sets no
 * maximum-scale. iOS is the exception: there the cap does not stop the pinch
 * (Safari ignores it for the user's own zoom since iOS 10) but it does stop the
 * page from zooming in by itself on every tap into a field with text under
 * 16 px, so it stays.
 */
function allowPageZoom(): void {
  if (!isIOS()) return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && !/maximum-scale/.test(meta.getAttribute("content") || "")) {
    meta.setAttribute("content", `${meta.getAttribute("content")}, maximum-scale=1`);
  }
}
allowPageZoom();

function initApp(): void {
  const tabBar = document.getElementById("tab-bar") as HTMLElement;
  const panelContainer = document.getElementById("panel-container") as HTMLElement;

  const session = SessionState.getInstance();
  const profiles = new ProfileStore();
  const store = new PwaStore(profiles);
  const tabManager = new TabManager(tabBar, panelContainer, true);

  const landingCtrl = new PwaLandingTabController(session, store, profiles);
  landingCtrl.setTabManager(tabManager);
  const save = wireAutosave(session, store);
  const lock = new AppLock(
    { profiles, store, session, tabs: tabManager, save, resume: (id, tab) => landingCtrl.resume(id, tab), changed: () => landingCtrl.refresh() },
    document.querySelector(".autosave-bar")
  );
  landingCtrl.setLock(lock);

  tabManager.registerController("landing", landingCtrl);
  tabManager.registerController("patient", new PatientTabController(session));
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
  tabManager.registerController("icdas", new ICDASTabController(session));
  tabManager.registerController("preservation", new CompositeTabController([new FindingsTabController(session, "preservation"), new BeweTabController(session)]));
  tabManager.registerController("endo", new EndoTabController(session));
  tabManager.registerController("probing", new ProbingTabController(session));
  tabManager.registerController("perio-dx", makePerioDxTab(session));
  tabManager.registerController("prostho", makeProsthoTab(session));
  tabManager.registerController("occlusion", new OcclusionTabController(session));
  tabManager.registerController("oncology", new OncologyTabController(session));
  wireOncologyTab(tabManager, session);
  tabManager.registerController("radiographs", new RadiographsTabController(session));
  tabManager.registerController("ceph", new CephTabController(session, store.scanFiles));
  tabManager.registerController("photos", new PhotosTabController(session, store.scanFiles));
  tabManager.registerController("scans3d", new Scans3DTabController(session, store.scanFiles));
  tabManager.registerController("questionnaires", makeQuestionnairesTab(session));
  tabManager.registerController("treatment-plan", new TreatmentPlanTabController(session));
  tabManager.registerController("notes", new NotesTabController(session, store.scanFiles));
  tabManager.registerController("save-report", new SaveReportTabController(session, store, profiles));
  wireProfiles(tabManager, panelContainer, session, profiles);
  wireStartGuard(tabManager, panelContainer, session);

  const buildEl = document.getElementById("build-id");
  if (buildEl) buildEl.textContent = `platforma · različica ${__PWA_BUILD_ID__}`;

  tabManager.switchTo("landing");
  lock.start();
}

/**
 * The add-in relies on the examiner pressing Save. Here the app owns the only
 * copy of the data until it is exported, so every change is written back to
 * IndexedDB — debounced, and again on the way out of the page. Returns the
 * same save for whoever has to be sure of it (the lock); it rejects when the
 * examination could not be kept.
 */
function wireAutosave(session: SessionState, store: PwaStore): () => Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const indicator = document.getElementById("autosave-indicator");

  const save = async (): Promise<void> => {
    if (!session.hasSession()) return;
    try {
      await store.local.autosave(session.getSession());
      if (indicator) {
        indicator.textContent = `shranjeno ${new Date().toLocaleTimeString("sl-SI")}`;
        indicator.className = "autosave-indicator ok";
      }
    } catch (err) {
      if (indicator) {
        indicator.textContent = `NI SHRANJENO: ${err instanceof Error ? err.message : String(err)}`;
        indicator.className = "autosave-indicator error";
      }
      throw err;
    }
  };
  const flush = () => void save().catch(() => undefined); // the bar shows what went wrong

  session.onChange(() => {
    if (indicator && session.hasSession()) {
      indicator.textContent = "shranjujem ...";
      indicator.className = "autosave-indicator pending";
    }
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, AUTOSAVE_DEBOUNCE_MS);
  });

  // Leaving the page, backgrounding the app, or switching apps on a tablet
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  return save;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}

/**
 * Offline support, plus telling the operator when a new build is available.
 *
 * Without this an installed app keeps serving the cached bundle and the only
 * way to pick up a deploy is a double reload — easy to get wrong, and
 * impossible to verify. The banner makes the update explicit and the build id
 * in the status bar makes it checkable.
 */
function wireServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;

  const banner = document.getElementById("update-banner");
  const reloadBtn = document.getElementById("update-reload-btn");
  const showBanner = () => {
    if (banner) banner.hidden = false;
  };
  reloadBtn?.addEventListener("click", () => window.location.reload());

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("sw.js")
      .then((reg) => {
        // A worker already waiting means an update landed on a previous visit.
        if (reg.waiting && navigator.serviceWorker.controller) showBanner();

        reg.addEventListener("updatefound", () => {
          const incoming = reg.installing;
          if (!incoming) return;
          incoming.addEventListener("statechange", () => {
            // "installed" with an existing controller = an update, not a first install.
            if (incoming.state === "installed" && navigator.serviceWorker.controller) {
              showBanner();
            }
          });
        });

        // Check again whenever the app is brought back to the foreground, so a
        // deploy is noticed without having to fully restart the app.
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update().catch(() => undefined);
        });
      })
      .catch(() => {
        // Offline support is a bonus; the app works without it.
      });
  });
}

wireServiceWorker();
