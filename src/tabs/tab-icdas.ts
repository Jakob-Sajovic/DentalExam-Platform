import { summarizeRestorations } from "../model/restorations";
import { TabController } from "./tab-manager";
import { syncToothFindings } from "../model/findings";
import { CARIES_MODE_LABELS, CariesMode, syncToothCaries } from "../model/dmft";
import { DmftChartPart } from "./tab-dmft";
import { CariesRiskPart } from "./tab-caries-risk";
import { makeDefaultCariesRisk } from "../model/caries-risk";
import { syncToothBewe } from "../model/bewe";
import { syncToothEndo } from "../model/endo";
import { syncToothIndices } from "../model/plaque-indices";
import { syncToothPerioDx } from "../model/perio-dx";
import { syncOncologyTooth } from "../model/oncology-plan";
import { syncToothTreatmentPlan } from "../model/treatment-plan";
import { TOOTH_LOSS_CAUSES, TOOTH_LOSS_CAUSE_LABELS, causeAfterCodeChange, codeForCause, getLossCause, isLossCode, setLossCause } from "../model/tooth-loss";
import { ToothLossCause } from "../model/types";
import { SessionState } from "../model/session";
import {
  FdiToothNumber,
  ICDASSurface,
  RestorationCode,
  CariesCode,
  SpecialCaseCode,
  ProbingSite,
  ICDASRootCariesScore,
} from "../model/types";
import {
  RESTORATION_LABELS,
  CARIES_LABELS,
  SPECIAL_CASE_LABELS,
  ICDAS_SURFACE_LABELS,
  ICDAS_SURFACE_FULL_NAMES,
  PROBING_BUCCAL_SITES,
  PROBING_LINGUAL_SITES,
  PROBING_SITE_LABELS,
  PROBING_ALL_SITES,
} from "../model/constants";
import { Dentition, ToothSlot, STORED_TEETH, chartJaws } from "../model/dentition";
import { sessionDentition, sessionTeeth } from "../model/session";
import {
  createICDASToothSvg,
  getICDASSurfaceForPosition,
  ICDASVisualPosition,
} from "../dental/chart-renderer";
import { isImplantCode, isImplantTooth } from "../model/tooth-status";
import { applyQuadrantCross, jawBreakClass } from "./quadrant-cross";

const TOOTH_SVG_SIZE = 32;
const ICDAS_SURFACES: ICDASSurface[] = ["mesial", "distal", "buccal", "lingual", "occlusal"];

export class ICDASTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private chartContainer: HTMLElement | null = null;
  private detailPanel: HTMLElement | null = null;
  private rootCariesContainer: HTMLElement | null = null;
  private selectedTooth: FdiToothNumber | null = null;
  /** Dentition the chart was built for; rebuilt when it changes. */
  private builtFor: Dentition | null = null;
  /** KEP / DMFT chart (P6), hosted here so it follows every ICDAS change */
  private kep: DmftChartPart | null = null;
  private kepQueued = false;
  /** Caries risk (P12), hosted here so its suggestion follows the charts above it */
  private risk: CariesRiskPart | null = null;

  constructor(session: SessionState) {
    this.session = session;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;

    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>ICDAS ocena</h2>
        <div class="tab-toolbar">
          <button class="btn btn-danger-outline btn-sm" id="icdas-reset-btn">Ponastavi ICDAS</button>
        </div>
        <div class="kep-mode" role="group" aria-label="Način vnosa kariesa">
          ${(["full", "simple"] as CariesMode[]).map((m) => `<button type="button" class="fdi-option-btn" data-cmode="${m}">${CARIES_MODE_LABELS[m]}</button>`).join("")}
        </div>
        <div data-comp="icdas">
        <p class="form-hint" id="icdas-simple-note" hidden></p>
        <div id="icdas-full-body">
        <p class="icdas-help-text">
          Kliknite na zob za vnos kod restavracij in kariesa.
          Vsak zob ima 5 površin (M, D, V, O, Ok) z dvema kodama.
        </p>
        <div id="icdas-from-fillings" class="form-hint"></div>
        <div id="icdas-chart"></div>
        <div id="icdas-detail"></div>
        </div>
        </div>
        <section data-comp="dmft" id="icdas-dmft-host"></section>
        <div id="icdas-root-caries-section" data-comp="rootCaries" style="margin-top:24px;">
          <h2>Koreninski karies</h2>
          <p class="icdas-help-text">
            Ocena koreninskega kariesa na zobeh (6 mest na zob). Samo za zobje brez posebnega primera.
            0 = brez kariesa, 1 = začetna lezija, 2 = kavitirana lezija.
          </p>
          <div id="icdas-root-caries-content"></div>
        </div>
        <section data-comp="cariesRisk" id="icdas-risk-host" class="cr-host"></section>
        <p class="tab-help-footer">
          Kliknite na zob v karti za prikaz podrobnosti. Za vsako površino izberite kodo zobne površine in kariozne spremembe. Za posebne primere (manjkajoč, neizrasel ipd.) izberite "Poseben primer" v spustnem seznamu.
        </p>
      </div>
    `;

    this.chartContainer = panel.querySelector("#icdas-chart") as HTMLElement;
    this.detailPanel = panel.querySelector("#icdas-detail") as HTMLElement;
    this.rootCariesContainer = panel.querySelector("#icdas-root-caries-content") as HTMLElement;

    this.buildChart("permanent");
    this.buildICDASRootCariesUI("permanent");
    this.wireRootCaries();

    // KEP chart: a tooth it marks missing or present changes the ICDAS chart and root caries too
    this.kep = new DmftChartPart(this.session, (t) => {
      this.refreshToothVisual(t);
      this.refreshICDASRootCariesUI();
      if (this.selectedTooth === t) this.showDetailForTooth(t);
    }, () => this.risk?.refresh());
    this.kep.init(panel.querySelector("#icdas-dmft-host") as HTMLElement);
    this.risk = new CariesRiskPart(this.session);
    this.risk.init(panel.querySelector("#icdas-risk-host") as HTMLElement);
    panel.querySelector(".kep-mode")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-cmode]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const c = this.session.getCaries();
      const m = b.dataset.cmode as CariesMode;
      if (c.mode === m) return;
      c.mode = m;
      this.session.touch();
      if (m === "simple") this.closeDetail();
      this.applyMode();
      this.kep?.refresh();
    });

    // Event delegation for tooth clicks
    this.chartContainer.addEventListener("click", (e) => this.handleChartClick(e));

    // Reset button with two-click confirmation
    const resetBtn = panel.querySelector("#icdas-reset-btn") as HTMLButtonElement;
    if (resetBtn) {
      let armed = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      resetBtn.addEventListener("click", () => {
        if (!armed) {
          armed = true;
          resetBtn.textContent = "Ste prepričani?";
          resetBtn.classList.add("btn-danger-armed");
          timer = setTimeout(() => { armed = false; resetBtn.textContent = "Ponastavi ICDAS"; resetBtn.classList.remove("btn-danger-armed"); }, 3000);
        } else {
          if (timer) clearTimeout(timer);
          armed = false;
          resetBtn.textContent = "Ponastavi ICDAS";
          resetBtn.classList.remove("btn-danger-armed");
          this.handleReset();
        }
      });
    }
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    const d = sessionDentition(this.session.getSession());
    if (d !== this.builtFor) {
      this.closeDetail();
      this.buildChart(d);
      this.buildICDASRootCariesUI(d);
    }
    this.refreshAllTeeth();
    if (this.selectedTooth !== null) {
      this.showDetailForTooth(this.selectedTooth);
    }
    this.refreshICDASRootCariesUI();
    this.showFillingsNote();
    this.applyMode();
    this.kep?.onActivate();
    this.risk?.onActivate();
  }

  /**
   * Full ICDAS or simplified (KEP) entry, kept per exam. Simplified folds the
   * ICDAS chart away (its data stay and still feed the KEP chart). The inner
   * body is hidden, not the component, so a profile's hiding stays separate.
   */
  private applyMode(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const simple = s.caries?.mode === "simple";
    this.panel.querySelectorAll<HTMLButtonElement>("[data-cmode]").forEach((b) => {
      const on = (b.dataset.cmode === "simple") === simple;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-pressed", String(on));
    });
    (this.panel.querySelector("#icdas-full-body") as HTMLElement).hidden = simple;
    const note = this.panel.querySelector("#icdas-simple-note") as HTMLElement;
    const coded = sessionTeeth(s).filter((t) => {
      const td = s.icdas[t];
      return td.status === "special" ? !!td.specialCode : Object.values(td.surfaces).some((x) => x.restoration !== null || x.caries !== null);
    }).length;
    note.hidden = !simple;
    note.textContent = `Poenostavljen vnos: polni ICDAS je skrit${coded ? ` (vneseni podatki za ${coded} zob ostanejo in se upoštevajo v KEP)` : ""}. Za kode po ploskvah izberite »${CARIES_MODE_LABELS.full}«.`;
  }

  /** Refresh the KEP chart and the caries-risk suggestion once after a burst of ICDAS changes. */
  private queueKep(): void {
    if (this.kepQueued) return;
    this.kepQueued = true;
    // A resolved promise rather than queueMicrotask, which older Office webviews lack
    void Promise.resolve().then(() => {
      this.kepQueued = false;
      this.kep?.refresh();
      this.risk?.refresh();
    });
  }

  /** Restoration codes entered on Zalivke are the same data: say so, so they are not re-entered. */
  private showFillingsNote(): void {
    const el = this.panel?.querySelector("#icdas-from-fillings") as HTMLElement | null;
    if (!el || !this.session.hasSession()) return;
    const sum = summarizeRestorations(this.session.getSession());
    let surfaces = 0;
    sum.perCode.forEach((n) => (surfaces += n));
    el.textContent = surfaces
      ? `Kode restavracij so že izpolnjene iz zavihka Zalivke (${surfaces} ploskev na ${sum.byTooth.length} zobeh); tu jih lahko popravite, sprememba velja na obeh zavihkih. Dopolnite kode kariesa.`
      : "Kode restavracij lahko hitreje vnesete na zavihku Zalivke (pred tem zavihkom); obe mesti urejata iste podatke.";
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  // ── Chart building ──────────────────────────────────────────────

  private buildChart(d: Dentition): void {
    if (!this.chartContainer) return;
    this.builtFor = d;
    this.chartContainer.innerHTML = "";
    const jaws = chartJaws(d);
    if (!jaws.length) {
      this.chartContainer.innerHTML = `<p class="form-hint">Dojenček brez zob — ni zob za oceno (zobovje nastavite na zavihku Preiskovanec).</p>`;
      return;
    }
    // Upper rows Q1 then Q2; lower rows mirrored (48→41, 31→38); primary rows
    // keep the 16 columns, under their permanent successors
    jaws.forEach((j, i) => this.buildJaw(this.chartContainer!, j.slots, j.jaw, jaws.length > 2 ? j.label : "", jawBreakClass(jaws, i)));
    applyQuadrantCross(this.chartContainer, d);
  }

  private buildJaw(
    container: HTMLElement,
    allTeeth: ToothSlot[],
    jaw: "upper" | "lower",
    caption: string,
    breakClass = ""
  ): void {
    const jawDiv = document.createElement("div");
    jawDiv.className = `chart-jaw ${breakClass}`.trim();
    if (caption) {
      const cap = document.createElement("div");
      cap.className = "chart-jaw-caption";
      cap.textContent = caption;
      jawDiv.appendChild(cap);
    }

    if (jaw === "upper") {
      jawDiv.appendChild(this.createToothRow(allTeeth));
      jawDiv.appendChild(this.createNumberRow(allTeeth));
    } else {
      jawDiv.appendChild(this.createNumberRow(allTeeth));
      jawDiv.appendChild(this.createToothRow(allTeeth));
    }

    container.appendChild(jawDiv);
  }

  private createToothRow(teeth: ToothSlot[]): HTMLElement {
    const row = document.createElement("div");
    row.className = "chart-row";

    for (const tooth of teeth) {
      if (tooth === null) {
        row.appendChild(emptySlot("icdas-tooth-cell slot-empty"));
        continue;
      }
      const cell = document.createElement("div");
      cell.className = "icdas-tooth-cell";
      cell.dataset.tooth = String(tooth);

      const svg = createICDASToothSvg(tooth, TOOTH_SVG_SIZE);
      cell.appendChild(svg);
      row.appendChild(cell);
    }

    return row;
  }

  private createNumberRow(teeth: ToothSlot[]): HTMLElement {
    const row = document.createElement("div");
    row.className = "chart-number-row";

    for (const tooth of teeth) {
      if (tooth === null) {
        row.appendChild(emptySlot("tooth-number"));
        continue;
      }
      const num = document.createElement("div");
      num.className = "tooth-number";
      num.textContent = String(tooth);
      row.appendChild(num);
    }

    return row;
  }

  // ── Click handling ──────────────────────────────────────────────

  private handleChartClick(e: Event): void {
    const target = e.target as Element;
    const cell = target.closest(".icdas-tooth-cell") as HTMLElement | null;
    if (!cell) return;

    const toothStr = cell.dataset.tooth;
    if (!toothStr) return;

    const tooth = parseInt(toothStr, 10) as FdiToothNumber;

    if (this.selectedTooth === tooth) {
      // Click same tooth — close detail panel
      this.closeDetail();
    } else {
      this.selectTooth(tooth);
    }
  }

  private selectTooth(tooth: FdiToothNumber): void {
    // Deselect previous
    if (this.selectedTooth !== null) {
      const prevCell = this.chartContainer?.querySelector(
        `.icdas-tooth-cell[data-tooth="${this.selectedTooth}"]`
      ) as HTMLElement | null;
      if (prevCell) prevCell.classList.remove("selected");
    }

    // Select new
    this.selectedTooth = tooth;
    const cell = this.chartContainer?.querySelector(
      `.icdas-tooth-cell[data-tooth="${tooth}"]`
    ) as HTMLElement | null;
    if (cell) cell.classList.add("selected");

    this.showDetailForTooth(tooth);
  }

  private closeDetail(): void {
    if (this.selectedTooth !== null) {
      const prevCell = this.chartContainer?.querySelector(
        `.icdas-tooth-cell[data-tooth="${this.selectedTooth}"]`
      ) as HTMLElement | null;
      if (prevCell) prevCell.classList.remove("selected");
    }
    this.selectedTooth = null;
    if (this.detailPanel) {
      this.detailPanel.innerHTML = "";
    }
  }

  // ── Detail panel ────────────────────────────────────────────────

  private showDetailForTooth(tooth: FdiToothNumber): void {
    if (!this.detailPanel || !this.session.hasSession()) return;

    const icdasData = this.session.getIcdas();
    const toothData = icdasData[tooth];
    const isSpecial = toothData.status === "special";
    const implant = isImplantTooth(toothData);
    // An implant is a special case whose surfaces are still examined
    const showSurfaces = !isSpecial || implant;

    let surfacesHtml = "";

    if (isSpecial) {
      // Special mode: single dropdown for the whole-tooth code
      const options = Object.entries(SPECIAL_CASE_LABELS)
        .map(
          ([code, desc]) =>
            `<option value="${code}" ${toothData.specialCode === code ? "selected" : ""}>${code} — ${desc}</option>`
        )
        .join("");

      surfacesHtml += `
        <div class="icdas-special-container">
          <label class="form-label">Posebna koda</label>
          <select class="icdas-special-select" id="icdas-special-code">
            <option value="">— Izberi —</option>
            ${options}
          </select>
        </div>
      `;
      if (isLossCode(toothData.specialCode)) {
        const cause = getLossCause(this.session.getSession(), tooth);
        surfacesHtml += `
          <div class="loss-cause-container">
            <label class="form-label">Vzrok izgube zoba</label>
            <div class="loss-cause-btns" role="group" aria-label="Vzrok izgube zoba ${tooth}">
              ${TOOTH_LOSS_CAUSES.map((c) => `<button type="button" class="loss-cause-btn${cause === c ? " selected" : ""}" data-cause="${c}" aria-pressed="${cause === c}">${TOOTH_LOSS_CAUSE_LABELS[c]}</button>`).join("")}
            </div>
            <p class="loss-cause-note">Iz vzroka se izpolni vprašanje FDI 5. Karies nastavi kariozno različico kode (91 / 93 / 97),
              drugi znani vzroki nekariozno (90 / 92 / 98).</p>
          </div>
        `;
      }
      if (implant) {
        surfacesHtml += `
          <p class="icdas-implant-note">
            Vsadek: zob se šteje kot manjkajoč, a se zanj vnašajo plak (VPI), krvavitev (GBI)
            in kode površin. Sondiranje, razcepišča in koreninski karies se za vsadek ne vnašajo.
          </p>
        `;
      }
    }

    if (showSurfaces) {
      // Bulk set controls for this tooth
      const restBulkOptions = Object.entries(RESTORATION_LABELS)
        .map(([code, desc]) => `<option value="${code}" title="${desc}">${code}</option>`)
        .join("");
      const cariesBulkOptions = Object.entries(CARIES_LABELS)
        .map(([code, desc]) => `<option value="${code}" title="${desc}">${code}</option>`)
        .join("");

      const bulkSetHtml = `
        <div class="bulk-set-section" style="margin-bottom:8px;">
          <div class="bulk-set-row">
            <select class="bulk-set-select" id="icdas-tooth-bulk-rest">
              <option value="">— Zobna površina —</option>
              ${restBulkOptions}
            </select>
            <button class="btn btn-secondary btn-sm" id="icdas-tooth-bulk-rest-btn">Vsem</button>
          </div>
          <div class="bulk-set-row">
            <select class="bulk-set-select" id="icdas-tooth-bulk-caries">
              <option value="">— Kariozne spr. —</option>
              ${cariesBulkOptions}
            </select>
            <button class="btn btn-secondary btn-sm" id="icdas-tooth-bulk-caries-btn">Vsem</button>
          </div>
          <div class="bulk-set-row">
            <button class="btn btn-secondary btn-sm" id="icdas-tooth-code60-btn" style="flex:1;">60 — Popolna prevleka</button>
          </div>
          <div class="bulk-set-row">
            <button class="btn btn-secondary btn-sm" id="icdas-tooth-zero-btn" style="flex:1;">Brez posebnosti (0/0)</button>
          </div>
        </div>
      `;

      // Normal mode: 5 surface items, each with full name + two dropdowns
      const rows = ICDAS_SURFACES.map((surface) => {
        const surfData = toothData.surfaces[surface];

        const restOptions = Object.entries(RESTORATION_LABELS)
          .map(
            ([code, desc]) =>
              `<option value="${code}" ${surfData.restoration === parseInt(code) ? "selected" : ""} title="${desc}">${code}</option>`
          )
          .join("");

        const cariesOptions = Object.entries(CARIES_LABELS)
          .map(
            ([code, desc]) =>
              `<option value="${code}" ${surfData.caries === parseInt(code) ? "selected" : ""} title="${desc}">${code}</option>`
          )
          .join("");

        return `
          <div class="icdas-surface-item">
            <div class="icdas-surface-name">${ICDAS_SURFACE_FULL_NAMES[surface]} (${ICDAS_SURFACE_LABELS[surface]})</div>
            <div class="icdas-surface-dropdowns">
              <div class="icdas-dropdown-wrapper">
                <span class="icdas-dropdown-label">Zobna površina</span>
                <select class="icdas-select" data-surface="${surface}" data-code-type="restoration">
                  <option value="" ${surfData.restoration === null ? "selected" : ""}>—</option>
                  ${restOptions}
                </select>
              </div>
              <div class="icdas-dropdown-wrapper">
                <span class="icdas-dropdown-label">Kariozne spremembe</span>
                <select class="icdas-select" data-surface="${surface}" data-code-type="caries">
                  <option value="" ${surfData.caries === null ? "selected" : ""}>—</option>
                  ${cariesOptions}
                </select>
              </div>
            </div>
          </div>
        `;
      }).join("");

      surfacesHtml += `
        ${bulkSetHtml}
        <div class="icdas-surfaces-grid">
          ${rows}
        </div>
      `;
    }

    this.detailPanel.innerHTML = `
      <div class="icdas-detail-panel">
        <div class="icdas-detail-header">
          <span class="icdas-detail-tooth-label">Zob ${tooth}</span>
          <select class="icdas-mode-select" id="icdas-mode-toggle">
            <option value="normal" ${!isSpecial ? "selected" : ""}>Normalen</option>
            <option value="special" ${isSpecial ? "selected" : ""}>Poseben primer</option>
          </select>
        </div>
        ${surfacesHtml}
      </div>
    `;

    // Attach event listeners
    const modeSelect = this.detailPanel.querySelector("#icdas-mode-toggle") as HTMLSelectElement;
    modeSelect?.addEventListener("change", () =>
      this.handleModeToggle(tooth, modeSelect.value as "normal" | "special")
    );

    if (isSpecial) {
      const specialSelect = this.detailPanel.querySelector("#icdas-special-code") as HTMLSelectElement;
      specialSelect?.addEventListener("change", () =>
        this.handleSpecialCodeChange(tooth, specialSelect.value)
      );
      this.detailPanel.querySelectorAll(".loss-cause-btn").forEach((b) =>
        b.addEventListener("click", () => this.handleLossCause(tooth, (b as HTMLElement).dataset.cause as ToothLossCause))
      );
    }

    if (showSurfaces) {
      const selects = this.detailPanel.querySelectorAll(".icdas-select") as NodeListOf<HTMLSelectElement>;
      selects.forEach((sel) => {
        sel.addEventListener("change", () => {
          const surface = sel.dataset.surface as ICDASSurface;
          const codeType = sel.dataset.codeType as "restoration" | "caries";
          this.handleSurfaceCodeChange(tooth, surface, codeType, sel.value);
        });
      });

      // Per-tooth bulk set buttons
      this.detailPanel.querySelector("#icdas-tooth-bulk-rest-btn")?.addEventListener("click", () =>
        this.handleToothBulkSet(tooth, "restoration")
      );
      this.detailPanel.querySelector("#icdas-tooth-bulk-caries-btn")?.addEventListener("click", () =>
        this.handleToothBulkSet(tooth, "caries")
      );

      // Code 60 button — sets surfaces without clearing other tabs
      this.detailPanel.querySelector("#icdas-tooth-code60-btn")?.addEventListener("click", () =>
        this.handleCode60(tooth)
      );

      // Brez posebnosti button — sets all surfaces to 0/0
      this.detailPanel.querySelector("#icdas-tooth-zero-btn")?.addEventListener("click", () =>
        this.handleAllZero(tooth)
      );
    }

    // Scroll detail panel into view
    this.detailPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ── Reset & bulk set ───────────────────────────────────────────

  private handleReset(): void {
    if (!this.session.hasSession()) return;

    const icdas = this.session.getIcdas();
    for (const t of STORED_TEETH) {
      icdas[t] = {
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

    // Causes of tooth loss belong to the special codes
    this.session.getSession().toothLossCause = {};
    // KEP entries and caries activity on this tab go too; the mode stays
    const caries = this.session.getCaries();
    caries.teeth = {};
    caries.activity = {};
    // So does the caries-risk assessment at the bottom of the tab
    Object.assign(this.session.getCariesRisk(), makeDefaultCariesRisk());

    // Reset ICDAS root caries
    const icRC = this.session.getICDASRootCaries();
    for (const t of STORED_TEETH) {
      icRC[t] = {
        distoBuccal: null, buccal: null, mesioBuccal: null,
        distoLingual: null, lingual: null, mesioLingual: null,
      };
    }

    this.session.touch();
    this.closeDetail();
    this.refreshAllTeeth();
    this.refreshICDASRootCariesUI();
    this.risk?.refresh();
  }

  private handleToothBulkSet(tooth: FdiToothNumber, codeType: "restoration" | "caries"): void {
    if (!this.session.hasSession()) return;

    const selectId = codeType === "restoration" ? "#icdas-tooth-bulk-rest" : "#icdas-tooth-bulk-caries";
    const selectEl = this.detailPanel?.querySelector(selectId) as HTMLSelectElement | null;
    if (!selectEl || selectEl.value === "") return;

    const value = parseInt(selectEl.value, 10);
    const td = this.session.getIcdas()[tooth];
    if (td.status === "special" && !isImplantTooth(td)) return;

    for (const surface of ICDAS_SURFACES) {
      if (codeType === "restoration") {
        td.surfaces[surface].restoration = value as RestorationCode;
      } else {
        td.surfaces[surface].caries = value as CariesCode;
      }
    }

    this.session.touch();
    this.refreshToothVisual(tooth);

    // Update per-surface dropdowns in place (don't rebuild panel — preserves other bulk dropdown)
    const selects = this.detailPanel?.querySelectorAll(`.icdas-select[data-code-type="${codeType}"]`) as NodeListOf<HTMLSelectElement>;
    selects?.forEach((sel) => {
      sel.value = String(value);
    });
  }

  private handleCode60(tooth: FdiToothNumber): void {
    if (!this.session.hasSession()) return;

    const td = this.session.getIcdas()[tooth];
    // An implant keeps its 90/91 code — only the surface codes are filled in
    if (!isImplantTooth(td)) {
      td.status = "normal";
      td.specialCode = null;
    }
    for (const surface of ICDAS_SURFACES) {
      td.surfaces[surface].restoration = 6 as RestorationCode;
      td.surfaces[surface].caries = 0 as CariesCode;
    }
    // Do NOT call setToothPresence — preserves plaque/bleeding/probing data
    this.session.touch();
    this.refreshToothVisual(tooth);
    this.showDetailForTooth(tooth);
  }

  private handleAllZero(tooth: FdiToothNumber): void {
    if (!this.session.hasSession()) return;

    const td = this.session.getIcdas()[tooth];
    if (!isImplantTooth(td)) {
      td.status = "normal";
      td.specialCode = null;
    }
    for (const surface of ICDAS_SURFACES) {
      td.surfaces[surface].restoration = 0 as RestorationCode;
      td.surfaces[surface].caries = 0 as CariesCode;
    }
    this.session.touch();
    this.refreshToothVisual(tooth);
    this.showDetailForTooth(tooth);
  }

  // ── Data handlers ───────────────────────────────────────────────

  private handleModeToggle(tooth: FdiToothNumber, mode: "normal" | "special"): void {
    if (!this.session.hasSession()) return;

    // Use centralized presence sync
    this.session.setToothPresence(tooth, mode === "normal");

    this.refreshToothVisual(tooth);
    this.showDetailForTooth(tooth);
    this.refreshICDASRootCariesUI();
  }

  private handleSurfaceCodeChange(
    tooth: FdiToothNumber,
    surface: ICDASSurface,
    codeType: "restoration" | "caries",
    value: string
  ): void {
    if (!this.session.hasSession()) return;

    const surfData = this.session.getIcdas()[tooth].surfaces[surface];

    if (codeType === "restoration") {
      surfData.restoration = value === "" ? null : (parseInt(value, 10) as RestorationCode);
    } else {
      surfData.caries = value === "" ? null : (parseInt(value, 10) as CariesCode);
    }

    this.session.touch();
    this.refreshToothVisual(tooth);
  }

  /** A cause of loss; a second tap clears it. The ICDAS code follows the cause's caries / non-caries kind. */
  private handleLossCause(tooth: FdiToothNumber, cause: ToothLossCause): void {
    if (!this.session.hasSession()) return;
    const s = this.session.getSession();
    const td = s.icdas[tooth];
    const next = getLossCause(s, tooth) === cause ? null : cause;
    setLossCause(s, tooth, next);
    // Swaps stay within a kind (90↔91, 92↔93, 98↔97), so presence and implant state do not change
    if (next && td.specialCode) td.specialCode = codeForCause(td.specialCode, next);
    this.session.touch();
    this.refreshToothVisual(tooth);
    this.showDetailForTooth(tooth);
  }

  private handleSpecialCodeChange(tooth: FdiToothNumber, value: string): void {
    if (!this.session.hasSession()) return;

    // Code "60" (Popolna prevleka): auto-fill surfaces and switch back to normal
    if (value === "60") {
      const td = this.session.getIcdas()[tooth];
      td.status = "normal";
      td.specialCode = null;
      for (const surface of ICDAS_SURFACES) {
        td.surfaces[surface].restoration = 6 as RestorationCode;
        td.surfaces[surface].caries = 0 as CariesCode;
      }
      // Mark tooth as present in all tabs
      this.session.setToothPresence(tooth, true);
      this.refreshToothVisual(tooth);
      this.showDetailForTooth(tooth);
      return;
    }

    const td = this.session.getIcdas()[tooth];
    const wasImplant = isImplantTooth(td);
    const becomesImplant = isImplantCode(value);

    if (becomesImplant) {
      // Implant: natural tooth missing, implant surfaces examined (plaque, bleeding, ICDAS)
      this.session.setToothImplant(tooth, value as SpecialCaseCode);
    } else {
      // Leaving the implant state: clear the plaque/bleeding data again, like any missing tooth
      if (wasImplant) this.session.setToothPresence(tooth, false);
      td.specialCode = value === "" ? null : (value as SpecialCaseCode);
      this.session.touch();
    }

    // The cause follows the chosen code: a caries code means caries, a code that is not a lost tooth drops it
    const s = this.session.getSession();
    setLossCause(s, tooth, causeAfterCodeChange(td.specialCode, getLossCause(s, tooth)));
    // Klinični izvid: a pontic keeps only "inadequate prosthetics"
    syncToothFindings(s, tooth);
    syncToothCaries(s, tooth);
    syncToothBewe(s, tooth);
    syncToothEndo(s, tooth);
    syncToothIndices(s, tooth);
    syncToothPerioDx(s, tooth);
    syncOncologyTooth(s, tooth);
    syncToothTreatmentPlan(s, tooth);

    this.refreshToothVisual(tooth);
    // The detail panel gains or loses the surface grid (implant) or the cause buttons
    this.showDetailForTooth(tooth);
    if (wasImplant || becomesImplant) this.refreshICDASRootCariesUI();
  }

  // ── Visual refresh ──────────────────────────────────────────────

  private refreshToothVisual(tooth: FdiToothNumber): void {
    if (!this.chartContainer || !this.session.hasSession()) return;

    const cell = this.chartContainer.querySelector(
      `.icdas-tooth-cell[data-tooth="${tooth}"]`
    ) as HTMLElement | null;
    if (!cell) return;

    const toothData = this.session.getIcdas()[tooth];
    const implant = isImplantTooth(toothData);
    const greyedOut = toothData.status === "special" && !implant;
    this.queueKep();

    // Toggle special / implant state on cell
    cell.classList.toggle("icdas-special", greyedOut);
    cell.classList.toggle("icdas-implant", implant);

    // Update each surface polygon
    const polygons = cell.querySelectorAll(".icdas-surface") as NodeListOf<SVGElement>;
    polygons.forEach((poly) => {
      const position = poly.dataset.position as ICDASVisualPosition;
      const surface = getICDASSurfaceForPosition(
        tooth,
        position
      );

      // Clear all state classes
      for (let i = 0; i <= 6; i++) {
        poly.classList.remove(`icdas-caries-${i}`);
      }
      poly.classList.remove("icdas-restored", "icdas-special-surface");

      if (greyedOut) {
        poly.classList.add("icdas-special-surface");
      } else {
        const surfData = toothData.surfaces[surface];

        // Caries color
        if (surfData.caries !== null) {
          poly.classList.add(`icdas-caries-${surfData.caries}`);
        }

        // Restoration indicator (blue stroke for codes > 0)
        if (surfData.restoration !== null && surfData.restoration > 0) {
          poly.classList.add("icdas-restored");
        }
      }
    });
  }

  private refreshAllTeeth(): void {
    if (!this.chartContainer || !this.session.hasSession()) return;

    const cells = this.chartContainer.querySelectorAll(".icdas-tooth-cell[data-tooth]") as NodeListOf<HTMLElement>;
    cells.forEach((cell) => {
      const toothStr = cell.dataset.tooth;
      if (toothStr) {
        this.refreshToothVisual(parseInt(toothStr, 10) as FdiToothNumber);
      }
    });
  }

  // ── ICDAS Root Caries (Koreninski karies) UI ──────────────────────

  private buildICDASRootCariesUI(d: Dentition): void {
    if (!this.rootCariesContainer) return;

    const buccalSites = PROBING_BUCCAL_SITES;
    const lingualSites = PROBING_LINGUAL_SITES;
    const allSites = [...buccalSites, ...lingualSites];

    const buildJawTable = (teeth: FdiToothNumber[], label: string): string => {
      let html = `<div class="root-caries-jaw">`;
      html += `<div class="root-caries-jaw-label">${label}</div>`;
      html += `<table class="root-caries-table"><thead><tr><th>Zob</th>`;
      for (const site of allSites) {
        html += `<th>${PROBING_SITE_LABELS[site]}</th>`;
      }
      html += `</tr></thead><tbody>`;

      for (const tooth of teeth) {
        html += `<tr data-ircaries-tooth="${tooth}"><td class="root-caries-tooth-num">${tooth}</td>`;
        for (const site of allSites) {
          html += `<td><div class="rc-radio-group ircaries-group" data-tooth="${tooth}" data-site="${site}">`;
          for (let v = 0; v <= 2; v++) {
            html += `<button type="button" class="rc-radio-btn" data-value="${v}">${v}</button>`;
          }
          html += `</div></td>`;
        }
        html += `</tr>`;
      }

      html += `</tbody></table></div>`;
      return html;
    };

    const jaws = chartJaws(d);
    this.rootCariesContainer.innerHTML = jaws.length
      ? jaws.map((j) => buildJawTable(j.slots.filter((t): t is FdiToothNumber => t !== null), j.label)).join("")
      : `<p class="form-hint">Ni zob za oceno.</p>`;
  }

  /** Root-caries clicks, delegated once: the tables are rebuilt with the dentition. */
  private wireRootCaries(): void {
    if (!this.rootCariesContainer) return;
    this.rootCariesContainer.addEventListener("click", (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target.classList.contains("rc-radio-btn")) return;
      if (!this.session.hasSession()) return;

      const group = target.parentElement as HTMLElement;
      if (!group.classList.contains("ircaries-group")) return;

      const tooth = parseInt(group.dataset.tooth || "0", 10) as FdiToothNumber;
      const site = group.dataset.site as ProbingSite;
      const value = parseInt(target.dataset.value || "0", 10) as ICDASRootCariesScore;

      const icData = this.session.getICDASRootCaries();
      const toothData = icData[tooth];
      if (!toothData) return;

      // Only allow input for normal teeth
      const icdasTooth = this.session.getIcdas()[tooth];
      if (icdasTooth.status === "special") return;

      (toothData as unknown as Record<string, ICDASRootCariesScore | null>)[site] = value;
      this.session.touch();

      // Update selected state
      group.querySelectorAll(".rc-radio-btn").forEach(btn => btn.classList.remove("selected"));
      target.classList.add("selected");
      // A cavitated root lesion counts in the caries-risk suggestion
      this.risk?.refresh();
    });
  }

  private refreshICDASRootCariesUI(): void {
    if (!this.rootCariesContainer || !this.session.hasSession()) return;

    const icData = this.session.getICDASRootCaries();
    const icdasData = this.session.getIcdas();
    const allSites = [...PROBING_BUCCAL_SITES, ...PROBING_LINGUAL_SITES];

    const groups = this.rootCariesContainer.querySelectorAll(".ircaries-group") as NodeListOf<HTMLElement>;
    groups.forEach(group => {
      const tooth = parseInt(group.dataset.tooth || "0", 10) as FdiToothNumber;
      const site = group.dataset.site as ProbingSite;
      const toothData = icData[tooth];
      const currentValue = toothData ? (toothData as unknown as Record<string, number | null>)[site] : null;
      const isNormal = icdasData[tooth].status !== "special";

      group.querySelectorAll(".rc-radio-btn").forEach((btn: Element) => {
        const btnEl = btn as HTMLButtonElement;
        const v = parseInt(btnEl.dataset.value || "0", 10);
        btnEl.classList.toggle("selected", currentValue === v);
        btnEl.disabled = !isNormal;
      });
    });

    // Dim rows for special case teeth
    const rows = this.rootCariesContainer.querySelectorAll("tr[data-ircaries-tooth]") as NodeListOf<HTMLElement>;
    rows.forEach(row => {
      const tooth = parseInt(row.dataset.ircariesTooth || "0", 10) as FdiToothNumber;
      const isNormal = icdasData[tooth].status !== "special";
      row.classList.toggle("furc-disabled", !isNormal);
    });
  }
}

/** A chart column with no tooth (primary rows have no molars 6–8). */
function emptySlot(className: string): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  return el;
}
