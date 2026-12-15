import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  CHASQ_CONDITION_LABELS, CHASQ_RESPONDENTS, CHASQ_RESPONDENT_LABELS, CHASQ_SCALE, CHASQ_SOURCE, CHASQ_TITLE, ChasqRespondent,
  chasqAnswered, chasqForm, chasqItem15Note, chasqScoreLines, chasqScores, chasqSummary, hasChasqEntry, makeDefaultChasq, normalizeChasq,
  suggestChasqCondition,
} from "../model/chasq";
import { parentTitle } from "../model/parents";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";
import { ParentHeader, isParentKey } from "./parent-header";
import { armedReset, markPressed, scaleItemHtml } from "./scale-items";

const PREFIX = "chasq";
const RESET_LABEL = "Ponastavi CHASQ";
const { chipRow } = boundHtml(PREFIX);

/**
 * CHASQ-SI (plan P13), a folded part of the Vprašalniki tab. The examiner
 * chooses the condition and which form is on screen (the adolescent's or one
 * of two parents'); that decides which of the team's templates is shown and
 * whether item 15 is asked. The adolescent or the parent then taps one answer
 * per item. All three forms can be filled in at one examination: each has its
 * own answers in ChasqData, bound by attribute (bound-form.ts, prefix
 * "chasq"). A parent's form is headed by the parent's basic data
 * (parent-header.ts). The form on screen is a view choice and is not saved;
 * a second tap hides it.
 */
export class ChasqTabController implements TabController {
  private panel: HTMLElement | null = null;
  private header: ParentHeader | null = null;
  /** The form on screen */
  private shown: ChasqRespondent | null = null;
  /** The form the item list was last drawn for */
  private builtFor = "";
  /** The session the view choice belongs to */
  private forSession: object | null = null;

  /** `parentsChanged` runs after a parent's basic data were edited here (the sibling parts show them too). */
  constructor(private session: SessionState, private parentsChanged: () => void = () => {}) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <details class="chart-section ix-section q-section" data-comp="chasq" id="chasq-section">
          <summary class="ix-summary"><span class="chart-title">${CHASQ_TITLE}</span><span class="chart-score" id="chasq-score"></span></summary>
          <p class="form-hint">Izvajalec najprej izbere stanje in obrazec. Na vprašanja nato odgovarja mladostnik ali starš; vsak ima svoj obrazec in izpolnijo jih lahko vsi.</p>
          ${chipRow("pick", "condition", "Shiza ali kraniosinostoza", CHASQ_CONDITION_LABELS, "pr-grid3")}
          <div class="dh-chip-row"><span class="form-label">Obrazec na zaslonu</span>
            <div class="anam-chips pr-grid3">${CHASQ_RESPONDENTS.map((r) => `<button type="button" class="fdi-option-btn" data-chasq-form="${r}" aria-pressed="false"></button>`).join("")}</div></div>
          <p class="form-hint" id="chasq-note"></p>
          <div id="chasq-parent"></div>
          <div id="chasq-form"></div>
          <div class="perio-wound-bar q-result" id="chasq-result"></div>
          <div class="ix-actions q-actions">
            <span></span>
            <button type="button" class="btn btn-danger-outline" id="chasq-reset">${RESET_LABEL}</button>
          </div>
          <p class="form-hint q-source">${CHASQ_SOURCE} Ocene po skupinah so izračunane kot v preglednici za vrednotenje; manjkajoči odgovori so preračunani na polno število vprašanj skupine.</p>
        </details>
      </div>`;

    this.header = new ParentHeader(panel.querySelector("#chasq-parent") as HTMLElement, this.session, () => {
      this.refresh();
      this.parentsChanged();
    });
    const resetBtn = panel.querySelector("#chasq-reset") as HTMLButtonElement;
    const reset = armedReset(resetBtn, RESET_LABEL, () => Object.assign(this.session.getChasq(), makeDefaultChasq()));
    wireBoundForm(panel, {
      prefix: PREFIX,
      ready: () => this.session.hasSession(),
      record: () => this.session.getChasq(),
      changed: () => {
        const d = this.session.getChasq();
        Object.assign(d, normalizeChasq(d));
        this.session.touch();
        this.refresh();
      },
      otherClick: (b) => {
        if (b === resetBtn) return reset();
        const form = b.dataset.chasqForm as ChasqRespondent | undefined;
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
    const d = this.session.getChasq();
    // Another examination: show the first form that has answers, else the adolescent's
    if (this.forSession !== this.session.getSession()) {
      this.forSession = this.session.getSession();
      this.shown = chasqAnswered(d)[0] ?? "adolescent";
    }
    // Open once it holds anything (never closes a part the examiner opened)
    if (hasChasqEntry(d)) (this.panel.querySelector("#chasq-section") as HTMLDetailsElement).open = true;
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }

  /** The parents' basic data changed in another part. */
  refreshParents(): void {
    this.refresh();
  }

  private title(r: ChasqRespondent): string {
    return isParentKey(r) ? parentTitle(r, this.session.getParents()) : CHASQ_RESPONDENT_LABELS[r];
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const d = this.session.getChasq();
    const shown = this.shown;
    const form = shown ? chasqForm(shown, d.condition) : null;

    // A parent's form is headed by the parent's basic data, also before the condition is chosen
    this.header?.show(shown && isParentKey(shown) ? shown : null);

    // The item list follows the form; redrawn only when it changes
    const sig = form ? `${shown}|${form.template}|${form.item15}` : "";
    if (sig !== this.builtFor) {
      this.builtFor = sig;
      const host = panel.querySelector("#chasq-form") as HTMLElement;
      host.innerHTML = form
        ? `<div class="q-intro">${form.intro.map((p) => `<p>${p}</p>`).join("")}</div>` +
          form.items
            .map((it, i) => (i === form.items.length - 1 && !form.item15 ? "" : scaleItemHtml(PREFIX, `${shown}.${i}`, { number: i + 1, lead: it.lead, text: it.text, first: it.high, last: it.low }, CHASQ_SCALE, "q-scale11")))
            .join("")
        : "";
    }

    paintBoundForm(panel, PREFIX, d, {});
    markPressed(panel, PREFIX);
    const suggested = d.condition === null ? suggestChasqCondition(this.session.getSession()) : null;
    panel.querySelectorAll<HTMLButtonElement>(`[data-${PREFIX}-pick="condition"]`).forEach((b) => b.classList.toggle("suggested", suggested === b.dataset.val));
    panel.querySelectorAll<HTMLButtonElement>("[data-chasq-form]").forEach((b) => {
      const r = b.dataset.chasqForm as ChasqRespondent;
      const sc = chasqScores(d, r);
      b.textContent = CHASQ_RESPONDENT_LABELS[r] + (sc.total.answered ? ` (${sc.total.answered}/${sc.asked})` : "");
      b.classList.toggle("selected", shown === r);
      b.setAttribute("aria-pressed", String(shown === r));
    });

    (panel.querySelector("#chasq-note") as HTMLElement).textContent =
      d.condition === null
        ? "Izberite stanje; vprašanja se prikažejo po izbiri." +
          (suggested ? " Črtkano je stanje, ki je zabeleženo drugje v pregledu (Anamneza, 3D ali Huddart–Bodenham)." : "")
        : shown === null
          ? "Izberite obrazec (mladostnik ali starš); vprašanja se prikažejo po izbiri."
          : chasqItem15Note(shown, d.condition);

    (panel.querySelector("#chasq-result") as HTMLElement).innerHTML = chasqAnswered(d)
      .map((r) => `<div class="q-result-who">${this.title(r)}</div>` + chasqScoreLines(d, r).map((l) => `<div><strong>${l.label}:</strong> ${l.text}</div>`).join(""))
      .join("");
    (panel.querySelector("#chasq-score") as HTMLElement).textContent = chasqSummary(d);
  }
}
