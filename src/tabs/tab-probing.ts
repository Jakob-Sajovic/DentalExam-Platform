import { TabController } from "./tab-manager";
import { SessionState, makeDefaultProbingData, makeDefaultBOPData, makeDefaultFurcationInvolvementData, makeDefaultCalculus } from "../model/session";
import { FdiToothNumber, ProbingSite, ProbingData, FurcationScore } from "../model/types";
import {
  PROBING_BUCCAL_SITES,
  PROBING_LINGUAL_SITES,
  PROBING_SITE_LABELS,
  PROBING_DEPTH_COLORS,
  FURCATION_GRADES,
  ROOT_CARIES_UPPER_TEETH,
  ROOT_CARIES_LOWER_TEETH,
  rootCariesEntryCount,
  rootCariesLabels,
  getVisualBuccalSites,
  getVisualLingualSites,
} from "../model/constants";
import { buildToothOutlinesSvg, TOOTH_CENTER_PCT, SITE_SPREAD } from "../dental/tooth-outlines";
import { isImplantTooth } from "../model/tooth-status";
import { computePerioWound } from "../model/perio-wound";
import { computeBopStats, computePerioSummary } from "../model/perio-summary";
import { computeMobility, computeToothLoss, getMobility, setMobility, TOOTH_LOSS_CAUSES, TOOTH_LOSS_CAUSE_LABELS } from "../model/tooth-loss";
import { MobilityGrade } from "../model/types";
import { REC_MIN, REC_MAX, calAt, cleanRecession, getRecession, setRecession } from "../model/recession";
import { CPITN_SEXTANTS, CpitnCode, CpitnResult, computeCpitn } from "../model/cpitn";
import { Dentition, ToothSlot, ChartJaw, chartJaws } from "../model/dentition";
import { sessionDentition } from "../model/session";
import {
  EXTENTS, EXTENT_LABELS, GRADES, RIDGE_DEFECTS, RIDGE_LABELS, STAGES, STAGING_FLAGS, STAGING_FLAG_LABELS,
  PerioExtent, PerioGrade, PerioStage, RidgeDefect, StagingFlag, cleanBoneLoss, stagingText, suggestStaging,
} from "../model/staging";

function getDepthColor(avg: number): string {
  for (const tier of PROBING_DEPTH_COLORS) {
    if (avg <= tier.max) return tier.color;
  }
  return PROBING_DEPTH_COLORS[PROBING_DEPTH_COLORS.length - 1].color;
}

export class ProbingTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private selectedTooth: FdiToothNumber | null = null;
  private detailContainer: HTMLElement | null = null;
  /** Chart strips by "<row index>-<buccal|lingual>". */
  private chartContainers: Map<string, HTMLElement> = new Map();
  private chartHost: HTMLElement | null = null;
  private jaws: ChartJaw[] = [];
  /** Dentition the chart was built for; rebuilt when it changes. */
  private builtFor: Dentition | null = null;
  private furcationContainer: HTMLElement | null = null;
  private bopSummaryEl: HTMLElement | null = null;

  constructor(session: SessionState) {
    this.session = session;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>Globine sondiranja</h2>
        <div class="tab-toolbar">
          <button class="btn btn-danger-outline btn-sm" id="probing-reset-btn">Ponastavi globine</button>
        </div>
        <div data-comp="probing">
        <p class="icdas-help-text">
          Kliknite na zob za vnos globin sondiranja (6 mest na zob).
          Barvne vrednosti: zelena &#8804;3, rumena 4, oranžna 5, rdeča &#8805;6 mm.
          Pod globino vpišite recesijo (od CEJ do roba dlesni: pozitivna = rob dlesni apikalno od CEJ,
          negativna = rob koronarno od CEJ, od &minus;5 do +15 mm); CAL = globina + recesija se izračuna sam.
        </p>
        <div id="probing-chart"></div>
        <div id="probing-detail"></div>
        <div id="bop-summary" class="bop-summary-bar" style="margin-top:12px;"></div>
        </div>
        <div id="perio-wound" class="perio-wound-bar" data-comp="perioWound"></div>
        <div id="perio-summary" class="perio-summary-box" data-comp="perioSummary"></div>
        <div id="staging-section" data-comp="staging">
          <h2 style="margin-top:24px;">Stadij in stopnja parodontitisa</h2>
          <p class="icdas-help-text">
            Predlog po klasifikaciji AAP/EFP 2018 iz interdentalnega CAL, globin, razcepišč, majavosti, zob,
            izgubljenih zaradi parodontitisa (vzrok na zavihku ICDAS), ter kajenja in sladkorne bolezni (zavihek Anamneza).
            Predlog preverite in izberite končno oceno spodaj.
          </p>
          <div class="demo-grid">
            <div class="form-group"><label class="form-label" for="staging-bl-pct">RTG izguba kosti (%) <span class="form-hint">najslabše mesto, % dolžine korenine</span></label>
              <input type="number" id="staging-bl-pct" class="form-input" min="0" max="100" step="1" inputmode="numeric" /></div>
            <div class="form-group"><label class="form-label" for="staging-bl-tooth">Zob z največjo izgubo kosti</label>
              <input type="number" id="staging-bl-tooth" class="form-input" min="11" max="48" step="1" inputmode="numeric" /></div>
          </div>
          <div class="anam-yn-row staging-ridge-row"><span class="anam-yn-label">Defekt alveolarnega grebena</span>
            ${RIDGE_DEFECTS.map((r) => `<button type="button" class="fdi-option-btn" data-ridge="${r}">${RIDGE_LABELS[r]}</button>`).join("")}</div>
          ${STAGING_FLAGS.map((f) => `<div class="anam-yn-row" data-row="${f}"><span class="anam-yn-label">${STAGING_FLAG_LABELS[f]}</span>
            <button type="button" class="fdi-option-btn" data-sflag="${f}" data-val="1">Da</button>
            <button type="button" class="fdi-option-btn" data-sflag="${f}" data-val="0">Ne</button></div>`).join("")}
          <div id="staging-suggestion" class="perio-summary-box staging-suggestion"></div>
          <h3 class="anam-heading">Končna ocena</h3>
          <div class="staging-final">
            <div class="staging-final-row"><span class="anam-yn-label">Stadij</span>
              ${STAGES.map((v) => `<button type="button" class="fdi-option-btn" data-final="stage" data-val="${v}">${v}</button>`).join("")}</div>
            <div class="staging-final-row"><span class="anam-yn-label">Obseg</span>
              ${EXTENTS.map((v) => `<button type="button" class="fdi-option-btn" data-final="extent" data-val="${v}">${EXTENT_LABELS[v]}</button>`).join("")}</div>
            <div class="staging-final-row"><span class="anam-yn-label">Stopnja</span>
              ${GRADES.map((v) => `<button type="button" class="fdi-option-btn" data-final="grade" data-val="${v}">${v}</button>`).join("")}</div>
            <button type="button" class="btn btn-sm" id="staging-accept">Prevzemi predlog</button>
            <div id="staging-final-note" class="perio-wound-note"></div>
          </div>
        </div>
        <div id="furcation-section" data-comp="furcation">
          <h2 style="margin-top:24px;">Prizadetost razcepišč</h2>
          <p class="icdas-help-text">
            Ocena prizadetosti razcepišč na molarjih (0 = brez prizadetosti, 1 = začetna izguba, 2 = delna prizadetost, 3 = popolna prizadetost).
          </p>
          <div id="furcation-content"></div>
        </div>
        <div id="cpitn-section" data-comp="cpitn">
          <h2 style="margin-top:24px;">CPITN</h2>
          <p class="icdas-help-text">
            Koda sekstanta je najvišja ugotovitev: 4 = žep &#8805; 5,5 mm, 3 = žep 4–5,4 mm, 2 = obloge, 1 = krvavitev ob sondiranju, 0 = nič.
            Za pravi CPITN označite zobni kamen ali drug zadrževalni dejavnik (npr. previsni rob zalivke) v vsakem sekstantu.
            Prirejeni CPITN kot kodo 2 vzame aproksimalni plak iz VPI (kot epidemiološka študija).
          </p>
          <div id="cpitn-panel"></div>
        </div>
        <p class="tab-help-footer">
          Za vsak zob vnesite globine sondiranja v milimetrih.
          Graf se posodobi sproti.
        </p>
      </div>
    `;

    const chartContainer = panel.querySelector("#probing-chart") as HTMLElement;
    this.detailContainer = panel.querySelector("#probing-detail") as HTMLElement;
    this.furcationContainer = panel.querySelector("#furcation-content") as HTMLElement;
    this.bopSummaryEl = panel.querySelector("#bop-summary") as HTMLElement;

    this.chartHost = chartContainer;
    this.buildChart(chartContainer, "permanent");
    this.buildFurcationUI();
    this.bindCpitnPanel();
    this.bindStaging();

    // Reset button with two-click confirmation
    const resetBtn = panel.querySelector("#probing-reset-btn") as HTMLButtonElement;
    if (resetBtn) {
      let armed = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      resetBtn.addEventListener("click", () => {
        if (!armed) {
          armed = true;
          resetBtn.textContent = "Ste prepričani?";
          resetBtn.classList.add("btn-danger-armed");
          timer = setTimeout(() => { armed = false; resetBtn.textContent = "Ponastavi globine"; resetBtn.classList.remove("btn-danger-armed"); }, 3000);
        } else {
          if (timer) clearTimeout(timer);
          armed = false;
          resetBtn.textContent = "Ponastavi globine";
          resetBtn.classList.remove("btn-danger-armed");
          this.handleReset();
        }
      });
    }
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    const d = sessionDentition(this.session.getSession());
    if (d !== this.builtFor && this.chartHost) {
      this.closeDetail();
      this.buildChart(this.chartHost, d);
    }
    this.refreshAllCharts();
    if (this.selectedTooth !== null) {
      this.showDetail(this.selectedTooth);
    }
    this.refreshFurcationUI();
    this.refreshBOPSummary();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  // ── Chart building ────────────────────────────────────────────

  private buildChart(container: HTMLElement, d: Dentition): void {
    this.builtFor = d;
    this.jaws = chartJaws(d);
    this.chartContainers.clear();
    container.innerHTML = "";
    if (!this.jaws.length) {
      container.innerHTML = `<p class="form-hint">Dojenček brez zob — ni zob za sondiranje (zobovje nastavite na zavihku Preiskovanec).</p>`;
    }
    this.jaws.forEach((j, i) => this.buildJaw(container, j.slots, j.jaw, j.label, i));
    // Furcations are graded on permanent molars only
    const furcation = this.panel?.querySelector("#furcation-section") as HTMLElement | null;
    if (furcation) furcation.hidden = !this.jaws.some((j) => !j.primary);
  }

  private buildJaw(
    container: HTMLElement,
    teeth: ToothSlot[],
    jaw: "upper" | "lower",
    label: string,
    index: number
  ): void {
    const jawDiv = document.createElement("div");
    jawDiv.className = "probing-jaw";

    const jawLabel = document.createElement("div");
    jawLabel.className = "probing-jaw-label";
    jawLabel.textContent = label;
    jawDiv.appendChild(jawLabel);

    // Upper: buccal top + palatal bottom; Lower: lingual top + buccal bottom
    const topSide = jaw === "upper" ? "buccal" : "lingual";
    const bottomSide = jaw === "upper" ? "lingual" : "buccal";
    const topLabel = jaw === "upper" ? "Bukalno" : "Lingvalno";
    const bottomLabel = jaw === "upper" ? "Palatinalno" : "Bukalno";

    const topSideLabel = document.createElement("div");
    topSideLabel.className = "probing-side-label";
    topSideLabel.textContent = topLabel;
    jawDiv.appendChild(topSideLabel);

    const topChartEl = document.createElement("div");
    topChartEl.className = "probing-chart-wrap";
    topChartEl.innerHTML = this.buildOutlineOnlySvg(teeth, jaw);
    jawDiv.appendChild(topChartEl);
    this.chartContainers.set(`${index}-${topSide}`, topChartEl);

    // Tooth numbers row — absolutely positioned at tooth center percentages
    const numRow = document.createElement("div");
    numRow.className = "probing-number-row";
    for (let i = 0; i < teeth.length; i++) {
      const tooth = teeth[i];
      if (tooth === null) continue;
      const numEl = document.createElement("div");
      numEl.className = "probing-tooth-num";
      numEl.textContent = String(tooth);
      numEl.dataset.tooth = String(tooth);
      numEl.style.left = `${TOOTH_CENTER_PCT[i]}%`;
      numEl.addEventListener("click", () => this.handleToothClick(tooth));
      numRow.appendChild(numEl);
    }
    jawDiv.appendChild(numRow);

    // Bottom side
    const bottomChartEl = document.createElement("div");
    bottomChartEl.className = "probing-chart-wrap";
    bottomChartEl.innerHTML = this.buildOutlineOnlySvg(teeth, jaw);
    jawDiv.appendChild(bottomChartEl);
    this.chartContainers.set(`${index}-${bottomSide}`, bottomChartEl);

    const bottomSideLabel = document.createElement("div");
    bottomSideLabel.className = "probing-side-label";
    bottomSideLabel.textContent = bottomLabel;
    jawDiv.appendChild(bottomSideLabel);

    container.appendChild(jawDiv);
  }

  // ── SVG helpers ──────────────────────────────────────────────

  /** SVG with just tooth outlines, no data — shown before a session is loaded */
  private buildOutlineOnlySvg(teeth: ToothSlot[], jaw: "upper" | "lower"): string {
    const chartW = 1000;
    const chartH = 100;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${chartW} ${chartH}" class="probing-chart" preserveAspectRatio="none">`
      + buildToothOutlinesSvg(teeth, jaw, chartW, chartH)
      + `</svg>`;
  }

  private buildAreaChartSvg(
    teeth: ToothSlot[],
    sites: ProbingSite[],
    data: ProbingData,
    jaw: "upper" | "lower"
  ): string {
    const chartW = 1000; // high-res viewBox for precision
    const chartH = 100;
    const maxDepth = 12;
    const sitesPerTooth = sites.length; // 3
    const spreadW = chartW * (SITE_SPREAD / 100); // spread in viewBox units

    const parts: string[] = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${chartW} ${chartH}" class="probing-chart" preserveAspectRatio="none">`);

    // Tooth outline background
    parts.push(buildToothOutlinesSvg(teeth, jaw, chartW, chartH));

    const polylinePoints: string[] = [];

    for (let ti = 0; ti < teeth.length; ti++) {
      const tooth = teeth[ti];
      if (tooth === null) continue;
      const td = data[tooth];
      const centerX = chartW * (TOOTH_CENTER_PCT[ti] / 100);

      if (!td.present) continue;

      const vals: (number | null)[] = sites.map(s => td[s]);
      const hasData = vals.some(v => v !== null && v > 0);

      // X positions for the 3 sites: left-of-center, center, right-of-center
      const siteXs = [
        centerX - spreadW,
        centerX,
        centerX + spreadW,
      ];

      if (!hasData) {
        for (let si = 0; si < sitesPerTooth; si++) {
          polylinePoints.push(`${siteXs[si].toFixed(1)},0`);
        }
        continue;
      }

      const numericVals = vals.filter(v => v !== null) as number[];
      const avg = numericVals.length > 0 ? numericVals.reduce((a, b) => a + b, 0) / numericVals.length : 0;
      const color = getDepthColor(avg);

      const toothPolyPts: string[] = [];

      for (let si = 0; si < sitesPerTooth; si++) {
        const v = vals[si] ?? 0;
        const py = Math.min(chartH, chartH * (v / maxDepth));
        toothPolyPts.push(`${siteXs[si].toFixed(1)},${py.toFixed(1)}`);
        polylinePoints.push(`${siteXs[si].toFixed(1)},${py.toFixed(1)}`);
      }

      // Close polygon back to baseline
      toothPolyPts.push(`${siteXs[2].toFixed(1)},0`);
      toothPolyPts.push(`${siteXs[0].toFixed(1)},0`);

      parts.push(`<polygon points="${toothPolyPts.join(" ")}" fill="${color}" opacity="0.45"/>`);
    }

    if (polylinePoints.length > 0) {
      parts.push(`<polyline points="${polylinePoints.join(" ")}" fill="none" stroke="#333" stroke-width="1.5"/>`);
    }

    parts.push(`</svg>`);
    return parts.join("");
  }

  private refreshAllCharts(): void {
    if (!this.session.hasSession()) return;
    const data = this.session.getProbing();
    this.jaws.forEach((j, i) => this.refreshJawCharts(i, j.jaw, j.slots, data));
    this.refreshToothNumStyles();
  }

  private refreshJawCharts(index: number, jaw: "upper" | "lower", teeth: ToothSlot[], data: ProbingData): void {
    const buccalEl = this.chartContainers.get(`${index}-buccal`);
    const lingualEl = this.chartContainers.get(`${index}-lingual`);

    if (buccalEl) {
      buccalEl.innerHTML = this.buildAreaChartSvg(teeth, PROBING_BUCCAL_SITES, data, jaw);
    }
    if (lingualEl) {
      lingualEl.innerHTML = this.buildAreaChartSvg(teeth, PROBING_LINGUAL_SITES, data, jaw);
    }
  }

  private refreshToothNumStyles(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const data = this.session.getProbing();
    const icdas = this.session.getIcdas();

    const nums = this.panel.querySelectorAll(".probing-tooth-num") as NodeListOf<HTMLElement>;
    nums.forEach(el => {
      const t = parseInt(el.dataset.tooth || "0", 10) as FdiToothNumber;
      const td = data[t];
      if (td) {
        const implant = isImplantTooth(icdas[t]);
        el.classList.toggle("missing", !td.present && !implant);
        el.classList.toggle("implant", implant);
        el.classList.toggle("selected", t === this.selectedTooth);
      }
    });
  }

  // ── Tooth click / detail panel ────────────────────────────────

  private handleToothClick(tooth: FdiToothNumber): void {
    if (!this.session.hasSession()) return;

    if (this.selectedTooth === tooth) {
      this.closeDetail();
    } else {
      this.selectTooth(tooth);
    }
  }

  private selectTooth(tooth: FdiToothNumber): void {
    this.selectedTooth = tooth;
    this.refreshToothNumStyles();
    this.showDetail(tooth);
  }

  private closeDetail(): void {
    this.selectedTooth = null;
    this.refreshToothNumStyles();
    if (this.detailContainer) {
      this.detailContainer.innerHTML = "";
    }
  }

  private showDetail(tooth: FdiToothNumber): void {
    if (!this.detailContainer || !this.session.hasSession()) return;

    const s = this.session.getSession();
    const data = this.session.getProbing();
    const td = data[tooth];
    const bopData = this.session.getBop();
    const bopTooth = bopData[tooth];
    const calText = (site: ProbingSite): string => {
      const c = calAt(s, tooth, site);
      return c === null ? "CAL –" : `CAL <strong>${String(c).replace(".", ",").replace(/^-/, "−")}</strong> mm`;
    };
    const refreshCal = (site: ProbingSite): void => {
      const el = this.detailContainer?.querySelector(`[data-cal-site="${site}"]`) as HTMLElement | null;
      if (el) el.innerHTML = calText(site);
    };

    // Use per-quadrant visual site ordering
    const visualBuccal = getVisualBuccalSites(tooth);
    const visualLingual = getVisualLingualSites(tooth);

    const buildInputs = (sites: ProbingSite[], label: string): string => {
      let html = `<div class="probing-side-group"><span class="probing-group-label">${label}:</span>`;
      html += `<div class="probing-inputs-grid">`;
      for (const site of sites) {
        const val = td[site];
        const displayVal = val !== null ? String(val) : "";
        const bopChecked = bopTooth[site] ? "checked" : "";
        const rec = getRecession(s, tooth, site);
        // No inputmode: the decimal keypad on iOS has no minus sign
        html += `
          <div class="probing-input-wrap">
            <label class="probing-input-label" title="${PROBING_SITE_LABELS[site]}">${PROBING_SITE_LABELS[site]}</label>
            <input type="number" class="probing-input" data-site="${site}"
                   min="0" max="25" step="1" value="${displayVal}"
                   placeholder="mm" inputmode="decimal" aria-label="Globina ${PROBING_SITE_LABELS[site]}">
            <label class="rec-input-row">
              <span class="rec-input-text">Rec.</span>
              <input type="number" class="rec-input" data-site="${site}"
                     min="${REC_MIN}" max="${REC_MAX}" step="1" value="${rec !== null ? rec : ""}"
                     placeholder="mm" aria-label="Recesija ${PROBING_SITE_LABELS[site]}" ${!td.present ? "disabled" : ""}>
            </label>
            <span class="cal-readout" data-cal-site="${site}">${calText(site)}</span>
            <label class="bop-check-label">
              <input type="checkbox" class="bop-checkbox" data-site="${site}" ${bopChecked} ${!td.present ? "disabled" : ""}>
              <span class="bop-check-text">Krvavitev</span>
            </label>
          </div>`;
      }
      html += `</div></div>`;
      return html;
    };

    // An implant (ICDAS 90/91) is never probed; the state is changed on the ICDAS tab
    const icdasTooth = this.session.getIcdas()[tooth];
    const headerAction = isImplantTooth(icdasTooth)
      ? `<span class="probing-implant-badge">Vsadek (ICDAS ${icdasTooth.specialCode}) — brez sondiranja</span>`
      : `<button class="btn btn-secondary probing-missing-btn" style="min-height:36px;padding:4px 12px;font-size:13px;">
            ${td.present ? "Označi kot manjkajoč" : "Označi kot prisoten"}
          </button>`;

    // Mobility (Miller 0–3); a second tap on the chosen grade clears it
    const mob = getMobility(s, tooth);
    const MOB_TITLES = ["0 — fiziološka", "1 — do 1 mm vodoravno", "2 — več kot 1 mm vodoravno", "3 — tudi navpično (vtisljiv)"];
    const mobilityHtml = `
        <div class="probing-side-group mobility-group">
          <span class="probing-group-label">Majavost (Miller):</span>
          <div class="mobility-btns" role="group" aria-label="Majavost zoba ${tooth}">
            ${[0, 1, 2, 3].map((v) => `<button type="button" class="mobility-btn${mob === v ? " selected" : ""}" data-mob="${v}" title="${MOB_TITLES[v]}" aria-pressed="${mob === v}" ${!td.present ? "disabled" : ""}>${v}</button>`).join("")}
          </div>
        </div>`;

    this.detailContainer.innerHTML = `
      <div class="probing-detail-panel">
        <div class="probing-detail-header">
          <span class="probing-detail-tooth-label">Zob ${tooth}</span>
          ${headerAction}
        </div>
        ${buildInputs(visualBuccal, "Bukalno")}
        ${buildInputs(visualLingual, "Lingvalno")}
        ${mobilityHtml}
      </div>
    `;

    // Attach event listeners for depth inputs
    const inputs = this.detailContainer.querySelectorAll(".probing-input") as NodeListOf<HTMLInputElement>;
    inputs.forEach(input => {
      input.addEventListener("input", () => {
        const site = input.dataset.site as ProbingSite;
        const raw = input.value.trim();
        if (raw === "") {
          td[site] = null;
        } else {
          let v = parseFloat(raw);
          if (isNaN(v)) { td[site] = null; return; }
          if (v < 0) { v = 0; input.value = "0"; }
          if (v > 25) { v = 25; input.value = "25"; }
          td[site] = v;
        }
        this.session.touch();
        refreshCal(site);
        this.refreshAllCharts();
        this.refreshBOPSummary();
      });

      input.addEventListener("blur", () => {
        const site = input.dataset.site as ProbingSite;
        const raw = input.value.trim();
        if (raw === "") return;
        let v = parseFloat(raw);
        if (isNaN(v)) { input.value = ""; td[site] = null; return; }
        v = Math.max(0, Math.min(25, v));
        v = Math.round(v * 10) / 10;
        td[site] = v;
        input.value = String(v);
        refreshCal(site);
      });

      if (!td.present) {
        input.disabled = true;
      }
    });

    // Recession inputs: −5…+15 mm, one decimal
    const recInputs = this.detailContainer.querySelectorAll(".rec-input") as NodeListOf<HTMLInputElement>;
    recInputs.forEach((input) => {
      const site = input.dataset.site as ProbingSite;
      input.addEventListener("input", () => {
        const raw = input.value.trim();
        // "-" alone reads as "" while being typed: leave the field alone
        const v = raw === "" ? null : cleanRecession(parseFloat(raw));
        if (v !== null && (parseFloat(raw) < REC_MIN || parseFloat(raw) > REC_MAX)) input.value = String(v);
        setRecession(s, tooth, site, v);
        this.session.touch();
        refreshCal(site);
        this.refreshPerioSummary();
      });
      input.addEventListener("blur", () => {
        const v = getRecession(s, tooth, site);
        input.value = v === null ? "" : String(v);
      });
    });

    // BOP checkbox listeners
    const bopChecks = this.detailContainer.querySelectorAll(".bop-checkbox") as NodeListOf<HTMLInputElement>;
    bopChecks.forEach(cb => {
      cb.addEventListener("change", () => {
        const site = cb.dataset.site as ProbingSite;
        (bopTooth as unknown as Record<string, boolean>)[site] = cb.checked;
        this.session.touch();
        this.refreshBOPSummary();
      });
    });

    // Mobility buttons
    this.detailContainer.querySelectorAll(".mobility-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const v = Number((b as HTMLElement).dataset.mob) as MobilityGrade;
        const next = getMobility(s, tooth) === v ? null : v;
        setMobility(s, tooth, next);
        this.session.touch();
        this.detailContainer?.querySelectorAll(".mobility-btn").forEach((o) => {
          const on = next !== null && Number((o as HTMLElement).dataset.mob) === next;
          o.classList.toggle("selected", on);
          o.setAttribute("aria-pressed", String(on));
        });
        this.refreshPerioSummary();
      });
    });

    // Missing toggle button
    const missingBtn = this.detailContainer.querySelector(".probing-missing-btn") as HTMLButtonElement;
    missingBtn?.addEventListener("click", () => {
      this.session.setToothPresence(tooth, !td.present);
      this.refreshAllCharts();
      this.refreshBOPSummary();
      this.refreshFurcationUI();
      this.showDetail(tooth);
    });

    this.detailContainer.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ── Reset ───────────────────────────────────────────────────────

  private handleReset(): void {
    if (!this.session.hasSession()) return;

    const session = this.session.getSession();
    session.probing = makeDefaultProbingData();
    session.bop = makeDefaultBOPData();
    session.furcationInvolvement = makeDefaultFurcationInvolvementData();
    session.calculus = makeDefaultCalculus();
    session.recession = {};
    session.mobility = {};
    this.session.touch();
    this.closeDetail();
    this.refreshAllCharts();
    this.refreshFurcationUI();
    this.refreshBOPSummary();
  }

  // ── BOP summary ─────────────────────────────────────────────────

  private refreshBOPSummary(): void {
    if (!this.bopSummaryEl || !this.session.hasSession()) return;

    const s = this.session.getSession();
    if (!s.bop || !s.probing) return;

    const bop = computeBopStats(s);
    this.bopSummaryEl.innerHTML = `
      <strong>Krvavitev ob sondiranju (BOP, FMBS):</strong> ${bop.pct.toFixed(1).replace(".", ",")} % (${bop.bleedingSites} od ${bop.totalSites} mest)
    `;
    this.refreshWound();
    this.refreshPerioSummary();
    this.refreshCpitn();
  }

  // ── CPITN ───────────────────────────────────────────────────────

  /** Calculus buttons cycle not recorded → no → yes; one listener for the whole panel. */
  private bindCpitnPanel(): void {
    const el = this.panel?.querySelector("#cpitn-panel") as HTMLElement | null;
    el?.addEventListener("click", (e: Event) => {
      if (!this.session.hasSession()) return;
      const target = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!target) return;
      const calc = this.session.getCalculus();
      if (target.dataset.calc !== undefined) {
        const i = parseInt(target.dataset.calc, 10);
        calc[i] = calc[i] === null ? false : calc[i] === false ? true : null;
      } else if (target.id === "cpitn-calc-rest-no") {
        for (let i = 0; i < calc.length; i++) if (calc[i] === null) calc[i] = false;
      } else return;
      this.session.touch();
      this.refreshCpitn();
    });
  }

  private refreshCpitn(): void {
    const section = this.panel?.querySelector("#cpitn-section") as HTMLElement | null;
    const el = this.panel?.querySelector("#cpitn-panel") as HTMLElement | null;
    if (!section || !el || !this.session.hasSession()) return;
    const s = this.session.getSession();
    // Sextants are defined on permanent teeth
    section.hidden = sessionDentition(s) !== "permanent";
    if (section.hidden) return;
    const calc = this.session.getCalculus();
    const c = computeCpitn(s);
    const codeText = (r: CpitnResult | null | undefined, i: number) => {
      if (!c || !r) return "–";
      const v = r.sextants[i];
      return v === null ? "X" : String(v);
    };
    const cell = (i: number, label: string) => {
      const v = calc[i];
      const calcText = v === null ? "ni vneseno" : v ? "da" : "ne";
      return `
        <div class="cpitn-cell" data-sextant="${CPITN_SEXTANTS[i].id}">
          <div class="cpitn-cell-head">${CPITN_SEXTANTS[i].id} <span>${label}</span></div>
          <div class="cpitn-codes">
            <span title="Prirejeni CPITN">prir. <strong>${codeText(c?.modified, i)}</strong></span>
            <span title="CPITN z zobnim kamnom">pravi <strong>${codeText(c?.true, i)}</strong></span>
          </div>
          <button type="button" class="cpitn-calc-btn${v === true ? " yes" : v === false ? " no" : ""}" data-calc="${i}">Kamen: ${calcText}</button>
        </div>`;
    };
    const TN_TEXT: Record<string, string> = {
      "TN 0": "TN 0 — ni potrebe po zdravljenju",
      "TN 1": "TN 1 — navodila za ustno higieno",
      "TN 2": "TN 2 — navodila in odstranjevanje oblog in kamna",
      "TN 3": "TN 3 — kompleksno parodontalno zdravljenje",
    };
    const line = (label: string, r: CpitnResult | null | undefined, missing: string) =>
      `<div><strong>${label}:</strong> ${
        r && r.max !== null ? `najvišja koda ${r.max as CpitnCode} · ${TN_TEXT[r.tn as string]}` : missing
      }</div>`;
    const notes: string[] = [];
    if (c && c.reassigned) notes.push(`${c.reassigned} osamljen${c.reassigned === 1 ? "i zob pripisan" : "a zoba pripisana"} sosednjemu sekstantu (pravilo WHO).`);
    if (c && c.validSextants < 6) notes.push(`X = sekstant z manj kot 2 zoboma.`);
    el.innerHTML = `
      <div class="cpitn-grid">
        ${cell(0, "17–14")}${cell(1, "13–23")}${cell(2, "24–27")}
        ${cell(5, "47–44")}${cell(4, "43–33")}${cell(3, "34–37")}
      </div>
      <button type="button" class="btn btn-sm cpitn-rest-btn" id="cpitn-calc-rest-no"${calc.some((v) => v === null) ? "" : " disabled"}>Ostali sekstanti brez kamna</button>
      <div class="cpitn-result">
        ${line("CPITN (zobni kamen)", c?.true, c ? "vnesite zobni kamen za vse sekstante z zobmi" : "brez sondiranja")}
        ${line("Prirejeni CPITN (koda 2 iz aproksimalnega plaka)", c?.modified, "brez sondiranja")}
        ${notes.length ? `<div class="perio-wound-note">${notes.join(" ")}</div>` : ""}
      </div>`;
  }

  /** PPD bands, furcation counts and tooth counts, under the wound. */
  private refreshPerioSummary(): void {
    const el = this.panel?.querySelector("#perio-summary") as HTMLElement | null;
    if (!el || !this.session.hasSession()) return;
    const p = computePerioSummary(this.session.getSession());
    const dec = (v: number) => String(v).replace(".", ",");
    const parts: string[] = [];
    if (p.sitesMeasured > 0) {
      const b = p.bands;
      const cell = (label: string, x: { count: number; pct: number }) =>
        `<td><span class="perio-band-label">${label}</span>${x.count} <small>(${dec(x.pct)} %)</small></td>`;
      parts.push(`
        <div><strong>Globine sondiranja:</strong> povprečje ${dec(p.ppdMean as number)} mm · največ ${dec(p.ppdMax as number)} mm
          · izmerjenih ${p.sitesMeasured} od ${p.sitesPossible} mest</div>
        <table class="perio-band-table"><tr>
          ${cell("&lt; 4 mm", b.lt4)}${cell("4–&lt;6 mm", b.from4to6)}${cell("&#8805; 6 mm", b.ge6)}
        </tr><tr>
          ${cell("&#8805; 5 mm", b.ge5)}${cell("&#8805; 5,5 mm", b.ge5_5)}<td></td>
        </tr></table>`);
    }
    if (p.rec.sites > 0) {
      const mm = (v: number | null) => (v === null ? "–" : `${dec(v)} mm`);
      parts.push(`<div class="perio-rec-line"><strong>Recesije:</strong> povprečje ${mm(p.rec.mean)} · največ ${mm(p.rec.max)}
        · izmerjenih ${p.rec.sites} mest</div>`);
      parts.push(`<div class="perio-cal-line"><strong>CAL</strong> (globina + recesija): ${
        p.cal.sites > 0
          ? `povprečje ${mm(p.cal.mean)} · največ ${mm(p.cal.max)} · interdentalno največ ${mm(p.calInterdentalMax)}${
              p.calInterdentalMaxTooth !== null ? ` (zob ${p.calInterdentalMaxTooth})` : ""
            } · ${p.cal.sites} mest z obema meritvama`
          : "ni mest z vpisano globino in recesijo"
      }</div>`);
    }
    const m = computeMobility(this.session.getSession());
    if (m.recorded > 0) {
      parts.push(`<div class="perio-mob-line"><strong>Majavost:</strong> ocenjenih ${m.recorded} zob · st. 1: ${m.grade[1]} · st. 2: ${m.grade[2]} · st. 3: ${m.grade[3]}${
        m.ge2Teeth.length ? ` · &#8805; 2: ${m.ge2Teeth.join(", ")}` : ""
      }</div>`);
    }
    const loss = computeToothLoss(this.session.getSession());
    if (loss.lost.length) {
      const byCause = TOOTH_LOSS_CAUSES.filter((c) => loss.byCause[c].length)
        .map((c) => `${TOOTH_LOSS_CAUSE_LABELS[c]} ${loss.byCause[c].length} (${loss.byCause[c].join(", ")})`);
      if (loss.noCause.length) byCause.push(`brez vzroka ${loss.noCause.length} (${loss.noCause.join(", ")})`);
      parts.push(`<div class="perio-loss-line"><strong>Izgubljeni stalni zobje:</strong> ${loss.lost.length} · ${byCause.join(" · ")}</div>`);
    }
    const f = p.furcation;
    if (f.teethAffected > 0) {
      parts.push(`<div><strong>Razcepišča:</strong> vhodov st. 1: ${f.grade1} · st. 2: ${f.grade2} · st. 3: ${f.grade3}
        · zob s prizadetostjo: ${f.teethAffected}</div>`);
    }
    if (p.api || p.sbi) {
      const share = (x: { teeth: number; of: number; pct: number } | null) => (x ? `${dec(x.pct)} % (${x.teeth} od ${x.of} zob)` : "–");
      parts.push(`<div><strong>API</strong> (aproksimalni plak, iz VPI): ${share(p.api)} · <strong>SBI</strong> (zobje s krvavitvijo dlesni, iz GBI): ${share(p.sbi)}</div>`);
    }
    const t28 = p.teethPresent28 !== null ? ` · brez tretjih molarjev (28): ${p.teethPresent28} prisotnih, ${p.teethMissing28} manjka` : "";
    parts.push(`<div><strong>Zobje:</strong> ${p.teethPresent} prisotnih${t28}</div>`);
    el.innerHTML = parts.join("");
    this.refreshStaging();
  }

  // ── Staging ─────────────────────────────────────────────────────

  private bindStaging(): void {
    const sec = this.panel?.querySelector("#staging-section") as HTMLElement | null;
    if (!sec) return;
    const pct = sec.querySelector("#staging-bl-pct") as HTMLInputElement;
    const tooth = sec.querySelector("#staging-bl-tooth") as HTMLInputElement;
    pct.addEventListener("input", () => {
      if (!this.session.hasSession()) return;
      this.session.getStaging().boneLossPct = cleanBoneLoss(pct.value);
      this.session.touch();
      this.refreshStaging(false);
    });
    pct.addEventListener("blur", () => this.refreshStaging());
    tooth.addEventListener("input", () => {
      if (!this.session.hasSession()) return;
      const n = parseInt(tooth.value, 10);
      const q = Math.floor(n / 10), p = n % 10;
      this.session.getStaging().boneLossTooth = q >= 1 && q <= 4 && p >= 1 && p <= 8 ? (n as FdiToothNumber) : null;
      this.session.touch();
      this.refreshStaging(false);
    });
    tooth.addEventListener("blur", () => this.refreshStaging());
    sec.addEventListener("click", (e: Event) => {
      if (!this.session.hasSession()) return;
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b) return;
      const st = this.session.getStaging();
      if (b.dataset.ridge) {
        const r = b.dataset.ridge as RidgeDefect;
        st.ridgeDefect = st.ridgeDefect === r ? null : r;
      } else if (b.dataset.sflag) {
        const f = b.dataset.sflag as StagingFlag;
        const v = b.dataset.val === "1";
        st[f] = st[f] === v ? null : v;
      } else if (b.dataset.final) {
        const v = b.dataset.val as string;
        if (b.dataset.final === "stage") st.stage = st.stage === v ? null : (v as PerioStage);
        else if (b.dataset.final === "extent") st.extent = st.extent === v ? null : (v as PerioExtent);
        else st.grade = st.grade === v ? null : (v as PerioGrade);
      } else if (b.id === "staging-accept") {
        const g = suggestStaging(this.session.getSession());
        st.stage = g.stage;
        st.extent = g.extent;
        st.grade = g.grade;
      } else return;
      this.session.touch();
      this.refreshStaging();
    });
  }

  /** Suggestion and button states; the number inputs are rewritten only when `syncInputs`. */
  private refreshStaging(syncInputs = true): void {
    const sec = this.panel?.querySelector("#staging-section") as HTMLElement | null;
    if (!sec || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const st = this.session.getStaging();
    if (syncInputs) {
      (sec.querySelector("#staging-bl-pct") as HTMLInputElement).value = st.boneLossPct === null ? "" : String(st.boneLossPct);
      (sec.querySelector("#staging-bl-tooth") as HTMLInputElement).value = st.boneLossTooth === null ? "" : String(st.boneLossTooth);
    }
    sec.querySelectorAll<HTMLButtonElement>("[data-ridge]").forEach((b) => b.classList.toggle("selected", st.ridgeDefect === b.dataset.ridge));
    sec.querySelectorAll<HTMLButtonElement>("[data-sflag]").forEach((b) => {
      const v = st[b.dataset.sflag as StagingFlag];
      b.classList.toggle("selected", v !== null && v === (b.dataset.val === "1"));
    });
    const g = suggestStaging(s);
    sec.querySelectorAll<HTMLButtonElement>("[data-final]").forEach((b) => {
      const key = b.dataset.final as "stage" | "extent" | "grade";
      b.classList.toggle("selected", st[key] === b.dataset.val);
      b.classList.toggle("suggested", g[key] === b.dataset.val);
    });
    const li = (xs: string[]) => xs.map((x) => `<li>${x}</li>`).join("");
    const x = g.inputs;
    const text = stagingText(g.stage, g.extent, g.grade);
    (sec.querySelector("#staging-suggestion") as HTMLElement).innerHTML = `
      <div class="staging-suggested"><strong>Predlog:</strong> ${text || "ni predloga"}</div>
      <div class="staging-why"><strong>Stadij</strong><ul>${li(g.stageReasons)}</ul></div>
      ${g.stage ? `<div class="staging-why"><strong>Obseg</strong><ul>${li(g.extentReasons)}</ul></div>
      <div class="staging-why"><strong>Stopnja</strong><ul>${li(g.gradeReasons)}</ul></div>` : ""}
      ${g.notes.length ? `<div class="staging-why staging-notes"><strong>Preverite</strong><ul>${li(g.notes)}</ul></div>` : ""}
      <div class="perio-wound-note">Iz kartona: ${x.naturalTeeth} naravnih stalnih zob, ${x.opposingPairs} nasprotnih parov${
        sessionDentition(s) !== "permanent" ? " · razvrstitev velja za stalno zobovje, upoštevani so le stalni zobje" : ""}.</div>`;
    const accept = sec.querySelector("#staging-accept") as HTMLButtonElement;
    accept.disabled = !g.stage || (st.stage === g.stage && st.extent === g.extent && st.grade === g.grade);
    const finalText = stagingText(st.stage, st.extent, st.grade);
    const differs = !!finalText && (st.stage !== g.stage || st.extent !== g.extent || st.grade !== g.grade);
    (sec.querySelector("#staging-final-note") as HTMLElement).textContent = !finalText
      ? "Končna ocena še ni izbrana."
      : `Končna ocena: ${finalText}${differs ? " (razlikuje se od predloga)" : ""}.`;
  }

  /** Periodontal wound (Skalerič 2012), shown under the BOP summary. */
  private refreshWound(): void {
    const el = this.panel?.querySelector("#perio-wound") as HTMLElement | null;
    if (!el || !this.session.hasSession()) return;
    const w = computePerioWound(this.session.getSession());
    if (!w) {
      el.innerHTML = "";
      return;
    }
    const cm2 = (mm2: number) => (mm2 / 100).toFixed(2).replace(".", ",");
    const basis =
      w.basis === "mean"
        ? `Spol ni izpolnjen (zavihek Preiskovanec) — uporabljeno povprečje obeh spolov.`
        : `Obseg zobnega vratu za ${w.basis === "male" ? "moške" : "ženske"}.`;
    const partial = w.sitesMeasured < w.sitesPossible ? ` Izmerjenih ${w.sitesMeasured} od ${w.sitesPossible} mest.` : "";
    el.innerHTML = `
      <strong>Parodontalna rana:</strong> ${cm2(w.total)} cm²
      · vnetna obremenitev ${cm2(w.burden)} cm²
      · krvaveča (aktivna) rana ${cm2(w.bleeding)} cm²
      <div class="perio-wound-note">${basis}${partial} Metoda: Skalerič in sod., Acta Odontol Scand 2012.</div>`;
  }

  // ── Furcation involvement UI ──────────────────────────────────────

  private buildFurcationUI(): void {
    if (!this.furcationContainer) return;

    const buildJawTable = (teeth: FdiToothNumber[], label: string): string => {
      const entryCount = rootCariesEntryCount(teeth[0]);
      const labels = rootCariesLabels(teeth[0]);

      let html = `<div class="root-caries-jaw">`;
      html += `<div class="root-caries-jaw-label">${label}</div>`;
      html += `<table class="root-caries-table"><thead><tr><th>Zob</th>`;
      for (const lbl of labels) {
        html += `<th>${lbl}</th>`;
      }
      html += `</tr></thead><tbody>`;

      for (const tooth of teeth) {
        html += `<tr data-furc-tooth="${tooth}"><td class="root-caries-tooth-num">${tooth}</td>`;
        for (let i = 0; i < entryCount; i++) {
          html += `<td><div class="rc-radio-group" data-tooth="${tooth}" data-entry="${i}">`;
          for (let v = 0; v <= 3; v++) {
            html += `<button type="button" class="rc-radio-btn" data-value="${v}">${v}</button>`;
          }
          html += `</div></td>`;
        }
        html += `</tr>`;
      }

      html += `</tbody></table></div>`;
      return html;
    };

    // Lower molars mirrored to match jaw display: 48,47,46 then 36,37,38
    const lowerMolarsMirrored: FdiToothNumber[] = [48, 47, 46, 36, 37, 38];

    this.furcationContainer.innerHTML =
      buildJawTable(ROOT_CARIES_UPPER_TEETH, "Zgornja čeljust") +
      buildJawTable(lowerMolarsMirrored, "Spodnja čeljust");

    // Event delegation for radio buttons
    this.furcationContainer.addEventListener("click", (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target.classList.contains("rc-radio-btn")) return;
      if (!this.session.hasSession()) return;

      const group = target.parentElement as HTMLElement;
      const tooth = parseInt(group.dataset.tooth || "0", 10) as FdiToothNumber;
      const entry = parseInt(group.dataset.entry || "0", 10);
      const value = parseInt(target.dataset.value || "0", 10) as FurcationScore;

      const fiData = this.session.getFurcationInvolvement();
      if (!fiData[tooth]) {
        fiData[tooth] = new Array(rootCariesEntryCount(tooth)).fill(0) as FurcationScore[];
      }
      fiData[tooth]![entry] = value;
      this.session.touch();
      this.refreshPerioSummary();

      // Update selected state
      group.querySelectorAll(".rc-radio-btn").forEach(btn => btn.classList.remove("selected"));
      target.classList.add("selected");
    });
  }

  private refreshFurcationUI(): void {
    if (!this.furcationContainer || !this.session.hasSession()) return;

    const fiData = this.session.getFurcationInvolvement();
    const probingData = this.session.getProbing();
    const groups = this.furcationContainer.querySelectorAll(".rc-radio-group") as NodeListOf<HTMLElement>;

    groups.forEach(group => {
      const tooth = parseInt(group.dataset.tooth || "0", 10) as FdiToothNumber;
      const entry = parseInt(group.dataset.entry || "0", 10);
      const toothData = fiData[tooth];
      const currentValue = toothData ? toothData[entry] : 0;
      const isPresent = probingData[tooth]?.present !== false;

      group.querySelectorAll(".rc-radio-btn").forEach((btn: Element) => {
        const btnEl = btn as HTMLButtonElement;
        const v = parseInt(btnEl.dataset.value || "0", 10);
        btnEl.classList.toggle("selected", currentValue === v);
        btnEl.disabled = !isPresent;
      });
    });

    // Dim rows for missing teeth
    const rows = this.furcationContainer.querySelectorAll("tr[data-furc-tooth]") as NodeListOf<HTMLElement>;
    rows.forEach(row => {
      const tooth = parseInt(row.dataset.furcTooth || "0", 10) as FdiToothNumber;
      const isPresent = probingData[tooth]?.present !== false;
      row.classList.toggle("furc-disabled", !isPresent);
    });
  }
}
