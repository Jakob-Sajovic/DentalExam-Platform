import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { congenitalOf } from "../model/congenital";
import { sessionDentition } from "../model/dentition";
import { quadrantLabels } from "./quadrant-cross";
import { ANGLE_LABELS, biteHintsFrom3D, biteHintsText } from "../model/findings";
import {
  CLASS2_DIVISION_LABELS, CLEFT_SIDE_LABELS, CROSSBITE_ROWS, DENTAL_AGE_METHOD_LABELS, GUIDANCE_LABELS, HB_INCISOR_SCORES, HB_SCORES,
  HB_SCORE_LABELS, HB_VERSION_LABELS, HbScore, JAWS, JAW_LABELS, LOWER_ARCH_LABELS, OPEN_BITE_ROWS, OVERBITE_CAT_LABELS, OVERJET_CAT_LABELS,
  OcclusionData, QUADRANT_LABELS, SAGITTAL_CODES, SAGITTAL_LABELS, SAGITTAL_ROWS, SEGMENTS, SEGMENT_SHORT, SEVERITY_LABELS, SIDE_CLASS_LABELS,
  SIDE_LABELS, SPACE_SPOT_LABELS, TERMINAL_PLANE_LABELS, TOOTH_EXCHANGE_LABELS, TRANSVERSE_CODES, TRANSVERSE_ROWS, TRIAGE_LABELS,
  UPPER_ARCH_LABELS, crossbitePairs, dentalAgeGap, hasClassII, hbCleft, hbResult, hbUnits, isIncisorPos, legacyAngleToSides, legacyOverbiteMm,
  midlineDiscrepancyFromShifts, normalizeOcclusion, overbiteCatEffective, overjetCatEffective, positionExists, positionLabel,
  positionPresent, terminalPlaneApplies, transverseCount, worseMolarClass,
} from "../model/occlusion";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";

/**
 * Okluzija (plan P5). Fields are bound by attribute to a path in
 * OcclusionData (bound-form.ts, prefix "oc"); the per-tooth grids, the
 * Huddart–Bodenham grid, the copy of the old single Angle class / bite and
 * the functional diagnosis (a FindingsData field) are this controller's own.
 *
 * Grids: tapping a cell of the crossbite grid toggles it; in the other grids
 * a tap selects the cell and the panel under the grid sets its value. A value
 * moves on to the next cell (not the open-bite mm, which are typed).
 */

type GridId = "cb" | "sag" | "tr" | "ob" | "hb";

const { textIn, textGroup, chipRow, show } = boundHtml("oc");

const dec = (v: number) => String(v).replace(".", ",").replace(/^-/, "−");
const hbText = (v: number) => (v > 0 ? `+${v}` : dec(v));

/** A labelled number field with its own hint and an optional ± button (iPad keyboards have no minus). */
const numField = (path: string, label: string, attrs: string, flip = false) =>
  `<div class="form-group"><label class="form-label" for="oc-n-${path}">${label}</label>
    <div class="oc-num-row"><input type="number" id="oc-n-${path}" class="form-input" data-oc="${path}" ${attrs} inputmode="decimal" />${
      flip ? `<button type="button" class="fdi-option-btn oc-flip" data-oc-flip="${path}" aria-label="${label}: zamenjaj predznak">±</button>` : ""}</div></div>`;

/** Side pick + mm for a midline. */
const shiftRow = (path: string, label: string) => `<div class="oc-shift-row"><span class="form-label">${label}</span>
  <div class="oc-shift-ctl">
    <button type="button" class="fdi-option-btn" data-oc-pick="${path}.side" data-val="right">V desno</button>
    <button type="button" class="fdi-option-btn" data-oc-pick="${path}.side" data-val="left">V levo</button>
    <input type="number" class="form-input" data-oc="${path}.mm" min="0" max="15" step="0.5" inputmode="decimal" aria-label="${label} (mm)" placeholder="mm" />
  </div></div>`;

const sub = (id: string, text: string) => `<h4 class="anam-subheading" id="${id}">${text}</h4>`;

const HTML = `
  <div class="tab-content-inner">
    <h2>Okluzija</h2>

    <section data-comp="occSagittal">
    <h3 class="anam-heading find-first-heading">Sagitalni odnosi</h3>
    <div id="oc-legacy-angle" class="oc-legacy"></div>
    ${chipRow("pick", "molar.right", "Molarji desno", SIDE_CLASS_LABELS, "oc-five")}
    ${chipRow("pick", "molar.left", "Molarji levo", SIDE_CLASS_LABELS, "oc-five")}
    <div id="oc-worse" class="perio-wound-note"></div>
    ${chipRow("pick", "canine.right", "Podočniki desno", SIDE_CLASS_LABELS, "oc-five")}
    ${chipRow("pick", "canine.left", "Podočniki levo", SIDE_CLASS_LABELS, "oc-five")}
    ${show("division", chipRow("pick", "class2Division", "Razred II", CLASS2_DIVISION_LABELS), "")}
    ${show("terminalRight", chipRow("pick", "terminalPlane.right", "Končna ravnina mlečnih molarjev desno", TERMINAL_PLANE_LABELS), "")}
    ${show("terminalLeft", chipRow("pick", "terminalPlane.left", "Končna ravnina mlečnih molarjev levo", TERMINAL_PLANE_LABELS), "")}

    </section>

    <section data-comp="occOverjet">
    <h3 class="anam-heading">Sagitalna stopnica in incizalni previs</h3>
    <div class="demo-grid">
      ${numField("overjetMm", "Sagitalna stopnica (mm)", 'min="-15" max="20" step="0.5"', true)}
      ${numField("overbiteMm", "Incizalni previs (mm)", 'min="-15" max="15" step="0.5"', true)}
    </div>
    <p class="form-hint">Obratna stopnica in odprt griz sta negativna: vpišite mm in tapnite ±. Kategorija sledi mm; brez mm jo izberite sami.</p>
    ${chipRow("pick", "overjetCat", "Sagitalna stopnica", OVERJET_CAT_LABELS)}
    ${chipRow("pick", "overbiteCat", "Incizalni previs", OVERBITE_CAT_LABELS)}
    <div id="oc-legacy-bite" class="oc-legacy"></div>
    <div id="oc-3d" class="perio-wound-note"></div>

    </section>

    <section data-comp="occMidline">
    <h3 class="anam-heading">Središčnica in vodenje</h3>
    <p class="form-hint">Zamik zobne središčnice glede na sredino obraza, preiskovančeva stran.</p>
    ${shiftRow("midlineUpper", "Zgornja središčnica")}
    ${shiftRow("midlineLower", "Spodnja središčnica")}
    <div class="demo-grid">${numField("midlineDiscrepancyMm", "Neskladje središčnic (mm)", 'min="0" max="20" step="0.5"')}</div>
    <div id="oc-mid-hint" class="perio-wound-note"></div>
    ${chipRow("pick", "guidance.right", "Vodenje desno", GUIDANCE_LABELS, "oc-three")}
    ${chipRow("pick", "guidance.left", "Vodenje levo", GUIDANCE_LABELS, "oc-three")}
    </section>

    <section data-comp="occCrowding">
    <h3 class="anam-heading">Prostor in menjava zob</h3>
    <p class="form-hint">IKS = interkanini (sprednji) segment, TKS = transkanini (stranski) segment.</p>
    ${JAWS.flatMap((j) => SEGMENTS.map((g) => chipRow("pick", `crowding.${j}.${g}`, `Tesnoba ${JAW_LABELS[j]}, ${SEGMENT_SHORT[g]}`, SEVERITY_LABELS, "oc-three"))).join("")}
    ${chipRow("tog", "spacing", "Vrzeli", SPACE_SPOT_LABELS)}
    ${chipRow("tog", "collapsedSupport", "Kolabirana podporna cona (kvadrant)", QUADRANT_LABELS)}
    ${show("exchange", chipRow("pick", "toothExchange", "Potek menjave zob", TOOTH_EXCHANGE_LABELS), "")}
    </section>

    <section data-comp="archForm">
    <h3 class="anam-heading">Oblika zobnih lokov</h3>
    ${chipRow("pick", "archUpper", "Zgornji lok", UPPER_ARCH_LABELS)}
    ${chipRow("pick", "archLower", "Spodnji lok", LOWER_ARCH_LABELS)}
    </section>

    <section data-comp="occlusionTeeth">
    <h3 class="anam-heading">Odnosi po zobeh</h3>
    <p class="icdas-help-text">Sivi zobje manjkajo. Pri križnem grizu tapnite zob; pri drugih mrežah tapnite zob in pod mrežo izberite vrednost (izbira skoči na naslednji zob).</p>
    ${sub("oc-h-cb", "Križni griz v IKS")}
    <div id="oc-grid-cb" class="q-host"></div>
    ${sub("oc-h-sag", "Sagitalno: D distalno, S nevtralno, M mezialno")}
    <div id="oc-grid-sag" class="q-host"></div><div id="oc-det-sag"></div>
    ${sub("oc-h-tr", "Transverzalno: S, K, BN, ON")}
    <p class="form-hint">Kratice kot na obrazcu OB 4924 (verjetno S skladno, K križni griz, BN bukalna in ON oralna neokluzija; pomen potrdi ortodont).</p>
    <div id="oc-grid-tr" class="q-host"></div><div id="oc-det-tr"></div>
    ${sub("oc-h-ob", "Vertikalno: odprt griz (mm)")}
    <div id="oc-grid-ob" class="q-host"></div><div id="oc-det-ob"></div>
    <div id="oc-teeth-sum" class="perio-summary-box"></div>
    </section>

    <section data-comp="hb">
    <details class="anam-details" id="oc-hb">
      <summary>Huddart–Bodenham (HB) <span class="form-hint" id="oc-hb-sumhint"></span></summary>
      ${chipRow("pick", "hbVersion", "Različica", HB_VERSION_LABELS)}
      <div id="oc-hb-side">${chipRow("pick", "hbCleftSide", "Stran razcepa", CLEFT_SIDE_LABELS)}</div>
      <div id="oc-hb-3d" class="perio-wound-note"></div>
      <p class="form-hint">Vsak zgornji zob (ali greben, kjer zob manjka) proti spodnjemu v maksimalni interkuspidaciji: +1 bukalni križni griz, 0 normalno, −1 grbica na grbico, −2 križni griz, −3 popoln križni griz. Sekalci −3 do 0.</p>
      <div id="oc-grid-hb" class="q-host"></div><div id="oc-det-hb"></div>
      <div id="oc-hb-result" class="perio-summary-box"></div>
    </details>
    </section>

    <section data-comp="dentalAge">
    <h3 class="anam-heading">Zobna starost</h3>
    <div class="demo-grid">${numField("dentalAgeYears", "Zobna starost (leta)", 'min="0" max="25" step="0.1"')}</div>
    ${chipRow("pick", "dentalAgeMethod", "Metoda", DENTAL_AGE_METHOD_LABELS)}
    <div id="oc-age" class="perio-wound-note"></div>
    </section>

    <section data-comp="orthoDiagnosis">
    <h3 class="anam-heading">Diagnoza in nadaljnja obravnava</h3>
    ${textGroup("panoramicNotes", "Ortopan: druge nepravilnosti", 2)}
    ${textGroup("summaryDiagnosis", "Povzetek diagnoze", 2)}
    <div class="form-group"><label class="form-label" for="oc-functional">Funkcijska diagnoza</label>
      <textarea id="oc-functional" class="form-input" rows="2"></textarea></div>
    ${chipRow("pick", "triage", "Nadaljnja obravnava", TRIAGE_LABELS)}
    ${show("ef", `<div class="form-group"><label class="form-label">EF = <span class="form-hint">(kot na obrazcu OB 4924)</span>${textIn("triageEf", "", "EF")}</label></div>`)}
    </section>

    <p class="tab-help-footer">
      Angleov razred se vpiše za vsako stran; bolnikova vrednost je slabša stran. Polovični razred (½) pomeni odmik za pol grbice.
      Kategorija sagitalne stopnice: obratna pod 0 mm, od roba do roba 0 mm, normalna do 3,5 mm, povečana od 3,5 mm. Incizalni previs:
      odprt griz pod 0 mm, zmanjšan pod 1 mm, normalen do 4,5 mm, povečan od 4,5 mm. Neskladje središčnic se izračuna iz obeh zamikov,
      če ga ne vpišete. Mreže po zobeh sledijo obrazcu prvega ortodontskega pregleda (OB 4924). Huddart–Bodenham je namenjen predvsem
      razcepom; odpre se sam, ko je razcep vpisan tukaj ali na zavihku 3D. Ponoven dotik izbranega odgovora odgovor izbriše.
    </p>
  </div>
`;

export class OcclusionTabController implements TabController {
  private panel: HTMLElement | null = null;
  private selected: Partial<Record<GridId, number | null>> = {};
  private hbSessionId: string | null = null;

  constructor(private session: SessionState) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = HTML;
    wireBoundForm(panel, {
      prefix: "oc",
      ready: () => this.session.hasSession(),
      record: () => this.session.getOcclusion(),
      changed: () => this.apply(),
      otherClick: (b) => this.otherClick(b),
      otherField: (el) => {
        if (el.id === "oc-functional") {
          this.session.getFindings().functionalDiagnosis = el.value;
          this.session.touch();
          return true;
        }
        if (el.id === "oc-ob-mm") {
          const pos = this.selected.ob;
          if (pos === null || pos === undefined) return true;
          const n = parseFloat(el.value.replace(",", "."));
          const d = this.session.getOcclusion();
          if (Number.isFinite(n) && n > 0) d.openBite[String(pos)] = n;
          else delete d.openBite[String(pos)];
          this.apply();
          return true;
        }
        return false;
      },
    });
  }

  /** Buttons without a bound path: copies, sign, grid cells and their values. */
  private otherClick(b: HTMLButtonElement): boolean {
    const d = this.session.getOcclusion();
    const f = this.session.getFindings();
    if (b.dataset.ocLegacy === "angle") {
      const m = legacyAngleToSides(f.angleClass);
      if (!m) return false;
      d.molar.right = d.molar.left = m.cls;
      d.class2Division = m.division;
      return true;
    }
    if (b.dataset.ocLegacy === "bite") {
      const v = legacyOverbiteMm(f.openBiteMm, f.deepBiteMm);
      if (v === null) return false;
      d.overbiteMm = v;
      return true;
    }
    const flip = b.dataset.ocFlip as "overjetMm" | "overbiteMm" | undefined;
    if (flip) {
      if (d[flip] === null || d[flip] === 0) return false;
      d[flip] = -(d[flip] as number);
      return true;
    }
    const grid = b.dataset.ocCell as GridId | undefined;
    if (grid) {
      const pos = Number(b.dataset.pos);
      if (grid === "cb") {
        if (d.crossbite[String(pos)]) delete d.crossbite[String(pos)];
        else d.crossbite[String(pos)] = true;
        return true;
      }
      this.selected[grid] = this.selected[grid] === pos ? null : pos;
      this.refresh();
      return false;
    }
    const setGrid = b.dataset.ocSet as GridId | undefined;
    if (setGrid) {
      const pos = this.selected[setGrid];
      if (pos === null || pos === undefined) return false;
      const key = String(pos);
      const map = this.gridMap(d, setGrid);
      // A quick mm value replaces what is being typed: let the field show it
      if (setGrid === "ob") (this.panel?.querySelector("#oc-ob-mm") as HTMLInputElement | null)?.blur();
      if (b.dataset.val === "") delete map[key];
      else {
        const val: unknown = setGrid === "hb" || setGrid === "ob" ? Number(b.dataset.val) : b.dataset.val;
        if (map[key] === val && setGrid !== "ob") delete map[key];
        else {
          map[key] = val;
          if (setGrid !== "ob") this.selected[setGrid] = this.nextCell(setGrid, pos);
        }
      }
      return true;
    }
    return false;
  }

  private gridMap(d: OcclusionData, g: GridId): Record<string, unknown> {
    return { cb: d.crossbite, sag: d.sagittal, tr: d.transverse, ob: d.openBite, hb: d.hbScores }[g] as Record<string, unknown>;
  }

  /** The grid's rows for this session (HB by dentition and version). */
  private gridRows(g: GridId): number[][] {
    if (g === "hb") return [hbUnits(sessionDentition(this.session.getSession()), this.session.getOcclusion().hbVersion)];
    return { cb: CROSSBITE_ROWS, sag: SAGITTAL_ROWS, tr: TRANSVERSE_ROWS, ob: OPEN_BITE_ROWS }[g];
  }

  /** The next cell to fill after `pos`, or null at the end. HB scores missing places too (the ridge). */
  private nextCell(g: GridId, pos: number): number | null {
    const s = this.session.getSession();
    const d = sessionDentition(s);
    const order = this.gridRows(g).flat().filter((p) => positionExists(d, p) && (g === "hb" || positionPresent(s, p)));
    const i = order.indexOf(pos);
    return i >= 0 && i + 1 < order.length ? order[i + 1] : null;
  }

  /** Keep only what the answers ask, mark the session changed, redraw. */
  private apply(): void {
    const d = this.session.getOcclusion();
    Object.assign(d, normalizeOcclusion(d));
    this.session.touch();
    this.refresh();
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const d = this.session.getOcclusion();
    const f = this.session.getFindings();
    const dent = sessionDentition(s);
    paintBoundForm(panel, "oc", d, {
      division: hasClassII(d),
      terminalRight: terminalPlaneApplies(s, "right") || d.terminalPlane.right !== null,
      terminalLeft: terminalPlaneApplies(s, "left") || d.terminalPlane.left !== null,
      exchange: dent === "mixed" || dent === "primary" || d.toothExchange !== null,
      ef: d.triage === "mild",
    });
    const set = (id: string, html: string) => {
      const el = panel.querySelector(`#${id}`) as HTMLElement | null;
      if (el) el.innerHTML = html;
    };

    // Categories follow the mm when measured
    const lockCat = (path: string, mmV: number | null, eff: string | null) =>
      panel.querySelectorAll<HTMLButtonElement>(`[data-oc-pick="${path}"]`).forEach((b) => {
        b.disabled = mmV !== null;
        if (mmV !== null) b.classList.toggle("selected", b.dataset.val === eff);
      });
    lockCat("overjetCat", d.overjetMm, overjetCatEffective(d));
    lockCat("overbiteCat", d.overbiteMm, overbiteCatEffective(d));

    // The single Angle class and bite of slice 10
    const m = legacyAngleToSides(f.angleClass);
    set("oc-legacy-angle", f.angleClass
      ? `<span class="form-hint">Prejšnji vnos (en razred za obe strani): <strong>${ANGLE_LABELS[f.angleClass]}</strong>.</span>${
        m && !d.molar.right && !d.molar.left ? ` <button type="button" class="fdi-option-btn" data-oc-legacy="angle">Prenesi na obe strani</button>` : ""}`
      : "");
    const ob = legacyOverbiteMm(f.openBiteMm, f.deepBiteMm);
    const oldBite = [f.openBiteMm !== null ? `odprti griz ${dec(f.openBiteMm)} mm` : "", f.deepBiteMm !== null ? `globoki griz ${dec(f.deepBiteMm)} mm` : ""].filter(Boolean).join(", ");
    set("oc-legacy-bite", oldBite
      ? `<span class="form-hint">Prejšnji vnos: ${oldBite}.</span>${ob !== null && d.overbiteMm === null ? ` <button type="button" class="fdi-option-btn" data-oc-legacy="bite">Prenesi v incizalni previs (${dec(ob)} mm)</button>` : ""}`
      : "");

    const worse = worseMolarClass(d);
    set("oc-worse", d.molar.right && d.molar.left && d.molar.right !== d.molar.left
      ? worse ? `Bolnikova vrednost (slabša stran): <strong>${SIDE_CLASS_LABELS[worse]}</strong>` : "Strani se razlikujeta v nasprotni smeri; slabše strani ni mogoče določiti."
      : "");

    const h = biteHintsFrom3D(s);
    set("oc-3d", h ? `Iz 3D posnetka (za primerjavo, ne prepiše vnosa): ${biteHintsText(h, dec)}.` : "");

    const fromShifts = midlineDiscrepancyFromShifts(d);
    set("oc-mid-hint", fromShifts === null ? "" : d.midlineDiscrepancyMm === null
      ? `Iz zamikov: neskladje ${dec(fromShifts)} mm.`
      : d.midlineDiscrepancyMm !== fromShifts ? `Iz zamikov bi bilo ${dec(fromShifts)} mm.` : "");

    // Grids
    this.paintGrid("cb", (p) => (d.crossbite[String(p)] ? "K" : ""), ["Zgornja čeljust", "Spodnja čeljust"]);
    this.paintGrid("sag", (p) => d.sagittal[String(p)] ?? "", ["Zgornji zobje proti spodnjim"]);
    this.paintGrid("tr", (p) => d.transverse[String(p)] ?? "", ["Zgornji zobje proti spodnjim"]);
    this.paintGrid("ob", (p) => (d.openBite[String(p)] !== undefined ? dec(d.openBite[String(p)]) : ""), ["Zgornja čeljust", "Spodnja čeljust"]);
    this.paintGrid("hb", (p) => (d.hbScores[String(p)] !== undefined ? hbText(d.hbScores[String(p)]) : ""), ["Zgornji zobje proti spodnjim"]);
    this.paintDetail("sag", SAGITTAL_CODES.map((c) => [c, c, SAGITTAL_LABELS[c]]), d.sagittal);
    this.paintDetail("tr", TRANSVERSE_CODES.map((c) => [c, c, c]), d.transverse);
    this.paintDetail("ob", [], d.openBite);
    this.paintDetail("hb", [], d.hbScores);

    const lines: string[] = [];
    const pairs = crossbitePairs(d);
    if (pairs.length) lines.push(`<div><strong>Križni griz v IKS:</strong> ${pairs.length} ${pairs.length === 1 ? "par" : pairs.length === 2 ? "para" : pairs.length <= 4 ? "pari" : "parov"} (${pairs.join(", ")})</div>`);
    const gridLine = (label: string, rows: number[][], map: Record<string, string | number>) => {
      const items = rows.flat().filter((p) => map[String(p)] !== undefined).map((p) => {
        const v = map[String(p)];
        return `${positionLabel(s, p)} ${typeof v === "number" ? `${dec(v)} mm` : v}`;
      });
      if (items.length) lines.push(`<div><strong>${label}:</strong> ${items.join(", ")}</div>`);
    };
    gridLine("Sagitalno", SAGITTAL_ROWS, d.sagittal);
    if (Object.keys(d.transverse).length) lines.push(`<div><strong>Transverzalno:</strong> ${TRANSVERSE_CODES.map((c) => `${c} ${transverseCount(d, c)}`).join(" · ")}</div>`);
    gridLine("Odprt griz", OPEN_BITE_ROWS, d.openBite);
    set("oc-teeth-sum", lines.join(""));

    // Huddart–Bodenham
    this.paintHb();

    // Dental age
    const g = dentalAgeGap(s, d);
    set("oc-age", d.dentalAgeYears === null ? "" : g
      ? `Kronološka starost ${dec(Math.round(g.age * 10) / 10)} let; zobna starost je ${g.gap === 0 ? "enaka kronološki" : `${dec(Math.abs(g.gap))} leta ${g.gap > 0 ? "večja" : "manjša"}`}.`
      : "Kronološka starost ni znana (rojstni datum ali starost na zavihku Preiskovanec).");

    const fn = panel.querySelector("#oc-functional") as HTMLTextAreaElement;
    if (document.activeElement !== fn) fn.value = f.functionalDiagnosis;
  }

  /** One grid: halves by quadrant, with the quadrant cross; absent places grey. */
  private paintGrid(g: GridId, valueOf: (pos: number) => string, captions: string[]): void {
    const host = this.panel?.querySelector(`#oc-grid-${g}`) as HTMLElement | null;
    if (!host) return;
    const s = this.session.getSession();
    const dent = sessionDentition(s);
    const rows = this.gridRows(g).map((r) => r.filter((p) => positionExists(dent, p)));
    if (!rows.some((r) => r.length)) {
      host.innerHTML = `<p class="form-hint">Ni zob za to mrežo.</p>`;
      return;
    }
    const [q1, q2, q3, q4] = quadrantLabels(dent);
    const qOf = (p: number) => ({ 1: q1, 2: q2, 3: q3, 4: q4 } as Record<number, string>)[Math.floor(p / 10)];
    const perHalf = Math.max(...rows.map((r) => r.length)) / 2;
    const cell = (p: number) => {
      const v = valueOf(p);
      const present = positionPresent(s, p);
      const disabled = g !== "hb" && !present && !v;
      const sel = this.selected[g] === p;
      const title = !present ? (g === "hb" ? "manjka — ocenite greben" : "manjka") : "";
      return `<button type="button" class="find-tooth oc-cell${present ? "" : " find-missing"}${v ? " find-has" : ""}${sel ? " selected" : ""}" data-oc-cell="${g}" data-pos="${p}"${
        disabled ? " disabled" : ""}${title ? ` title="${title}"` : ""}><span class="find-num">${positionLabel(s, p)}</span><span class="find-marks">${v}</span></button>`;
    };
    const half = (ps: number[]) => `<div class="find-half oc-half" data-q="${ps.length ? qOf(ps[0]) : ""}" style="--oc-n:${ps.length}">${ps.map(cell).join("")}</div>`;
    const rowHtml = rows.map((r, i) => {
      const right = r.filter((p) => [1, 4].includes(Math.floor(p / 10)));
      const left = r.filter((p) => [2, 3].includes(Math.floor(p / 10)));
      return `<div class="find-jaw${i > 0 ? " q-jaw-break" : ""}"><div class="root-caries-jaw-label">${captions[i] ?? ""}</div><div class="find-row">${half(right)}${half(left)}</div></div>`;
    }).join("");
    const labels = rows.length > 1
      ? `<span class="q-lab q-lab-ul" aria-hidden="true">${q1}</span><span class="q-lab q-lab-ur" aria-hidden="true">${q2}</span><span class="q-lab q-lab-ll" aria-hidden="true">${q4}</span><span class="q-lab q-lab-lr" aria-hidden="true">${q3}</span>`
      : `<span class="q-lab q-lab-ul" aria-hidden="true">${q1}</span><span class="q-lab q-lab-ur" aria-hidden="true">${q2}</span>`;
    // Up to three cells a half stay side by side even on a phone; wider grids stack their halves when narrow
    host.innerHTML = `<div class="q-cross ${perHalf > 3 ? "q-halves" : "oc-small"} oc-grid">${rowHtml}${labels}</div>`;
  }

  /** The value panel under a grid for its selected cell; rebuilt only when the cell changes. */
  private paintDetail(g: GridId, choices: [string, string, string][], map: Record<string, unknown>): void {
    const host = this.panel?.querySelector(`#oc-det-${g}`) as HTMLElement | null;
    if (!host) return;
    const s = this.session.getSession();
    const pos = this.selected[g];
    if (pos === null || pos === undefined || !positionExists(sessionDentition(s), pos) || (g === "hb" && !this.gridRows("hb")[0].includes(pos))) {
      this.selected[g] = null;
      host.innerHTML = "";
      host.dataset.for = "";
      return;
    }
    const key = `${pos}:${positionLabel(s, pos)}`;
    if (host.dataset.for !== key) {
      host.dataset.for = key;
      const present = positionPresent(s, pos);
      const head = `<div class="find-detail-head">Zob ${positionLabel(s, pos)}${present ? "" : ` <span class="form-hint">(manjka${g === "hb" ? " — ocenite greben" : ""})</span>`}</div>`;
      let body: string;
      if (g === "ob") {
        body = `<div class="oc-ob-ctl"><input type="number" id="oc-ob-mm" class="form-input" min="0" max="15" step="0.5" inputmode="decimal" aria-label="Odprt griz pri zobu ${positionLabel(s, pos)} (mm)" placeholder="mm" />
          <button type="button" class="fdi-option-btn oc-ob-clear" data-oc-set="ob" data-val="">Počisti</button>
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="fdi-option-btn" data-oc-set="ob" data-val="${n}">${n} mm</button>`).join("")}</div>`;
      } else if (g === "hb") {
        const scores = isIncisorPos(pos) ? HB_INCISOR_SCORES : HB_SCORES;
        body = `<div class="find-flag-row oc-hb-row">${[...scores].reverse().map((v: HbScore) =>
          `<button type="button" class="fdi-option-btn" data-oc-set="hb" data-val="${v}" title="${HB_SCORE_LABELS[String(v)]}">${hbText(v)}</button>`).join("")}</div>`;
      } else {
        body = `<div class="find-flag-row oc-pick-row">${choices.map(([v, l, t]) => `<button type="button" class="fdi-option-btn" data-oc-set="${g}" data-val="${v}" title="${t}">${l}</button>`).join("")}</div>`;
      }
      host.innerHTML = `<div class="find-detail-panel">${head}${body}</div>`;
    }
    const cur = map[String(pos)];
    host.querySelectorAll<HTMLButtonElement>(`[data-oc-set="${g}"]`).forEach((b) =>
      b.classList.toggle("selected", b.dataset.val !== "" && cur !== undefined && String(cur) === b.dataset.val));
    const inp = host.querySelector("#oc-ob-mm") as HTMLInputElement | null;
    if (inp && document.activeElement !== inp) inp.value = cur === undefined ? "" : String(cur);
  }

  private paintHb(): void {
    const panel = this.panel!;
    const s = this.session.getSession();
    const d = this.session.getOcclusion();
    const r = hbResult(s, d);
    const det = panel.querySelector("#oc-hb") as HTMLDetailsElement;
    const cleft = hbCleft(s, d);
    const given = cleft.source === "anamnesis";
    // A new session opens the block when it has a cleft (Anamneza, here or on 3D) or HB data
    if (this.hbSessionId !== s.sessionId) {
      this.hbSessionId = s.sessionId;
      det.open = congenitalOf(s).cleft === true || !!r && (r.cleft !== null && r.cleft !== "none" || r.total.scored > 0 || d.hbVersion !== null);
    }
    const set = (id: string, html: string) => ((panel.querySelector(`#${id}`) as HTMLElement).innerHTML = html);
    // Answered on Anamneza: shown, not asked
    (panel.querySelector("#oc-hb-side") as HTMLElement).style.display = given ? "none" : "";
    set("oc-hb-3d", given
      ? `Stran razcepa: <strong>${cleft.side ? CLEFT_SIDE_LABELS[cleft.side].toLowerCase() : "razcep samo neba, brez strani"}</strong> (zavihek Anamneza).`
      : cleft.source === "scan" && r && cleft.side ? `Stran razcepa iz zavihka 3D: ${CLEFT_SIDE_LABELS[cleft.side].toLowerCase()} (velja, dokler je ne izberete tukaj).` : "");
    set("oc-hb-sumhint", r && r.total.scored ? `ocenjenih ${r.total.scored} od ${r.total.units}${r.total.value !== null ? `, skupaj ${hbText(r.total.value)}` : ""}` : "");
    if (!r || !r.total.scored) {
      set("oc-hb-result", "");
      return;
    }
    const line = (label: string, x: { value: number | null; scored: number; units: number; min: number; max: number } | null) =>
      x ? `<div><strong>${label}:</strong> ${x.value !== null ? hbText(x.value) : `ocenjenih ${x.scored} od ${x.units}`} <span class="form-hint">(razpon ${hbText(x.min)} do ${hbText(x.max)})</span></div>` : "";
    const cleftSide = r.cleft === "right" || r.cleft === "left" ? SIDE_LABELS[r.cleft] : "";
    set("oc-hb-result", [
      `<div class="form-hint">${HB_VERSION_LABELS[r.version]}${d.hbVersion === null ? " (privzeto)" : ""}</div>`,
      line("Skupaj", r.total), line("Spredaj (sekalci, podočniki)", r.anterior), line("Zadaj", r.posterior),
      line(`Zadaj, stran razcepa (${cleftSide})`, r.posteriorCleft), line("Zadaj, druga stran", r.posteriorNonCleft),
    ].join(""));
  }

  onActivate(): void {
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }
}
