import { TabController, TabManager } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  ONC_FIELDS, ONC_FIELD, ONC_PHASE_LABELS, ONC_SITE_LABELS, OncField, OncPhase,
  dosePerFraction, isIcd10, monthsSinceRtEnd, oncologyWarnings, setOncValue, siteFromIcd10, suggestPhase, tnmText,
} from "../model/oncology";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dec = (v: number) => String(v).replace(".", ",");

function fieldHtml(f: OncField): string {
  const id = `onc-${f.key}`;
  const label = `${f.label}${f.unit ? ` (${f.unit})` : ""}${f.hint && f.kind !== "choice" ? ` <span class="form-hint">${f.hint}</span>` : ""}`;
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
const grid = (fs: OncField[]) => {
  const btns = fs.filter((f) => f.kind === "choice" && f.buttons).map(fieldHtml).join("");
  const rest = fs.filter((f) => !(f.kind === "choice" && f.buttons)).map(fieldHtml).join("");
  return `${btns}${rest ? `<div class="demo-grid">${rest}</div>` : ""}`;
};

/** Show the Onkologija tab only while the patient is flagged on Preiskovanec. */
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
        <div id="onc-unflagged" class="validation-banner">Bolnik na zavihku Preiskovanec ni označen kot onkološki; podatki se shranijo, v poročilu pa niso prikazani.</div>

        <h3 class="anam-heading find-first-heading">Diagnoza</h3>
        <div class="demo-grid">${fieldHtml(ONC_FIELD("icd10"))}${fieldHtml(ONC_FIELD("site"))}</div>
        <div id="onc-icd-hint" class="form-hint find-hint"></div>
        <div class="onc-tnm">${tnm.map(fieldHtml).join("")}</div>
        <div class="form-hint">${esc(ONC_FIELD("tnmPrefix").hint || "")}</div>
        <div id="onc-tnm-text" class="perio-wound-bar"></div>
        ${grid(diag.filter((f) => ["histology", "histologyText", "p16"].indexOf(f.key) >= 0))}

        <h3 class="anam-heading">Operacija</h3>
        ${grid(section("surgery"))}

        <h3 class="anam-heading">Obsevanje</h3>
        ${grid(section("rt"))}
        <div id="onc-dpf" class="form-hint find-hint"></div>
        <details class="find-xi" id="onc-dosimetry">
          <summary>Dozimetrija — doze na organe (neobvezno)</summary>
          <div class="demo-grid">${section("dosimetry").map(fieldHtml).join("")}</div>
        </details>

        <h3 class="anam-heading">Kemoterapija</h3>
        ${grid(section("chemo"))}

        <h3 class="anam-heading">Napotitev</h3>
        ${grid(section("care"))}
        <p class="form-hint">Kontaktnih podatkov bolnika aplikacija ne shranjuje.</p>

        <h3 class="anam-heading">Faza tega pregleda</h3>
        ${grid(section("phase"))}
        <div id="onc-phase-result" class="perio-wound-bar"></div>
        <div id="onc-warnings"></div>
        <p class="tab-help-footer">Faza se predlaga iz datuma pregleda (zavihek Preiskovanec) in datumov obsevanja;
          predlog je obrobljen črtkano in ga potrdite ali spremenite. Načrta ekstrakcij in zdravljenja po obsevanju
          ter zaplete bomo dodali v naslednjih korakih.</p>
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
      const b = (e.target as HTMLElement).closest("[data-onc]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const o = this.session.getOncology();
      const key = b.dataset.onc as string;
      setOncValue(o, key, o.values[key] === b.dataset.val ? null : b.dataset.val);
      this.session.touch();
      this.refresh(false);
    });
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

    const w = oncologyWarnings(o, exam);
    (this.panel.querySelector("#onc-warnings") as HTMLElement).innerHTML = w.length
      ? `<div class="perio-wound-note onc-warn">${w.map((x) => `<div>⚠ ${esc(x)}</div>`).join("")}</div>`
      : "";
  }
}
