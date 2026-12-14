import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  RISK_HIGH_LESIONS, RISK_LEVEL_LABELS, SUGAR_FREQUENT_ABOVE,
  normalizeCariesRisk, riskLevelText, riskMissingText, suggestCariesRisk,
} from "../model/caries-risk";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";

const { numGroup, textGroup, chipRow } = boundHtml("cr");

const HTML = `
  <h2>Tveganje za karies</h2>
  <p class="icdas-help-text">
    Program predlaga oceno iz treh podatkov: števila novih lezij v zadnjem letu, zob s kariesom na karti KEP
    (in koreninskega kariesa z defektom) ter sladkih vnosov med obroki z zavihka Stomatološka anamneza.
    Predlog: visoko pri ${RISK_HIGH_LESIONS} ali več lezijah ali pri lezijah ob pogostih sladkih vnosih (več kot ${SUGAR_FREQUENT_ABOVE} na dan);
    srednje pri eni ali dveh lezijah ali le pri pogostih sladkih vnosih; nizko brez obojega. Oceno izbere izvajalec.
  </p>
  ${numGroup("newLesions", "Nove kariozne lezije v zadnjem letu (število)", 'min="0" max="99" step="1"')}
  <div class="staging-suggestion" id="cr-suggestion"></div>
  ${chipRow("pick", "level", "Ocena izvajalca", RISK_LEVEL_LABELS, "pr-grid3")}
  <div class="form-hint" id="cr-final-note"></div>
  ${textGroup("note", "Utemeljitev ali opomba", 2)}
`;

/**
 * Caries risk (plan P12), a part of the ICDAS tab below root caries. The ICDAS
 * controller hosts it and calls refresh() after every change that feeds the
 * suggestion (ICDAS codes, the KEP chart, root caries). Fields are bound by
 * attribute to CariesRiskData (bound-form.ts, prefix "cr").
 */
export class CariesRiskPart implements TabController {
  private panel: HTMLElement | null = null;

  constructor(private session: SessionState) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = HTML;
    wireBoundForm(panel, {
      prefix: "cr",
      ready: () => this.session.hasSession(),
      record: () => this.session.getCariesRisk(),
      changed: () => {
        const d = this.session.getCariesRisk();
        Object.assign(d, normalizeCariesRisk(d));
        this.session.touch();
        this.refresh();
      },
    });
  }

  onActivate(): void {
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }

  refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const d = this.session.getCariesRisk();
    paintBoundForm(panel, "cr", d, {});
    const g = suggestCariesRisk(this.session.getSession());
    panel.querySelectorAll<HTMLButtonElement>('[data-cr-pick="level"]').forEach((b) => {
      b.classList.toggle("suggested", d.level === null && g.level === b.dataset.val);
      b.setAttribute("aria-pressed", String(d.level === b.dataset.val));
    });
    const li = (xs: string[]) => xs.map((x) => `<li>${x}</li>`).join("");
    const missing = riskMissingText(g.missing);
    (panel.querySelector("#cr-suggestion") as HTMLElement).innerHTML = `
      <div class="staging-suggested"><strong>Predlog:</strong> ${g.level ? `${riskLevelText(g.level)} tveganje` : "ni predloga"}</div>
      <div class="staging-why">${g.rule}${g.facts.length ? `<ul>${li(g.facts)}</ul>` : ""}</div>
      ${missing ? `<div class="staging-why staging-notes">${missing}</div>` : ""}`;
    const differs = d.level !== null && g.level !== null && d.level !== g.level;
    (panel.querySelector("#cr-final-note") as HTMLElement).textContent = d.level === null
      ? "Ocena še ni izbrana."
      : `Ocena izvajalca: ${riskLevelText(d.level)} tveganje${differs ? " (razlikuje se od predloga)" : ""}.`;
  }
}
