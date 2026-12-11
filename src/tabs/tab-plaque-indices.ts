/**
 * VPI/GBI tab, lower part (plan P11): the Silness–Löe Plaque Index 0–3 per
 * surface (or per tooth), and IPMP / ISK + / − per interdental space. Each
 * index is a folded section that opens by itself once it has data. Tooth
 * presence stays with the ✕ row of the VPI chart above; the VPI part calls
 * `onActivate()` here when it changes.
 */

import { TabController } from "./tab-manager";
import { CompositeTabController } from "./tab-composite";
import { PlaqueBleedingTabController } from "./tab-plaque-bleeding";
import { SessionState } from "../model/session";
import { FdiToothNumber, PBSurface } from "../model/types";
import { PB_SURFACE_TOOLTIPS } from "../model/constants";
import { Dentition, chartJaws, sessionDentition } from "../model/dentition";
import { createPBToothSvg, getSurfaceForPosition, VisualPosition } from "../dental/chart-renderer";
import { applyQuadrantCross, jawBreakClass } from "./quadrant-cross";
import {
  PI_SCORES, PI_SCORE_LABELS, PI_SURFACES, PiScore, SPACE_INDICES, SPACE_INDEX_LABELS, SpaceIndex,
  fillRestPi, fillRestSpaces, piSummary, piTeeth, piText, piToothScore, setPiScore, spaceJaws, spaceShare, spaceText,
} from "../model/plaque-indices";

/** The VPI/GBI tab: VPI and GBI on top, the P11 indices below. */
export function makePlaqueBleedingTab(session: SessionState): TabController {
  const indices = new PlaqueIndicesTabController(session);
  return new CompositeTabController([new PlaqueBleedingTabController(session, () => indices.onActivate()), indices]);
}

const ENTRY_KEY = "dxp.pi.entry";
const CLEAR_LABEL = "Počisti";

export class PlaqueIndicesTabController implements TabController {
  private panel: HTMLElement | null = null;
  private brush: PiScore = 1;
  private wholeTooth = false;
  private builtFor = "";
  private armed: { el: HTMLElement; timer: ReturnType<typeof setTimeout> } | null = null;

  constructor(private session: SessionState) {
    try { this.wholeTooth = localStorage.getItem(ENTRY_KEY) === "tooth"; } catch { /* storage blocked */ }
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    const spaceSection = (w: SpaceIndex) => `
        <details class="chart-section ix-section" data-comp="${w}" id="ix-${w}-section">
          <summary class="ix-summary"><span class="chart-title">${SPACE_INDEX_LABELS[w]}</span><span class="chart-score" id="ix-${w}-score"></span></summary>
          <p class="form-hint">Tapnite medzobni prostor: + (${w === "ipmp" ? "plak" : "krvavitev"}), − (brez), nato prazno.</p>
          <div id="ix-${w}-chart" class="ix-space-chart"></div>
          <div class="ix-actions">
            <button type="button" class="btn btn-secondary ix-rest" data-ix-rest="${w}">Neocenjeni prostori: −</button>
            <button type="button" class="btn btn-danger-outline ix-clear" data-ix-clear="${w}">${CLEAR_LABEL}</button>
          </div>
        </details>`;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <details class="chart-section ix-section" data-comp="silnessLoe" id="ix-pi-section">
          <summary class="ix-summary"><span class="chart-title">Plakovni indeks (Silness–Löe)</span><span class="chart-score" id="ix-pi-score"></span></summary>
          <div class="ix-brush" role="group" aria-label="Ocena">
            ${PI_SCORES.map((sc) => `<button type="button" class="ix-b ix-s${sc}" data-ix-brush="${sc}" title="${PI_SCORE_LABELS[sc]}">${sc}</button>`).join("")}
          </div>
          <p class="form-hint" id="ix-brush-hint"></p>
          <div class="anam-chips pr-grid2 ix-entry">
            <button type="button" class="fdi-option-btn" data-ix-entry="surface">Po ploskvah</button>
            <button type="button" class="fdi-option-btn" data-ix-entry="tooth">Cel zob</button>
          </div>
          <div id="ix-pi-chart"></div>
          <div class="ix-actions">
            <button type="button" class="btn btn-secondary ix-rest" data-ix-rest="pi">Neocenjene ploskve: 0</button>
            <button type="button" class="btn btn-danger-outline ix-clear" data-ix-clear="pi">${CLEAR_LABEL}</button>
          </div>
        </details>
        ${SPACE_INDICES.map(spaceSection).join("")}
        <p class="tab-help-footer">
          VPI in GBI: kliknite na površino zoba za označitev plaka ali krvavitve. Z gumbom ✕ nad/pod karto VPI označite zob kot manjkajoč;
          manjkajoči zob nima ocene po Silness–Löe in ne medzobnih prostorov. Silness–Löe: izberite oceno 0–3 in tapnite ploskev (ali zob);
          ponoven tap z isto oceno jo izbriše. Neocenjena ploskev ali prostor se ne šteje.
        </p>
      </div>`;

    panel.addEventListener("click", (e) => this.onClick(e));
  }

  onActivate(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    this.session.getPlaqueIndices();
    // Rebuild when the dentition or the teeth on the chart change
    const sig = `${sessionDentition(s)}|${piTeeth(s).join(",")}`;
    if (sig !== this.builtFor) {
      this.builtFor = sig;
      this.buildPiChart(sessionDentition(s));
      for (const w of SPACE_INDICES) this.buildSpaceChart(w);
    }
    // Open a section that has data (never closes one the examiner opened)
    const sec = (id: string) => this.panel!.querySelector(`#ix-${id}-section`) as HTMLDetailsElement | null;
    const pi = sec("pi");
    if (pi && piSummary(s).surfaces > 0) pi.open = true;
    for (const w of SPACE_INDICES) {
      const el = sec(w);
      if (el && spaceShare(s, w).scored > 0) el.open = true;
    }
    this.refresh();
  }

  onDeactivate(): void {
    this.disarm();
  }

  // ── Building ──

  private buildPiChart(d: Dentition): void {
    const host = this.panel?.querySelector("#ix-pi-chart") as HTMLElement | null;
    if (!host) return;
    host.innerHTML = "";
    const jaws = chartJaws(d);
    if (!jaws.length) {
      host.innerHTML = `<p class="form-hint">Dojenček brez zob — ni zob za oceno.</p>`;
      return;
    }
    jaws.forEach((j, i) => {
      const jaw = document.createElement("div");
      jaw.className = `chart-jaw ${jawBreakClass(jaws, i)}`.trim();
      if (jaws.length > 2) jaw.insertAdjacentHTML("beforeend", `<div class="chart-jaw-caption">${j.label}</div>`);
      const teeth = document.createElement("div");
      teeth.className = "chart-row";
      const nums = document.createElement("div");
      nums.className = "chart-number-row";
      for (const t of j.slots) {
        if (t === null) {
          teeth.insertAdjacentHTML("beforeend", `<div class="tooth-cell slot-empty" aria-hidden="true"></div>`);
          nums.insertAdjacentHTML("beforeend", `<div class="tooth-number" aria-hidden="true"></div>`);
          continue;
        }
        const cell = document.createElement("div");
        cell.className = "tooth-cell ix-pi-cell";
        cell.dataset.tooth = String(t);
        const svg = createPBToothSvg(t, 32);
        svg.querySelectorAll(".tooth-surface").forEach((poly) => {
          const surface = getSurfaceForPosition(t, (poly as SVGElement).dataset.position as VisualPosition);
          (poly as SVGElement).dataset.surface = surface;
          poly.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "title"));
        });
        cell.appendChild(svg);
        teeth.appendChild(cell);
        nums.insertAdjacentHTML("beforeend", `<div class="tooth-number">${t}</div>`);
      }
      if (j.jaw === "upper") jaw.append(teeth, nums);
      else jaw.append(nums, teeth);
      host.appendChild(jaw);
    });
    applyQuadrantCross(host, d);
  }

  private buildSpaceChart(w: SpaceIndex): void {
    const host = this.panel?.querySelector(`#ix-${w}-chart`) as HTMLElement | null;
    if (!host) return;
    const jaws = spaceJaws(this.session.getSession());
    if (!jaws.length) {
      host.innerHTML = `<p class="form-hint">Dojenček brez zob — ni medzobnih prostorov.</p>`;
      return;
    }
    const btn = (x: { key: string; a: number; b: number } | null) =>
      x === null
        ? `<span class="find-tooth find-empty"></span>`
        : `<button type="button" class="find-tooth ix-space" data-ix-space="${x.key}" data-ix-idx="${w}" title="Medzobni prostor ${x.a}–${x.b}">` +
          `<span class="ix-pair">${x.a}</span><span class="ix-pair">${x.b}</span><span class="ix-mark"></span></button>`;
    host.innerHTML = jaws.map((j) => `
      <div class="ix-jaw">
        <div class="root-caries-jaw-label">${j.label}</div>
        <div class="find-row">
          <div class="find-half">${j.slots.slice(0, 8).map(btn).join("")}</div>
          <div class="find-half">${j.slots.slice(8).map(btn).join("")}<span class="find-tooth find-empty"></span></div>
        </div>
      </div>`).join("");
  }

  // ── Events ──

  private onClick(e: Event): void {
    if (!this.session.hasSession()) return;
    const el = e.target as Element;
    const s = this.session.getSession();
    const btn = el.closest("button") as HTMLButtonElement | null;

    // A tooth surface on the Silness–Löe chart
    if (el.classList.contains("tooth-surface") && el.closest("#ix-pi-chart")) {
      const t = Number((el as SVGElement).dataset.tooth) as FdiToothNumber;
      const surface = (el as SVGElement).dataset.surface as PBSurface;
      if (!s.plaque[t]?.present) return;
      const cur = this.session.getPlaqueIndices().pi[t] ?? [null, null, null, null];
      if (this.wholeTooth) {
        setPiScore(s, t, null, cur.every((x) => x === this.brush) ? null : this.brush);
      } else {
        const i = PI_SURFACES.indexOf(surface);
        setPiScore(s, t, surface, cur[i] === this.brush ? null : this.brush);
      }
      this.changed();
      return;
    }
    if (!btn || btn.disabled) return;

    if (btn.dataset.ixBrush !== undefined) {
      this.brush = Number(btn.dataset.ixBrush) as PiScore;
      this.refresh();
    } else if (btn.dataset.ixEntry) {
      this.wholeTooth = btn.dataset.ixEntry === "tooth";
      try { localStorage.setItem(ENTRY_KEY, this.wholeTooth ? "tooth" : "surface"); } catch { /* storage blocked */ }
      this.refresh();
    } else if (btn.dataset.ixSpace && btn.dataset.ixIdx) {
      // · → + → − → ·
      const marks = this.session.getPlaqueIndices()[btn.dataset.ixIdx as SpaceIndex];
      const k = btn.dataset.ixSpace;
      if (marks[k] === undefined) marks[k] = true;
      else if (marks[k]) marks[k] = false;
      else delete marks[k];
      this.changed();
    } else if (btn.dataset.ixRest) {
      const w = btn.dataset.ixRest;
      if (w === "pi") fillRestPi(s);
      else fillRestSpaces(s, w as SpaceIndex);
      this.changed();
    } else if (btn.dataset.ixClear) {
      if (this.armed?.el !== btn) {
        this.disarm();
        btn.textContent = "Res počistim?";
        btn.classList.add("btn-danger-armed");
        this.armed = { el: btn, timer: setTimeout(() => this.disarm(), 4000) };
        return;
      }
      this.disarm();
      const d = this.session.getPlaqueIndices();
      const w = btn.dataset.ixClear;
      if (w === "pi") d.pi = {};
      else d[w as SpaceIndex] = {};
      this.changed();
    }
  }

  private disarm(): void {
    if (!this.armed) return;
    clearTimeout(this.armed.timer);
    this.armed.el.textContent = CLEAR_LABEL;
    this.armed.el.classList.remove("btn-danger-armed");
    this.armed = null;
  }

  private changed(): void {
    this.session.touch();
    this.refresh();
  }

  // ── Painting ──

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const d = this.session.getPlaqueIndices();
    const q = <T extends Element>(sel: string) => panel.querySelector(sel) as T | null;

    // Silness–Löe
    panel.querySelectorAll<HTMLButtonElement>("[data-ix-brush]").forEach((b) => {
      const on = Number(b.dataset.ixBrush) === this.brush;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const hint = q<HTMLElement>("#ix-brush-hint");
    if (hint) hint.textContent = `Ocena ${this.brush}: ${PI_SCORE_LABELS[this.brush]}.`;
    panel.querySelectorAll<HTMLButtonElement>("[data-ix-entry]").forEach((b) => {
      b.classList.toggle("selected", (b.dataset.ixEntry === "tooth") === this.wholeTooth);
    });
    panel.querySelectorAll<HTMLElement>(".ix-pi-cell").forEach((cell) => {
      const t = Number(cell.dataset.tooth) as FdiToothNumber;
      const present = !!s.plaque[t]?.present;
      cell.classList.toggle("missing", !present);
      const scores = d.pi[t];
      const mean = piToothScore(scores);
      cell.title = present ? (mean === null ? `Zob ${t}: ni ocene` : `Zob ${t}: ${mean.toFixed(2).replace(".", ",")}`) : `Zob ${t}: manjka`;
      cell.querySelectorAll<SVGElement>(".tooth-surface").forEach((poly) => {
        const i = PI_SURFACES.indexOf(poly.dataset.surface as PBSurface);
        const sc = present ? scores?.[i] ?? null : null;
        for (const x of PI_SCORES) poly.classList.toggle(`pi-${x}`, sc === x);
        const title = poly.querySelector("title");
        if (title) title.textContent = `${t} ${PB_SURFACE_TOOLTIPS[poly.dataset.surface as string]}: ${sc === null ? "ni ocene" : sc}`;
      });
    });
    const p = piSummary(s);
    const unscored = p.total * 4 - p.surfaces;
    const piScore = q<HTMLElement>("#ix-pi-score");
    if (piScore) piScore.textContent = p.mean === null ? "ni ocenjeno" : `PI ${piText(p)}${unscored > 0 ? ` · neocenjenih ${unscored}` : ""}`;
    const piRest = q<HTMLButtonElement>('[data-ix-rest="pi"]');
    if (piRest) piRest.disabled = unscored === 0;
    const piClear = q<HTMLButtonElement>('[data-ix-clear="pi"]');
    if (piClear) piClear.disabled = Object.keys(d.pi).length === 0;

    // IPMP / ISK
    for (const w of SPACE_INDICES) {
      const marks = d[w];
      panel.querySelectorAll<HTMLButtonElement>(`.ix-space[data-ix-idx="${w}"]`).forEach((b) => {
        const v = marks[b.dataset.ixSpace!];
        b.classList.toggle("ix-pos", v === true);
        b.classList.toggle("ix-neg", v === false);
        const mark = b.querySelector(".ix-mark");
        if (mark) mark.textContent = v === true ? "+" : v === false ? "−" : "";
      });
      const x = spaceShare(s, w);
      const rest = x.total - x.scored;
      const score = q<HTMLElement>(`#ix-${w}-score`);
      if (score) score.textContent = x.pct === null ? "ni ocenjeno" : `${spaceText(x)}${rest > 0 ? ` · neocenjenih ${rest}` : ""}`;
      const restBtn = q<HTMLButtonElement>(`[data-ix-rest="${w}"]`);
      if (restBtn) restBtn.disabled = rest === 0;
      const clear = q<HTMLButtonElement>(`[data-ix-clear="${w}"]`);
      if (clear) clear.disabled = Object.keys(marks).length === 0;
    }
  }
}
