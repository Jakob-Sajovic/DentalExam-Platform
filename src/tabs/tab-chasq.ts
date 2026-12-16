import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  CHASQ_CONDITION_LABELS, CHASQ_RESPONDENTS, CHASQ_RESPONDENT_LABELS, CHASQ_SCALE, CHASQ_SOURCE, CHASQ_TITLE, ChasqRespondent,
  chasqAnswered, chasqConditionFromAnamnesis, chasqForm, chasqItem15Note, chasqScoreLines, chasqScores, chasqSummary, effectiveChasq,
  hasChasqEntry, makeDefaultChasq, normalizeChasq, suggestChasqCondition,
} from "../model/chasq";
import { congenitalOf } from "../model/congenital";
import { parentTitle } from "../model/parents";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";
import { ParentHeader, isParentKey } from "./parent-header";
import { armedReset, markPressed, scaleItemHtml } from "./scale-items";

const PREFIX = "chasq";
const RESET_LABEL = "Ponastavi CHASQ";
const BOTH_NOTE = "Na Anamnezi sta zabeleženi shiza in kraniosinostoza. Izberite, na katero se nanaša vprašalnik.";
const { chipRow } = boundHtml(PREFIX);

/**
 * CHASQ-SI (plan P13), a folded part of the Vprašalniki tab. The condition
 * comes from Anamneza (the examiner chooses it here only while Anamneza leaves
 * it open); the examiner chooses which form is on screen (the adolescent's or
 * one of two parents'). The two decide which of the team's templates is shown and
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
          <p class="form-hint">Stanje se prebere z zavihka Anamneza; izvajalec izbere obrazec. Na vprašanja nato odgovarja mladostnik ali starš; vsak ima svoj obrazec in izpolnijo jih lahko vsi.</p>
          <div id="chasq-condition">${chipRow("pick", "condition", "Shiza ali kraniosinostoza", CHASQ_CONDITION_LABELS, "pr-grid3")}</div>
          <p class="s3-list-value" id="chasq-given"></p>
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
        // The form answered is the one Anamneza asks for, so its condition is stored with the answers
        d.condition = chasqConditionFromAnamnesis(this.session.getSession()) ?? d.condition;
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
    const d = effectiveChasq(this.session.getSession());
    const given = chasqConditionFromAnamnesis(this.session.getSession());
    // Another examination: show the first form that has answers, else the adolescent's
    if (this.forSession !== this.session.getSession()) {
      this.forSession = this.session.getSession();
      this.shown = chasqAnswered(d)[0] ?? "adolescent";
    }
    // Open once it holds anything (never closes a part the examiner opened)
    if (given === "none" ? chasqAnswered(d).length : hasChasqEntry(d)) (this.panel.querySelector("#chasq-section") as HTMLDetailsElement).open = true;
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
    const s = this.session.getSession();
    const d = effectiveChasq(s);
    const given = chasqConditionFromAnamnesis(s);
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
    // Answered on Anamneza: shown, not asked
    (panel.querySelector("#chasq-condition") as HTMLElement).style.display = given ? "none" : "";
    const givenEl = panel.querySelector("#chasq-given") as HTMLElement;
    givenEl.style.display = given ? "" : "none";
    givenEl.innerHTML = given ? `Stanje: <strong>${given === "none" ? "brez shize ali kraniosinostoze" : CHASQ_CONDITION_LABELS[given].toLowerCase()}</strong> <span class="form-hint">(zavihek Anamneza)</span>` : "";
    const both = !!congenitalOf(s).cleft && !!congenitalOf(s).craniosynostosis;
    const suggested = d.condition === null ? suggestChasqCondition(s) : null;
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
        ? both
          ? BOTH_NOTE
          : "Izberite stanje ali ga vpišite na zavihku Anamneza; vprašanja se prikažejo po izbiri." +
            (suggested ? " Črtkano je stanje, ki je zabeleženo drugje v pregledu (3D ali Huddart–Bodenham)." : "")
        : shown === null
          ? "Izberite obrazec (mladostnik ali starš); vprašanja se prikažejo po izbiri."
          : [both ? BOTH_NOTE : "", chasqItem15Note(shown, d.condition)].filter(Boolean).join(" ");

    (panel.querySelector("#chasq-result") as HTMLElement).innerHTML = chasqAnswered(d)
      .map((r) => `<div class="q-result-who">${this.title(r)}</div>` + chasqScoreLines(d, r).map((l) => `<div><strong>${l.label}:</strong> ${l.text}</div>`).join(""))
      .join("");
    (panel.querySelector("#chasq-score") as HTMLElement).textContent = chasqSummary(d);
  }
}
