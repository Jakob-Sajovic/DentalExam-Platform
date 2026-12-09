import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { FdiToothNumber } from "../model/types";
import { Dentition, chartJaws, sessionDentition } from "../model/dentition";
import { toothGridHtml } from "./tooth-grid";
import {
  BEWE_RISK_LABELS, BEWE_SCORES, BEWE_SCORE_LABELS, BEWE_SEXTANT_LABELS, BEWE_SURFACES, BEWE_SURFACE_LABELS, BEWE_SURFACE_SHORT,
  BeweScore, BeweSurface, beweAllowed, beweResult, beweSextant, fillRemainingZero, setBeweScore, setBeweToothZero, toothMax,
} from "../model/bewe";

/**
 * BEWE erosive wear per surface (plan P6), stacked under the findings part of
 * Ohranjenost/anomalije. Its own record (`session.bewe`). Write-through.
 */
export class BeweTabController implements TabController {
  private panel: HTMLElement | null = null;
  private selected: FdiToothNumber | null = null;
  private builtFor: Dentition | null = null;

  constructor(private session: SessionState) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <section data-comp="bewe">
      <h3 class="anam-heading">Erozivna obraba (BEWE)</h3>
      <p class="icdas-help-text">Tapnite zob in ocenite vsako ploskev 0–3: V vestibularno, Ok okluzalno / incizalno, O oralno.
        Sekstant dobi najvišjo oceno, vsota šestih sekstantov (0–18) pa stopnjo tveganja. Tretji molarji se ne ocenjujejo.</p>
      <p class="form-hint bewe-legend">${BEWE_SCORES.map((v) => `${v} ${BEWE_SCORE_LABELS[v]}`).join(" · ")}</p>
      <div id="bewe-chart" class="bewe-chart"></div>
      <div id="bewe-detail"></div>
      <div class="kep-actions"><button type="button" class="btn btn-secondary" id="bewe-fill-zero">Ostale ploskve 0</button></div>
      <div id="bewe-summary" class="perio-summary-box"></div>
      </section>`;

    panel.querySelector("#bewe-chart")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-tooth]") as HTMLButtonElement | null;
      if (!b || b.disabled || !this.session.hasSession()) return;
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      this.selected = this.selected === t ? null : t;
      this.refresh();
    });
    panel.querySelector("#bewe-detail")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || b.disabled || this.selected === null || !this.session.hasSession()) return;
      const s = this.session.getSession();
      const t = this.selected;
      if (b.dataset.bsf) {
        const sf = b.dataset.bsf as BeweSurface;
        const v = parseInt(b.dataset.val as string, 10) as BeweScore;
        const cur = s.bewe?.teeth[t]?.[sf];
        setBeweScore(s, t, sf, cur === v ? null : v);
        this.session.touch();
        // A tooth just completed moves on to the next one
        const tooth = s.bewe?.teeth[t];
        if (cur === undefined && tooth && BEWE_SURFACES.every((x) => tooth[x] !== undefined)) this.advance();
      } else if (b.id === "bewe-zero") {
        setBeweToothZero(s, t);
        this.session.touch();
        this.advance();
      } else if (b.id === "bewe-next") {
        this.advance();
      } else return;
      this.refresh();
    });
    panel.querySelector("#bewe-fill-zero")!.addEventListener("click", () => {
      if (!this.session.hasSession()) return;
      if (fillRemainingZero(this.session.getSession())) this.session.touch();
      this.refresh();
    });
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  /** Next tooth that can be scored, in chart order; none after the last. */
  private advance(): void {
    if (this.selected === null) return;
    const s = this.session.getSession();
    const order = chartJaws(sessionDentition(s)).flatMap((j) => j.slots.filter((x): x is FdiToothNumber => x !== null));
    const i = order.indexOf(this.selected);
    this.selected = order.slice(i + 1).find((t) => beweAllowed(s, t)) ?? null;
  }

  private refresh(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const d = sessionDentition(s);
    const chart = this.panel.querySelector("#bewe-chart") as HTMLElement;
    if (d !== this.builtFor) {
      this.builtFor = d;
      this.selected = null;
      chart.classList.add("q-host");
      chart.innerHTML = toothGridHtml(d, "Dojenček brez zob — ni zob za BEWE.");
    }
    if (this.selected !== null && !beweAllowed(s, this.selected)) this.selected = null;

    chart.querySelectorAll<HTMLButtonElement>("[data-tooth]").forEach((b) => {
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const tooth = s.bewe?.teeth[t];
      const ok = beweAllowed(s, t);
      const m = toothMax(tooth);
      (b.querySelector(".find-marks") as HTMLElement).textContent = tooth ? BEWE_SURFACES.map((sf) => tooth[sf] ?? "–").join("·") : "";
      for (const v of BEWE_SCORES) b.classList.toggle(`bewe-max-${v}`, m === v);
      b.classList.toggle("find-missing", !ok);
      b.classList.toggle("selected", this.selected === t);
      b.disabled = !ok;
      b.title = beweSextant(t) === null ? "tretji molar — ni v BEWE" : ok ? "" : "manjka";
    });

    const det = this.panel.querySelector("#bewe-detail") as HTMLElement;
    if (this.selected === null) det.innerHTML = "";
    else {
      const t = this.selected;
      const tooth = s.bewe?.teeth[t] || {};
      det.innerHTML = `
        <div class="find-detail-panel bewe-detail-panel">
          <div class="find-detail-head">Zob ${t}</div>
          ${BEWE_SURFACES.map((sf) => `<div class="staging-final-row bewe-row"><span class="anam-yn-label">${BEWE_SURFACE_SHORT[sf]} <span class="form-hint">${BEWE_SURFACE_LABELS[sf]}</span></span>
            ${BEWE_SCORES.map((v) => `<button type="button" class="fdi-option-btn${tooth[sf] === v ? " selected" : ""}" data-bsf="${sf}" data-val="${v}" aria-pressed="${tooth[sf] === v}" title="${BEWE_SCORE_LABELS[v]}">${v}</button>`).join("")}</div>`).join("")}
          <div class="find-flag-row bewe-tools">
            <button type="button" class="fdi-option-btn" id="bewe-zero">Vse 0</button>
            <button type="button" class="fdi-option-btn" id="bewe-next">Naslednji zob →</button>
          </div>
        </div>`;
    }

    const r = beweResult(s);
    const sum = this.panel.querySelector("#bewe-summary") as HTMLElement;
    if (!r) {
      sum.innerHTML = `<div class="form-hint">Ni še ocen BEWE.</div>`;
      return;
    }
    const sx = BEWE_SEXTANT_LABELS.map((l, i) => `${l}: ${r.sextants[i] ?? (r.withTeeth[i] ? "?" : "brez zob")}`).join(" · ");
    const open = BEWE_SEXTANT_LABELS.filter((_, i) => r.withTeeth[i] && r.sextants[i] === null);
    sum.innerHTML = `<div><strong>Sekstanti</strong> ${sx}</div>
      ${r.sum !== null
        ? `<div><strong>Vsota BEWE ${r.sum}</strong> — ${BEWE_RISK_LABELS[r.risk!]} (2 ali manj brez, 3–8 nizko, 9–13 srednje, 14 ali več visoko)</div>`
        : `<div class="form-hint">Vsota, ko je ocenjen vsak sekstant z zobmi (manjka: ${open.join(", ")}).</div>`}
      <div class="form-hint">Ocenjenih zob ${r.teethScored}; najvišja ocena ${r.max}.</div>`;
  }
}
