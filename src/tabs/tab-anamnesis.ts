import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  AnamnesisData,
  AnamnesisField,
  ANAMNESIS_SOURCE,
  KLASIUS_LEVELS,
  OCCUPATION_LABELS,
  MARITAL_LABELS,
  SMOKING_LABELS,
  DIABETES_TYPE_LABELS,
  MEASURE_SOURCE_LABELS,
  FREQUENCY_LABELS,
  FLUORIDE_LABELS,
  SYSTEMIC_CONDITIONS,
  SYSTEMIC_LABELS,
  MEDICATION_CLASSES,
  MEDICATION_LABELS,
  MEDICATION_WARNINGS,
  MedicationClass,
  SystemicCondition,
  applyAnamnesisToFdi,
  bmiBand,
  computeBmi,
  fdiDiabetesFromAnamnesis,
  fdiSmokingFromAnamnesis,
  normalizeAnamnesis,
} from "../model/anamnesis";
import { hasOncologyData } from "../model/oncology";

function options(labels: Record<string, string>): string {
  return `<option value="">—</option>` + Object.entries(labels).map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
}

const YES_NO: Record<string, string> = { "1": "Da", "0": "Ne" };

const EDUCATION_OPTIONS =
  `<option value="">—</option>` +
  KLASIUS_LEVELS.map(
    (l) => `<optgroup label="${l.level} — ${l.label}">${l.items.map(([c, t]) => `<option value="${c}">${t}</option>`).join("")}</optgroup>`
  ).join("");

const FDI_SMOKING_TEXT: Record<string, string> = { no: "Ne", lt10: "< 10 cigaret/dan", "10to15": "10–15 cigaret/dan", gt15: "> 15 cigaret/dan" };
const FDI_DIABETES_TEXT: Record<string, string> = { no: "Ne", well_controlled: "Urejen", poorly_controlled: "Neurejen" };

/** Fields on the form: element id → model field and kind of value. */
/** `dental`: on the Stomatološka anamneza tab (plan P2); the rest are on Anamneza. */
const FIELDS: { id: string; key: AnamnesisField; kind: "num" | "text" | "choice" | "flag"; dental?: true }[] = [
  { id: "anam-height", key: "heightCm", kind: "num" },
  { id: "anam-height-src", key: "heightSource", kind: "choice" },
  { id: "anam-weight", key: "weightKg", kind: "num" },
  { id: "anam-weight-src", key: "weightSource", kind: "choice" },
  { id: "anam-education", key: "education", kind: "choice" },
  { id: "anam-occ-status", key: "occupationStatus", kind: "choice" },
  { id: "anam-occupation", key: "occupation", kind: "text" },
  { id: "anam-marital", key: "maritalStatus", kind: "choice" },
  { id: "anam-smoking", key: "smoking", kind: "choice" },
  { id: "anam-cpd", key: "cigarettesPerDay", kind: "num" },
  { id: "anam-smoke-years", key: "smokingYears", kind: "num" },
  { id: "anam-quit-years", key: "yearsSinceQuit", kind: "num" },
  { id: "anam-diabetes", key: "diabetes", kind: "flag" },
  { id: "anam-dm-type", key: "diabetesType", kind: "choice" },
  { id: "anam-dm-controlled", key: "diabetesControlled", kind: "flag" },
  { id: "anam-hba1c", key: "hba1cPct", kind: "num" },
  { id: "anam-hba1c-date", key: "hba1cDate", kind: "text" },
  { id: "anam-glucose", key: "glucoseEverMeasured", kind: "flag" },
  { id: "anam-other-diseases", key: "otherDiseases", kind: "text" },
  { id: "anam-meds", key: "medications", kind: "flag" },
  { id: "anam-meds-count", key: "medicationCount", kind: "num" },
  { id: "anam-meds-names", key: "medicationNames", kind: "text" },
  { id: "anam-meds-notes", key: "medicationNotes", kind: "text" },
  { id: "anam-brushing", key: "brushingPerDay", kind: "num", dental: true },
  { id: "anam-fluoride", key: "fluorideToothpaste", kind: "choice", dental: true },
  { id: "anam-mouthwash", key: "mouthwash", kind: "choice", dental: true },
  { id: "anam-idbrush", key: "interdentalBrush", kind: "choice", dental: true },
  { id: "anam-floss", key: "floss", kind: "choice", dental: true },
  { id: "anam-dentist", key: "dentistVisitsPerYear", kind: "num", dental: true },
  { id: "anam-cleanings", key: "cleaningsPerYear", kind: "num", dental: true },
  { id: "anam-perio-before", key: "periodontistBefore", kind: "flag", dental: true },
  { id: "anam-gp", key: "gpVisitsPerYear", kind: "num", dental: true },
  { id: "anam-complaints", key: "complaintYears", kind: "num", dental: true },
];

/** A yes/no row; tapping the chosen answer again clears it. */
function ynRow(attr: string, value: string, text: string): string {
  return `<div class="anam-yn-row" data-row="${value}"><span class="anam-yn-label">${text}</span>
    <button type="button" class="fdi-option-btn" ${attr}="${value}" data-val="1">Da</button>
    <button type="button" class="fdi-option-btn" ${attr}="${value}" data-val="0">Ne</button></div>`;
}

/** Marks an item the patient gives (Q-A3); a patient-filled mode comes later. */
function label(id: string, key: AnamnesisField, text: string, hint = ""): string {
  const tag = ANAMNESIS_SOURCE[key] === "patient" ? ` <span class="anam-src" title="Navede preiskovanec">P</span>` : "";
  return `<label class="form-label" for="${id}">${text}${tag}${hint ? ` <span class="form-hint">${hint}</span>` : ""}</label>`;
}

/**
 * Which part of AnamnesisData a tab edits. Since P2 the medical history stays
 * on Anamneza and oral hygiene and care moved to Stomatološka anamneza; the
 * record stays one object (one set of workbook columns).
 */
export type AnamnesisPart = "medical" | "dental";

export class AnamnesisTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private part: AnamnesisPart;
  private fields: typeof FIELDS;

  constructor(session: SessionState, part: AnamnesisPart = "medical") {
    this.session = session;
    this.part = part;
    this.fields = FIELDS.filter((f) => !!f.dental === (part === "dental"));
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    const num = (id: string, key: AnamnesisField, text: string, attrs: string, hint = "") =>
      `<div class="form-group" data-field="${id}">${label(id, key, text, hint)}
        <input type="number" id="${id}" class="form-input" ${attrs} inputmode="decimal" /></div>`;
    const sel = (id: string, key: AnamnesisField, text: string, opts: string) =>
      `<div class="form-group" data-field="${id}">${label(id, key, text)}<select id="${id}" class="form-input">${opts}</select></div>`;

    const medical = `
      <div class="tab-content-inner">
        <h2>Anamneza</h2>
        <p class="form-hint">Oznaka <span class="anam-src">P</span> pomeni podatek, ki ga navede preiskovanec.</p>

        <section data-comp="bodyMeasures">
        <h3 class="anam-heading">Telesne mere</h3>
        <div class="demo-grid">
          ${num("anam-height", "heightCm", "Telesna višina (cm)", 'min="40" max="250" step="0.5"')}
          ${sel("anam-height-src", "heightSource", "Višina je", options(MEASURE_SOURCE_LABELS))}
          ${num("anam-weight", "weightKg", "Telesna masa (kg)", 'min="2" max="400" step="0.1"')}
          ${sel("anam-weight-src", "weightSource", "Masa je", options(MEASURE_SOURCE_LABELS))}
        </div>
        <div id="anam-bmi" class="perio-wound-bar"></div>

        </section>
        <section data-comp="social">
        <h3 class="anam-heading">Socialni podatki</h3>
        <div class="demo-grid">
          ${sel("anam-education", "education", "Izobrazba (KLASIUS-SRV)", EDUCATION_OPTIONS)}
          ${sel("anam-marital", "maritalStatus", "Zakonski stan", options(MARITAL_LABELS))}
          ${sel("anam-occ-status", "occupationStatus", "Status zaposlitve", options(OCCUPATION_LABELS))}
          <div class="form-group" data-field="anam-occupation">${label("anam-occupation", "occupation", "Poklic", "(neobvezno)")}
            <input type="text" id="anam-occupation" class="form-input" placeholder="npr. medicinska sestra" autocomplete="off" /></div>
        </div>

        </section>
        <section data-comp="smoking">
        <h3 class="anam-heading">Kajenje</h3>
        <div class="demo-grid">
          ${sel("anam-smoking", "smoking", "Kajenje", options(SMOKING_LABELS))}
          ${num("anam-cpd", "cigarettesPerDay", "Cigaret na dan", 'min="0" max="100" step="1"')}
          ${num("anam-smoke-years", "smokingYears", "Let kajenja", 'min="0" max="90" step="1"')}
          ${num("anam-quit-years", "yearsSinceQuit", "Let od prenehanja", 'min="0" max="90" step="0.5"')}
        </div>

        </section>
        <section data-comp="diabetes">
        <h3 class="anam-heading">Sladkorna bolezen</h3>
        <div class="demo-grid">
          ${sel("anam-diabetes", "diabetes", "Sladkorna bolezen", options(YES_NO))}
          ${sel("anam-dm-type", "diabetesType", "Tip", options(DIABETES_TYPE_LABELS))}
          ${sel("anam-dm-controlled", "diabetesControlled", "Krvni sladkor urejen", options(YES_NO))}
          ${num("anam-hba1c", "hba1cPct", "HbA1c (%)", 'min="3" max="20" step="0.1"', "(neobvezno)")}
          <div class="form-group" data-field="anam-hba1c-date">${label("anam-hba1c-date", "hba1cDate", "Datum meritve HbA1c")}
            <input type="date" id="anam-hba1c-date" class="form-input" /></div>
          ${sel("anam-glucose", "glucoseEverMeasured", "Si je kdaj izmeril/-a krvni sladkor", options(YES_NO))}
        </div>

        </section>
        <section data-comp="systemic">
        <h3 class="anam-heading">Druge sistemske bolezni <span class="anam-src" title="Navede preiskovanec">P</span></h3>
        <div id="anam-conditions">
          ${SYSTEMIC_CONDITIONS.map((c) => ynRow("data-cond", c, SYSTEMIC_LABELS[c])).join("")}
          ${ynRow("data-preg", "pregnant", "Nosečnost")}
        </div>
        <div class="anam-yn-row" id="onc-flag-row"><span class="anam-yn-label">Onkološki bolnik — glava in vrat</span>
          <button type="button" class="fdi-option-btn" data-oncflag="1">Da</button>
          <button type="button" class="fdi-option-btn" data-oncflag="0">Ne</button></div>
        <div class="form-hint" id="onc-flag-hint"></div>
        <button type="button" class="btn btn-sm" id="anam-cond-rest-no" style="margin-top:8px;">Ostale bolezni: ne</button>
        <div class="form-group" style="margin-top:12px;">${label("anam-other-diseases", "otherDiseases", "Druge bolezni", "(opis)")}
          <input type="text" id="anam-other-diseases" class="form-input" autocomplete="off" /></div>

        </section>
        <section data-comp="medication">
        <h3 class="anam-heading">Zdravila</h3>
        <div class="demo-grid">
          ${sel("anam-meds", "medications", "Jemlje zdravila", options(YES_NO))}
          ${num("anam-meds-count", "medicationCount", "Število zdravil", 'min="0" max="50" step="1"')}
        </div>
        <div data-field="anam-meds-classes">
          ${label("anam-med-classes", "medicationClasses", "Skupine zdravil")}
          <div class="anam-chips" id="anam-med-classes">
            ${MEDICATION_CLASSES.map((c) => `<button type="button" class="fdi-option-btn" data-med="${c}">${MEDICATION_LABELS[c]}</button>`).join("")}
          </div>
          <div id="anam-med-warn" class="anam-warn"></div>
          <div class="form-group" style="margin-top:12px;" data-field="anam-meds-names">${label("anam-meds-names", "medicationNames", "Imena in odmerki")}
            <textarea id="anam-meds-names" class="form-input" rows="2"></textarea></div>
        </div>
        <div class="form-group">${label("anam-meds-notes", "medicationNotes", "Opombe o zdravilih")}
          <textarea id="anam-meds-notes" class="form-input" rows="2"></textarea></div>

        </section>

        <div id="anam-fdi" class="perio-summary-box"></div>
        <p class="tab-help-footer">
          Kajenje izpolni vprašanje 3 in sladkorna bolezen vprašanje 4 vprašalnika FDI (HbA1c &lt; 7 % = urejen; brez HbA1c velja odgovor
          »urejen«). Pri kadilcu je za vprašanje 3 potrebno število cigaret na dan. Izobrazba se v tabeli zapiše tudi kot raven
          KLASIUS-SRV in koda 1–6 (OŠ … podiplomski). Pri boleznih ponoven dotik izbranega odgovora odgovor izbriše;
          nosečnost se pri moškem spolu ne prikaže. Ustna higiena in obiski pri zobozdravniku so na zavihku Stomatološka anamneza.
        </p>
      </div>
    `;

    const dental = `
      <div class="tab-content-inner">
        <h2>Stomatološka anamneza</h2>
        <p class="form-hint">Oznaka <span class="anam-src">P</span> pomeni podatek, ki ga navede preiskovanec.</p>

        <section data-comp="hygiene">
        <h3 class="anam-heading find-first-heading">Ustna higiena in oskrba</h3>
        <div class="demo-grid">
          ${num("anam-brushing", "brushingPerDay", "Umivanje zob na dan", 'min="0" max="5" step="1"')}
          ${sel("anam-fluoride", "fluorideToothpaste", "Zobna pasta s fluoridom", options(FLUORIDE_LABELS))}
          ${sel("anam-mouthwash", "mouthwash", "Ustna voda", options(FREQUENCY_LABELS))}
          ${sel("anam-idbrush", "interdentalBrush", "Medzobna ščetka", options(FREQUENCY_LABELS))}
          ${sel("anam-floss", "floss", "Zobna nitka", options(FREQUENCY_LABELS))}
          ${num("anam-dentist", "dentistVisitsPerYear", "Obiski zobozdravnika na leto", 'min="0" max="24" step="0.5"')}
          <div class="form-group">${label("anam-dentist-need", "dentistOnlyWhenNeeded", "Zobozdravnik")}
            <button type="button" class="fdi-option-btn" id="anam-dentist-need">Samo ob težavah</button></div>
          ${num("anam-cleanings", "cleaningsPerYear", "Profesionalna čiščenja na leto", 'min="0" max="12" step="0.5"')}
          ${sel("anam-perio-before", "periodontistBefore", "Že zdravljen/-a pri parodontologu", options(YES_NO))}
          ${num("anam-gp", "gpVisitsPerYear", "Obiski družinskega zdravnika na leto", 'min="0" max="52" step="0.5"')}
          ${num("anam-complaints", "complaintYears", "Trajanje težav (let)", 'min="0" max="90" step="0.5"')}
        </div>

        </section>
        <p class="tab-help-footer">
          Obiske na leto lahko vpišete tudi z decimalko (0,5 = vsako drugo leto); »Samo ob težavah« nadomesti število obiskov zobozdravnika.
        </p>
      </div>
    `;
    panel.innerHTML = this.part === "dental" ? dental : medical;

    for (const f of this.fields) {
      const el = this.field<HTMLInputElement>(f.id);
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => this.write());
    }

    panel.querySelector("#onc-flag-row")?.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-oncflag]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      e.stopPropagation();
      this.session.getOncology().flagged = b.dataset.oncflag === "1";
      this.session.touch();
      this.showOncologyFlag();
    });

    panel.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!btn || !this.session.hasSession()) return;
      const a = this.session.getAnamnesis();
      const val = btn.dataset.val === "1";
      if (btn.dataset.cond) {
        const c = btn.dataset.cond as SystemicCondition;
        a.conditions[c] = a.conditions[c] === val ? null : val;
      } else if (btn.dataset.preg) {
        a.pregnant = a.pregnant === val ? null : val;
      } else if (btn.dataset.med) {
        const c = btn.dataset.med as MedicationClass;
        a.medicationClasses[c] = !a.medicationClasses[c];
      } else if (btn.id === "anam-dentist-need") {
        a.dentistOnlyWhenNeeded = !a.dentistOnlyWhenNeeded;
        if (a.dentistOnlyWhenNeeded) this.field<HTMLInputElement>("anam-dentist").value = "";
      } else if (btn.id === "anam-cond-rest-no") {
        for (const c of SYSTEMIC_CONDITIONS) if (a.conditions[c] === null) a.conditions[c] = false;
      } else return;
      this.write();
    });
  }

  private field<T extends HTMLElement>(id: string): T {
    return this.panel?.querySelector(`#${id}`) as T;
  }

  /** Read the whole form, keep only what the answers ask, and pass smoking/diabetes on to the FDI questionnaire. */
  private write(): void {
    if (!this.session.hasSession()) return;
    const a = this.session.getAnamnesis();
    // Buttons write straight into the model; this part's form fields are read
    // here, and the other part's values are kept as they are
    const raw: Record<string, unknown> = {
      ...a,
      conditions: a.conditions,
      pregnant: this.session.getDemographics().sex === "male" ? null : a.pregnant,
      medicationClasses: a.medicationClasses,
      dentistOnlyWhenNeeded: a.dentistOnlyWhenNeeded,
    };
    for (const f of this.fields) {
      const v = this.field<HTMLInputElement>(f.id).value.trim();
      if (f.kind === "num") {
        const n = parseFloat(v.replace(",", "."));
        raw[f.key] = Number.isFinite(n) ? n : null;
      } else if (f.kind === "flag") raw[f.key] = v === "1" ? true : v === "0" ? false : null;
      else if (f.kind === "choice") raw[f.key] = v || null;
      else raw[f.key] = v;
    }
    Object.assign(a, normalizeAnamnesis(raw as Partial<AnamnesisData>));
    applyAnamnesisToFdi(a, this.session.getFdiQuestionnaire());
    this.session.touch();
    this.refresh(false);
  }

  /** The head-and-neck oncology check; "Da" shows the Onkologija tab (wireOncologyTab). */
  private showOncologyFlag(): void {
    if (!this.panel || !this.session.hasSession() || this.part !== "medical") return;
    const o = this.session.getOncology();
    this.panel.querySelectorAll<HTMLElement>("[data-oncflag]").forEach((b) => b.classList.toggle("selected", o.flagged === (b.dataset.oncflag === "1")));
    (this.panel.querySelector("#onc-flag-hint") as HTMLElement).textContent = o.flagged
      ? "Zavihek Onkologija je prikazan (za zavihkom Okluzija)."
      : hasOncologyData(o)
        ? "Zavihek Onkologija je skrit; vpisani onkološki podatki ostanejo shranjeni in se izvozijo, v poročilu pa niso prikazani."
        : "Ob »Da« se prikaže zavihek Onkologija (diagnoza, zdravljenje, obsevanje, faza pregleda).";
  }

  /** Show only the follow-up items the answers ask for, and the derived values. */
  private refresh(fill: boolean): void {
    this.showOncologyFlag();
    const a = this.session.getAnamnesis();
    if (fill) {
      for (const f of this.fields) {
        const v = a[f.key];
        this.field<HTMLInputElement>(f.id).value =
          v === null ? "" : f.kind === "flag" ? (v ? "1" : "0") : String(v);
      }
    }
    if (this.part === "dental") {
      (this.panel?.querySelector('[data-field="anam-dentist"]') as HTMLElement).style.display = a.dentistOnlyWhenNeeded ? "none" : "";
      this.field<HTMLElement>("anam-dentist-need").classList.toggle("selected", a.dentistOnlyWhenNeeded);
      return;
    }
    // The form's own answers decide what shows, so a half-typed follow-up is not hidden
    const val = (id: string) => this.field<HTMLInputElement>(id).value;
    const smoking = val("anam-smoking");
    const diabetes = val("anam-diabetes");
    const show: Record<string, boolean> = {
      "anam-cpd": smoking === "current" || smoking === "former",
      "anam-smoke-years": smoking === "current" || smoking === "former",
      "anam-quit-years": smoking === "former",
      "anam-dm-type": diabetes === "1",
      "anam-dm-controlled": diabetes === "1",
      "anam-hba1c": diabetes === "1",
      "anam-hba1c-date": diabetes === "1",
      "anam-glucose": diabetes !== "1",
      "anam-meds-count": val("anam-meds") === "1",
      "anam-meds-classes": val("anam-meds") === "1",
    };
    for (const [id, on] of Object.entries(show)) {
      (this.panel?.querySelector(`[data-field="${id}"]`) as HTMLElement).style.display = on ? "" : "none";
    }
    (this.panel?.querySelector('[data-row="pregnant"]') as HTMLElement).style.display =
      this.session.getDemographics().sex === "male" ? "none" : "";
    this.panel?.querySelectorAll<HTMLElement>("[data-cond], [data-preg]").forEach((b) => {
      const v = b.dataset.cond ? a.conditions[b.dataset.cond as SystemicCondition] : a.pregnant;
      b.classList.toggle("selected", v === (b.dataset.val === "1"));
    });
    this.panel?.querySelectorAll<HTMLElement>("[data-med]").forEach((b) =>
      b.classList.toggle("selected", a.medicationClasses[b.dataset.med as MedicationClass])
    );
    this.field<HTMLElement>("anam-med-warn").innerHTML = MEDICATION_CLASSES.filter((c) => a.medicationClasses[c] && MEDICATION_WARNINGS[c])
      .map((c) => `⚠ ${MEDICATION_LABELS[c]}: ${MEDICATION_WARNINGS[c]}`)
      .join("<br>");
    this.field<HTMLElement>("anam-cpd").previousElementSibling!.firstChild!.textContent =
      smoking === "former" ? "Cigaret na dan (prej)" : "Cigaret na dan";

    const bmi = computeBmi(a);
    this.field<HTMLElement>("anam-bmi").innerHTML =
      bmi === null ? "" : `ITM (BMI) <strong>${bmi.toFixed(1).replace(".", ",")} kg/m²</strong> — ${bmiBand(bmi)}`;

    const q3 = fdiSmokingFromAnamnesis(a);
    const q4 = fdiDiabetesFromAnamnesis(a);
    const fdiBox = this.field<HTMLElement>("anam-fdi");
    fdiBox.style.display = q3 || q4 ? "" : "none";
    fdiBox.innerHTML =
      `FDI vprašalnik: ` +
      [q3 ? `3. Kajenje — <strong>${FDI_SMOKING_TEXT[q3]}</strong>` : "", q4 ? `4. Diabetes — <strong>${FDI_DIABETES_TEXT[q4]}</strong>` : ""]
        .filter(Boolean)
        .join(" · ");
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh(true);
  }

  onDeactivate(): void {
    // Saved as typed
  }
}
