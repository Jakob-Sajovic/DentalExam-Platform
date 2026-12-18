import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { FdiToothNumber } from "../model/types";
import { Dentition, quadrantOf, sessionDentition } from "../model/dentition";
import { kepChartOrder } from "../model/dmft";
import { JAWS, JAW_LABELS } from "../model/prostho";
import { toothGridHtml } from "./tooth-grid";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";
import { armedReset } from "./scale-items";
import {
  PLAN_GROUPS, PLAN_GROUP_LABELS, PLAN_NOTE_MAX, PLAN_REMOVABLE, PLAN_REMOVABLE_LABELS, PLAN_REMOVABLE_SHORT, PlanCode, RECALL_BUTTONS, RECALL_MAX,
  codesOfGroup, getPlanTooth, hasPlanCode, makeDefaultTreatmentPlan, normalizeTreatmentPlan, planAllowed, planCodeDef, planKennedy, planPlace,
  planSuggestions, planToothFacts, planToothHints, planToothText, planWarnings, recallText, setPlanNote, summarizePlan, togglePlanCode,
} from "../model/treatment-plan";

const PREFIX = "tp";
const RESET_LABEL = "Ponastavi načrt";
/** Codes written in a chart cell before "+n" */
const MARKS_MAX = 3;
const { numIn, textGroup } = boundHtml(PREFIX);

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Načrt zdravljenja (plan P14): one tooth chart for the codes of the paper
 * grid, the removable prosthesis per jaw, and the general part. With "Več zob
 * hkrati" a code is given to every chosen tooth that can carry it. Its own
 * record (`session.treatmentPlan`). Write-through.
 */
export class TreatmentPlanTabController implements TabController {
  private panel: HTMLElement | null = null;
  private selected = new Set<FdiToothNumber>();
  /** Several teeth at a time */
  private multi = false;
  private builtFor: Dentition | null = null;
  private forSession: object | null = null;

  constructor(private session: SessionState) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    const removable = JAWS.map(
      (j) => `<div class="dh-chip-row"><span class="form-label">${JAW_LABELS[j]}</span>
        <div class="anam-chips pr-grid2">${PLAN_REMOVABLE.map(
          (r) => `<button type="button" class="fdi-option-btn" data-${PREFIX}-pick="removable.${j}" data-val="${r}">${PLAN_REMOVABLE_SHORT[j][r]} · ${PLAN_REMOVABLE_LABELS[r]}</button>`
        ).join("")}</div>
        <div class="form-hint" id="plan-kennedy-${j}"></div></div>`
    ).join("");
    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>Načrt zdravljenja</h2>
        <section data-comp="planTeeth">
        <h3 class="anam-heading find-first-heading">Načrt po zobeh</h3>
        <p class="icdas-help-text">Tapnite zob in izberite načrtovane posege; pri enem zobu jih je lahko več. Na mestu manjkajočega zoba
          lahko načrtujete implantat ali prevleko (člen mostička). Program načrta ne izpolnjuje sam.</p>
        <div class="plan-legend">${PLAN_GROUPS.map((g) => `<span class="plan-m plan-${g}">${PLAN_GROUP_LABELS[g]}</span>`).join(" ")}</div>
        <div class="find-flag-row plan-tools">
          <button type="button" class="fdi-option-btn" id="plan-multi" aria-pressed="false">Več zob hkrati</button>
          <button type="button" class="fdi-option-btn" id="plan-clear">Počisti izbor</button>
        </div>
        <div class="find-flag-row plan-quadrants" id="plan-quadrants">
          ${[1, 2, 3, 4].map((q) => `<button type="button" class="fdi-option-btn" data-plan-quadrant="${q}">${q}. kvadrant</button>`).join("")}
        </div>
        <div id="plan-chart" class="endo-chart plan-chart"></div>
        <div id="plan-detail"></div>
        <div id="plan-warnings"></div>
        <div id="plan-summary" class="perio-summary-box"></div>

        </section>

        <section data-comp="planRemovable">
        <h3 class="anam-heading">Snemna protetika</h3>
        ${removable}
        </section>

        <section data-comp="planGeneral">
        <h3 class="anam-heading">Splošno</h3>
        ${textGroup("systemic", "Sistemska faza", 2, "", "npr. antibiotična zaščita, posvet z zdravnikom")}
        ${textGroup("text", "Opis načrta", 3, "", "npr. vrstni red posegov po obiskih")}
        <div class="dh-chip-row"><span class="form-label">Kontrola čez (meseci)</span>
          <div class="plan-recall">${RECALL_BUTTONS.map((n) => `<button type="button" class="fdi-option-btn" data-${PREFIX}-pick="recall" data-val="${n}" data-num>${n}</button>`).join("")}
            ${numIn("recall", `min="1" max="${RECALL_MAX}" step="1" placeholder="drugo"`, "Kontrola čez toliko mesecev")}</div></div>
        </section>
        <div class="ix-actions q-actions"><span></span>
          <button type="button" class="btn btn-danger-outline" id="plan-reset">${RESET_LABEL}</button></div>
      </div>`;

    wireBoundForm(panel, {
      prefix: PREFIX,
      ready: () => this.session.hasSession(),
      record: () => this.session.getTreatmentPlan(),
      changed: () => {
        Object.assign(this.session.getTreatmentPlan(), normalizeTreatmentPlan(this.session.getTreatmentPlan()));
        this.session.touch();
        this.paintForm();
        this.refreshWarnings();
      },
    });

    panel.querySelector("#plan-chart")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-tooth]") as HTMLButtonElement | null;
      if (!b || !this.session.hasSession()) return;
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const had = this.selected.has(t);
      if (!this.multi) this.selected.clear();
      if (had) this.selected.delete(t);
      else this.selected.add(t);
      this.refresh();
    });
    panel.querySelector("#plan-multi")!.addEventListener("click", () => {
      this.multi = !this.multi;
      // Back to one tooth: a longer choice would be ambiguous
      if (!this.multi && this.selected.size > 1) this.selected.clear();
      this.refresh();
    });
    panel.querySelector("#plan-clear")!.addEventListener("click", () => {
      this.selected.clear();
      this.refresh();
    });
    panel.querySelector("#plan-quadrants")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-plan-quadrant]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const teeth = this.quadrantTeeth(Number(b.dataset.planQuadrant));
      const all = teeth.length > 0 && teeth.every((t) => this.selected.has(t));
      teeth.forEach((t) => (all ? this.selected.delete(t) : this.selected.add(t)));
      this.refresh();
    });

    const det = panel.querySelector("#plan-detail") as HTMLElement;
    det.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || b.disabled || !this.selected.size || !this.session.hasSession()) return;
      if (b.id === "plan-next") {
        this.advance();
        this.refresh();
        return;
      }
      const code = b.dataset.planCode as PlanCode | undefined;
      if (!code || !togglePlanCode(this.session.getSession(), [...this.chosen()], code)) return;
      this.session.touch();
      this.refresh();
    });
    // The note is typed in place: the detail panel is not redrawn under the cursor
    det.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      const t = this.chosen()[0];
      if (el.id !== "plan-note" || t === undefined || !this.session.hasSession()) return;
      setPlanNote(this.session.getSession(), t, el.value);
      this.session.touch();
      this.refreshChart();
      this.refreshSummary();
    });

    const reset = panel.querySelector("#plan-reset") as HTMLButtonElement;
    const onReset = armedReset(reset, RESET_LABEL, () => {
      Object.assign(this.session.getTreatmentPlan(), makeDefaultTreatmentPlan());
      this.selected.clear();
      this.session.touch();
      this.refresh();
    });
    reset.addEventListener("click", () => {
      if (this.session.hasSession()) onReset();
    });
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    if (this.forSession !== this.session.getSession()) {
      this.forSession = this.session.getSession();
      this.selected.clear();
      this.multi = false;
    }
    this.refresh();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  /** The chosen teeth in chart order. */
  private chosen(): FdiToothNumber[] {
    return kepChartOrder(this.session.getSession()).filter((t) => this.selected.has(t));
  }

  /** Teeth a quadrant button takes: those in the mouth (the gaps are tapped one by one). */
  private quadrantTeeth(q: number): FdiToothNumber[] {
    const s = this.session.getSession();
    return kepChartOrder(s).filter((t) => quadrantOf(t) === q && ["tooth", "root"].includes(planPlace(s, t)));
  }

  /** Next place on the chart; none after the last. */
  private advance(): void {
    const order = kepChartOrder(this.session.getSession());
    const next = order[order.indexOf(this.chosen()[0]) + 1];
    this.selected.clear();
    if (next !== undefined) this.selected.add(next);
  }

  private refresh(): void {
    if (!this.panel || !this.session.hasSession()) return;
    this.refreshChart();
    this.refreshDetail();
    this.refreshWarnings();
    this.refreshSummary();
    this.paintForm();
  }

  private refreshChart(): void {
    const panel = this.panel!;
    const s = this.session.getSession();
    const d = sessionDentition(s);
    const chart = panel.querySelector("#plan-chart") as HTMLElement;
    if (d !== this.builtFor) {
      this.builtFor = d;
      this.selected.clear();
      chart.classList.add("q-host");
      chart.innerHTML = toothGridHtml(d, "Dojenček brez zob: načrta po zobeh ni.");
    }
    const multiBtn = panel.querySelector("#plan-multi") as HTMLElement;
    multiBtn.classList.toggle("selected", this.multi);
    multiBtn.setAttribute("aria-pressed", String(this.multi));
    (panel.querySelector("#plan-quadrants") as HTMLElement).style.display = this.multi ? "" : "none";
    (panel.querySelector("#plan-clear") as HTMLElement).style.visibility = this.selected.size ? "" : "hidden";
    panel.querySelectorAll<HTMLElement>("[data-plan-quadrant]").forEach((b) => {
      const teeth = this.quadrantTeeth(Number(b.dataset.planQuadrant));
      b.classList.toggle("selected", teeth.length > 0 && teeth.every((t) => this.selected.has(t)));
    });

    chart.querySelectorAll<HTMLButtonElement>("[data-tooth]").forEach((b) => {
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const x = getPlanTooth(s, t);
      const place = planPlace(s, t);
      const codes = (x.codes || []).map(planCodeDef);
      const marks = codes.slice(0, MARKS_MAX).map((c) => `<span class="plan-m plan-${c.group}">${c.short}</span>`);
      if (codes.length > MARKS_MAX) marks.push(`<span class="plan-m">+${codes.length - MARKS_MAX}</span>`);
      if (x.note && !codes.length) marks.push(`<span class="plan-m">op.</span>`);
      (b.querySelector(".find-marks") as HTMLElement).innerHTML = marks.join(" ");
      b.classList.toggle("find-missing", place !== "tooth" && place !== "root");
      b.classList.toggle("plan-extract", hasPlanCode(s, t, "extract"));
      b.classList.toggle("selected", this.selected.has(t));
      b.title = planToothText(x);
    });
  }

  private refreshDetail(): void {
    const det = this.panel!.querySelector("#plan-detail") as HTMLElement;
    const teeth = this.chosen();
    if (!teeth.length) {
      det.innerHTML = this.multi ? `<p class="form-hint">Tapnite zobe na karti ali izberite kvadrant.</p>` : "";
      return;
    }
    const s = this.session.getSession();
    const one = teeth.length === 1 ? teeth[0] : null;
    const suggested = one ? planSuggestions(s, one) : [];
    const facts = one ? planToothFacts(s, one) : [];
    const hints = one ? planToothHints(s, one) : [];
    const button = (code: PlanCode, short: string, label: string) => {
      const can = teeth.filter((t) => planAllowed(s, t, code));
      const n = can.filter((t) => hasPlanCode(s, t, code)).length;
      const on = can.length > 0 && n === can.length;
      const cls = on ? " selected" : suggested.some((x) => x.code === code) ? " suggested" : "";
      const part = !on && n > 0 ? ` <span class="plan-part">${n}/${can.length}</span>` : "";
      return `<button type="button" class="fdi-option-btn plan-code${cls}" data-plan-code="${code}" aria-pressed="${on}"><b>${short}${part}</b><span>${label.replace("mukogingivalna", "muko&shy;gingivalna")}</span></button>`;
    };
    const groups = PLAN_GROUPS.map((g) => {
      const codes = codesOfGroup(g).filter((c) => teeth.some((t) => planAllowed(s, t, c.code)));
      return codes.length
        ? `<p class="form-label plan-group-label plan-${g}">${PLAN_GROUP_LABELS[g]}</p><div class="find-flag-row plan-codes">${codes.map((c) => button(c.code, c.short, c.label)).join("")}</div>`
        : "";
    }).join("");
    det.innerHTML = `
      <div class="find-detail-panel plan-detail-panel">
        <div class="find-detail-head">${one ? `Zob ${one}` : `Izbrani zobje (${teeth.length}): ${teeth.join(", ")}`}</div>
        ${facts.length ? `<div class="form-hint plan-facts"><strong>Iz drugih zavihkov:</strong> ${esc(facts.join(" · "))}</div>` : ""}
        ${suggested.map((x) => `<div class="form-hint plan-suggestion">Predlog: ${planCodeDef(x.code).label} (${x.from}).</div>`).join("")}
        ${hints.map((h) => `<div class="anam-warn">${h}</div>`).join("")}
        ${one ? "" : `<p class="form-hint">Poseg dobijo vsi izbrani zobje, pri katerih je mogoč. Če ga že imajo vsi, ga dotik odstrani.</p>`}
        ${groups}
        ${one
          ? `<div class="form-group plan-note-group"><label class="form-label">Opomba
              <input type="text" class="form-input" id="plan-note" maxlength="${PLAN_NOTE_MAX}" autocomplete="off" value="${esc(getPlanTooth(s, one).note || "")}" /></label></div>`
          : ""}
        ${one && !this.multi ? `<div class="find-flag-row endo-tools"><button type="button" class="fdi-option-btn" id="plan-next">Naslednji zob →</button></div>` : ""}
      </div>`;
  }

  private refreshWarnings(): void {
    (this.panel!.querySelector("#plan-warnings") as HTMLElement).innerHTML = planWarnings(this.session.getSession()).map((w) => `<div class="anam-warn">${w}</div>`).join("");
  }

  private refreshSummary(): void {
    const s = this.session.getSession();
    const x = summarizePlan(s);
    const order = kepChartOrder(s).filter((t) => x.teeth.includes(t));
    (this.panel!.querySelector("#plan-summary") as HTMLElement).innerHTML = order.length
      ? order.map((t) => `<div><strong>${t}</strong>: ${esc(planToothText(getPlanTooth(s, t)))}</div>`).join("")
      : `<div class="form-hint">Po zobeh ni še ničesar načrtovanega.</div>`;
  }

  private paintForm(): void {
    const panel = this.panel!;
    const s = this.session.getSession();
    const d = this.session.getTreatmentPlan();
    paintBoundForm(panel, PREFIX, d, {});
    for (const j of JAWS) {
      const k = planKennedy(s, j);
      (panel.querySelector(`#plan-kennedy-${j}`) as HTMLElement).textContent =
        d.removable[j] !== "partial" ? "" : k ? `Kennedyjev razred K${k} (Protetika, današnje stanje zob).` : "Kennedyjev razred ni določen (Protetika).";
    }
    const recall = panel.querySelector(`.plan-recall input`) as HTMLInputElement;
    recall.title = d.recall ? `Kontrola ${recallText(d.recall)}` : "";
  }
}
