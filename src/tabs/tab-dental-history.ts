import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  AGE_UNIT_LABELS,
  CHILD_DISEASES,
  CHILD_DISEASE_LABELS,
  CHILD_HABITS,
  CHILD_HABIT_LABELS,
  DENTAL_HISTORY_SOURCE,
  DURATION_UNIT_LABELS,
  DentalHistoryData,
  FAMILY_ITEMS,
  FAMILY_ITEM_LABELS,
  ORTHO_APPLIANCE_LABELS,
  PAIN_CHARACTER_LABELS,
  PAIN_FREQUENCY_LABELS,
  PAIN_LOCALISATION_LABELS,
  PAIN_QUALITY_LABELS,
  PAIN_RELIEF_LABELS,
  PAIN_STATUS_LABELS,
  PAIN_TRIGGER_LABELS,
  PERIODONTAL_ROW_LABEL,
  PREVIOUS_TREATMENTS,
  PREVIOUS_TREATMENT_LABELS,
  PreviousTreatment,
  RELATIVES,
  RELATIVE_LABELS,
  normalizeDentalHistory,
  painHasDetails,
  sugarIntakesPerDay,
} from "../model/dental-history";

/**
 * Stomatološka anamneza beside the oral hygiene block (plan P3). The tab is a
 * stack (CompositeTabController): this controller's "top" part (chief
 * complaint, pain, previous treatment), the hygiene block of
 * AnamnesisTabController, then this controller's "bottom" part (diet, habits,
 * family history, development).
 *
 * Fields are bound by attribute to a path in DentalHistoryData:
 * - `data-dh`        an input, textarea or select;
 * - `data-dh-yn`     a Da / Ne pair (a second tap clears the answer);
 * - `data-dh-tog`    an on / off chip;
 * - `data-dh-pick`   one of several chips (a second tap clears);
 * - `data-dh-cycle`  a family-grid cell: empty → da → ne → empty;
 * - `data-dh-show`   a block shown only while its condition holds.
 * Three answers belong to other records and are written there: bruxism
 * (FindingsData flag), "treated by a periodontist" and the duration of the
 * complaints (AnamnesisData).
 */
export type DentalHistoryPart = "top" | "bottom";

const P = ` <span class="anam-src" title="Navede preiskovanec">P</span>`;
const src = (key: keyof DentalHistoryData) => (DENTAL_HISTORY_SOURCE[key] === "patient" ? P : "");

const opts = (labels: Record<string, string>, empty = true) =>
  (empty ? `<option value="">—</option>` : "") + Object.entries(labels).map(([v, l]) => `<option value="${v}">${l}</option>`).join("");

const yn = (path: string, text: string) => `<div class="anam-yn-row"><span class="anam-yn-label">${text}</span>
  <button type="button" class="fdi-option-btn" data-dh-yn="${path}" data-val="1">Da</button>
  <button type="button" class="fdi-option-btn" data-dh-yn="${path}" data-val="0">Ne</button></div>`;

const textIn = (path: string, placeholder: string, aria: string) =>
  `<input type="text" class="form-input" data-dh="${path}" placeholder="${placeholder}" aria-label="${aria}" autocomplete="off" />`;

const numIn = (path: string, attrs: string, aria: string) =>
  `<input type="number" class="form-input" data-dh="${path}" ${attrs} inputmode="decimal" aria-label="${aria}" />`;

const numGroup = (path: string, text: string, attrs: string, mark = "") =>
  `<div class="form-group"><label class="form-label">${text}${mark}
    <input type="number" class="form-input" data-dh="${path}" ${attrs} inputmode="decimal" /></label></div>`;

const textGroup = (path: string, text: string, rows: number, mark = "", hint = "") =>
  `<div class="form-group"><label class="form-label">${text}${mark}${hint ? ` <span class="form-hint">${hint}</span>` : ""}
    <textarea class="form-input" data-dh="${path}" rows="${rows}"></textarea></label></div>`;

/** A labelled line of chips: one choice (`pick`) or any number (`tog`). */
const chipRow = (kind: "pick" | "tog", path: string, text: string, labels: Record<string, string>, cls = "") =>
  `<div class="dh-chip-row"><span class="form-label">${text}</span>
    <div class="anam-chips ${cls}">${Object.entries(labels)
      .map(([v, l]) =>
        kind === "pick"
          ? `<button type="button" class="fdi-option-btn" data-dh-pick="${path}" data-val="${v}">${l}</button>`
          : `<button type="button" class="fdi-option-btn" data-dh-tog="${path}.${v}">${l}</button>`
      )
      .join("")}</div></div>`;

const INTENSITY = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [String(i), String(i)]));

/** Previous-treatment rows in the order of the table; "periodontal" is the row bound to the anamnesis record. */
const PREVIOUS_ORDER: (PreviousTreatment | "periodontal")[] = [
  "anaesthesia", "extractions", "oralSurgery", "periodontal", "endodontic", "fixedProsthetics", "removableProsthetics", "splint", "orthodontic",
];

function previousRow(t: PreviousTreatment | "periodontal"): string {
  if (t === "periodontal") {
    return `<div class="anam-yn-row"><span class="anam-yn-label">${PERIODONTAL_ROW_LABEL}</span>
      <button type="button" class="fdi-option-btn" data-dh-perio="1">Da</button>
      <button type="button" class="fdi-option-btn" data-dh-perio="0">Ne</button></div>
      <div class="anam-yn-detail" data-dh-show="perio">${textIn("periodontalText", "Kdaj, kaj", `${PERIODONTAL_ROW_LABEL}: kdaj, kaj`)}</div>`;
  }
  const label = PREVIOUS_TREATMENT_LABELS[t];
  const extra =
    t === "orthodontic"
      ? `<select class="form-input" data-dh="orthoAppliance" aria-label="Vrsta ortodontskega aparata"><option value="">Vrsta aparata —</option>${opts(ORTHO_APPLIANCE_LABELS, false)}</select>`
      : "";
  const prompt = t === "orthodontic" ? "Kdaj, trajanje" : t === "anaesthesia" ? "Posebnosti, zapleti" : "Kateri, kdaj";
  return `${yn(`previous.${t}.had`, label)}
    <div class="anam-yn-detail" data-dh-show="previous.${t}">${extra}${textIn(`previous.${t}.text`, prompt, `${label}: ${prompt.toLowerCase()}`)}</div>`;
}

const TOP = `
  <div class="tab-content-inner">
    <h2>Stomatološka anamneza</h2>
    <p class="form-hint">Oznaka <span class="anam-src">P</span> pomeni podatek, ki ga navede preiskovanec.</p>

    <section data-comp="complaint">
    <h3 class="anam-heading find-first-heading">Glavna težava in sedanja bolezen</h3>
    ${textGroup("chiefComplaint", "Glavna težava", 2, src("chiefComplaint"), "(razlog za obisk, z besedami preiskovanca)")}
    ${textGroup("presentIllness", "Sedanja bolezen", 3, src("presentIllness"), "(začetek, potek, dosedanji ukrepi)")}
    <div class="demo-grid">
      <div class="form-group"><label class="form-label" for="dh-complaint-years">Trajanje težav (let)${P}</label>
        <input type="number" id="dh-complaint-years" class="form-input" min="0" max="90" step="0.5" inputmode="decimal" /></div>
    </div>
    </section>

    <section data-comp="pain">
    <h3 class="anam-heading">Anamneza bolečine${P}</h3>
    ${chipRow("pick", "pain.status", "Status", PAIN_STATUS_LABELS)}
    ${chipRow("pick", "pain.frequency", "Bolečina", PAIN_FREQUENCY_LABELS)}
    <div data-dh-show="painDetails">
      ${chipRow("pick", "pain.intensity", "Jakost (0 = brez bolečine, 10 = najhujša)", INTENSITY, "dh-intensity")}
      ${chipRow("pick", "pain.quality", "Kvaliteta", PAIN_QUALITY_LABELS)}
      ${chipRow("pick", "pain.localisation", "Omejenost", PAIN_LOCALISATION_LABELS)}
      ${chipRow("tog", "pain.character", "Opis", PAIN_CHARACTER_LABELS)}
      <div class="dh-chip-row"><span class="form-label">Trajanje</span>
        <div class="dh-pair">${numIn("pain.duration", 'min="0" max="999" step="1"', "Trajanje bolečine")}
          <select class="form-input" data-dh="pain.durationUnit" aria-label="Enota trajanja bolečine">${opts(DURATION_UNIT_LABELS)}</select></div></div>
      ${chipRow("tog", "pain.triggers", "Izzvana z", PAIN_TRIGGER_LABELS)}
      ${chipRow("tog", "pain.relief", "Ublažena z", PAIN_RELIEF_LABELS)}
      <div class="form-group"><label class="form-label">Mesto bolečine <span class="form-hint">(zob ali predel)</span>
        ${textIn("pain.site", "npr. 36, spodaj levo", "Mesto bolečine")}</label></div>
      <div class="form-group"><label class="form-label">Opombe o bolečini
        ${textIn("pain.notes", "", "Opombe o bolečini")}</label></div>
    </div>
    </section>

    <section data-comp="previousTreatment">
    <h3 class="anam-heading">Dosedanje zdravljenje${P}</h3>
    <div id="dh-previous">${PREVIOUS_ORDER.map(previousRow).join("")}</div>
    <button type="button" class="btn btn-sm" id="dh-previous-rest-no" style="margin-top:8px;">Ostalo: ne</button>
    <h4 class="anam-subheading">Poškodbe</h4>
    ${yn("trauma.had", "Poškodbe zob, čeljusti ali glave")}
    <div class="anam-yn-detail" data-dh-show="trauma"><div class="dh-pair">
      ${numIn("trauma.ageYears", 'min="0" max="120" step="0.5" placeholder="Starost (let)"', "Poškodba: starost v letih")}
      ${textIn("trauma.text", "Kdaj in mesto poškodbe", "Poškodba: kdaj in mesto")}</div></div>
    </section>
  </div>
`;

const BOTTOM = `
  <div class="tab-content-inner">
    <section data-comp="diet">
    <h3 class="anam-heading">Prehrana${P}</h3>
    <div class="demo-grid">
      ${numGroup("mealsPerDay", "Glavni obroki na dan", 'min="0" max="12" step="1"')}
      ${numGroup("sugarSnacksPerDay", "Sladki prigrizki med obroki na dan", 'min="0" max="30" step="1"')}
      ${numGroup("sweetDrinksPerDay", "Sladke ali kisle pijače na dan", 'min="0" max="30" step="1"')}
    </div>
    <div id="dh-sugar" class="perio-wound-bar"></div>
    ${textGroup("dietNotes", "Opombe o prehrani", 2, "", "(npr. prigrizki pred spanjem, nočno hranjenje)")}
    </section>

    <section data-comp="habits">
    <h3 class="anam-heading">Navade in parafunkcije${P}</h3>
    <div class="anam-yn-row" data-row="bruxism"><span class="anam-yn-label">Bruksizem (škripanje ali stiskanje zob)</span>
      <button type="button" class="fdi-option-btn" data-dh-bx="1">Da</button>
      <button type="button" class="fdi-option-btn" data-dh-bx="0">Ne</button></div>
    <div class="anam-yn-detail" data-dh-show="bruxism"><div class="anam-chips">
      <button type="button" class="fdi-option-btn" data-dh-tog="bruxismNight">Nočno</button>
      <button type="button" class="fdi-option-btn" data-dh-tog="bruxismDay">Dnevno</button></div></div>
    ${yn("nailBiting", "Grizenje nohtov")}
    <div class="form-group" style="margin-top:8px;"><label class="form-label">Druge razvade
      ${textIn("otherHabits", "npr. grizenje svinčnika, ustnic", "Druge razvade")}</label></div>
    <h4 class="anam-subheading">Navade v otroštvu</h4>
    ${CHILD_HABITS.map(
      (h) => `${yn(`childHabits.${h}.had`, CHILD_HABIT_LABELS[h])}
      <div class="anam-yn-detail" data-dh-show="childHabits.${h}"><div class="dh-until">
        ${numIn(`childHabits.${h}.until`, 'min="0" max="240" step="0.5" placeholder="Do starosti"', `${CHILD_HABIT_LABELS[h]}: do starosti`)}
        <select class="form-input" data-dh="childHabits.${h}.unit" aria-label="${CHILD_HABIT_LABELS[h]}: enota starosti">${opts(AGE_UNIT_LABELS, false)}</select>
        <button type="button" class="fdi-option-btn" data-dh-tog="childHabits.${h}.ongoing">Še traja</button></div></div>`
    ).join("")}
    </section>

    <section data-comp="familyHistory">
    <h3 class="anam-heading">Družinska anamneza${P}</h3>
    <p class="form-hint">Dotik polja: da → ne → prazno.</p>
    ${FAMILY_ITEMS.map(
      (f) => `<div class="dh-chip-row"><span class="form-label">${FAMILY_ITEM_LABELS[f]}</span>
        <div class="dh-fam">${RELATIVES.map((r) => `<button type="button" class="fdi-option-btn" data-dh-cycle="family.${f}.${r}" data-name="${RELATIVE_LABELS[r]}"></button>`).join("")}</div></div>`
    ).join("")}
    <button type="button" class="btn btn-sm" id="dh-family-rest-no" style="margin:8px 0;">Neodgovorjeno: ne</button>
    <div class="demo-grid">
      ${numGroup("sistersCount", "Število sester", 'min="0" max="20" step="1"')}
      ${numGroup("brothersCount", "Število bratov", 'min="0" max="20" step="1"')}
      ${numGroup("childrenInFamily", "Število otrok v družini", 'min="0" max="30" step="1"')}
    </div>
    ${textGroup("familyNotes", "Opombe o družini", 2, "", "(npr. parodontalna bolezen staršev, ohranjenost zob)")}
    </section>

    <section data-comp="development">
    <h3 class="anam-heading">Razvoj in otroške bolezni${P}</h3>
    <div class="demo-grid">
      ${numGroup("firstPrimaryToothMonths", "Izrast prvega mlečnega zoba (starost, mesecev)", 'min="0" max="36" step="1"')}
      ${numGroup("firstPermanentIncisorYears", "Izrast prvega stalnega sekalca (starost, let)", 'min="0" max="15" step="0.5"')}
      ${numGroup("coldsPreschool", "Prehladna obolenja v predšolskem obdobju (število)", 'min="0" max="200" step="1"')}
      ${numGroup("coldsLastYear", "Prehladna obolenja v zadnjem letu (število)", 'min="0" max="50" step="1"')}
    </div>
    ${yn("adenoidectomy.had", "Odstranitev žrelnice")}
    <div class="anam-yn-detail" data-dh-show="adenoidectomy">${numIn("adenoidectomy.ageYears", 'min="0" max="120" step="0.5" placeholder="V starosti (let)"', "Odstranitev žrelnice: starost v letih")}</div>
    ${yn("tonsillectomy.had", "Odstranitev mandljev")}
    <div class="anam-yn-detail" data-dh-show="tonsillectomy">${numIn("tonsillectomy.ageYears", 'min="0" max="120" step="0.5" placeholder="V starosti (let)"', "Odstranitev mandljev: starost v letih")}</div>
    <div class="dh-chip-row" style="margin-top:8px;"><span class="form-label">Otroške bolezni</span>
      <div class="anam-chips">
        ${CHILD_DISEASES.map((c) => `<button type="button" class="fdi-option-btn" data-dh-tog="childDiseases.${c}">${CHILD_DISEASE_LABELS[c]}</button>`).join("")}
        <button type="button" class="fdi-option-btn" data-dh-tog="childDiseasesUnknown">Ne ve</button></div></div>
    <div class="form-group" data-dh-show="childDiseasesOther"><label class="form-label">Druge otroške bolezni
      ${textIn("childDiseasesOther", "", "Druge otroške bolezni")}</label></div>
    <div class="form-group"><label class="form-label">Šola in prostočasne dejavnosti
      ${textIn("schoolHobbies", "npr. šolski uspeh, šport, glasbilo", "Šola in prostočasne dejavnosti")}</label></div>
    </section>

    <p class="tab-help-footer">
      Anamneza bolečine sledi endodontskemu in restavrativnemu protokolu; podrobnosti se prikažejo pri občasni ali stalni bolečini.
      Pri vprašanjih da / ne ponoven dotik izbranega odgovora odgovor izbriše. Družinska anamneza, navade v otroštvu in razvoj
      sledijo anamnestičnima vprašalnikoma za ortodontijo (OB 4900, OB 4912). Starost »do« pri navadah vpišite v mesecih ali letih;
      »Še traja« pomeni, da navada ni opuščena.
    </p>
  </div>
`;

type Bag = Record<string, unknown>;
const getPath = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((x, k) => (x as Bag | undefined)?.[k], o);
function setPath(o: unknown, path: string, v: unknown): void {
  const keys = path.split(".");
  const last = keys.pop() as string;
  (keys.reduce<unknown>((x, k) => (x as Bag)[k], o) as Bag)[last] = v;
}

export class DentalHistoryTabController implements TabController {
  private panel: HTMLElement | null = null;

  constructor(private session: SessionState, private part: DentalHistoryPart) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = this.part === "top" ? TOP : BOTTOM;

    const onField = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      if (!this.session.hasSession()) return;
      if (el.id === "dh-complaint-years") {
        const n = parseFloat(el.value.replace(",", "."));
        this.session.getAnamnesis().complaintYears = Number.isFinite(n) && n >= 0 ? n : null;
        this.session.touch();
        return;
      }
      const path = el.dataset.dh;
      if (!path) return;
      let v: unknown = el.value;
      if ((el as HTMLInputElement).type === "number") {
        const n = parseFloat(el.value.replace(",", "."));
        v = Number.isFinite(n) ? n : null;
      } else if (el.tagName === "SELECT") v = el.value || null;
      setPath(this.session.getDentalHistory(), path, v);
      this.apply();
    };
    panel.addEventListener("input", onField);
    panel.addEventListener("change", onField);

    panel.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || !this.session.hasSession()) return;
      const d = this.session.getDentalHistory();
      const ds = b.dataset;
      if (ds.dhYn) {
        const val = ds.val === "1";
        setPath(d, ds.dhYn, getPath(d, ds.dhYn) === val ? null : val);
      } else if (ds.dhTog) {
        const on = getPath(d, ds.dhTog) !== true;
        setPath(d, ds.dhTog, on);
        // Night or day bruxism is bruxism
        if (on && (ds.dhTog === "bruxismNight" || ds.dhTog === "bruxismDay")) this.session.getFindings().flags.bruxism = true;
        // "Does not know" stands alone
        if (on && ds.dhTog.startsWith("childDiseases.")) d.childDiseasesUnknown = false;
      } else if (ds.dhPick) {
        const val: unknown = ds.dhPick === "pain.intensity" ? Number(ds.val) : ds.val;
        setPath(d, ds.dhPick, getPath(d, ds.dhPick) === val ? null : val);
      } else if (ds.dhCycle) {
        const cur = getPath(d, ds.dhCycle);
        setPath(d, ds.dhCycle, cur === null ? true : cur === true ? false : null);
      } else if (ds.dhBx) {
        const val = ds.dhBx === "1";
        const flags = this.session.getFindings().flags;
        flags.bruxism = flags.bruxism === val ? null : val;
        if (flags.bruxism !== true) {
          d.bruxismNight = false;
          d.bruxismDay = false;
        }
      } else if (ds.dhPerio) {
        const val = ds.dhPerio === "1";
        const a = this.session.getAnamnesis();
        a.periodontistBefore = a.periodontistBefore === val ? null : val;
        if (a.periodontistBefore !== true) d.periodontalText = "";
      } else if (b.id === "dh-previous-rest-no") {
        for (const t of PREVIOUS_TREATMENTS) if (d.previous[t].had === null) d.previous[t].had = false;
        const a = this.session.getAnamnesis();
        if (a.periodontistBefore === null) a.periodontistBefore = false;
      } else if (b.id === "dh-family-rest-no") {
        for (const f of FAMILY_ITEMS) for (const r of RELATIVES) if (d.family[f][r] === null) d.family[f][r] = false;
      } else return;
      this.apply();
    });
  }

  /** Keep only what the answers ask, mark the session changed, redraw. */
  private apply(): void {
    const d = this.session.getDentalHistory();
    Object.assign(d, normalizeDentalHistory(d));
    this.session.touch();
    this.refresh();
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const d = this.session.getDentalHistory();
    const a = this.session.getAnamnesis();
    const bruxism = this.session.getFindings().flags.bruxism;

    // Fields follow the record, except the one being typed in
    panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[data-dh]").forEach((el) => {
      if (document.activeElement === el) return;
      const v = getPath(d, el.dataset.dh as string);
      el.value = v === null || v === undefined ? "" : String(v);
    });
    const years = panel.querySelector<HTMLInputElement>("#dh-complaint-years");
    if (years && document.activeElement !== years) years.value = a.complaintYears === null ? "" : String(a.complaintYears);

    panel.querySelectorAll<HTMLElement>("[data-dh-yn]").forEach((b) =>
      b.classList.toggle("selected", getPath(d, b.dataset.dhYn as string) === (b.dataset.val === "1"))
    );
    panel.querySelectorAll<HTMLElement>("[data-dh-tog]").forEach((b) => b.classList.toggle("selected", getPath(d, b.dataset.dhTog as string) === true));
    panel.querySelectorAll<HTMLElement>("[data-dh-pick]").forEach((b) => {
      const v = getPath(d, b.dataset.dhPick as string);
      b.classList.toggle("selected", v !== null && String(v) === b.dataset.val);
    });
    panel.querySelectorAll<HTMLElement>("[data-dh-cycle]").forEach((b) => {
      const v = getPath(d, b.dataset.dhCycle as string);
      b.textContent = `${b.dataset.name}: ${v === true ? "da" : v === false ? "ne" : "—"}`;
      b.classList.toggle("selected", v === true);
      b.classList.toggle("dh-no", v === false);
    });
    panel.querySelectorAll<HTMLElement>("[data-dh-bx]").forEach((b) => b.classList.toggle("selected", bruxism === (b.dataset.dhBx === "1")));
    panel.querySelectorAll<HTMLElement>("[data-dh-perio]").forEach((b) =>
      b.classList.toggle("selected", a.periodontistBefore === (b.dataset.dhPerio === "1"))
    );

    const show: Record<string, boolean> = {
      painDetails: painHasDetails(d.pain),
      perio: a.periodontistBefore === true,
      trauma: d.trauma.had === true,
      bruxism: bruxism === true,
      adenoidectomy: d.adenoidectomy.had === true,
      tonsillectomy: d.tonsillectomy.had === true,
      childDiseasesOther: !d.childDiseasesUnknown,
    };
    for (const t of PREVIOUS_TREATMENTS) show[`previous.${t}`] = d.previous[t].had === true;
    for (const h of CHILD_HABITS) show[`childHabits.${h}`] = d.childHabits[h].had === true;
    panel.querySelectorAll<HTMLElement>("[data-dh-show]").forEach((el) => {
      el.style.display = show[el.dataset.dhShow as string] ? "" : "none";
    });
    // "Until age" is not asked while the habit goes on
    for (const h of CHILD_HABITS) {
      const off = d.childHabits[h].ongoing;
      panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[data-dh="childHabits.${h}.until"], [data-dh="childHabits.${h}.unit"]`).forEach((el) => {
        el.disabled = off;
      });
    }

    const sugar = panel.querySelector<HTMLElement>("#dh-sugar");
    if (sugar) {
      const n = sugarIntakesPerDay(d);
      sugar.innerHTML = n === null ? "" : `Sladki vnosi med obroki: <strong>${String(n).replace(".", ",")}</strong> na dan`;
    }
  }

  onActivate(): void {
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }
}
