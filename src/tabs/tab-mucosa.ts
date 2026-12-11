import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { CompositeTabController } from "./tab-composite";
import { FindingsTabController } from "./tab-findings";
import {
  BUCCAL_VARIANT_LABELS, CHANGE_COLOUR_LABELS, CHANGE_SIDE_LABELS, CHANGE_TYPE_LABELS, FRENULUM_LABELS,
  GINGIVA_PHENOTYPE_LABELS, GINGIVA_SURFACE_LABELS, LINGUAL_FRENULUM_LABELS, MAX_CHANGES, MUCOSA_SITES, MUCOSA_SITE_LABELS,
  MucosaSite, PALPATION_LABELS, PALPATION_SIGNS, PAPILLAE_LABELS, PAPILLA_LABELS, SITE_STATUS_LABELS, SOFT_PALATE_LABELS,
  TONGUE_SIGN_LABELS, TONGUE_SIZE_LABELS, TONSILS_LABELS,
  hasMucosaGrid, makeChange, markRemainingNormal, normalizeMucosa, siteChanges, siteSuggestion,
} from "../model/mucosa";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";

/**
 * Ustna sluznica (plan P10). The tab is a stack: this controller (mucosa by
 * site with the changes of each changed site, the site items, the gingiva),
 * then the xerostomia block of FindingsTabController. Fields are bound by
 * attribute to a path in MucosaData (bound-form.ts, prefix "mu"); the notes
 * field is the old soft-tissue text in FindingsData.
 */
export function makeMucosaTab(session: SessionState): TabController {
  return new CompositeTabController([new MucosaTabController(session), new FindingsTabController(session, "mucosa")]);
}

const { yn, textIn, chipRow } = boundHtml("mu");

const siteRow = (s: MucosaSite) => `
  <div class="mu-site" data-site="${s}">
    <div class="mu-site-row"><span class="anam-yn-label">${MUCOSA_SITE_LABELS[s]}</span>
      ${(["normal", "changed"] as const).map((v) => `<button type="button" class="fdi-option-btn" data-mu-pick="sites.${s}" data-val="${v}">${SITE_STATUS_LABELS[v]}</button>`).join("")}
    </div>
    <div class="form-hint mu-hint" id="mu-hint-${s}"></div>
    <div class="mu-changes" id="mu-ch-${s}"></div>
  </div>`;

/** One change entry; `n` is its number within the site. */
const changeCard = (i: number, n: number) => `
  <div class="mu-change" data-change="${i}">
    <div class="mu-change-head"><span>Sprememba ${n}</span>
      <button type="button" class="fdi-option-btn mu-del" data-mu-del="${i}">Odstrani</button></div>
    ${chipRow("pick", `changes.${i}.type`, "Vrsta", CHANGE_TYPE_LABELS, "pr-grid3")}
    ${chipRow("pick", `changes.${i}.colour`, "Barva", CHANGE_COLOUR_LABELS, "pr-grid3")}
    ${chipRow("pick", `changes.${i}.side`, "Stran", CHANGE_SIDE_LABELS, "pr-grid2")}
    <div class="mu-change-fields">
      <label class="form-label">Velikost (mm)
        <input type="number" class="form-input" data-mu="changes.${i}.sizeMm" min="0" max="100" step="0.5" inputmode="decimal" /></label>
      <label class="form-label">Opis ${textIn(`changes.${i}.note`, "npr. lega, trajanje", `Sprememba ${n}: opis`)}</label>
    </div>
  </div>`;

const group = (name: string, inner: string) => `<div class="mu-group"><div class="pr-jaw-name">${name}</div>${inner}</div>`;

const HTML = `
  <div class="tab-content-inner">
    <h2>Ustna sluznica</h2>
    <section data-comp="softTissue">
    <h3 class="anam-heading find-first-heading">Sluznica po predelih</h3>
    <p class="icdas-help-text">Za vsak predel izberite »Normalna« ali »Spremenjena«. Pri spremenjenem predelu dodajte spremembo
      (vrsta, barva, stran, velikost); predel s spremembo ostane spremenjen, dokler spremembe ne odstranite.</p>
    <div class="form-hint" id="mu-legacy"></div>
    ${MUCOSA_SITES.map(siteRow).join("")}
    <button type="button" class="btn btn-secondary mu-rest" id="mu-rest-normal">Preostali predeli: normalna</button>
    <div class="form-group"><label class="form-label" for="mu-soft-text">Opis in opombe</label>
      <textarea id="mu-soft-text" class="form-input" rows="2"></textarea></div>
    </section>

    <section data-comp="oralStructures">
    <h3 class="anam-heading">Posebnosti po predelih</h3>
    ${group("Frenulumi", `
      ${chipRow("pick", "frenulumUpper", "Zgornji ustnični frenulum", FRENULUM_LABELS, "pr-grid2")}
      ${chipRow("pick", "frenulumLower", "Spodnji ustnični frenulum", FRENULUM_LABELS, "pr-grid2")}`)}
    ${group("Lična sluznica", chipRow("tog", "buccalVariants", "Normalne različice", BUCCAL_VARIANT_LABELS, "pr-grid3"))}
    ${group("Nebo", `
      ${yn("torusPalatinus", "Torus palatinus")}
      ${chipRow("pick", "incisivePapilla", "Papila inciziva", PAPILLA_LABELS, "pr-grid2")}
      ${chipRow("pick", "softPalate", "Mehko nebo", SOFT_PALATE_LABELS, "pr-grid2")}
      ${yn("gagReflex", "Izrazit refleks draženja")}`)}
    ${group("Žrelo", chipRow("pick", "tonsils", "Nebnici", TONSILS_LABELS, "pr-grid2"))}
    ${group("Jezik", `
      ${chipRow("pick", "tongueSize", "Velikost jezika", TONGUE_SIZE_LABELS, "pr-grid2")}
      ${chipRow("tog", "tongueSigns", "Površina", TONGUE_SIGN_LABELS, "pr-grid2")}
      ${chipRow("pick", "tonguePapillae", "Papile", PAPILLAE_LABELS, "pr-grid3")}
      ${chipRow("pick", "lingualFrenulum", "Frenulum jezika", LINGUAL_FRENULUM_LABELS, "pr-grid2")}`)}
    ${group("Ustno dno", `
      ${yn("torusMandibularis", "Torus mandibularis")}
      ${chipRow("tog", "floorPalpation", "Palpacija", PALPATION_LABELS, "pr-grid2")}`)}
    </section>

    <section data-comp="gingiva">
    <h3 class="anam-heading">Dlesen</h3>
    ${chipRow("pick", "gingivaPhenotype", "Fenotip (oblika) dlesni", GINGIVA_PHENOTYPE_LABELS, "pr-grid2")}
    ${chipRow("pick", "gingivaSurface", "Površina dlesni", GINGIVA_SURFACE_LABELS, "pr-grid2")}
    ${yn("gingivaDeposits", "Obloge")}
    <p class="form-hint">Recesije se merijo na zavihku Parodontalni status, plak in krvavitev po ploskvah na zavihku Plak in krvavitev.</p>
    </section>

    <p class="tab-help-footer">
      Normalne različice (Fordyceova zrnca, levkedem, linea alba, torusa, obložen ali brazdast jezik) predela ne naredijo spremenjenega.
      Vneta papila, povečani ali vneti nebnici, rdeč jezik, lingua geographica, atrofične papile in najdba ob palpaciji ustnega dna
      predlagajo »Spremenjena« (črtkano), dokler predela ne ocenite. Pri izbirah in vprašanjih da / ne ponoven dotik izbranega odgovora odgovor izbriše.
    </p>
  </div>
`;

/** How long a first tap on "Odstrani" waits for the second. */
const ARM_MS = 4000;

export class MucosaTabController implements TabController {
  private panel: HTMLElement | null = null;
  /** The change layout last drawn (sites and indexes), to redraw only when it changes */
  private drawn = "";
  private armed: number | null = null;
  private armTimer: number | undefined;

  constructor(private session: SessionState) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = HTML;
    wireBoundForm(panel, {
      prefix: "mu",
      ready: () => this.session.hasSession(),
      record: () => this.session.getMucosa(),
      changed: () => this.apply(),
      afterClick: (kind, path, value) => {
        // Palpation: "Brez posebnosti" and the signs exclude each other
        if (kind !== "tog" || value !== true || !path.startsWith("floorPalpation.")) return;
        const p = this.session.getMucosa().floorPalpation;
        if (path === "floorPalpation.normal") for (const k of PALPATION_SIGNS) p[k] = false;
        else p.normal = false;
      },
      otherClick: (b) => {
        const m = this.session.getMucosa();
        if (b.dataset.muAdd) {
          if (m.changes.length >= MAX_CHANGES) return false;
          m.changes.push(makeChange(b.dataset.muAdd as MucosaSite));
          return true;
        }
        if (b.dataset.muDel !== undefined) {
          const i = parseInt(b.dataset.muDel, 10);
          if (this.armed !== i) {
            this.arm(i);
            return false;
          }
          this.disarm();
          m.changes.splice(i, 1);
          return true;
        }
        if (b.id === "mu-rest-normal") return markRemainingNormal(m) > 0;
        return false;
      },
      otherField: (el) => {
        if (el.id !== "mu-soft-text") return false;
        this.session.getFindings().softTissueText = el.value;
        this.session.touch();
        return true;
      },
    });
  }

  /** First tap on "Odstrani": ask for a second within a few seconds. */
  private arm(i: number): void {
    this.disarm();
    this.armed = i;
    const b = this.panel?.querySelector<HTMLButtonElement>(`[data-mu-del="${i}"]`);
    if (b) {
      b.textContent = "Res odstranim?";
      b.classList.add("mu-armed");
    }
    this.armTimer = window.setTimeout(() => this.disarm(), ARM_MS);
  }

  private disarm(): void {
    window.clearTimeout(this.armTimer);
    if (this.armed === null) return;
    const b = this.panel?.querySelector<HTMLButtonElement>(`[data-mu-del="${this.armed}"]`);
    if (b) {
      b.textContent = "Odstrani";
      b.classList.remove("mu-armed");
    }
    this.armed = null;
  }

  /** Keep only what the answers allow, mark the session changed, redraw. */
  private apply(): void {
    const m = this.session.getMucosa();
    Object.assign(m, normalizeMucosa(m));
    this.session.touch();
    this.refresh();
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const m = this.session.getMucosa();
    const f = this.session.getFindings();

    // Change cards: drawn again only when the list's layout changes, so typing keeps its field
    const layout = m.changes.map((c) => c.site).join() + "|" + MUCOSA_SITES.filter((s) => m.sites[s] === "changed").join();
    if (layout !== this.drawn) {
      this.disarm();
      this.drawn = layout;
      for (const s of MUCOSA_SITES) {
        const host = panel.querySelector<HTMLElement>(`#mu-ch-${s}`);
        if (!host) continue;
        if (m.sites[s] !== "changed") {
          host.innerHTML = "";
          continue;
        }
        const list = siteChanges(m, s);
        host.innerHTML = list.map((x, n) => changeCard(x.i, n + 1)).join("") +
          `<button type="button" class="btn btn-secondary mu-add" data-mu-add="${s}">+ Dodaj spremembo</button>`;
      }
    }
    paintBoundForm(panel, "mu", m, {});

    // Site rows: a suggestion while unanswered, "Normalna" locked while the site has changes
    for (const s of MUCOSA_SITES) {
      const n = siteChanges(m, s).length;
      const sugg = m.sites[s] === null ? siteSuggestion(m, s) : "";
      const normal = panel.querySelector<HTMLButtonElement>(`[data-mu-pick="sites.${s}"][data-val="normal"]`);
      const changed = panel.querySelector<HTMLButtonElement>(`[data-mu-pick="sites.${s}"][data-val="changed"]`);
      if (normal) {
        normal.disabled = n > 0;
        normal.title = n ? "Najprej odstranite spremembe tega predela." : "";
      }
      if (changed) changed.classList.toggle("suggested", !!sugg);
      const hint = panel.querySelector<HTMLElement>(`#mu-hint-${s}`);
      if (hint) hint.textContent = n ? "" : sugg ? `Predlog »Spremenjena«: ${sugg}.` : "";
      const add = panel.querySelector<HTMLButtonElement>(`[data-mu-add="${s}"]`);
      if (add) add.disabled = m.changes.length >= MAX_CHANGES;
    }
    const rest = panel.querySelector<HTMLButtonElement>("#mu-rest-normal");
    if (rest) rest.disabled = !MUCOSA_SITES.some((s) => m.sites[s] === null && !siteSuggestion(m, s));

    // The yes / no answer of exams saved before the grid
    const legacy = panel.querySelector<HTMLElement>("#mu-legacy");
    if (legacy) {
      legacy.textContent = !hasMucosaGrid(m) && f.flags.softTissue !== null
        ? `Prejšnji vnos: patologija mehkih tkiv — ${f.flags.softTissue ? "da" : "ne"}. Ko ocenite predele, odgovor sledi pregledu po predelih.`
        : "";
    }
    const text = panel.querySelector<HTMLTextAreaElement>("#mu-soft-text");
    if (text && document.activeElement !== text) text.value = f.softTissueText;
  }

  onActivate(): void {
    this.drawn = "";
    this.refresh();
  }

  onDeactivate(): void {
    this.disarm();
  }
}
