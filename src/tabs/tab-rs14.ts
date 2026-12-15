import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  RS14_CREDIT, RS14_HIGH_ANCHOR, RS14_INSTRUCTION, RS14_ITEMS, RS14_ITEM_COUNT, RS14_LOW_ANCHOR, RS14_RESPONDENTS, RS14_RESPONDENT_LABELS,
  RS14_SCALE, RS14_TITLE, Rs14Respondent,
  hasRs14, makeDefaultRs14, normalizeRs14, rs14Answered, rs14ResultText, rs14Score, rs14Summary,
} from "../model/rs14";
import { parentTitle } from "../model/parents";
import { paintBoundForm, wireBoundForm } from "./bound-form";
import { ParentHeader, isParentKey } from "./parent-header";
import { armedReset, markPressed, scaleItemHtml } from "./scale-items";

const PREFIX = "rs14";
const RESET_LABEL = "Ponastavi RS-14";

/**
 * RS-14 (plan P13), a folded part of the Vprašalniki tab: 14 statements, each
 * with its 1–7 scale. It is a self-rating scale, so the person examined and
 * up to two parents each have their own form and answers in Rs14Data, bound
 * by attribute (bound-form.ts, prefix "rs14"). A parent's form is headed by
 * the parent's basic data (parent-header.ts). The form on screen is a view
 * choice and is not saved; a second tap hides it.
 */
export class Rs14TabController implements TabController {
  private panel: HTMLElement | null = null;
  private header: ParentHeader | null = null;
  /** The form on screen */
  private shown: Rs14Respondent | null = null;
  /** The form the statements were last drawn for */
  private builtFor = "";
  /** The session the view choice belongs to */
  private forSession: object | null = null;

  /** `parentsChanged` runs after a parent's basic data were edited here (the sibling parts show them too). */
  constructor(private session: SessionState, private parentsChanged: () => void = () => {}) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <details class="chart-section ix-section q-section" data-comp="rs14" id="rs14-section">
          <summary class="ix-summary"><span class="chart-title">${RS14_TITLE}</span><span class="chart-score" id="rs14-score"></span></summary>
          <p class="form-hint">Vsak ocenjuje sebe: preiskovanec in starša imajo vsak svoj obrazec.</p>
          <div class="dh-chip-row"><span class="form-label">Obrazec na zaslonu</span>
            <div class="anam-chips pr-grid3">${RS14_RESPONDENTS.map((r) => `<button type="button" class="fdi-option-btn" data-rs14-form="${r}" aria-pressed="false"></button>`).join("")}</div></div>
          <p class="form-hint" id="rs14-note"></p>
          <div id="rs14-parent"></div>
          <div id="rs14-form"></div>
          <div class="perio-wound-bar q-result" id="rs14-result"></div>
          <div class="ix-actions q-actions">
            <span></span>
            <button type="button" class="btn btn-danger-outline" id="rs14-reset">${RESET_LABEL}</button>
          </div>
          <p class="form-hint q-source">${RS14_CREDIT}</p>
        </details>
      </div>`;

    this.header = new ParentHeader(panel.querySelector("#rs14-parent") as HTMLElement, this.session, () => {
      this.refresh();
      this.parentsChanged();
    });
    const resetBtn = panel.querySelector("#rs14-reset") as HTMLButtonElement;
    const reset = armedReset(resetBtn, RESET_LABEL, () => Object.assign(this.session.getRs14(), makeDefaultRs14()));
    wireBoundForm(panel, {
      prefix: PREFIX,
      ready: () => this.session.hasSession(),
      record: () => this.session.getRs14(),
      changed: () => {
        const d = this.session.getRs14();
        Object.assign(d, normalizeRs14(d));
        this.session.touch();
        this.refresh();
      },
      otherClick: (b) => {
        if (b === resetBtn) return reset();
        const form = b.dataset.rs14Form as Rs14Respondent | undefined;
        if (form) {
          // A view choice, nothing to save; a second tap hides the form
          this.shown = this.shown === form ? null : form;
          this.refresh();
        }
        return false;
      },
    });
  }

  onActivate(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const d = this.session.getRs14();
    // Another examination: show the first form that has answers, else the form of the person examined
    if (this.forSession !== this.session.getSession()) {
      this.forSession = this.session.getSession();
      this.shown = rs14Answered(d)[0] ?? "patient";
    }
    // Open once it holds an answer (never closes a part the examiner opened)
    if (hasRs14(d)) (this.panel.querySelector("#rs14-section") as HTMLDetailsElement).open = true;
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }

  /** The parents' basic data changed in another part. */
  refreshParents(): void {
    this.refresh();
  }

  private title(r: Rs14Respondent): string {
    return isParentKey(r) ? parentTitle(r, this.session.getParents()) : RS14_RESPONDENT_LABELS[r];
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const d = this.session.getRs14();
    const shown = this.shown;

    this.header?.show(shown && isParentKey(shown) ? shown : null);

    // The statements are the same for everyone; redrawn when the form on screen changes
    if ((shown ?? "") !== this.builtFor) {
      this.builtFor = shown ?? "";
      (panel.querySelector("#rs14-form") as HTMLElement).innerHTML = shown
        ? `<div class="q-intro"><p>${RS14_INSTRUCTION}</p></div>` +
          RS14_ITEMS.map((text, i) => scaleItemHtml(PREFIX, `${shown}.${i}`, { number: i + 1, lead: "", text, first: RS14_LOW_ANCHOR, last: RS14_HIGH_ANCHOR }, RS14_SCALE, "q-scale7")).join("")
        : "";
    }

    paintBoundForm(panel, PREFIX, d, {});
    markPressed(panel, PREFIX);
    panel.querySelectorAll<HTMLButtonElement>("[data-rs14-form]").forEach((b) => {
      const r = b.dataset.rs14Form as Rs14Respondent;
      const answered = rs14Score(d, r).answered;
      b.textContent = RS14_RESPONDENT_LABELS[r] + (answered ? ` (${answered}/${RS14_ITEM_COUNT})` : "");
      b.classList.toggle("selected", shown === r);
      b.setAttribute("aria-pressed", String(shown === r));
    });
    (panel.querySelector("#rs14-note") as HTMLElement).textContent = shown === null ? "Izberite obrazec; trditve se prikažejo po izbiri." : "";

    (panel.querySelector("#rs14-result") as HTMLElement).innerHTML = rs14Answered(d)
      .map((r) => `<div><strong>${this.title(r)}.</strong> ${rs14ResultText(d, r)}</div>`)
      .join("");
    (panel.querySelector("#rs14-score") as HTMLElement).textContent = rs14Summary(d);
  }
}
