import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { PatientData } from "../model/types";
import { EXAM_TYPES, EXAM_TYPE_LABELS, normalizeExamType } from "../model/exam";
import {
  SEX_LABELS,
  SETTLEMENT_LABELS,
  STAT_REGIONS,
  SURS_SETTLEMENT_TYPES,
  SURS_SETTLEMENT_TYPE_LABELS,
  DEGURBA_LABELS,
  Sex,
  Settlement,
  StatRegion,
  SursSettlementType,
  ageFromBirthDate,
  effectiveAge,
  todayIso,
  fdiAgeBand,
  formatAge,
} from "../model/demographics";
import { DENTITIONS, DENTITION_LABELS, normalizeDentition } from "../model/dentition";
import { SettlementEntry, buildSettlementIndex, searchSettlements, settlementByCode } from "../model/settlements";

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function options(values: readonly string[], labels?: Record<string, string>): string {
  return `<option value="">—</option>` + values.map((v) => `<option value="${v}">${labels ? labels[v] : v}</option>`).join("");
}

export class PatientTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;

  // Form field references
  private dateInput: HTMLInputElement | null = null;
  private examTypeSelect: HTMLSelectElement | null = null;
  private checkupInput: HTMLInputElement | null = null;
  private firstNameInput: HTMLInputElement | null = null;
  private lastNameInput: HTMLInputElement | null = null;
  private codeInput: HTMLInputElement | null = null;
  private examinerFirstNameInput: HTMLInputElement | null = null;
  private examinerLastNameInput: HTMLInputElement | null = null;
  private validationBanner: HTMLElement | null = null;

  constructor(session: SessionState) {
    this.session = session;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>Podatki o preiskovancu</h2>
        <div id="patient-validation" class="validation-banner">
          Vnesite ime in priimek ali kodo preiskovanca.
        </div>
        <div class="form-group">
          <label class="form-label" for="patient-date">Datum pregleda</label>
          <input type="date" id="patient-date" class="form-input" />
        </div>
        <div class="form-group">
          <label class="form-label" for="patient-examtype">Pregled</label>
          <select id="patient-examtype" class="form-input">
            <option value="">— izberite —</option>
            ${EXAM_TYPES.map((t) => `<option value="${t}">${EXAM_TYPE_LABELS[t]}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="patient-checkup">Zaporedna številka pregleda <span class="form-hint">(neobvezno)</span></label>
          <input type="number" id="patient-checkup" class="form-input" min="1" max="999" step="1" inputmode="numeric" />
        </div>
        <div class="form-group">
          <label class="form-label" for="patient-firstname">Ime</label>
          <input type="text" id="patient-firstname" class="form-input" placeholder="Ime preiskovanca" autocomplete="off" />
        </div>
        <div class="form-group">
          <label class="form-label" for="patient-lastname">Priimek</label>
          <input type="text" id="patient-lastname" class="form-input" placeholder="Priimek preiskovanca" autocomplete="off" />
        </div>
        <p class="form-hint" style="text-align:center; margin: -8px 0 16px;">— ali —</p>
        <div class="form-group">
          <label class="form-label" for="patient-code">Koda preiskovanca</label>
          <input type="text" id="patient-code" class="form-input" placeholder="Šifra / koda" autocomplete="off" />
        </div>
        <hr style="margin: 16px 0; border: none; border-top: 1px solid #e0e0e0;" />
        <h3 style="font-size: 13px; color: #323130; margin-bottom: 8px;">Demografski podatki</h3>
        <div class="demo-grid">
          <div class="form-group">
            <label class="form-label" for="demo-dentition">Zobovje</label>
            <select id="demo-dentition" class="form-input">${DENTITIONS.map((v) => `<option value="${v}">${DENTITION_LABELS[v]}</option>`).join("")}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-sex">Spol</label>
            <select id="demo-sex" class="form-input">${options(Object.keys(SEX_LABELS), SEX_LABELS)}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-birth">Datum rojstva <span class="form-hint">(neobvezno)</span></label>
            <input type="date" id="demo-birth" class="form-input" />
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-age">Starost ob pregledu (leta)</label>
            <input type="number" id="demo-age" class="form-input" min="0" max="120" step="0.1" inputmode="decimal" />
            <div class="form-hint" id="demo-age-hint"></div>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-residence">Kraj bivanja</label>
            <div class="typeahead">
              <input type="text" id="demo-residence" class="form-input" placeholder="Začnite pisati ime naselja" autocomplete="off"
                role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="demo-residence-list" />
              <div id="demo-residence-list" class="typeahead-list" role="listbox" style="display:none"></div>
            </div>
            <div class="form-hint" id="demo-residence-hint"></div>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-municipality">Občina</label>
            <input type="text" id="demo-municipality" class="form-input" autocomplete="off" />
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-region">Statistična regija</label>
            <select id="demo-region" class="form-input">${options(STAT_REGIONS)}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-degurba">Stopnja urbanizacije občine <span class="form-hint">(DEGURBA)</span></label>
            <select id="demo-degurba" class="form-input">${options(["1", "2", "3"], { 1: "1 – " + DEGURBA_LABELS[1], 2: "2 – " + DEGURBA_LABELS[2], 3: "3 – " + DEGURBA_LABELS[3] })}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-surs-type">Tip naselja <span class="form-hint">(SURS)</span></label>
            <select id="demo-surs-type" class="form-input">${options(SURS_SETTLEMENT_TYPES, SURS_SETTLEMENT_TYPE_LABELS)}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="demo-settlement">Okolje bivanja</label>
            <select id="demo-settlement" class="form-input">${options(Object.keys(SETTLEMENT_LABELS), SETTLEMENT_LABELS)}</select>
          </div>
        </div>
        <p class="form-hint">Kraj bivanja: izbira s seznama naselij izpolni občino, statistično regijo, stopnjo urbanizacije
          in tip naselja; vse ostane mogoče popraviti. Tip naselja je izračunan iz števila prebivalcev v letu seznama
          in se s časom lahko spremeni. Kraj v tujini vpišite prosto in izberite regijo »Tujina«.
          Vir: SURS (naselja, občine, prebivalstvo, mestna naselja), Eurostat (stopnja urbanizacije).</p>
        <p class="form-hint">Zobovje določa zobe na vseh kartah (VPI/GBI, ICDAS, globine, zalivke, 3D): mlečni zobje
          so pod svojimi stalnimi nasledniki. Spol in starost izpolnita vprašanji 1 in 2 vprašalnika FDI; spol določa
          tabelo za izračun parodontalne rane.</p>
        <hr style="margin: 16px 0; border: none; border-top: 1px solid #e0e0e0;" />
        <h3 style="font-size: 13px; color: #323130; margin-bottom: 8px;">Izvajalec pregleda</h3>
        <div class="form-group">
          <label class="form-label" for="examiner-firstname">Ime izvajalca</label>
          <input type="text" id="examiner-firstname" class="form-input" placeholder="Ime" autocomplete="off" />
        </div>
        <div class="form-group">
          <label class="form-label" for="examiner-lastname">Priimek izvajalca</label>
          <input type="text" id="examiner-lastname" class="form-input" placeholder="Priimek" autocomplete="off" />
        </div>
        <div class="form-group">
          <label class="form-label" for="examiner-position">Naziv ali delovno mesto <span class="form-hint">(neobvezno)</span></label>
          <input type="text" id="examiner-position" class="form-input" placeholder="npr. zobozdravnik, specializant" autocomplete="off" />
        </div>
        <div class="form-group">
          <label class="form-label" for="examiner-institution">Ustanova <span class="form-hint">(neobvezno)</span></label>
          <input type="text" id="examiner-institution" class="form-input" autocomplete="off" />
        </div>
        <p class="form-hint">Podatke o izvajalcu lahko shranite v svoj profil (zavihek Začetek); novi pregledi jih potem že vsebujejo.</p>
        <p class="tab-help-footer">
          Vnesite datum pregleda in podatke o preiskovancu. Obvezno je ime in priimek ali koda preiskovanca.
        </p>
      </div>
    `;

    this.dateInput = panel.querySelector("#patient-date") as HTMLInputElement;
    this.examTypeSelect = panel.querySelector("#patient-examtype") as HTMLSelectElement;
    this.checkupInput = panel.querySelector("#patient-checkup") as HTMLInputElement;
    // Saved as soon as they change, like the demographics
    this.examTypeSelect.addEventListener("change", () => this.writeExam());
    this.checkupInput.addEventListener("input", () => this.writeExam());
    this.firstNameInput = panel.querySelector("#patient-firstname") as HTMLInputElement;
    this.lastNameInput = panel.querySelector("#patient-lastname") as HTMLInputElement;
    this.codeInput = panel.querySelector("#patient-code") as HTMLInputElement;
    this.examinerFirstNameInput = panel.querySelector("#examiner-firstname") as HTMLInputElement;
    this.examinerLastNameInput = panel.querySelector("#examiner-lastname") as HTMLInputElement;
    this.validationBanner = panel.querySelector("#patient-validation") as HTMLElement;

    // Live validation on input
    const validate = () => this.validateAndShow();
    this.firstNameInput.addEventListener("input", validate);
    this.lastNameInput.addEventListener("input", validate);
    this.codeInput.addEventListener("input", validate);

    // Saved as typed: the app may be closed or lock itself while this tab is open
    for (const id of ["patient-date", "patient-firstname", "patient-lastname", "patient-code", "examiner-firstname", "examiner-lastname", "examiner-position", "examiner-institution"]) {
      this.field<HTMLInputElement>(id).addEventListener("input", () => this.writeToSession());
    }

    for (const id of ["demo-sex", "demo-birth", "demo-age", "demo-residence", "demo-municipality", "demo-settlement", "demo-region", "demo-degurba", "demo-surs-type"]) {
      const el = panel.querySelector(`#${id}`) as HTMLInputElement;
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => this.writeDemographics(id));
    }
    this.initResidenceLookup();
    (panel.querySelector("#demo-dentition") as HTMLSelectElement).addEventListener("change", (e) => {
      if (!this.session.hasSession()) return;
      this.session.setDentition(normalizeDentition((e.target as HTMLSelectElement).value));
    });
  }

  // ── Settlement lookup on "Kraj bivanja" ──────────────────────────

  private settlements: SettlementEntry[] | null = null;
  /** Year of the loaded settlement list (population on 1 January). */
  private settlementYear = "";
  private settlementsLoading: Promise<void> | null = null;
  private suggestions: SettlementEntry[] = [];
  private activeSuggestion = -1;

  /** The list is a separate file, fetched the first time the field is used; without it the field is plain text. */
  private loadSettlements(): Promise<void> {
    if (!this.settlementsLoading) {
      this.settlementsLoading = import(/* webpackChunkName: "settlements" */ "../data/settlements-data")
        .then((mod) => {
          this.settlements = buildSettlementIndex(mod.MUNICIPALITY_ROWS);
          this.settlementYear = mod.SETTLEMENT_DATA_INFO.sursYear;
          this.showResidenceHint();
        })
        .catch(() => {
          this.settlementsLoading = null;
        });
    }
    return this.settlementsLoading;
  }

  private initResidenceLookup(): void {
    const input = this.field<HTMLInputElement>("demo-residence");
    const list = this.field<HTMLElement>("demo-residence-list");
    input.addEventListener("focus", () => void this.loadSettlements());
    input.addEventListener("input", () => {
      void this.loadSettlements().then(() => {
        if (document.activeElement === input) this.showSuggestions(input.value);
      });
    });
    input.addEventListener("keydown", (e) => {
      if (!this.suggestions.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = this.suggestions.length;
        this.activeSuggestion = (this.activeSuggestion + (e.key === "ArrowDown" ? 1 : n - 1) + (this.activeSuggestion < 0 && e.key === "ArrowUp" ? 1 : 0)) % n;
        this.renderSuggestions();
      } else if (e.key === "Enter" && this.activeSuggestion >= 0) {
        e.preventDefault();
        this.pickSettlement(this.suggestions[this.activeSuggestion]);
      } else if (e.key === "Escape") {
        this.hideSuggestions();
      }
    });
    // Leaving the field closes the list; the delay lets a tap on an item land first
    input.addEventListener("blur", () => window.setTimeout(() => this.hideSuggestions(), 200));
    // pointerdown, not click: the choice is made before the field loses focus
    list.addEventListener("pointerdown", (e) => {
      const item = (e.target as HTMLElement).closest("[data-index]") as HTMLElement | null;
      if (!item) return;
      e.preventDefault();
      this.pickSettlement(this.suggestions[Number(item.dataset.index)]);
    });
  }

  private showSuggestions(text: string): void {
    this.suggestions = this.settlements ? searchSettlements(this.settlements, text) : [];
    this.activeSuggestion = -1;
    this.renderSuggestions();
  }

  private renderSuggestions(): void {
    const input = this.field<HTMLInputElement>("demo-residence");
    const list = this.field<HTMLElement>("demo-residence-list");
    list.innerHTML = this.suggestions
      .map(
        (e, i) =>
          `<div class="typeahead-item${i === this.activeSuggestion ? " active" : ""}" role="option" data-index="${i}">` +
          `<span class="typeahead-name">${escHtml(e.name)}</span><span class="typeahead-sub">občina ${escHtml(e.municipality)} · ${escHtml(e.region)}</span>` +
          `<span class="typeahead-sub">${escHtml(SURS_SETTLEMENT_TYPE_LABELS[e.sursType])}</span></div>`
      )
      .join("");
    // What the type rests on, and from which year
    if (this.suggestions.length) {
      list.innerHTML += `<div class="typeahead-note">Tip naselja je izračunan iz podatkov SURS o prebivalstvu 1. 1. ${escHtml(this.settlementYear)}
        (in seznama mestnih naselij); s časom se lahko spremeni. Po izbiri ga lahko popravite.</div>`;
    }
    list.style.display = this.suggestions.length ? "" : "none";
    input.setAttribute("aria-expanded", this.suggestions.length ? "true" : "false");
  }

  private hideSuggestions(): void {
    this.suggestions = [];
    this.activeSuggestion = -1;
    if (this.panel) this.renderSuggestions();
  }

  /** A settlement from the list fills in the občina, the region, DEGURBA and the settlement type; all stay editable. */
  private pickSettlement(e: SettlementEntry): void {
    this.field<HTMLInputElement>("demo-residence").value = e.name;
    this.field<HTMLInputElement>("demo-municipality").value = e.municipality;
    this.field<HTMLSelectElement>("demo-region").value = e.region;
    this.field<HTMLSelectElement>("demo-degurba").value = String(e.degurba);
    this.field<HTMLSelectElement>("demo-surs-type").value = e.sursType;
    this.hideSuggestions();
    if (this.session.hasSession()) {
      const d = this.session.getDemographics();
      d.settlementCode = e.code;
      d.settlementDataYear = this.settlementYear;
    }
    this.writeDemographics("demo-pick");
  }

  /** Says whether the residence is one from the list. */
  private showResidenceHint(): void {
    const hint = this.field<HTMLElement>("demo-residence-hint");
    if (!hint || !this.session.hasSession()) return;
    const d = this.session.getDemographics();
    const e = d.settlementCode && this.settlements ? settlementByCode(this.settlements, d.settlementCode) : null;
    hint.textContent = d.settlementCode
      ? `S seznama SURS${d.settlementDataYear ? ` (podatki ${d.settlementDataYear})` : ""}, šifra naselja ${d.settlementCode}${e && e.name !== d.residence ? ` (${e.name})` : ""}`
      : d.residence
        ? "Prost vnos (ni izbrano s seznama naselij)"
        : "";
  }

  private readExam(patient: PatientData): void {
    patient.examType = normalizeExamType(this.examTypeSelect?.value);
    const n = parseInt(this.checkupInput?.value || "", 10);
    patient.checkup = Number.isFinite(n) && n > 0 ? n : null;
  }

  private writeExam(): void {
    if (!this.session.hasSession()) return;
    this.readExam(this.session.getPatient());
    this.session.touch();
  }

  private field<T extends HTMLElement>(id: string): T {
    return this.panel?.querySelector(`#${id}`) as T;
  }

  /** Demographics are saved as they are typed, and passed on to the FDI questionnaire. */
  private writeDemographics(changed?: string): void {
    if (!this.session.hasSession()) return;
    const d = this.session.getDemographics();
    d.sex = (this.field<HTMLSelectElement>("demo-sex").value || null) as Sex | null;
    d.birthDate = this.field<HTMLInputElement>("demo-birth").value;
    if (changed === "demo-birth") {
      // A birth date fills in the age, as of today; clearing it keeps the age
      const fromBirth = ageFromBirthDate(d.birthDate, todayIso());
      if (fromBirth !== null) d.ageYears = fromBirth;
    } else if (changed === "demo-age") {
      // An age alone never fills in a birth date
      const typed = parseFloat(this.field<HTMLInputElement>("demo-age").value.replace(",", "."));
      d.ageYears = Number.isFinite(typed) ? typed : null;
    }
    d.residence = this.field<HTMLInputElement>("demo-residence").value.trim();
    // Typing over a picked settlement makes it free text again; the fields it filled in stay
    if (changed === "demo-residence") {
      d.settlementCode = "";
      d.settlementDataYear = "";
    }
    d.municipality = this.field<HTMLInputElement>("demo-municipality").value.trim();
    d.settlement = (this.field<HTMLSelectElement>("demo-settlement").value || null) as Settlement | null;
    d.region = (this.field<HTMLSelectElement>("demo-region").value || null) as StatRegion | null;
    d.sursType = (this.field<HTMLSelectElement>("demo-surs-type").value || null) as SursSettlementType | null;
    const degurba = Number(this.field<HTMLSelectElement>("demo-degurba").value);
    d.degurba = degurba >= 1 && degurba <= 3 ? degurba : null;
    this.showResidenceHint();

    const age = effectiveAge(d);
    const fdi = this.session.getFdiQuestionnaire();
    if (d.sex) fdi.gender = d.sex;
    if (age !== null) fdi.age = fdiAgeBand(age);
    this.session.touch();
    this.showAge(changed !== "demo-age");
  }

  /** With a valid birth date the age comes from it and the age field is locked. */
  private showAge(fillField = true): void {
    const d = this.session.getDemographics();
    const fromBirth = ageFromBirthDate(d.birthDate, todayIso()) !== null;
    const ageInput = this.field<HTMLInputElement>("demo-age");
    ageInput.disabled = fromBirth;
    if (fillField) ageInput.value = d.ageYears === null ? "" : String(d.ageYears);
    this.field<HTMLElement>("demo-age-hint").textContent =
      d.ageYears === null ? "" : `${formatAge(d.ageYears)}${fromBirth ? " — izračunano iz datuma rojstva na današnji dan" : ""}`;
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    const patient = this.session.getPatient();
    const examiner = this.session.getExaminer();

    if (this.dateInput) this.dateInput.value = patient.date;
    if (this.examTypeSelect) this.examTypeSelect.value = patient.examType || "";
    if (this.checkupInput) this.checkupInput.value = patient.checkup ? String(patient.checkup) : "";
    if (this.firstNameInput) this.firstNameInput.value = patient.firstName;
    if (this.lastNameInput) this.lastNameInput.value = patient.lastName;
    if (this.codeInput) this.codeInput.value = patient.code;
    if (this.examinerFirstNameInput) this.examinerFirstNameInput.value = examiner.firstName;
    if (this.examinerLastNameInput) this.examinerLastNameInput.value = examiner.lastName;
    this.field<HTMLInputElement>("examiner-position").value = examiner.position || "";
    this.field<HTMLInputElement>("examiner-institution").value = examiner.institution || "";

    const d = this.session.getDemographics();
    this.field<HTMLSelectElement>("demo-sex").value = d.sex || "";
    this.field<HTMLInputElement>("demo-birth").value = d.birthDate;
    this.field<HTMLInputElement>("demo-age").value = d.ageYears === null ? "" : String(d.ageYears);
    this.field<HTMLInputElement>("demo-residence").value = d.residence;
    this.field<HTMLSelectElement>("demo-settlement").value = d.settlement || "";
    this.field<HTMLSelectElement>("demo-region").value = d.region || "";
    this.field<HTMLInputElement>("demo-municipality").value = d.municipality;
    this.field<HTMLSelectElement>("demo-surs-type").value = d.sursType || "";
    this.field<HTMLSelectElement>("demo-degurba").value = d.degurba ? String(d.degurba) : "";
    this.hideSuggestions();
    this.showResidenceHint();
    this.field<HTMLSelectElement>("demo-dentition").value = d.dentition;
    this.showAge();

    this.validateAndShow();
  }

  onDeactivate(): void {
    this.writeToSession();
  }

  private writeToSession(): void {
    if (!this.session.hasSession()) return;
    const patient = this.session.getPatient();
    const before = JSON.stringify([patient, this.session.getExaminer()]);
    patient.date = this.dateInput?.value || patient.date;
    this.readExam(patient);
    patient.firstName = this.firstNameInput?.value.trim() || "";
    patient.lastName = this.lastNameInput?.value.trim() || "";
    patient.code = this.codeInput?.value.trim() || "";

    const examiner = this.session.getExaminer();
    examiner.firstName = this.examinerFirstNameInput?.value.trim() || "";
    examiner.lastName = this.examinerLastNameInput?.value.trim() || "";
    examiner.position = this.field<HTMLInputElement>("examiner-position").value.trim();
    examiner.institution = this.field<HTMLInputElement>("examiner-institution").value.trim();
    // Looking at the tab is not a change
    if (JSON.stringify([patient, examiner]) !== before) this.session.touch();
  }

  private validateAndShow(): void {
    const firstName = this.firstNameInput?.value.trim() || "";
    const lastName = this.lastNameInput?.value.trim() || "";
    const code = this.codeInput?.value.trim() || "";

    const isValid = (firstName !== "" && lastName !== "") || code !== "";

    if (this.validationBanner) {
      this.validationBanner.classList.toggle("visible", !isValid);
    }
  }
}
