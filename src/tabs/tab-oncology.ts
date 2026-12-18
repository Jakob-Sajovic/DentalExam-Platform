import { TabController, TabManager } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  MUCOSITIS_GRADES, MUCOSITIS_LABELS, ONC_FIELDS, ONC_FIELD, ONC_PHASE_LABELS, ONC_SITE_LABELS, OncField, OncPhase,
  dosePerFraction, isIcd10, monthsSinceRtEnd, oncMulti, oncologyWarnings, setOncValue, siteFromIcd10, suggestPhase, tnmText, toggleOncMulti,
} from "../model/oncology";
import { mronjRiskFromAnamnesis, oncCareWarnings, radiationCariesHint } from "../model/oncology-care";
import { FdiToothNumber } from "../model/types";
import { chartJaws, sessionDentition, ChartJaw, Dentition } from "../model/dentition";
import { halfQuadrant, jawBreakClass, quadrantLabelsHtml } from "./quadrant-cross";
import {
  AFTER_ACTIONS, AFTER_LABELS, AFTER_SHORT, AfterAction, EXTRACT_REASONS, EXTRACT_REASON_LABELS, ExtractReason,
  daysToRtStart, getOncToothPlan, oncPlanWarnings, oncToothAllowed, setExtractPlan, setHighDose,
  summarizeOncPlan, toggleAfterAction, toggleJawHighDose,
} from "../model/oncology-plan";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dec = (v: number) => String(v).replace(".", ",");

function fieldHtml(f: OncField): string {
  const id = `onc-${f.key}`;
  const label = `${f.label}${f.unit ? ` (${f.unit})` : ""}${f.hint && f.kind !== "choice" ? ` <span class="form-hint">${f.hint}</span>` : ""}`;
  if (f.kind === "multi")
    return `<div class="staging-final-row onc-btn-row"><span class="anam-yn-label">${f.label}</span>
      ${f.options!.map((o) => `<button type="button" class="fdi-option-btn" data-onc-multi="${f.key}" data-val="${o.value}">${o.label}</button>`).join("")}</div>`;
  if (f.kind === "area")
    return `<div class="form-group"><label class="form-label" for="${id}">${label}</label>
      <textarea id="${id}" class="form-input" rows="4" data-onc-input="${f.key}"></textarea></div>`;
  if (f.kind === "choice" && f.buttons)
    return `<div class="staging-final-row onc-btn-row"><span class="anam-yn-label">${f.label}</span>
      ${f.options!.map((o) => `<button type="button" class="fdi-option-btn" data-onc="${f.key}" data-val="${o.value}">${o.label}</button>`).join("")}</div>`;
  if (f.kind === "choice")
    return `<div class="form-group"><label class="form-label" for="${id}">${label}</label>
      <select id="${id}" class="form-input" data-onc-input="${f.key}"><option value="">—</option>${f.options!.map((o) => `<option value="${o.value}">${o.label}</option>`).join("")}</select></div>`;
  const type = f.kind === "num" ? "number" : f.kind === "date" ? "date" : "text";
  const attrs = f.kind === "num" ? ` min="${f.min}" max="${f.max}" step="${f.step}" inputmode="decimal"` : f.kind === "text" ? ' autocomplete="off"' : "";
  return `<div class="form-group"><label class="form-label" for="${id}">${label}</label>
    <input type="${type}" id="${id}" class="form-input" data-onc-input="${f.key}"${attrs} /></div>`;
}

const section = (name: OncField["section"]) => ONC_FIELDS.filter((f) => f.section === name);
const isBtn = (f: OncField) => (f.kind === "choice" && !!f.buttons) || f.kind === "multi";
const grid = (fs: OncField[]) => {
  const btns = fs.filter(isBtn).map(fieldHtml).join("");
  const rest = fs.filter((f) => !isBtn(f) && f.kind !== "area").map(fieldHtml).join("");
  const areas = fs.filter((f) => f.kind === "area").map(fieldHtml).join("");
  return `${btns}${rest ? `<div class="demo-grid">${rest}</div>` : ""}${areas}`;
};

/** Show the Onkologija tab only while the patient is marked oncological on Anamneza. */
export function wireOncologyTab(tabs: TabManager, session: SessionState): void {
  const sync = () => tabs.setTabVisible("oncology", session.hasSession() && !!session.getSession().oncology?.flagged);
  session.onChange(sync);
  sync();
}

/**
 * Onkologija I (slice 10a): diagnosis, treatment with RT dosimetry,
 * referral, and the phase of this exam. Write-through.
 */
export class OncologyTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private selected: FdiToothNumber | null = null;
  private builtFor: Dentition | null = null;

  constructor(session: SessionState) {
    this.session = session;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    const diag = section("diagnosis");
    const tnm = diag.filter((f) => ["tnmPrefix", "t", "n", "m", "tnmEdition"].indexOf(f.key) >= 0);
    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>Onkološki bolnik — glava in vrat</h2>
        <div id="onc-unflagged" class="validation-banner">Bolnik na zavihku Anamneza ni označen kot onkološki; podatki se shranijo, v poročilu pa niso prikazani.</div>

        <section data-comp="oncDiagnosis">
        <h3 class="anam-heading find-first-heading">Diagnoza</h3>
        <div class="demo-grid">${fieldHtml(ONC_FIELD("icd10"))}${fieldHtml(ONC_FIELD("site"))}</div>
        <div id="onc-icd-hint" class="form-hint find-hint"></div>
        <div class="onc-tnm">${tnm.map(fieldHtml).join("")}</div>
        <div class="form-hint">${esc(ONC_FIELD("tnmPrefix").hint || "")}</div>
        <div id="onc-tnm-text" class="perio-wound-bar"></div>
        ${grid(diag.filter((f) => ["histology", "histologyText", "p16"].indexOf(f.key) >= 0))}

        </section>

        <section data-comp="oncSurgery">
        <h3 class="anam-heading">Operacija</h3>
        ${grid(section("surgery"))}

        </section>

        <section data-comp="oncRadiation">
        <h3 class="anam-heading">Obsevanje</h3>
        ${grid(section("rt"))}
        <div id="onc-dpf" class="form-hint find-hint"></div>
        <details class="find-xi" id="onc-dosimetry">
          <summary>Dozimetrija — doze na organe (neobvezno)</summary>
          <div class="demo-grid">${section("dosimetry").map(fieldHtml).join("")}</div>
        </details>

        </section>

        <section data-comp="oncChemo">
        <h3 class="anam-heading">Kemoterapija</h3>
        ${grid(section("chemo"))}

        </section>

        <section data-comp="oncCare">
        <h3 class="anam-heading">Napotitev</h3>
        ${grid(section("care"))}
        <p class="form-hint">Kontaktnih podatkov bolnika aplikacija ne shranjuje.</p>

        </section>

        <section data-comp="oncPhase">
        <h3 class="anam-heading">Faza tega pregleda</h3>
        ${grid(section("phase"))}
        <div id="onc-phase-result" class="perio-wound-bar"></div>
        <div id="onc-warnings"></div>

        </section>

        <section data-comp="oncToothPlan">
        <h3 class="anam-heading">Načrt po zobeh</h3>
        <p class="icdas-help-text">Tapnite zob: ekstrakcija pred obsevanjem z razlogom, načrt po zdravljenju, polje visoke doze.
          Oznake: <strong class="onc-key-ex">EX</strong> ekstrakcija pred obsevanjem; <span class="onc-key-after">Z</span> zalivka,
          <span class="onc-key-after">E</span> endodontsko, <span class="onc-key-after">K</span> prevleka,
          <span class="onc-key-after">X</span> ekstrakcija, <span class="onc-key-after">S</span> spremljanje (po zdravljenju);
          <span class="onc-key-hd">oranžno</span> v polju visoke doze.</p>
        <div class="demo-grid">${section("plan").map(fieldHtml).join("")}</div>
        <div id="onc-chart"></div>
        <div id="onc-detail"></div>
        <div class="staging-final-row onc-btn-row"><span class="anam-yn-label">Polje visoke doze</span>
          <button type="button" class="fdi-option-btn" data-ojaw="upper">Vsa zgornja čeljust</button>
          <button type="button" class="fdi-option-btn" data-ojaw="lower">Vsa spodnja čeljust</button></div>
        <div id="onc-plan-summary" class="perio-summary-box"></div>
        <div id="onc-plan-warnings"></div>

        </section>

        <section data-comp="oncPrevention">
        <h3 class="anam-heading">Preventiva</h3>
        ${grid(section("prevention"))}

        </section>

        <section data-comp="oncComplications">
        <h3 class="anam-heading">Zapleti</h3>
        <div id="onc-mronj"></div>
        <div id="onc-muc">
          ${fieldHtml(ONC_FIELD("mucositis"))}
          <div class="form-hint">WHO: ${MUCOSITIS_GRADES.map((g) => `${g} ${MUCOSITIS_LABELS[g]}`).join("; ")}.</div>
          <div id="onc-muc-during" class="form-hint"></div>
        </div>
        ${grid(section("complications").filter((f) => f.key !== "mucositis"))}
        <div id="onc-orn-detail">${grid(section("orn"))}</div>
        <div id="onc-rcaries"></div>
        <div id="onc-care-warnings"></div>

        </section>

        <section data-comp="oncOpinion">
        <h3 class="anam-heading">Napotitve in mnenje</h3>
        ${grid(section("instructions"))}
        </section>

        <p class="tab-help-footer">Faza se predlaga iz datuma pregleda (zavihek Preiskovanec) in datumov obsevanja;
          predlog je obrobljen črtkano in ga potrdite ali spremenite. Načrt ekstrakcij in načrt po zdravljenju veljata
          za prisotne zobe; v polju visoke doze je lahko tudi vsadek. Tveganje za MRONJ se prebere iz anamneze
          (antiresorptivi); sevalni karies je le namig iz zavihka ICDAS. Rentgenske slike in fotografije sodijo
          na svoja zavihka.</p>
      </div>`;

    panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-onc-input]").forEach((el) => {
      const key = el.dataset.oncInput as string;
      const f = ONC_FIELD(key);
      const ev = el.tagName === "SELECT" || f.kind === "date" ? "change" : "input";
      el.addEventListener(ev, () => {
        if (!this.session.hasSession()) return;
        const o = this.session.getOncology();
        setOncValue(o, key, el.value);
        this.session.touch();
        if (key === "icd10") {
          const site = panel.querySelector("#onc-site") as HTMLSelectElement;
          site.value = o.values.site === null ? "" : String(o.values.site);
        }
        this.refresh(false);
      });
      if (f.kind !== "choice") el.addEventListener("blur", () => this.refresh(true));
    });
    panel.addEventListener("click", (e) => {
      if (this.planClick(e.target as HTMLElement)) return;
      const m = (e.target as HTMLElement).closest("[data-onc-multi]") as HTMLElement | null;
      if (m && this.session.hasSession()) {
        toggleOncMulti(this.session.getOncology(), m.dataset.oncMulti as string, m.dataset.val as string);
        this.session.touch();
        this.refresh(false);
        return;
      }
      const b = (e.target as HTMLElement).closest("[data-onc]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const o = this.session.getOncology();
      const key = b.dataset.onc as string;
      setOncValue(o, key, o.values[key] === b.dataset.val ? null : b.dataset.val);
      this.session.touch();
      this.refresh(false);
    });
  }

  /** Chart, detail panel and whole-jaw buttons; true when the click was theirs. */
  private planClick(target: HTMLElement): boolean {
    if (!this.session.hasSession()) return false;
    const s = this.session.getSession();
    const o = this.session.getOncology();
    const tooth = target.closest("[data-otooth]") as HTMLButtonElement | null;
    if (tooth) {
      if (tooth.disabled) return true;
      const t = parseInt(tooth.dataset.otooth as string, 10) as FdiToothNumber;
      this.selected = this.selected === t ? null : t;
      this.refresh(false);
      return true;
    }
    const b = target.closest("[data-oreason],[data-oafter],[data-ohd],[data-ojaw]") as HTMLButtonElement | null;
    if (!b) return false;
    if (b.disabled) return true;
    if (b.dataset.ojaw) toggleJawHighDose(s, b.dataset.ojaw === "upper");
    else if (this.selected !== null) {
      const t = this.selected;
      const p = getOncToothPlan(s, t);
      if (b.dataset.oreason) {
        const r = b.dataset.oreason as ExtractReason;
        setExtractPlan(o, t, p.extract === r ? null : r);
      } else if (b.dataset.oafter) toggleAfterAction(o, t, b.dataset.oafter as AfterAction);
      else setHighDose(o, t, !p.highDose);
    } else return true;
    this.session.touch();
    this.refresh(false);
    return true;
  }

  private buildChart(d: Dentition): void {
    const host = this.panel?.querySelector("#onc-chart") as HTMLElement;
    this.builtFor = d;
    // Each half is headed by its own quadrant (1–4, primary 5–8) when the halves stack
    const half = (jaw: ChartJaw, from: number) =>
      `<div class="find-half" data-q="${halfQuadrant(jaw.slots.slice(from, from + 8))}">${jaw.slots.slice(from, from + 8).map((t) =>
        t === null
          ? `<span class="find-tooth find-empty"></span>`
          : `<button type="button" class="find-tooth onc-tooth" data-otooth="${t}"><span class="find-num">${t}</span><span class="find-marks"></span><span class="onc-plan-marks"></span></button>`
      ).join("")}</div>`;
    const jaws = chartJaws(d);
    host.classList.add("q-host");
    host.innerHTML = jaws.length
      ? `<div class="q-cross q-halves">${jaws.map((j, i) => `<div class="find-jaw ${jawBreakClass(jaws, i)}"><div class="root-caries-jaw-label">${j.label}</div><div class="find-row">${half(j, 0)}${half(j, 8)}</div></div>`).join("")}${quadrantLabelsHtml(d)}</div>`
      : `<p class="form-hint">Dojenček brez zob — ni zob za načrt.</p>`;
  }

  private refreshPlan(phaseInUse: OncPhase | null): void {
    if (!this.panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const d = sessionDentition(s);
    if (d !== this.builtFor) {
      this.selected = null;
      this.buildChart(d);
    }
    this.panel.querySelectorAll<HTMLButtonElement>("#onc-chart [data-otooth]").forEach((b) => {
      const t = parseInt(b.dataset.otooth as string, 10) as FdiToothNumber;
      const p = getOncToothPlan(s, t);
      const ok = oncToothAllowed(s, t);
      (b.querySelector(".find-marks") as HTMLElement).textContent = p.extract ? "EX" : "";
      (b.querySelector(".onc-plan-marks") as HTMLElement).textContent = (p.after || []).map((a) => AFTER_SHORT[a]).join("");
      const words = [p.extract ? `ekstrakcija pred obsevanjem (${EXTRACT_REASON_LABELS[p.extract]})` : "", p.after?.length ? `po zdravljenju: ${p.after.map((a) => AFTER_LABELS[a]).join(" + ")}` : "", p.highDose ? "v polju visoke doze" : ""].filter(Boolean);
      b.title = `Zob ${t}${words.length ? ": " + words.join("; ") : ""}`;
      b.classList.toggle("find-missing", !ok.natural);
      b.classList.toggle("find-has", !!p.extract);
      b.classList.toggle("onc-hd", !!p.highDose);
      b.classList.toggle("selected", this.selected === t);
      b.disabled = !ok.field && !words.length;
    });

    const det = this.panel.querySelector("#onc-detail") as HTMLElement;
    if (this.selected === null) det.innerHTML = "";
    else {
      const t = this.selected;
      const p = getOncToothPlan(s, t);
      const ok = oncToothAllowed(s, t);
      const dis = (on: boolean) => (on ? "" : " disabled");
      det.innerHTML = `
        <div class="find-detail-panel">
          <div class="find-detail-head">Zob ${t}${ok.natural ? "" : ` <span class="form-hint">(manjka${ok.field ? " — vsadek" : ""})</span>`}</div>
          <div class="form-label">Ekstrakcija pred obsevanjem — razlog</div>
          <div class="onc-reason-grid">${EXTRACT_REASONS.map((r) => `<button type="button" class="fdi-option-btn${p.extract === r ? " selected" : ""}" data-oreason="${r}"${dis(ok.natural)}>${EXTRACT_REASON_LABELS[r]}</button>`).join("")}</div>
          <div class="form-label">Načrt po zdravljenju</div>
          <div class="onc-after-grid">${AFTER_ACTIONS.map((a) => `<button type="button" class="fdi-option-btn${p.after?.includes(a) ? " selected" : ""}" data-oafter="${a}"${dis(ok.natural)}>${AFTER_LABELS[a]}</button>`).join("")}</div>
          <button type="button" class="fdi-option-btn onc-hd-btn${p.highDose ? " selected" : ""}" data-ohd="1"${dis(ok.field)}>V polju visoke doze</button>
        </div>`;
    }

    const x = summarizeOncPlan(s);
    const any = x.extract.length || x.afterTeeth.length || x.highDose.length;
    const after = AFTER_ACTIONS.filter((a) => x.after[a].length).map((a) => `${AFTER_LABELS[a]} ${x.after[a].join(", ")}`);
    const o = this.session.getOncology();
    const days = daysToRtStart(o, this.session.getPatient().date);
    const thr = o.values.hdThresholdGy;
    (this.panel.querySelector("#onc-plan-summary") as HTMLElement).innerHTML = any
      ? `<div><strong>Ekstrakcije pred obsevanjem:</strong> ${x.extract.length ? `${x.extract.length} (${x.extract.map((e) => e.tooth).join(", ")})` : "0"}${x.extract.length && days !== null && days >= 0 ? ` · do začetka obsevanja ${days} dni` : ""}</div>
         <div><strong>Po zdravljenju:</strong> ${after.length ? esc(after.join(" · ")) : "ni načrta"}</div>
         <div><strong>V polju visoke doze${typeof thr === "number" ? ` (≥ ${thr} Gy)` : ""}:</strong> ${x.highDose.length ? `${x.highDose.length} (${x.highDose.join(", ")})` : "0"}</div>`
      : `<div class="form-hint">Na zobeh ni načrta.</div>`;
    const w = oncPlanWarnings(s, this.session.getPatient().date, phaseInUse);
    (this.panel.querySelector("#onc-plan-warnings") as HTMLElement).innerHTML = w.length
      ? `<div class="perio-wound-note onc-warn">${w.map((m) => `<div>⚠ ${esc(m)}</div>`).join("")}</div>`
      : "";
  }

  /** Prevention and complications (slice 10c). */
  private refreshCare(phaseInUse: OncPhase | null): void {
    if (!this.panel) return;
    const s = this.session.getSession();
    const o = this.session.getOncology();
    const v = o.values;
    const q = (sel: string) => this.panel!.querySelector(sel) as HTMLElement;
    this.panel.querySelectorAll<HTMLElement>("[data-onc-multi]").forEach((b) =>
      b.classList.toggle("selected", oncMulti(o, b.dataset.oncMulti as string).includes(b.dataset.val as string)));

    q("#onc-mronj").innerHTML = mronjRiskFromAnamnesis(s)
      ? `<div class="perio-wound-note onc-warn">Anamneza: antiresorptivi (bisfosfonati, denosumab) — tveganje za MRONJ.</div>`
      : "";
    q("#onc-muc").classList.toggle("onc-emph", phaseInUse === "during");
    q("#onc-muc-during").textContent = phaseInUse === "during" ? "Med obsevanjem ocenite mukozitis pri vsakem pregledu." : "";
    const orn = v.ornPresent === "yes" || oncMulti(o, "ornSites").length > 0 || !!v.ornStage;
    q("#onc-orn-detail").style.display = orn ? "" : "none";

    const rc = radiationCariesHint(s, phaseInUse);
    q("#onc-rcaries").innerHTML = rc
      ? `<div class="form-hint find-hint">Namig: karies na gladkih ploskvah (ICDAS, bukalno/lingvalno) po obsevanju na zobeh ${rc.smooth.join(", ")}${rc.cavitated.length ? `; koda 3 ali več: ${rc.cavitated.join(", ")}` : ""}. Sevalni karies presodite skozi več pregledov.</div>`
      : "";
    const w = oncCareWarnings(o, phaseInUse);
    q("#onc-care-warnings").innerHTML = w.length
      ? `<div class="perio-wound-note onc-warn">${w.map((x) => `<div>⚠ ${esc(x)}</div>`).join("")}</div>`
      : "";
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh(true);
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  private refresh(syncInputs: boolean): void {
    if (!this.panel || !this.session.hasSession()) return;
    const o = this.session.getOncology();
    const exam = this.session.getPatient().date;
    const v = o.values;
    (this.panel.querySelector("#onc-unflagged") as HTMLElement).classList.toggle("visible", !o.flagged);

    this.panel.querySelectorAll<HTMLElement>("[data-onc]").forEach((b) => b.classList.toggle("selected", v[b.dataset.onc as string] === b.dataset.val));
    const sug = suggestPhase(o, exam);
    this.panel.querySelectorAll<HTMLElement>('[data-onc="phase"]').forEach((b) => b.classList.toggle("suggested", !!sug && b.dataset.val === sug && v.phase !== sug));

    if (syncInputs)
      this.panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-onc-input]").forEach((el) => {
        const x = v[el.dataset.oncInput as string];
        el.value = x === null ? "" : String(x);
      });

    const icd = String(v.icd10 || "");
    const mapped = siteFromIcd10(icd);
    (this.panel.querySelector("#onc-icd-hint") as HTMLElement).textContent = !icd
      ? "Mesto se izpolni iz kode MKB-10 (C00–C14, C30–C32, C77.0), dokler ga ne izberete sami."
      : !isIcd10(icd)
        ? "Koda ni v obliki črka + dve števki (npr. C02.1)."
        : mapped
          ? `Koda ${icd}: ${ONC_SITE_LABELS[mapped].toLowerCase()}${v.site && v.site !== mapped ? " — izbrano mesto se razlikuje od kode." : "."}`
          : `Koda ${icd} ni med kodami za glavo in vrat — mesto izberite sami.`;

    const tt = tnmText(o);
    (this.panel.querySelector("#onc-tnm-text") as HTMLElement).innerHTML = tt ? `<strong>${esc(tt)}</strong>` : `<span class="form-hint">TNM ni vpisan.</span>`;
    const dpf = dosePerFraction(o);
    (this.panel.querySelector("#onc-dpf") as HTMLElement).textContent = dpf !== null ? `Doza na frakcijo: ${dec(dpf)} Gy.` : "";
    if (section("dosimetry").some((f) => v[f.key] !== null)) (this.panel.querySelector("#onc-dosimetry") as HTMLDetailsElement).open = true;

    const months = monthsSinceRtEnd(o, exam);
    const parts: string[] = [];
    if (v.phase) parts.push(`<strong>${ONC_PHASE_LABELS[v.phase as OncPhase]}</strong>`);
    if (sug && v.phase !== sug) parts.push(`predlog: ${ONC_PHASE_LABELS[sug]}${v.phase ? " (izbrana faza se razlikuje)" : ""}`);
    if (!v.phase && !sug) parts.push(`<span class="form-hint">Vpišite datume obsevanja ali izberite fazo.</span>`);
    if (months !== null) parts.push(`${dec(months)} mesecev po koncu obsevanja`);
    if (!exam) parts.push(`<span class="form-hint">Datum pregleda ni vpisan (Preiskovanec).</span>`);
    (this.panel.querySelector("#onc-phase-result") as HTMLElement).innerHTML = parts.join(" · ");

    const phaseInUse = (v.phase as OncPhase | null) || sug;
    this.refreshPlan(phaseInUse);
    this.refreshCare(phaseInUse);

    const w = oncologyWarnings(o, exam);
    (this.panel.querySelector("#onc-warnings") as HTMLElement).innerHTML = w.length
      ? `<div class="perio-wound-note onc-warn">${w.map((x) => `<div>⚠ ${esc(x)}</div>`).join("")}</div>`
      : "";
  }
}
