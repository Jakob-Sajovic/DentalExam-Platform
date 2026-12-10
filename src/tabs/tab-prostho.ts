import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { CompositeTabController } from "./tab-composite";
import { FindingsTabController } from "./tab-findings";
import {
  DENTURE_TYPE_LABELS, JAWS, JAW_LABELS, Jaw, KENNEDY_MOD_BUTTONS, KENNEDY_VALUE_LABELS, KennedyValue,
  RATING_LABELS, RESORPTION_LABELS, RIDGE_FORM_LABELS, RIDGE_MUCOSA_LABELS,
  areasText, computeKennedy, dentureHint, effectiveKennedy, hasModifications, isDenture, kennedyApplies, kennedyLabel,
  normalizeProstho, ridgeRelevant,
} from "../model/prostho";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";

/**
 * Protetika (plan P9). The tab is a stack: this controller's "top" part
 * (Kennedy class per jaw), the per-tooth inadequate prosthetics chart of
 * FindingsTabController, then this controller's "bottom" part (dentures,
 * edentulous ridge, freeway space). Fields are bound by attribute to a path
 * in ProsthoData (bound-form.ts, prefix "pr").
 */
export type ProsthoPart = "top" | "bottom";

export function makeProsthoTab(session: SessionState): TabController {
  const bottom = new ProsthoTabController(session, "bottom");
  const top = new ProsthoTabController(session, "top", () => bottom.onActivate());
  return new CompositeTabController([top, new FindingsTabController(session, "prostho"), bottom]);
}

const { yn, textIn, numGroup, chipRow, show } = boundHtml("pr");

const MOD_LABELS = Object.fromEntries(KENNEDY_MOD_BUTTONS.map((n) => [String(n), String(n)]));

const kennedyJaw = (j: Jaw) => `
  <div class="pr-jaw">
    <div class="pr-k-line"><span class="pr-jaw-name">${JAW_LABELS[j]}:</span> <strong class="pr-k-value" id="pr-k-${j}"></strong></div>
    <div class="form-hint pr-k-info" id="pr-k-${j}-info"></div>
    ${chipRow("pick", `kennedyOverride.${j}.cls`, "Popravek", KENNEDY_VALUE_LABELS, "pr-grid3")}
    ${show(`mod_${j}`, chipRow("pick", `kennedyOverride.${j}.mod`, "Število modifikacij", MOD_LABELS, "pr-grid6", true), "")}
  </div>`;

const TOP = `
  <div class="tab-content-inner">
    <h2>Protetika</h2>
    <section data-comp="kennedy">
    <h3 class="anam-heading find-first-heading">Kennedyjev razred</h3>
    <p class="icdas-help-text">Razred se izračuna iz zobne karte (manjkajoči zobje na zavihkih ICDAS, Plak in krvavitev, Parodontalni status).
      Manjkajoči tretji molarji se ne upoštevajo, prisotni se; vsadki in mostovni členi štejejo kot zobje. Če se izračun ne ujema
      s kliničnim stanjem (npr. vrzel, zaprta z ortodontskim zdravljenjem), izberite popravek; ponovni dotik ga izbriše.</p>
    ${JAWS.map(kennedyJaw).join("")}
    </section>
  </div>
`;

const dentureJaw = (j: Jaw) => `
  <div class="pr-jaw">
    <div class="pr-jaw-name">${JAW_LABELS[j]}</div>
    ${chipRow("pick", `denture.${j}.type`, "Vrsta", DENTURE_TYPE_LABELS, "pr-grid2")}
    ${show(`other_${j}`, `<div class="form-group">${textIn(`denture.${j}.typeText`, "Katera proteza", `${JAW_LABELS[j]}: katera proteza`)}</div>`, "")}
    ${show(`denture_${j}`, `
      ${numGroup(`denture.${j}.ageYears`, "Starost proteze (leta)", 'min="0" max="80" step="1"')}
      ${chipRow("pick", `denture.${j}.retention`, "Retencija", RATING_LABELS, "pr-grid3")}
      ${chipRow("pick", `denture.${j}.hygiene`, "Higiena proteze", RATING_LABELS, "pr-grid3")}`, "")}
    <div class="anam-warn" id="pr-dhint-${j}"></div>
  </div>`;

const ridgeJaw = (j: Jaw) => `
  <div class="pr-jaw">
    <div class="pr-jaw-name">${JAW_LABELS[j]}</div>
    ${show(`ridge_${j}`, `
      ${chipRow("pick", `ridge.${j}.mucosa`, "Sluznica", RIDGE_MUCOSA_LABELS, "pr-grid2")}
      ${chipRow("pick", `ridge.${j}.form`, "Oblika", RIDGE_FORM_LABELS, "pr-grid3")}
      ${yn(`ridge.${j}.undercuts`, "Podvisi")}
      ${show(`uc_${j}`, textIn(`ridge.${j}.undercutsText`, "Kje (predel)", `${JAW_LABELS[j]}: kje so podvisi`))}
      ${chipRow("pick", `ridge.${j}.resorption`, "Resorpcija", RESORPTION_LABELS, "pr-grid3")}`, "")}
    <div class="form-hint" id="pr-rhint-${j}"></div>
  </div>`;

const BOTTOM = `
  <div class="tab-content-inner">
    <section data-comp="dentures">
    <h3 class="anam-heading">Obstoječe proteze</h3>
    ${JAWS.map(dentureJaw).join("")}
    </section>

    <section data-comp="ridge">
    <h3 class="anam-heading">Brezzobi greben</h3>
    ${JAWS.map(ridgeJaw).join("")}
    </section>

    <section data-comp="freeway">
    <h3 class="anam-heading">Interokluzalni prostor</h3>
    ${numGroup("freewayMm", "V mirovnem položaju spodnje čeljusti (mm)", 'min="0" max="20" step="0.5"', ' <span class="form-hint">običajno 2–4 mm</span>')}
    </section>

    <p class="tab-help-footer">
      Brezzobi greben se vpisuje za čeljust z vrzeljo (Kennedyjev razred) ali s protezo. Podajna sluznica se pod pritiskom vda,
      nepodajna ne. Interokluzalni prostor je razdalja med zobnima lokoma v mirovnem položaju spodnje čeljusti.
      Pri izbirah in vprašanjih da / ne ponoven dotik izbranega odgovora odgovor izbriše.
    </p>
  </div>
`;

export class ProsthoTabController implements TabController {
  private panel: HTMLElement | null = null;

  constructor(private session: SessionState, private part: ProsthoPart, private onChange: () => void = () => undefined) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = this.part === "top" ? TOP : BOTTOM;
    wireBoundForm(panel, {
      prefix: "pr",
      ready: () => this.session.hasSession(),
      record: () => this.session.getProstho(),
      changed: () => this.apply(),
      afterClick: (kind, path, value) => {
        // A new class starts from the computed modifications when it is the computed class, else 0
        const m = /^kennedyOverride\.(upper|lower)\.cls$/.exec(path);
        if (kind !== "pick" || !m) return;
        const jaw = m[1] as Jaw;
        const o = this.session.getProstho().kennedyOverride[jaw];
        const c = computeKennedy(this.session.getSession(), jaw);
        o.mod = hasModifications(value as KennedyValue) ? (c && c.cls === value ? c.mod : 0) : null;
      },
    });
  }

  /** Keep only what the answers ask, mark the session changed, redraw. */
  private apply(): void {
    const d = this.session.getProstho();
    Object.assign(d, normalizeProstho(d));
    this.session.touch();
    this.refresh();
    this.onChange();
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const d = this.session.getProstho();
    const showMap: Record<string, boolean> = {};
    for (const j of JAWS) {
      showMap[`mod_${j}`] = hasModifications(d.kennedyOverride[j].cls);
      showMap[`other_${j}`] = d.denture[j].type === "other";
      showMap[`denture_${j}`] = isDenture(d.denture[j].type);
      showMap[`ridge_${j}`] = ridgeRelevant(s, j);
      showMap[`uc_${j}`] = d.ridge[j].undercuts === true;
    }
    paintBoundForm(panel, "pr", d, showMap);
    for (const j of JAWS) {
      const e = effectiveKennedy(s, j);
      const value = panel.querySelector<HTMLElement>(`#pr-k-${j}`);
      const info = panel.querySelector<HTMLElement>(`#pr-k-${j}-info`);
      if (value && info) {
        value.textContent = e.kennedy ? kennedyLabel(e.kennedy) : "—";
        const gaps = e.computed && e.computed.areas.length && e.computed.cls !== "edentulous" ? `vrzeli ${areasText(e.computed.areas)}` : "";
        if (!kennedyApplies(s) && !e.computed) {
          info.textContent = e.source === "override"
            ? "Popravek izvajalca. Izračun le pri stalnem zobovju (zavihek Preiskovanec)."
            : "Kennedyjev razred se izračuna le pri stalnem zobovju (zavihek Preiskovanec); vpišete ga lahko kot popravek.";
        } else if (e.source === "override") {
          info.textContent = `Popravek izvajalca. Izračun iz zobne karte: ${e.computed ? kennedyLabel(e.computed) : "—"}${gaps ? ` (${gaps})` : ""}.`;
        } else {
          info.textContent = `Iz zobne karte${gaps ? `; ${gaps}` : ""}.`;
        }
      }
      const dh = panel.querySelector<HTMLElement>(`#pr-dhint-${j}`);
      if (dh) {
        const h = dentureHint(s, j);
        dh.textContent = h ? `⚠ ${h}` : "";
      }
      const rh = panel.querySelector<HTMLElement>(`#pr-rhint-${j}`);
      if (rh) rh.textContent = showMap[`ridge_${j}`] ? "" : "Čeljust nima vrzeli (Kennedyjev razred) in nima proteze.";
    }
  }

  onActivate(): void {
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }
}
