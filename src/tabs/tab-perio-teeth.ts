import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { FdiToothNumber } from "../model/types";
import { Dentition, isPrimaryTooth, sessionDentition } from "../model/dentition";
import { kepChartOrder } from "../model/dmft";
import { toothGridHtml } from "./tooth-grid";
import {
  BONE_FRACTIONS, BONE_SIDES, BONE_SIDE_LABELS, BONE_TYPES, BONE_TYPE_LABELS, BoneSideKey, BoneType, PROGNOSES, PROGNOSIS_CRITERIA, PROGNOSIS_LABELS,
  Prognosis, Factor, bonePctLabel, boneToothPct, cleanBonePct, boneToothText, getBoneTooth, getPrognosis, perioToothAllowed, prognosisFactors,
  prognosisGeneralFactors, setBoneValue, setOverhang, setPrognosis, summarizePerioDx,
} from "../model/perio-dx";

/**
 * The two tooth charts of Parodontalna diagnoza (plan P8): radiographic bone
 * loss per tooth (before staging, which takes its worst tooth) and the
 * prognosis per tooth (after CPITN). Their own record (`session.perioDx`).
 * Write-through; `onChange` lets the tab refresh the parts that read them.
 */
abstract class PerioToothChart implements TabController {
  protected panel: HTMLElement | null = null;
  protected selected: FdiToothNumber | null = null;
  private builtFor: Dentition | null = null;

  constructor(protected session: SessionState, protected onChange: () => void = () => {}) {}

  protected abstract readonly key: string;
  protected abstract html(): string;
  protected abstract marks(t: FdiToothNumber): { text: string; cls: string[] };
  protected abstract detail(t: FdiToothNumber): string;
  protected abstract summary(): string;
  /** Handle a button of the detail panel; true when it changed the record. */
  protected abstract click(b: HTMLButtonElement, t: FdiToothNumber): boolean;
  protected input(_el: HTMLInputElement, _t: FdiToothNumber): void {}
  private static readonly MARK_CLASSES = ["bone-s1", "bone-s2", "bone-s3", "prog-1", "prog-2", "prog-3", "prog-4"];

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = this.html();
    const chart = this.el("chart");
    chart.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-tooth]") as HTMLButtonElement | null;
      if (!b || b.disabled || !this.session.hasSession()) return;
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      this.selected = this.selected === t ? null : t;
      this.refresh();
    });
    const det = this.el("detail");
    det.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || b.disabled || this.selected === null || !this.session.hasSession()) return;
      if (b.dataset.next !== undefined) {
        this.advance();
        this.refresh();
        return;
      }
      if (!this.click(b, this.selected)) return;
      this.session.touch();
      this.refresh();
      this.onChange();
    });
    // Typed values: the panel is redrawn only when the field is left
    det.addEventListener("input", (e) => {
      if (this.selected === null || !this.session.hasSession()) return;
      this.input(e.target as HTMLInputElement, this.selected);
      this.session.touch();
      this.refreshChart();
      this.el("summary").innerHTML = this.summary();
      this.onChange();
    });
    det.addEventListener("change", (e) => {
      if ((e.target as HTMLElement).tagName === "INPUT") this.refresh();
    });
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  protected el(part: string): HTMLElement {
    return this.panel!.querySelector(`#${this.key}-${part}`) as HTMLElement;
  }

  /** Next tooth that can be recorded, in chart order; none after the last. */
  private advance(): void {
    if (this.selected === null) return;
    const s = this.session.getSession();
    const order = kepChartOrder(s);
    const i = order.indexOf(this.selected);
    this.selected = order.slice(i + 1).find((t) => perioToothAllowed(s, t)) ?? null;
  }

  refresh(): void {
    if (!this.panel || !this.session.hasSession()) return;
    this.refreshChart();
    const det = this.el("detail");
    det.innerHTML = this.selected === null ? "" : this.detail(this.selected);
    this.el("summary").innerHTML = this.summary();
  }

  private refreshChart(): void {
    const s = this.session.getSession();
    const d = sessionDentition(s);
    const chart = this.el("chart");
    if (d !== this.builtFor) {
      this.builtFor = d;
      this.selected = null;
      chart.classList.add("q-host");
      chart.innerHTML = toothGridHtml(d, "Dojenček brez zob — ni zob za parodontalno diagnozo.");
    }
    if (this.selected !== null && !perioToothAllowed(s, this.selected)) this.selected = null;
    chart.querySelectorAll<HTMLButtonElement>("[data-tooth]").forEach((b) => {
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const ok = perioToothAllowed(s, t);
      const m = ok ? this.marks(t) : { text: "", cls: [] };
      (b.querySelector(".find-marks") as HTMLElement).textContent = m.text;
      for (const c of PerioToothChart.MARK_CLASSES) b.classList.toggle(c, m.cls.includes(c));
      b.classList.toggle("find-missing", !ok);
      b.classList.toggle("selected", this.selected === t);
      b.disabled = !ok;
      b.title = ok ? "" : isPrimaryTooth(t) ? "mlečni zob" : "manjka";
    });
  }

  protected btn(attrs: string, label: string, on: boolean, extra = "", title = ""): string {
    return `<button type="button" class="fdi-option-btn${on ? " selected" : ""}${extra}" ${attrs} aria-pressed="${on}"${title ? ` title="${title}"` : ""}>${label}</button>`;
  }

  protected nextBtn(): string {
    return `<div class="find-flag-row endo-tools"><button type="button" class="fdi-option-btn" data-next>Naslednji zob →</button></div>`;
  }
}

// ── Bone loss ──────────────────────────────────────────────────────

export class BoneLossPart extends PerioToothChart {
  protected readonly key = "bone";

  protected html(): string {
    return `
      <div class="tab-content-inner">
        <section data-comp="boneLoss">
        <h2>RTG izguba kosti po zobeh</h2>
        <p class="icdas-help-text">Tapnite zob in vpišite resorpcijo kosti mezialno in distalno kot delež dolžine korenine (gumbi)
          ali v odstotkih ter vrsto: H horizontalna, V vertikalna. Najslabši zob se uporabi za stadij in stopnjo spodaj.</p>
        <p class="form-hint endo-legend">Na zobu največja izguba (delež ali %) in V za vertikalno; barva: do 15 %, 15–33 %, nad 33 %. Mlečni zobje niso vključeni.</p>
        <div id="bone-chart" class="endo-chart"></div>
        <div id="bone-detail"></div>
        <div id="bone-summary" class="perio-summary-box"></div>
        </section>
      </div>`;
  }

  protected marks(t: FdiToothNumber): { text: string; cls: string[] } {
    const b = getBoneTooth(this.session.getSession(), t);
    const p = boneToothPct(b);
    const v = BONE_SIDES.some((k) => b[k]?.type === "V");
    const text = [p !== null ? bonePctLabel(p) : "", v ? "V" : ""].filter(Boolean).join(" ");
    const cls = p === null || p === 0 ? [] : p < 15 ? ["bone-s1"] : p <= 33 ? ["bone-s2"] : ["bone-s3"];
    return { text, cls };
  }

  protected detail(t: FdiToothNumber): string {
    const b = getBoneTooth(this.session.getSession(), t);
    const side = (k: BoneSideKey) => {
      const x = b[k] || {};
      const frac = BONE_FRACTIONS.some((f) => f.pct === x.pct);
      return `
        <p class="form-label endo-dx-label">${BONE_SIDE_LABELS[k]}</p>
        <div class="staging-final-row bone-row">${BONE_FRACTIONS.map((f) =>
          this.btn(`data-bside="${k}" data-pct="${f.pct}"`, f.label, x.pct === f.pct, "", f.pct ? `${f.pct} % dolžine korenine` : "brez izgube kosti")).join("")}</div>
        <div class="staging-final-row bone-row2">
          <label class="anam-yn-label" for="bone-pct-${k}">%</label>
          <input type="number" id="bone-pct-${k}" class="form-input bone-pct" data-bside="${k}" min="0" max="100" step="1" inputmode="numeric"
            value="${x.pct !== undefined && !frac ? x.pct : ""}" placeholder="${x.pct !== undefined && frac ? x.pct : ""}" aria-label="${BONE_SIDE_LABELS[k]}, % dolžine korenine" />
          ${BONE_TYPES.map((ty) => this.btn(`data-bside="${k}" data-btype="${ty}"`, ty, x.type === ty, "", BONE_TYPE_LABELS[ty])).join("")}
        </div>`;
    };
    const text = boneToothText(b);
    return `
      <div class="find-detail-panel endo-detail-panel bone-detail-panel">
        <div class="find-detail-head">Zob ${t}${text ? ` <span class="form-hint">${text}</span>` : ""}</div>
        ${side("m")}
        ${side("d")}
        ${this.nextBtn()}
      </div>`;
  }

  protected click(b: HTMLButtonElement, t: FdiToothNumber): boolean {
    const s = this.session.getSession();
    const side = b.dataset.bside as BoneSideKey | undefined;
    if (!side) return false;
    const cur = getBoneTooth(s, t)[side] || {};
    if (b.dataset.pct !== undefined) {
      const p = parseInt(b.dataset.pct, 10);
      setBoneValue(s, t, side, "pct", cur.pct === p ? null : p);
    } else if (b.dataset.btype) {
      const ty = b.dataset.btype as BoneType;
      setBoneValue(s, t, side, "type", cur.type === ty ? null : ty);
    } else return false;
    return true;
  }

  protected input(el: HTMLInputElement, t: FdiToothNumber): void {
    const side = el.dataset.bside as BoneSideKey | undefined;
    if (!side) return;
    setBoneValue(this.session.getSession(), t, side, "pct", cleanBonePct(el.value) ?? null);
  }

  protected summary(): string {
    const s = this.session.getSession();
    const x = summarizePerioDx(s);
    if (!x.boneTeeth.length) return `<div class="form-hint">Ni še vnosov izgube kosti.</div>`;
    const w = x.boneWorst;
    return [
      `<div><strong>Izguba kosti vpisana na ${x.boneTeeth.length} zob${x.boneTeeth.length === 1 ? "u" : "eh"}</strong>${w ? ` · največja ${w.pct} % (zob ${w.tooth}, ${w.side === "m" ? "mezialno" : "distalno"})` : ""}</div>`,
      x.boneVertical.length ? `<div>Vertikalna izguba: ${x.boneVertical.join(", ")}</div>` : "",
    ].join("");
  }
}

// ── Prognosis ──────────────────────────────────────────────────────

export class PrognosisPart extends PerioToothChart {
  protected readonly key = "prog";

  protected html(): string {
    return `
      <div class="tab-content-inner">
        <section data-comp="prognosis">
        <h2 style="margin-top:24px;">Prognoza po zobeh</h2>
        <p class="icdas-help-text">Tapnite zob in izberite prognozo. Dejavniki ob zobu so le v pomoč (z zavihkov Parodontalni status,
          RTG izguba kosti, ICDAS, Ohranjenost in Endodontija); prognoze ne nastavijo sami.</p>
        <details class="prog-criteria"><summary>Merila (protokol Parodontologija)</summary>
          <ol>${PROGNOSES.map((p) => `<li><strong>${PROGNOSIS_LABELS[p]}</strong>: ${PROGNOSIS_CRITERIA[p]}</li>`).join("")}</ol>
          <p class="form-hint">Upoštevajo se tudi splošni in klinični prognostični dejavniki.</p>
        </details>
        <div id="prog-general" class="perio-wound-note"></div>
        <div id="prog-chart" class="endo-chart"></div>
        <div id="prog-detail"></div>
        <div id="prog-summary" class="perio-summary-box"></div>
        </section>
      </div>`;
  }

  refresh(): void {
    super.refresh();
    if (!this.panel || !this.session.hasSession()) return;
    const g = prognosisGeneralFactors(this.session.getSession());
    this.el("general").innerHTML = g.length ? `<strong>Splošni dejavniki:</strong> ${factorList(g)}` : "Splošni dejavniki: ni podatkov (zavihka Preiskovanec in Anamneza).";
  }

  protected marks(t: FdiToothNumber): { text: string; cls: string[] } {
    const p = getPrognosis(this.session.getSession(), t);
    return p === null ? { text: "", cls: [] } : { text: String(p), cls: [`prog-${p}`] };
  }

  protected detail(t: FdiToothNumber): string {
    const s = this.session.getSession();
    const p = getPrognosis(s, t);
    const f = prognosisFactors(s, t);
    return `
      <div class="find-detail-panel endo-detail-panel prog-detail-panel">
        <div class="find-detail-head">Zob ${t}</div>
        <div class="prog-factors">${f.length ? `<strong>Dejavniki:</strong> ${factorList(f)}` : `<span class="form-hint">Ni zabeleženih dejavnikov za ta zob.</span>`}</div>
        <div class="staging-final-row prog-row">${PROGNOSES.map((v) =>
          this.btn(`data-prog="${v}"`, `${v} ${PROGNOSIS_LABELS[v]}`, p === v, "", PROGNOSIS_CRITERIA[v])).join("")}</div>
        ${p !== null ? `<div class="form-hint endo-hint">${p} ${PROGNOSIS_LABELS[p]}: ${PROGNOSIS_CRITERIA[p]}.</div>` : ""}
        <div class="find-flag-row endo-ticks prog-ticks">${this.btn(`data-overhang="1"`, "Previsni rob zalivke ali prevleke", !!s.perioDx?.overhang[t])}</div>
        ${this.nextBtn()}
      </div>`;
  }

  protected click(b: HTMLButtonElement, t: FdiToothNumber): boolean {
    const s = this.session.getSession();
    if (b.dataset.prog) {
      const v = parseInt(b.dataset.prog, 10) as Prognosis;
      setPrognosis(s, t, getPrognosis(s, t) === v ? null : v);
    } else if (b.dataset.overhang) {
      setOverhang(s, t, !s.perioDx?.overhang[t]);
    } else return false;
    return true;
  }

  protected summary(): string {
    const x = summarizePerioDx(this.session.getSession());
    const lines = PROGNOSES.filter((p) => x.prognosis[p].length)
      .map((p) => `<div><strong>${p} ${PROGNOSIS_LABELS[p]}:</strong> ${x.prognosis[p].length} (${x.prognosis[p].join(", ")})</div>`);
    if (x.overhang.length) lines.push(`<div>Previsni rob: ${x.overhang.join(", ")}</div>`);
    return lines.length ? lines.join("") : `<div class="form-hint">Prognoza še ni določena za noben zob.</div>`;
  }
}

function factorList(f: Factor[]): string {
  return f.map((x) => `<span class="prog-factor${x.adverse ? " adverse" : ""}">${x.text}</span>`).join(" ");
}
