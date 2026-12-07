import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { FdiToothNumber } from "../model/types";
import { chartJaws, sessionDentition, ChartJaw, Dentition } from "../model/dentition";
import { halfQuadrant, jawBreakClass, quadrantLabelsHtml } from "./quadrant-cross";
import {
  ANGLE_CLASSES, ANGLE_LABELS, AngleClass, PATIENT_FLAGS, PATIENT_FLAG_LABELS, PatientFlag,
  TOOTH_FLAGS, TOOTH_FLAG_LABELS, TOOTH_FLAG_SHORT, ToothFlag, WEAR_LABELS, WearGrade,
  biteHintsFrom3D, biteHintsText, cleanBiteMm, code7Teeth, getToothFindings, inadequateFillingsEffective,
  setToothFinding, summarizeFindings, toothItemsAllowed,
} from "../model/findings";
import {
  CODS_BAND_LABELS, CODS_SIGNS, TRISMUS_BAND_LABELS, XI_ANSWERS, XI_ITEMS,
  cleanExcursion, cleanFlow, cleanMio, cleanSeverity, codsBand, codsScore, trismusResult, xiAnswered, xiTotal,
} from "../model/oral-function";

type NumField = "mioMm" | "lateralRMm" | "lateralLMm" | "protrusionMm" | "severity" | "flowUnstimulated" | "flowStimulated";
const NUM_FIELDS: { id: string; key: NumField; part: "trismus" | "xerostomia"; clean: (v: unknown) => number | null }[] = [
  { id: "tr-mio", key: "mioMm", part: "trismus", clean: cleanMio },
  { id: "tr-lat-r", key: "lateralRMm", part: "trismus", clean: cleanExcursion },
  { id: "tr-lat-l", key: "lateralLMm", part: "trismus", clean: cleanExcursion },
  { id: "tr-protr", key: "protrusionMm", part: "trismus", clean: cleanExcursion },
  { id: "xe-severity", key: "severity", part: "xerostomia", clean: cleanSeverity },
  { id: "xe-flow-u", key: "flowUnstimulated", part: "xerostomia", clean: cleanFlow },
  { id: "xe-flow-s", key: "flowStimulated", part: "xerostomia", clean: cleanFlow },
];

function numInput(id: string, label: string, attrs: string, hint = ""): string {
  return `<div class="form-group"><label class="form-label" for="${id}">${label}${hint ? ` <span class="form-hint">${hint}</span>` : ""}</label>
    <input type="number" id="${id}" class="form-input" ${attrs} inputmode="decimal" /></div>`;
}

const dec = (v: number) => String(v).replace(".", ",").replace(/^-/, "−");

/**
 * Which part of the clinical findings a tab shows. The data stay one
 * FindingsData record (one set of workbook columns); the UI was split over
 * three tabs on 2026-12-02 and regrouped in P2 (plan §2):
 * - "preservation" (Ohranjenost/anomalije): tooth chart for fracture and wear,
 *   and the per-patient findings;
 * - "endo" (Endodontija): tooth chart for the non-vital flag;
 * - "prostho" (Protetika): tooth chart for inadequate prosthetic work;
 * - "occlusion" (Okluzija): Angle class, open/deep bite, functional diagnosis;
 * - "extraoral" (Ekstraoralni pregled): trismus;
 * - "mucosa" (Ustna sluznica): soft-tissue pathology and xerostomia;
 * - "habits" (on Stomatološka anamneza): bruxism.
 */
export type FindingsPart = "preservation" | "endo" | "prostho" | "occlusion" | "extraoral" | "mucosa" | "habits";

/** The per-tooth chart a part shows: which flags, whether wear, element id prefix. */
interface ChartDef {
  flags: ToothFlag[];
  wear: boolean;
  pfx: string;
}
const CHARTS: Partial<Record<FindingsPart, ChartDef>> = {
  preservation: { flags: ["fracture"], wear: true, pfx: "find" },
  endo: { flags: ["nonVital"], wear: false, pfx: "endo" },
  prostho: { flags: ["inadequateProsthetic"], wear: false, pfx: "prost" },
};

/** Per-patient flags each part edits. */
const PART_FLAGS: Partial<Record<FindingsPart, PatientFlag[]>> = {
  preservation: PATIENT_FLAGS.filter((f) => f !== "bruxism" && f !== "softTissue"),
  habits: ["bruxism"],
  mucosa: ["softTissue"],
};

/** Clinical findings (slice 10), one part per tab. Write-through. */
export class FindingsTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private part: FindingsPart;
  private selected: FdiToothNumber | null = null;
  private builtFor: Dentition | null = null;

  constructor(session: SessionState, part: FindingsPart) {
    this.session = session;
    this.part = part;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    const yn = (key: PatientFlag) => `<div class="anam-yn-row" data-row="${key}"><span class="anam-yn-label">${PATIENT_FLAG_LABELS[key]}</span>
      <button type="button" class="fdi-option-btn" data-pflag="${key}" data-val="1">Da</button>
      <button type="button" class="fdi-option-btn" data-pflag="${key}" data-val="0">Ne</button></div>`;
    const ch = CHARTS[this.part];
    const pfx = ch?.pfx ?? "";
    const parts: Record<FindingsPart, string> = {
      preservation: `
        <h2>Ohranjenost zob in anomalije</h2>
        <section data-comp="toothFindings">
        <h3 class="anam-heading find-first-heading">Zobje</h3>
        <p class="icdas-help-text">Tapnite zob in označite frakturo ali obrabo (0–3). Oznake na zobu: F fraktura, O1–O3 obraba. Avitalnost je na zavihku Endodontija, neustrezna protetika na zavihku Protetika.</p>
        <div id="${pfx}-chart"></div>
        <div id="${pfx}-detail"></div>
        <div id="${pfx}-summary" class="perio-summary-box"></div>
        </section>

        <section data-comp="patientFindings">
        <h3 class="anam-heading">Ugotovitve</h3>
        ${yn("inadequateFillings")}
        <div id="find-code7" class="form-hint find-hint"></div>
        ${PART_FLAGS.preservation!.filter((f) => f !== "inadequateFillings").map(yn).join("")}
        </section>`,
      endo: `
        <h2>Endodontija</h2>
        <section data-comp="vitality">
        <h3 class="anam-heading find-first-heading">Vitalnost</h3>
        <p class="icdas-help-text">Tapnite zob in ga označite kot avitalnega (oznaka A). Testi vitalnosti, perkusija, PAI in KEP pridejo v naslednji različici.</p>
        <div id="${pfx}-chart"></div>
        <div id="${pfx}-detail"></div>
        <div id="${pfx}-summary" class="perio-summary-box"></div>
        </section>`,
      prostho: `
        <h2>Protetika</h2>
        <section data-comp="prosthetics">
        <h3 class="anam-heading find-first-heading">Neustrezna protetika</h3>
        <p class="icdas-help-text">Tapnite zob in označite neustrezno protetiko (oznaka P). Velja tudi za vsadek in mostovni člen (manjkajoči zob). Kennedyjev razred in proteze pridejo v naslednji različici.</p>
        <div id="${pfx}-chart"></div>
        <div id="${pfx}-detail"></div>
        <div id="${pfx}-summary" class="perio-summary-box"></div>
        </section>`,
      occlusion: `
        <h2>Okluzija</h2>
        <section data-comp="occlusion">
        <div class="staging-final-row find-angle-row"><span class="anam-yn-label">Angle</span>
          ${ANGLE_CLASSES.map((a) => `<button type="button" class="fdi-option-btn" data-angle="${a}">${ANGLE_LABELS[a]}</button>`).join("")}</div>
        <div class="demo-grid">
          <div class="form-group"><label class="form-label" for="find-open-bite">Odprti griz (mm)</label>
            <input type="number" id="find-open-bite" class="form-input" min="0" max="20" step="0.5" inputmode="decimal" /></div>
          <div class="form-group"><label class="form-label" for="find-deep-bite">Globoki griz (mm)</label>
            <input type="number" id="find-deep-bite" class="form-input" min="0" max="20" step="0.5" inputmode="decimal" /></div>
        </div>
        <div id="find-3d" class="perio-wound-note"></div>
        <div class="form-group"><label class="form-label" for="find-functional">Funkcijska diagnoza</label>
          <textarea id="find-functional" class="form-input" rows="2"></textarea></div>
        </section>`,
      extraoral: `
        <h2>Ekstraoralni pregled</h2>
        <section data-comp="trismus">
        <h3 class="anam-heading find-first-heading">Trizmus</h3>
        <div class="demo-grid">
          ${numInput("tr-mio", "Največje odpiranje (MIO, mm)", 'min="0" max="80" step="0.5"', "med sekalci")}
          ${numInput("tr-protr", "Protruzija (mm)", 'min="0" max="30" step="0.5"')}
          ${numInput("tr-lat-r", "Laterotruzija desno (mm)", 'min="0" max="30" step="0.5"')}
          ${numInput("tr-lat-l", "Laterotruzija levo (mm)", 'min="0" max="30" step="0.5"')}
        </div>
        <div class="staging-final-row"><span class="anam-yn-label">Test treh prstov <span class="form-hint">če ni ravnila</span></span>
          ${[3, 2, 1, 0].map((n) => `<button type="button" class="fdi-option-btn" data-fingers="${n}">${n === 0 ? "&lt; 1" : n}</button>`).join("")}</div>
        <div class="anam-yn-row"><span class="anam-yn-label">Bolečina ob odpiranju</span>
          <button type="button" class="fdi-option-btn" data-tpain="1">Da</button>
          <button type="button" class="fdi-option-btn" data-tpain="0">Ne</button></div>
        <div id="tr-result" class="perio-wound-bar"></div>
        </section>`,
      mucosa: `
        <h2>Ustna sluznica</h2>
        <section data-comp="softTissue">
        <h3 class="anam-heading find-first-heading">Mehka tkiva</h3>
        ${yn("softTissue")}
        <div class="form-group"><label class="form-label" for="find-soft-text">Opis patologije mehkih tkiv</label>
          <textarea id="find-soft-text" class="form-input" rows="2"></textarea></div>
        </section>

        <section data-comp="xerostomia">
        <h3 class="anam-heading">Kserostomija</h3>
        <div class="anam-yn-row"><span class="anam-yn-label">Občutek suhih ust <span class="anam-src" title="Navede preiskovanec">P</span></span>
          <button type="button" class="fdi-option-btn" data-xdry="1">Da</button>
          <button type="button" class="fdi-option-btn" data-xdry="0">Ne</button></div>
        <div class="demo-grid">
          ${numInput("xe-severity", "Izrazitost suhosti (0–10) <span class=\"anam-src\" title=\"Navede preiskovanec\">P</span>", 'min="0" max="10" step="1"')}
        </div>
        <p class="form-label">Klinični znaki suhosti (CODS, Challacombe) — označite prisotne:</p>
        <div class="find-cods">
          ${CODS_SIGNS.map((c, i) => `<button type="button" class="fdi-option-btn find-cods-btn" data-cods="${i}">${i + 1}. ${c}</button>`).join("")}
          <button type="button" class="fdi-option-btn find-cods-btn" id="xe-cods-none">Ni znakov</button>
        </div>
        <div id="xe-cods-result" class="perio-wound-bar"></div>
        <div class="demo-grid">
          ${numInput("xe-flow-u", "Nestimulirana slina (ml/min)", 'min="0" max="10" step="0.01"', "neobvezno")}
          ${numInput("xe-flow-s", "Stimulirana slina (ml/min)", 'min="0" max="10" step="0.01"', "neobvezno")}
        </div>
        <button type="button" class="btn btn-secondary find-xi-toggle" id="xe-xi-toggle" aria-expanded="false" aria-controls="xe-xi">
          📝 Vprašalnik o kserostomiji (suhosti ust)</button>
        <div class="find-xi" id="xe-xi" hidden>
          <p class="form-hint">Xerostomia Inventory, 11 vprašanj, neobvezno. Kako pogosto ste v zadnjem mesecu ... (1 nikoli – 5 zelo pogosto). Slovenski prevod je delovni, ni validiran.</p>
          ${XI_ITEMS.map((q, i) => `<div class="find-xi-item"><div class="find-xi-q">${i + 1}. ${q}</div><div class="find-xi-a">${
            XI_ANSWERS.map((a, j) => `<button type="button" class="fdi-option-btn" data-xi="${i}" data-val="${j + 1}" title="${a}">${j + 1}</button>`).join("")
          }</div></div>`).join("")}
          <div id="xe-xi-result" class="perio-wound-bar"></div>
        </div>
        </section>`,
      habits: `
        <section data-comp="habits">
        <h3 class="anam-heading">Navade in parafunkcije</h3>
        ${yn("bruxism")}
        </section>`,
    };
    panel.innerHTML = `
      <div class="tab-content-inner">${parts[this.part]}
      </div>`;
    const numPart = this.part === "extraoral" ? "trismus" : this.part === "mucosa" ? "xerostomia" : null;
    for (const nf of NUM_FIELDS.filter((n) => n.part === numPart)) {
      const el = panel.querySelector(`#${nf.id}`) as HTMLInputElement;
      el.addEventListener("input", () => {
        if (!this.session.hasSession()) return;
        const f = this.session.getFindings();
        (f[nf.part] as unknown as Record<string, number | null>)[nf.key] = nf.clean(el.value);
        this.session.touch();
        this.refreshOralFunction();
      });
      el.addEventListener("blur", () => this.refresh(true));
    }

    panel.querySelector(`#${ch?.pfx}-chart`)?.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-tooth]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      this.selected = this.selected === t ? null : t;
      this.refresh(false);
    });
    panel.querySelector(`#${ch?.pfx}-detail`)?.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || b.disabled || this.selected === null || !this.session.hasSession()) return;
      const s = this.session.getSession();
      const cur = getToothFindings(s, this.selected);
      if (b.dataset.tflag) {
        const k = b.dataset.tflag as ToothFlag;
        setToothFinding(s, this.selected, k, !cur[k]);
      } else if (b.dataset.wear !== undefined) {
        const w = parseInt(b.dataset.wear, 10) as WearGrade;
        setToothFinding(s, this.selected, "wear", cur.wear === w ? null : w);
      } else return;
      this.session.touch();
      this.refresh(false);
    });
    panel.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (b?.id === "xe-xi-toggle") {
        this.toggleXi();
        return;
      }
      if (!b || !this.session.hasSession()) return;
      const f = this.session.getFindings();
      if (b.dataset.pflag) {
        const k = b.dataset.pflag as PatientFlag;
        const v = b.dataset.val === "1";
        f.flags[k] = f.flags[k] === v ? null : v;
      } else if (b.dataset.angle) {
        const a = b.dataset.angle as AngleClass;
        f.angleClass = f.angleClass === a ? null : a;
      } else if (b.dataset.fingers !== undefined) {
        const n = parseInt(b.dataset.fingers, 10) as 0 | 1 | 2 | 3;
        f.trismus.fingers = f.trismus.fingers === n ? null : n;
      } else if (b.dataset.tpain !== undefined) {
        const v = b.dataset.tpain === "1";
        f.trismus.painOnOpening = f.trismus.painOnOpening === v ? null : v;
      } else if (b.dataset.xdry !== undefined) {
        const v = b.dataset.xdry === "1";
        f.xerostomia.dryMouth = f.xerostomia.dryMouth === v ? null : v;
      } else if (b.dataset.cods !== undefined) {
        const i = parseInt(b.dataset.cods, 10);
        f.xerostomia.cods[i] = !f.xerostomia.cods[i];
        f.xerostomia.codsChecked = true;
      } else if (b.id === "xe-cods-none") {
        const none = f.xerostomia.codsChecked && !f.xerostomia.cods.some(Boolean);
        f.xerostomia.cods = f.xerostomia.cods.map(() => false);
        f.xerostomia.codsChecked = !none;
      } else if (b.dataset.xi !== undefined) {
        const i = parseInt(b.dataset.xi, 10), v = parseInt(b.dataset.val as string, 10);
        f.xerostomia.xi[i] = f.xerostomia.xi[i] === v ? null : v;
      } else return;
      this.session.touch();
      this.refresh(false);
    });
    const num = (id: string, key: "openBiteMm" | "deepBiteMm") => {
      const el = panel.querySelector(`#${id}`) as HTMLInputElement | null;
      if (!el) return;
      el.addEventListener("input", () => {
        if (!this.session.hasSession()) return;
        this.session.getFindings()[key] = cleanBiteMm(el.value);
        this.session.touch();
      });
      el.addEventListener("blur", () => this.refresh(true));
    };
    num("find-open-bite", "openBiteMm");
    num("find-deep-bite", "deepBiteMm");
    const text = (id: string, key: "softTissueText" | "functionalDiagnosis") => {
      const el = panel.querySelector(`#${id}`) as HTMLTextAreaElement | null;
      if (!el) return;
      el.addEventListener("input", () => {
        if (!this.session.hasSession()) return;
        this.session.getFindings()[key] = el.value;
        this.session.touch();
      });
    };
    text("find-soft-text", "softTissueText");
    text("find-functional", "functionalDiagnosis");
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh(true);
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  /** Show or hide the Xerostomia Inventory questions. */
  private toggleXi(open?: boolean): void {
    const box = this.panel?.querySelector("#xe-xi") as HTMLElement | null;
    const btn = this.panel?.querySelector("#xe-xi-toggle") as HTMLButtonElement | null;
    if (!box || !btn) return;
    const show = open ?? box.hidden;
    box.hidden = !show;
    btn.setAttribute("aria-expanded", String(show));
    btn.classList.toggle("selected", show);
  }

  private buildChart(d: Dentition, ch: ChartDef): void {
    const host = this.panel?.querySelector(`#${ch.pfx}-chart`) as HTMLElement;
    this.builtFor = d;
    // Each half is headed by its own quadrant (1–4, primary 5–8) when the halves stack
    const half = (jaw: ChartJaw, from: number) =>
      `<div class="find-half" data-q="${halfQuadrant(jaw.slots.slice(from, from + 8))}">${jaw.slots.slice(from, from + 8).map((t) =>
        t === null ? `<span class="find-tooth find-empty"></span>` : `<button type="button" class="find-tooth" data-tooth="${t}"><span class="find-num">${t}</span><span class="find-marks"></span></button>`
      ).join("")}</div>`;
    const jaws = chartJaws(d);
    host.classList.add("q-host");
    host.innerHTML = jaws.length
      ? `<div class="q-cross q-halves">${jaws.map((j, i) => `<div class="find-jaw ${jawBreakClass(jaws, i)}"><div class="root-caries-jaw-label">${j.label}</div><div class="find-row">${half(j, 0)}${half(j, 8)}</div></div>`).join("")}${quadrantLabelsHtml(d)}</div>`
      : `<p class="form-hint">Dojenček brez zob — ni zob za izvid.</p>`;
  }

  /** Trismus and xerostomia buttons and result lines (the inputs are left alone). */
  private refreshOralFunction(): void {
    if (!this.panel || !this.session.hasSession() || (this.part !== "extraoral" && this.part !== "mucosa")) return;
    const f = this.session.getFindings();
    const tr = f.trismus, xe = f.xerostomia;
    const sel = (q: string, on: (b: HTMLButtonElement) => boolean) =>
      this.panel!.querySelectorAll<HTMLButtonElement>(q).forEach((b) => b.classList.toggle("selected", on(b)));
    sel("[data-fingers]", (b) => tr.fingers === parseInt(b.dataset.fingers as string, 10));
    sel("[data-tpain]", (b) => tr.painOnOpening !== null && tr.painOnOpening === (b.dataset.tpain === "1"));
    sel("[data-xdry]", (b) => xe.dryMouth !== null && xe.dryMouth === (b.dataset.xdry === "1"));
    sel("[data-cods]", (b) => xe.cods[parseInt(b.dataset.cods as string, 10)]);
    sel("#xe-cods-none", () => xe.codsChecked && !xe.cods.some(Boolean));
    sel("[data-xi]", (b) => xe.xi[parseInt(b.dataset.xi as string, 10)] === parseInt(b.dataset.val as string, 10));
    const set = (id: string, html: string) => {
      const el = this.panel!.querySelector(`#${id}`) as HTMLElement | null;
      if (el) el.innerHTML = html;
    };
    const t = trismusResult(tr);
    set("tr-result", t.band
      ? `<strong>${TRISMUS_BAND_LABELS[t.band]}</strong>${t.basis === "mio" ? ` (MIO ${dec(tr.mioMm as number)} mm; trizmus ≤ 35 mm)` : " (ocena iz testa treh prstov, približna)"}`
      : `<span class="form-hint">Vpišite MIO ali uporabite test treh prstov.</span>`);
    const sc = codsScore(xe);
    set("xe-cods-result", sc === null
      ? `<span class="form-hint">CODS: znaki še niso pregledani.</span>`
      : `<strong>CODS ${sc} / 10</strong> — ${CODS_BAND_LABELS[codsBand(sc)!]} suhost (1–3 blaga, 4–6 zmerna, 7–10 huda)`);
    const xt = xiTotal(xe), xa = xiAnswered(xe);
    set("xe-xi-result", xt !== null
      ? `<strong>XI skupaj ${xt}</strong> (11–55)`
      : `<span class="form-hint">Odgovorjenih ${xa} od 11; seštevek, ko so odgovorjena vsa.</span>`);
    if (xa) this.toggleXi(true);
  }

  private refresh(syncInputs: boolean): void {
    if (!this.panel || !this.session.hasSession()) return;
    if (this.part === "occlusion") {
      this.refreshOcclusion(syncInputs);
      return;
    }
    const f = this.session.getFindings();
    if (this.part === "extraoral" || this.part === "mucosa") {
      this.refreshOralFunction();
      if (syncInputs) {
        for (const nf of NUM_FIELDS) {
          const el = this.panel.querySelector(`#${nf.id}`) as HTMLInputElement | null;
          const v = (f[nf.part] as unknown as Record<string, number | null>)[nf.key];
          if (el) el.value = v === null ? "" : String(v);
        }
      }
    }
    const ch = CHARTS[this.part];
    if (ch) this.refreshChart(ch);
    this.refreshPatientFlags(syncInputs);
  }

  /** The per-tooth chart, the selected tooth's buttons and the summary line. */
  private refreshChart(ch: ChartDef): void {
    const panel = this.panel!;
    const s = this.session.getSession();
    const d = sessionDentition(s);
    if (d !== this.builtFor) {
      this.selected = null;
      this.buildChart(d, ch);
    }
    const allowedFor = (k: ToothFlag, ok: { natural: boolean; prosthetic: boolean }) => (k === "inadequateProsthetic" ? ok.prosthetic : ok.natural);

    // Chart cells: only this part's marks
    panel.querySelectorAll<HTMLButtonElement>(`#${ch.pfx}-chart [data-tooth]`).forEach((b) => {
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const tf = getToothFindings(s, t);
      const ok = toothItemsAllowed(s, t);
      const marks = ch.flags.filter((k) => tf[k]).map((k) => TOOTH_FLAG_SHORT[k]);
      if (ch.wear && tf.wear) marks.push(`O${tf.wear}`);
      (b.querySelector(".find-marks") as HTMLElement).textContent = marks.join(" ");
      b.classList.toggle("find-missing", !ok.natural);
      b.classList.toggle("find-has", marks.length > 0);
      b.classList.toggle("selected", this.selected === t);
      const editable = ch.flags.some((k) => allowedFor(k, ok)) || (ch.wear && ok.natural);
      b.disabled = !editable && !marks.length;
    });

    // Detail panel
    const det = panel.querySelector(`#${ch.pfx}-detail`) as HTMLElement;
    if (this.selected === null) det.innerHTML = "";
    else {
      const t = this.selected;
      const tf = getToothFindings(s, t);
      const ok = toothItemsAllowed(s, t);
      const flagBtn = (k: ToothFlag) =>
        `<button type="button" class="fdi-option-btn${tf[k] ? " selected" : ""}" data-tflag="${k}"${allowedFor(k, ok) ? "" : " disabled"}>${TOOTH_FLAG_LABELS[k]}</button>`;
      det.innerHTML = `
        <div class="find-detail-panel">
          <div class="find-detail-head">Zob ${t}${ok.natural ? "" : ` <span class="form-hint">(manjka${ok.prosthetic ? " — vsadek ali mostovni člen" : ""})</span>`}</div>
          <div class="find-flag-row">${ch.flags.map(flagBtn).join("")}</div>
          ${ch.wear ? `<div class="staging-final-row find-wear-row"><span class="anam-yn-label">Obraba</span>
            ${([0, 1, 2, 3] as WearGrade[]).map((w) => `<button type="button" class="fdi-option-btn${tf.wear === w ? " selected" : ""}" data-wear="${w}" title="${WEAR_LABELS[w]}"${ok.natural ? "" : " disabled"}>${w}</button>`).join("")}</div>` : ""}
        </div>`;
    }

    // Summary
    const x = summarizeFindings(s);
    const list = (ts: number[]) => (ts.length ? `${ts.length} (${ts.join(", ")})` : "0");
    const sum = panel.querySelector(`#${ch.pfx}-summary`) as HTMLElement;
    const lines: string[] = [];
    if (ch.flags.includes("fracture") && (x.fracture.length || x.wearRecorded)) {
      lines.push(`<div><strong>Fraktura:</strong> ${list(x.fracture)}</div>`);
      if (x.wearRecorded) lines.push(`<div><strong>Obraba:</strong> ocenjenih ${x.wearRecorded} zob · st. 1: ${x.wear[1].length} · st. 2: ${x.wear[2].length} · st. 3: ${x.wear[3].length}</div>`);
    }
    if (ch.flags.includes("nonVital") && x.nonVital.length) lines.push(`<div><strong>Avitalni zobje:</strong> ${list(x.nonVital)}</div>`);
    if (ch.flags.includes("inadequateProsthetic") && x.inadequateProsthetic.length) lines.push(`<div><strong>Neustrezna protetika:</strong> ${list(x.inadequateProsthetic)}</div>`);
    sum.innerHTML = lines.length ? lines.join("") : `<div class="form-hint">Ni označenih zob.</div>`;
  }

  /** Per-patient yes/no buttons of this part, the ICDAS code-7 hint and the soft-tissue text. */
  private refreshPatientFlags(syncInputs: boolean): void {
    const panel = this.panel!;
    const s = this.session.getSession();
    const f = this.session.getFindings();
    panel.querySelectorAll<HTMLButtonElement>("[data-pflag]").forEach((b) => {
      const v = f.flags[b.dataset.pflag as PatientFlag];
      b.classList.toggle("selected", v !== null && v === (b.dataset.val === "1"));
    });
    // Inadequate fillings: the ICDAS suggestion shows until the clinician answers
    const code7 = panel.querySelector("#find-code7") as HTMLElement | null;
    if (code7) {
      const c7 = code7Teeth(s);
      const yes = panel.querySelector('[data-pflag="inadequateFillings"][data-val="1"]')!;
      yes.classList.toggle("suggested", f.flags.inadequateFillings === null && inadequateFillingsEffective(s) === true);
      code7.textContent = c7.length
        ? `ICDAS koda 7 (izgubljena ali neustrezna zalivka): ${c7.join(", ")}${f.flags.inadequateFillings === null ? " — šteje kot »da«, dokler ne odgovorite." : ""}`
        : "Nobena ploskev nima ICDAS kode 7.";
    }
    const soft = panel.querySelector("#find-soft-text") as HTMLTextAreaElement | null;
    if (syncInputs && soft) soft.value = f.softTissueText;
  }

  private refreshOcclusion(syncInputs: boolean): void {
    if (!this.panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const f = this.session.getFindings();
    this.panel.querySelectorAll<HTMLButtonElement>("[data-angle]").forEach((b) => b.classList.toggle("selected", f.angleClass === b.dataset.angle));
    if (syncInputs) {
      const set = (id: string, v: string) => ((this.panel!.querySelector(`#${id}`) as HTMLInputElement).value = v);
      set("find-open-bite", f.openBiteMm === null ? "" : String(f.openBiteMm));
      set("find-deep-bite", f.deepBiteMm === null ? "" : String(f.deepBiteMm));
      set("find-functional", f.functionalDiagnosis);
    }

    // 3D hints
    const h = biteHintsFrom3D(s);
    const hint = this.panel.querySelector("#find-3d") as HTMLElement;
    if (!h) hint.textContent = "Iz 3D posnetka: ni izmerjenih vrednosti griza.";
    else hint.textContent = `Iz 3D posnetka (za primerjavo, ne prepiše vnosa): ${biteHintsText(h, dec)}.`;
  }
}
