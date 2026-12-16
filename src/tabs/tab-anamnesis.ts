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
  ALLERGENS,
  ALLERGEN_LABELS,
  Allergen,
  ENDOCARDITIS_GROUP,
  ENDOCARDITIS_NOTE,
  EXTRA_CONDITIONS,
  EXTRA_CONDITION_GROUPS,
  EXTRA_CONDITION_LABELS,
  ExtraCondition,
  HANDEDNESS_LABELS,
  SAFETY_ITEMS,
  SAFETY_LABELS,
  SAFETY_PROMPTS,
  SafetyItem,
  applyAnamnesisToFdi,
  bmiBand,
  computeBmi,
  fdiDiabetesFromAnamnesis,
  fdiSmokingFromAnamnesis,
  normalizeAnamnesis,
} from "../model/anamnesis";
import {
  ANOMALY_LABELS, CLEFT_CLASS_LABELS, CongenitalData, GENETICS_LABELS, LAHSHAL_GRADE_LABELS, LAHSHAL_LETTERS, LAHSHAL_POSITIONS, LATERALITY_LABELS, SUTURE_LABELS, SYNDROME_LABELS,
  CLEFT_STATUS_LABELS, cleftHasSide, cleftName, cleftStatus, cranioName, cycleLahshal, dropConflictingLahshal, hasAnomaly, isSyndromic, lahshalGrades, normalizeCongenital,
} from "../model/congenital";
import { applyCongenital, congenitalEffects } from "../model/congenital-links";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";
import { hasOncologyData } from "../model/oncology";
import { DrugEntry, MedicationEntry, buildDrugIndex, classesForAtc, searchDrugs } from "../model/drugs";

const escHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function options(labels: Record<string, string>): string {
  return `<option value="">—</option>` + Object.entries(labels).map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
}

/** Congenital anomalies: a bound form of its own inside the tab (bound-form.ts). */
const CG = "cg";
const cg = boundHtml(CG);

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
  { id: "anam-due-date", key: "dueDate", kind: "text" },
  { id: "anam-allergies", key: "allergies", kind: "flag" },
  { id: "anam-allergy-text", key: "allergyText", kind: "text" },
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
  { id: "anam-gp", key: "gpVisitsPerYear", kind: "num", dental: true },
  { id: "anam-handedness", key: "handedness", kind: "choice", dental: true },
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
        <div class="form-group" data-field="anam-due-date" style="margin-top:8px;">${label("anam-due-date", "dueDate", "Predvideni datum poroda")}
          <input type="date" id="anam-due-date" class="form-input" /></div>
        <div class="anam-yn-row" id="onc-flag-row"><span class="anam-yn-label">Onkološki bolnik — glava in vrat</span>
          <button type="button" class="fdi-option-btn" data-oncflag="1">Da</button>
          <button type="button" class="fdi-option-btn" data-oncflag="0">Ne</button></div>
        <div class="form-hint" id="onc-flag-hint"></div>
        <button type="button" class="btn btn-sm" id="anam-cond-rest-no" style="margin-top:8px;">Ostale bolezni: ne</button>
        <div class="form-group" style="margin-top:12px;">${label("anam-other-diseases", "otherDiseases", "Druge bolezni", "(opis)")}
          <input type="text" id="anam-other-diseases" class="form-input" autocomplete="off" /></div>

        </section>
        <section data-comp="systemicExtra">
        <details class="anam-details" id="anam-extra">
          <summary>Razširjen seznam bolezni (vprašalnik o zdravju) <span id="anam-extra-count" class="form-hint"></span></summary>
          <p class="form-hint">Bolezni ali stanja, ki jih je preiskovanec imel ali jih ima. Sladkorna bolezen, visok krvni tlak in revmatske bolezni so na seznamu zgoraj.</p>
          ${EXTRA_CONDITION_GROUPS.map(
            (g) => `<h4 class="anam-subheading">${g.label}</h4>` + g.items.map((c) => ynRow("data-xcond", c, EXTRA_CONDITION_LABELS[c])).join("")
          ).join("")}
          <button type="button" class="btn btn-sm" id="anam-xcond-rest-no" style="margin-top:8px;">Ostale s tega seznama: ne</button>
        </details>
        <div id="anam-endo-warn" class="anam-warn"></div>
        </section>
        <section data-comp="congenital" id="anam-congenital">
        <h3 class="anam-heading">Prirojene nepravilnosti obraza in lobanje</h3>
        ${cg.yn("cleft", "Shiza (orofacialni razcep)")}
        ${cg.show("cleft", `
          ${cg.chipRow("pick", "cleftClass", "Vrsta shize", CLEFT_CLASS_LABELS)}
          ${cg.show("side", cg.chipRow("pick", "cleftSide", "Stran (pacientova)", LATERALITY_LABELS, "pr-grid3"), "")}
          <div class="dh-chip-row"><span class="form-label">LAHSHAL <span class="form-hint">(neobvezno)</span></span>
            <div class="lahshal-row">${LAHSHAL_LETTERS.map((l, i) => `<button type="button" class="fdi-option-btn" data-lahshal="${i}"></button>`).join("")}</div>
            <div class="lahshal-ends form-hint"><span>pacientova desna</span><span>pacientova leva</span></div>
            <p class="form-hint" id="anam-lahshal-code"></p>
            <p class="form-hint">Vsak dotik zamenja stopnjo: 3 popolna, 2 nepopolna, 1 najblažja oblika (mikrooblika, submukozna), 0 brez. Koda sama izbere vrsto in stran.</p></div>
          ${cg.textIn("cleftText", "Opis (neobvezno)", "Opis shize")}`)}
        ${cg.yn("craniosynostosis", "Kraniosinostoza")}
        ${cg.show("cranio", cg.chipRow("tog", "sutures", "Prizadeti šivi", SUTURE_LABELS))}
        ${cg.yn("syndrome", "Sindrom ali sekvenca")}
        ${cg.show("syndrome", `${cg.chipRow("tog", "syndromes", "Kateri", SYNDROME_LABELS)}
          ${cg.textIn("syndromeText", "Drug sindrom", "Drug sindrom")}`)}
        ${cg.yn("otherAnomalies", "Druge prirojene nepravilnosti")}
        ${cg.show("other", `${cg.chipRow("tog", "anomalies", "Kje", ANOMALY_LABELS)}
          ${cg.textIn("otherText", "Opis", "Druge prirojene nepravilnosti: opis")}`)}
        ${cg.show("genetics", `${cg.chipRow("pick", "genetics", "Genetsko testiranje", GENETICS_LABELS)}
          ${cg.show("geneticsText", cg.textIn("geneticsText", "Ugotovljena nepravilnost (gen, kromosom)", "Genetska ugotovitev"), "")}`)}
        <button type="button" class="btn btn-sm" id="anam-cg-rest-no" style="margin-top:8px;">Ostale prirojene nepravilnosti: ne</button>
        <div id="anam-cg-summary" class="perio-summary-box"></div>
        </section>
        <section data-comp="allergies">
        <h3 class="anam-heading">Alergije</h3>
        <div class="demo-grid">
          ${sel("anam-allergies", "allergies", "Alergije", options(YES_NO))}
        </div>
        <div data-field="anam-allergy-detail">
          ${label("anam-allergens", "allergens", "Na kaj")}
          <div class="anam-chips" id="anam-allergens">
            ${ALLERGENS.map((c) => `<button type="button" class="fdi-option-btn" data-allergen="${c}">${ALLERGEN_LABELS[c]}</button>`).join("")}
          </div>
          <div class="form-group" style="margin-top:8px;">${label("anam-allergy-text", "allergyText", "Snov in reakcija", "(opis)")}
            <input type="text" id="anam-allergy-text" class="form-input" autocomplete="off" placeholder="npr. amoksicilin – izpuščaj" /></div>
        </div>
        <div id="anam-allergy-warn" class="anam-warn"></div>
        </section>
        <section data-comp="safety">
        <h3 class="anam-heading">Varnostna vprašanja <span class="anam-src" title="Navede preiskovanec">P</span></h3>
        <div id="anam-safety">
          ${SAFETY_ITEMS.map(
            (c) =>
              ynRow("data-safe", c, SAFETY_LABELS[c]) +
              (SAFETY_PROMPTS[c]
                ? `<div class="anam-yn-detail" data-safe-detail="${c}"><input type="text" class="form-input" data-safe-text="${c}"
                    placeholder="${SAFETY_PROMPTS[c]}" aria-label="${SAFETY_LABELS[c]}: ${SAFETY_PROMPTS[c]}" autocomplete="off" /></div>`
                : "")
          ).join("")}
        </div>
        <div class="form-hint" id="anam-rt-hint"></div>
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
          <div class="form-group" style="margin-top:12px;" data-field="anam-meds-list">
            ${label("anam-med-name-0", "medicationList", "Zdravila in odmerki", "(s seznama CBZ ali prosto)")}
            <div id="anam-med-rows"></div>
            <button type="button" class="btn btn-sm" id="anam-med-add">+ Dodaj zdravilo</button></div>
          <div class="form-group" style="margin-top:12px;" data-field="anam-meds-names">${label("anam-meds-names", "medicationNames", "Druga zdravila", "(prosto besedilo)")}
            <textarea id="anam-meds-names" class="form-input" rows="2"></textarea></div>
        </div>
        <div class="form-group">${label("anam-meds-notes", "medicationNotes", "Opombe o zdravilih")}
          <textarea id="anam-meds-notes" class="form-input" rows="2"></textarea></div>

        </section>

        <div id="anam-fdi" class="perio-summary-box"></div>
        <p class="tab-help-footer">
          Kajenje izpolni vprašanje 3 in sladkorna bolezen vprašanje 4 vprašalnika FDI (HbA1c &lt; 7 % = urejen; brez HbA1c velja odgovor
          »urejen«). Pri kadilcu je za vprašanje 3 potrebno število cigaret na dan. Izobrazba se v tabeli zapiše tudi kot raven
          KLASIUS-SRV in koda 1–6 (OŠ … podiplomski). Zdravila: začnite pisati ime ali učinkovino in izberite s seznama
          Centralne baze zdravil (CBZ); izbira doda kodo ATC in označi skupino zdravila. Odmerek vpišite sami.
          Zdravilo, ki ga ni na seznamu, vpišite prosto. Pri boleznih ponoven dotik izbranega odgovora odgovor izbriše;
          nosečnost se pri moškem spolu ne prikaže. Razširjen seznam bolezni, alergije in varnostna vprašanja sledijo
          vprašalniku o zdravju Stomatološke klinike (OB 4729). Shiza in kraniosinostoza se vpišeta samo tukaj; vprašalnik CHASQ,
          ocena Huddart–Bodenham, 3D skeni in Telerentgen ju upoštevajo sami. Ustna higiena in obiski pri zobozdravniku so na zavihku Stomatološka anamneza.
        </p>
      </div>
    `;

    const dental = `
      <div class="tab-content-inner">
        <section data-comp="hygiene">
        <h3 class="anam-heading">Ustna higiena in oskrba</h3>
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
          ${num("anam-gp", "gpVisitsPerYear", "Obiski družinskega zdravnika na leto", 'min="0" max="52" step="0.5"')}
          ${sel("anam-handedness", "handedness", "Ročnost", options(HANDEDNESS_LABELS))}
        </div>

        </section>
        <p class="tab-help-footer">
          Obiske na leto lahko vpišete tudi z decimalko (0,5 = vsako drugo leto); »Samo ob težavah« nadomesti število obiskov zobozdravnika.
          Zdravljenje pri parodontologu je v preglednici Dosedanje zdravljenje, trajanje težav pa pri glavni težavi.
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
      this.refresh(false);
    });

    if (this.part === "medical") {
      this.initDrugPicker();
      this.initCongenital();
    }

    // The detail of a safety "yes" is written straight into the record
    panel.querySelector("#anam-safety")?.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      const key = el.dataset.safeText as SafetyItem | undefined;
      if (!key || !this.session.hasSession()) return;
      this.session.getAnamnesis().safetyText[key] = el.value;
      this.write();
    });

    panel.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!btn || !this.session.hasSession()) return;
      const a = this.session.getAnamnesis();
      if (btn.id === "anam-med-add") {
        a.medicationList.push({ name: "", atc: "", substance: "", dose: "" });
        this.write();
        this.renderMedRows();
        this.panel?.querySelector<HTMLInputElement>(`[data-med-name="${a.medicationList.length - 1}"]`)?.focus();
        return;
      }
      if (btn.dataset.medDel !== undefined) {
        a.medicationList.splice(Number(btn.dataset.medDel), 1);
        this.write();
        this.renderMedRows();
        return;
      }
      const val = btn.dataset.val === "1";
      if (btn.dataset.cond) {
        const c = btn.dataset.cond as SystemicCondition;
        a.conditions[c] = a.conditions[c] === val ? null : val;
      } else if (btn.dataset.preg) {
        a.pregnant = a.pregnant === val ? null : val;
      } else if (btn.dataset.xcond) {
        const c = btn.dataset.xcond as ExtraCondition;
        a.extraConditions[c] = a.extraConditions[c] === val ? null : val;
        // Taken back here, it goes from the congenital anomalies too
        if (c === "congenitalHeart" && a.extraConditions[c] !== true) a.congenital.anomalies.heart = false;
      } else if (btn.dataset.safe) {
        const c = btn.dataset.safe as SafetyItem;
        a.safety[c] = a.safety[c] === val ? null : val;
      } else if (btn.dataset.allergen) {
        const c = btn.dataset.allergen as Allergen;
        a.allergens[c] = !a.allergens[c];
      } else if (btn.id === "anam-xcond-rest-no") {
        for (const c of EXTRA_CONDITIONS) if (a.extraConditions[c] === null) a.extraConditions[c] = false;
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

  // ── Congenital anomalies ──

  /** The diagnosis as last drawn: what it was before a change */
  private congenitalBefore: CongenitalData | null = null;

  private initCongenital(): void {
    const box = this.field<HTMLElement>("anam-congenital");
    const record = () => this.session.getAnamnesis().congenital;
    wireBoundForm(box, {
      prefix: CG,
      ready: () => this.session.hasSession(),
      record,
      afterClick: (_kind, path) => {
        if (path === "cleftClass" || path === "cleftSide") dropConflictingLahshal(record());
      },
      otherClick: (b) => {
        const c = record();
        if (b.dataset.lahshal !== undefined) cycleLahshal(c, Number(b.dataset.lahshal));
        else if (b.id === "anam-cg-rest-no") {
          for (const k of ["cleft", "craniosynostosis", "syndrome", "otherAnomalies"] as const) if (c[k] === null) c[k] = false;
        } else return false;
        return true;
      },
      changed: () => {
        const a = this.session.getAnamnesis();
        // Through the whole record: a heart anomaly also answers the disease list
        Object.assign(a, normalizeAnamnesis(a));
        // CHASQ, Huddart–Bodenham, the 3D lists and Telerentgen follow the diagnosis
        applyCongenital(this.session.getSession(), this.congenitalBefore ?? normalizeCongenital(null));
        this.session.touch();
        this.refresh(false);
      },
    });
  }

  private paintCongenital(): void {
    const c = this.session.getAnamnesis().congenital;
    this.congenitalBefore = normalizeCongenital(JSON.parse(JSON.stringify(c)));
    const box = this.field<HTMLElement>("anam-congenital");
    paintBoundForm(box, CG, c, {
      cleft: c.cleft === true,
      side: cleftHasSide(c),
      cranio: c.craniosynostosis === true,
      syndrome: c.syndrome === true,
      other: c.otherAnomalies === true,
      genetics: hasAnomaly(c),
      geneticsText: c.genetics === "confirmed",
    });
    const grades = lahshalGrades(c.lahshal);
    box.querySelectorAll<HTMLButtonElement>("[data-lahshal]").forEach((b) => {
      const i = Number(b.dataset.lahshal);
      const g = grades ? grades[i] : 0;
      b.textContent = LAHSHAL_LETTERS[i] + g;
      b.classList.toggle("selected", g > 0);
      b.setAttribute("aria-label", `${LAHSHAL_POSITIONS[i]}: ${LAHSHAL_GRADE_LABELS[g]}`);
    });
    this.field<HTMLElement>("anam-lahshal-code").textContent = grades
      ? LAHSHAL_POSITIONS.map((p, i) => (grades[i] ? `${p} ${grades[i]}` : "")).filter(Boolean).join(", ")
      : "";
    const status = cleftStatus(c);
    const syndromic = isSyndromic(c);
    const dx = [
      c.cleft ? cleftName(c) + (status ? ` (${CLEFT_STATUS_LABELS[status]})` : "") : "",
      c.craniosynostosis ? cranioName(c) + (syndromic === null ? "" : syndromic ? " (sindromska)" : " (nesindromska)") : "",
    ].filter(Boolean);
    // Only for the tabs this app has (3D and Telerentgen are in the standalone app only)
    const effects = congenitalEffects(this.session.getSession()).filter((e) => document.querySelector(`.tab-btn[data-tab-id="${e.tab}"]`));
    const sum = this.field<HTMLElement>("anam-cg-summary");
    sum.style.display = dx.length ? "" : "none";
    sum.innerHTML =
      dx.map((t) => `<div><strong>${t}</strong></div>`).join("") +
      (effects.length ? `<div class="form-hint">Samodejno upoštevano:</div><ul class="anam-cg-effects">${effects.map((e) => `<li>${e.text}</li>`).join("")}</ul>` : "");
  }

  // ── Drug picker (P3): the CBZ list, like the settlement lookup on Preiskovanec ──

  private drugs: DrugEntry[] | null = null;
  private drugExportDate = "";
  private drugsLoading: Promise<void> | null = null;
  private drugSuggestions: DrugEntry[] = [];
  private activeDrug = -1;
  /** Row whose name field the suggestions belong to */
  private drugRow = -1;

  /** The list is a separate file, fetched the first time a name field is used; without it names are plain text. */
  private loadDrugs(): Promise<void> {
    if (!this.drugsLoading) {
      this.drugsLoading = import(/* webpackChunkName: "drugs" */ "../data/drugs-data")
        .then((mod) => {
          this.drugs = buildDrugIndex(mod.DRUG_ROWS, mod.DRUG_SUBSTANCES);
          this.drugExportDate = mod.DRUG_DATA_INFO.exportDate;
        })
        .catch(() => {
          this.drugsLoading = null;
        });
    }
    return this.drugsLoading;
  }

  private medEntry(row: number): MedicationEntry | null {
    return this.session.hasSession() ? this.session.getAnamnesis().medicationList[row] || null : null;
  }

  private initDrugPicker(): void {
    const rows = this.field<HTMLElement>("anam-med-rows");
    rows.addEventListener("focusin", (e) => {
      if ((e.target as HTMLElement).dataset.medName !== undefined) void this.loadDrugs();
    });
    rows.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      const row = Number(el.dataset.medName ?? el.dataset.medDose);
      const entry = this.medEntry(row);
      if (!entry) return;
      if (el.dataset.medName !== undefined) {
        // Typing over a picked medicine makes it free text again
        entry.name = el.value;
        entry.atc = "";
        entry.substance = "";
        this.showMedHint(row);
        void this.loadDrugs().then(() => {
          if (document.activeElement === el) this.showDrugSuggestions(row, el.value);
        });
      } else {
        entry.dose = el.value;
      }
      this.write();
    });
    rows.addEventListener("keydown", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.medName === undefined || !this.drugSuggestions.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = this.drugSuggestions.length;
        this.activeDrug = this.activeDrug < 0 ? (e.key === "ArrowDown" ? 0 : n - 1) : (this.activeDrug + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
        this.renderDrugSuggestions();
      } else if (e.key === "Enter" && this.activeDrug >= 0) {
        e.preventDefault();
        this.pickDrug(this.drugSuggestions[this.activeDrug]);
      } else if (e.key === "Escape") {
        this.hideDrugSuggestions();
      }
    });
    // Leaving the field closes the list; the delay lets a tap on an item land first
    // (only this row's list, and only if the field is not focused again: a quick move to the next row keeps its list)
    rows.addEventListener("focusout", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.medName === undefined) return;
      const row = Number(el.dataset.medName);
      window.setTimeout(() => {
        if (this.drugRow === row && document.activeElement !== el) this.hideDrugSuggestions();
      }, 200);
    });
    // pointerdown, not click: the choice is made before the field loses focus
    rows.addEventListener("pointerdown", (e) => {
      const item = (e.target as HTMLElement).closest("[data-drug]") as HTMLElement | null;
      if (!item) return;
      e.preventDefault();
      this.pickDrug(this.drugSuggestions[Number(item.dataset.drug)]);
    });
  }

  /** One row per medicine: name (with the list), dose, remove. */
  private renderMedRows(): void {
    const box = this.field<HTMLElement>("anam-med-rows");
    if (!box || !this.session.hasSession()) return;
    this.drugSuggestions = [];
    this.drugRow = -1;
    const list = this.session.getAnamnesis().medicationList;
    box.innerHTML = list
      .map(
        (m, i) => `<div class="anam-med-row">
          <div class="typeahead anam-med-name">
            <input type="text" id="anam-med-name-${i}" class="form-input" data-med-name="${i}" value="${escHtml(m.name)}"
              placeholder="Ime zdravila ali učinkovina" autocomplete="off" aria-label="Zdravilo ${i + 1}"
              role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="anam-med-list-${i}" />
            <div id="anam-med-list-${i}" class="typeahead-list" role="listbox" style="display:none"></div>
          </div>
          <input type="text" class="form-input anam-med-dose" data-med-dose="${i}" value="${escHtml(m.dose)}"
            placeholder="Odmerek, npr. 1 tbl zjutraj" autocomplete="off" aria-label="Odmerek ${i + 1}" />
          <button type="button" class="btn btn-sm anam-med-del" data-med-del="${i}" aria-label="Odstrani zdravilo ${i + 1}">✕</button>
          <div class="form-hint anam-med-hint" id="anam-med-hint-${i}"></div>
        </div>`
      )
      .join("");
    list.forEach((_, i) => this.showMedHint(i));
  }

  /** Under each name: the substance and ATC code of a listed medicine, or that it was typed. */
  private showMedHint(row: number): void {
    const hint = this.field<HTMLElement>(`anam-med-hint-${row}`);
    const m = this.medEntry(row);
    if (!hint || !m) return;
    hint.textContent = m.atc ? `${m.substance} · ATC ${m.atc}` : m.name.trim() ? "Prost vnos (ni izbrano s seznama CBZ)" : "";
  }

  private showDrugSuggestions(row: number, text: string): void {
    if (this.drugRow >= 0 && this.drugRow !== row) this.hideDrugSuggestions();
    this.drugRow = row;
    this.drugSuggestions = this.drugs ? searchDrugs(this.drugs, text) : [];
    this.activeDrug = -1;
    this.renderDrugSuggestions();
  }

  private renderDrugSuggestions(): void {
    if (this.drugRow < 0) return;
    const list = this.field<HTMLElement>(`anam-med-list-${this.drugRow}`);
    const input = this.field<HTMLInputElement>(`anam-med-name-${this.drugRow}`);
    if (!list || !input) return;
    list.innerHTML = this.drugSuggestions
      .map(
        (d, i) =>
          `<div class="typeahead-item${i === this.activeDrug ? " active" : ""}" role="option" data-drug="${i}">` +
          `<span class="typeahead-name">${escHtml(d.name)}</span><span class="typeahead-sub">${escHtml(d.substance)} · ${escHtml(d.atc)}</span></div>`
      )
      .join("");
    if (this.drugSuggestions.length) {
      list.innerHTML += `<div class="typeahead-note">Vir: Centralna baza zdravil (CBZ), izvoz ${escHtml(this.drugExportDate)}.
        Zdravilo, ki ga ni na seznamu, vpišite prosto.</div>`;
    }
    list.style.display = this.drugSuggestions.length ? "" : "none";
    input.setAttribute("aria-expanded", this.drugSuggestions.length ? "true" : "false");
  }

  private hideDrugSuggestions(): void {
    this.drugSuggestions = [];
    this.activeDrug = -1;
    this.renderDrugSuggestions();
    this.drugRow = -1;
  }

  /** A medicine from the list fills the name, ATC and substance, and ticks its medication class. */
  private pickDrug(d: DrugEntry): void {
    const row = this.drugRow;
    const entry = this.medEntry(row);
    if (!entry) return;
    entry.name = d.name;
    entry.atc = d.atc;
    entry.substance = d.substance;
    const a = this.session.getAnamnesis();
    for (const c of classesForAtc(d.atc)) a.medicationClasses[c] = true;
    this.field<HTMLInputElement>(`anam-med-name-${row}`).value = d.name;
    this.hideDrugSuggestions();
    this.showMedHint(row);
    this.write();
    this.panel?.querySelector<HTMLInputElement>(`[data-med-dose="${row}"]`)?.focus();
  }

  /** Read the whole form, keep only what the answers ask, and pass smoking/diabetes on to the FDI questionnaire. */
  private write(): void {
    if (!this.session.hasSession()) return;
    const a = this.session.getAnamnesis();
    // Buttons write straight into the model; this part's form fields are read
    // here, and the other part's values are kept as they are
    const raw: Record<string, unknown> = {
      ...a,
      medicationList: a.medicationList,
      conditions: a.conditions,
      pregnant: this.session.getDemographics().sex === "male" ? null : a.pregnant,
      medicationClasses: a.medicationClasses,
      dentistOnlyWhenNeeded: a.dentistOnlyWhenNeeded,
      extraConditions: a.extraConditions,
      allergens: a.allergens,
      safety: a.safety,
      safetyText: a.safetyText,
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
      if (this.part === "medical") {
        this.renderMedRows();
        // The longer list opens by itself when it holds answers
        this.field<HTMLDetailsElement>("anam-extra").open = EXTRA_CONDITIONS.some((c) => a.extraConditions[c] !== null);
      }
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
    this.paintCongenital();
    // Rows follow the list when it changed under them (medication answered "Ne" clears it)
    if (this.field<HTMLElement>("anam-med-rows").children.length !== a.medicationList.length) this.renderMedRows();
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
      "anam-allergy-detail": val("anam-allergies") === "1",
      "anam-due-date": a.pregnant === true && this.session.getDemographics().sex !== "male",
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
    this.panel?.querySelectorAll<HTMLElement>("[data-xcond]").forEach((b) =>
      b.classList.toggle("selected", a.extraConditions[b.dataset.xcond as ExtraCondition] === (b.dataset.val === "1"))
    );
    const extraYes = EXTRA_CONDITIONS.filter((c) => a.extraConditions[c] === true);
    const extraAnswered = EXTRA_CONDITIONS.filter((c) => a.extraConditions[c] !== null).length;
    this.field<HTMLElement>("anam-extra-count").textContent = extraAnswered
      ? `odgovorjeno ${extraAnswered} od ${EXTRA_CONDITIONS.length}${extraYes.length ? `, da: ${extraYes.length}` : ""}`
      : "";
    const heart = ENDOCARDITIS_GROUP.filter((c) => a.extraConditions[c] === true);
    this.field<HTMLElement>("anam-endo-warn").textContent = heart.length
      ? `⚠ ${heart.map((c) => EXTRA_CONDITION_LABELS[c]).join(", ")}: ${ENDOCARDITIS_NOTE}.`
      : "";
    this.panel?.querySelectorAll<HTMLElement>("[data-allergen]").forEach((b) =>
      b.classList.toggle("selected", a.allergens[b.dataset.allergen as Allergen])
    );
    this.field<HTMLElement>("anam-allergy-warn").textContent =
      a.allergies === true
        ? `⚠ Alergija: ${[...ALLERGENS.filter((c) => a.allergens[c]).map((c) => ALLERGEN_LABELS[c]), a.allergyText.trim()].filter(Boolean).join(", ") || "snov ni vpisana"}`
        : "";
    this.panel?.querySelectorAll<HTMLElement>("[data-safe]").forEach((b) =>
      b.classList.toggle("selected", a.safety[b.dataset.safe as SafetyItem] === (b.dataset.val === "1"))
    );
    this.panel?.querySelectorAll<HTMLElement>("[data-safe-detail]").forEach((box) => {
      const key = box.dataset.safeDetail as SafetyItem;
      box.style.display = a.safety[key] === true ? "" : "none";
      const input = box.querySelector("input") as HTMLInputElement;
      if (document.activeElement !== input) input.value = a.safetyText[key];
    });
    this.field<HTMLElement>("anam-rt-hint").textContent =
      a.safety.radiotherapyHeadNeck === true && !this.session.getOncology().flagged
        ? "Obsevanje glave ali vratu: označite zgoraj »Onkološki bolnik — glava in vrat«, da se prikaže zavihek Onkologija."
        : "";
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
