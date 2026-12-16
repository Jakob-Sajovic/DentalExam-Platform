/* global HTMLElement, HTMLInputElement, HTMLSelectElement, HTMLButtonElement, File, setTimeout */

import { TABS, TabId } from "../model/constants";
import { COMPONENTS, CompId, REQUIRED_TABS, componentsOfTab } from "../model/components";
import { Profile, copyProfile, moveTab, profileProblems, profileToFile, tabShown } from "../model/profiles";
import { ProfileStore } from "../storage/profile-store";
import { AppLayer, downloadFile, escHtml, openAppLayer } from "./app-layer";

const tabDef = (id: TabId) => TABS.find((t) => t.id === id)!;
const hasIdentity = (p: Profile) => Object.values(p.identity).some((v) => v.trim());

/**
 * The profile screen (plan P16): the list of profiles, and an editor with the
 * examiner's data, the starting options, and the tabs with their parts.
 */
export function openProfileLayer(store: ProfileStore): void {
  new ProfileLayer(store);
}

class ProfileLayer {
  private layer: AppLayer;
  private draft: Profile | null = null;
  private original = "";
  /** Tabs unfolded in the editor */
  private open = new Set<TabId>();
  /** A button waiting for its second tap */
  private armed = "";
  /** The profile whose export waits for the answer about the examiner's data */
  private exporting = "";

  constructor(private store: ProfileStore) {
    this.layer = openAppLayer("profile-layer", "Profili", { mayClose: () => this.leaveEditor() });
    const body = this.layer.body;
    body.addEventListener("click", (e) => this.onClick((e.target as HTMLElement).closest("button")));
    body.addEventListener("change", (e) => this.onChange(e.target as HTMLInputElement));
    body.addEventListener("input", (e) => this.onInput(e.target as HTMLInputElement));
    this.render();
  }

  /** Back from the editor goes to the list; with unsaved changes only on the second tap. True = the layer may close. */
  private leaveEditor(): boolean {
    if (!this.draft) return true;
    if (JSON.stringify(this.draft) !== this.original && this.armed !== "leave") {
      this.arm("leave");
      this.layer.status("Spremembe profila niso shranjene. Za izhod brez shranjevanja še enkrat pritisnite Nazaj.", "error");
      return false;
    }
    this.draft = null;
    this.armed = "";
    this.layer.status("");
    this.render();
    return false;
  }

  private arm(key: string): void {
    this.armed = key;
    setTimeout(() => {
      if (this.armed !== key) return;
      this.armed = "";
      if (key !== "leave") this.render();
    }, 4000);
  }

  private edit(p: Profile): void {
    this.draft = JSON.parse(JSON.stringify(p)) as Profile;
    this.original = this.store.find(p.id) ? JSON.stringify(this.draft) : "";
    this.open.clear();
    this.armed = "";
    this.layer.status("");
    this.render();
    this.layer.body.parentElement!.scrollTop = 0;
  }

  private render(): void {
    if (this.draft) this.renderEditor(this.draft);
    else this.renderList();
  }

  // ── List ─────────────────────────────────────────────────────────

  private renderList(): void {
    const active = this.store.active();
    const card = (p: Profile) => {
      const used = p.id === active.id;
      const tabs = TABS.filter((t) => !REQUIRED_TABS.includes(t.id) && tabShown(p, t.id)).length;
      const who = [p.identity.firstName, p.identity.lastName].filter(Boolean).join(" ");
      return `
        <div class="profile-card${used ? " active" : ""}" data-profile="${p.id}">
          <div class="profile-card-name">${escHtml(p.name)}${used ? ` <span class="profile-used">v uporabi</span>` : ""}</div>
          <div class="form-hint">${escHtml([p.note, who, `zavihkov ${tabs}, delov ${COMPONENTS.length - p.hidden.length} od ${COMPONENTS.length}`].filter(Boolean).join(" · "))}</div>
          <div class="profile-card-actions">
            <button type="button" class="btn btn-primary btn-sm" data-act="use"${used ? " disabled" : ""}>Uporabi</button>
            ${p.preset ? "" : `<button type="button" class="btn btn-secondary btn-sm" data-act="edit">Uredi</button>`}
            <button type="button" class="btn btn-secondary btn-sm" data-act="copy">Podvoji</button>
            ${p.preset ? "" : `<button type="button" class="btn btn-secondary btn-sm" data-act="export">Izvozi</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-act="delete">${this.armed === `delete:${p.id}` ? "Ste prepričani?" : "Izbriši"}</button>`}
          </div>
          ${this.exporting === p.id ? `<div class="profile-export"><span>V datoteko zapišem tudi podatke o izvajalcu?</span>
            <button type="button" class="btn btn-secondary btn-sm" data-act="export-with">Da</button>
            <button type="button" class="btn btn-secondary btn-sm" data-act="export-without">Ne</button></div>` : ""}
        </div>`;
    };
    const all = this.store.list();
    const own = all.filter((p) => !p.preset);
    this.layer.body.innerHTML = `
      <p class="form-hint">Profil določa, kateri zavihki in deli so prikazani in v kakšnem vrstnem redu. Že vpisani podatki ostanejo, tudi če jih profil skrije.</p>
      ${this.store.persistent ? "" : `<p class="validation-banner visible">V tem okolju profilov ni mogoče shraniti; veljajo, dokler aplikacije ne zaprete. Profil lahko izvozite v datoteko.</p>`}
      <div class="profile-new">
        <button type="button" class="btn btn-primary" data-act="new">➕ Nov profil</button>
        <label class="btn btn-secondary profile-import">📁 Uvozi profil<input type="file" id="profile-file" accept=".json,application/json" /></label>
      </div>
      ${own.length ? `<h3 class="anam-heading">Moji profili</h3>${own.map(card).join("")}` : ""}
      <h3 class="anam-heading">Pripravljeni profili</h3>
      <p class="form-hint">Pripravljenega profila ni mogoče spreminjati; podvojite ga in uredite kopijo.</p>
      ${all.filter((p) => p.preset).map(card).join("")}`;
  }

  // ── Editor ───────────────────────────────────────────────────────

  private renderEditor(p: Profile): void {
    const field = (key: keyof Profile["identity"], label: string, hint = "") => `
      <div class="form-group"><label class="form-label">${label}
        <input type="text" class="form-input" data-identity="${key}" value="${escHtml(p.identity[key])}" placeholder="${hint}" autocomplete="off" /></label></div>`;
    const opt = (key: keyof Profile["options"], label: string) =>
      `<label class="profile-check"><input type="checkbox" data-option="${key}"${p.options[key] ? " checked" : ""} /><span>${label}</span></label>`;
    this.layer.body.innerHTML = `
      <div class="form-group"><label class="form-label">Ime profila
        <input type="text" class="form-input" id="profile-name" value="${escHtml(p.name)}" maxlength="60" autocomplete="off" /></label></div>
      <h3 class="anam-heading">Izvajalec <span class="form-hint">(neobvezno)</span></h3>
      <p class="form-hint">Novi pregledi se začnejo s temi podatki; na zavihku Preiskovanec jih je mogoče popraviti.</p>
      <div class="demo-grid">${field("firstName", "Ime")}${field("lastName", "Priimek")}${field("position", "Naziv ali delovno mesto", "npr. zobozdravnik")}${field("institution", "Ustanova")}</div>
      <h3 class="anam-heading">Nov pregled</h3>
      ${opt("simplifiedCaries", "Karies začni s poenostavljenim vnosom (KEP) namesto polne karte ICDAS")}
      ${opt("oncologyPatient", "Preiskovanca označi kot onkološkega (glava in vrat)")}
      <h3 class="anam-heading">Zavihki in deli</h3>
      <p class="form-hint">Odkljukajte, kar potrebujete; s puščicama spremenite vrstni red. Dotik imena pokaže dele zavihka.</p>
      <div id="profile-tabs"></div>
      <div id="profile-problems"></div>
      <div class="profile-save">
        <button type="button" class="btn btn-primary" data-act="save">Shrani profil</button>
        <button type="button" class="btn btn-secondary" data-act="save-use">Shrani in uporabi</button>
      </div>`;
    this.renderTabs(p);
  }

  private renderTabs(p: Profile): void {
    const scroll = this.layer.body.parentElement!;
    const top = scroll.scrollTop;
    const movable = p.order.filter((id) => !REQUIRED_TABS.includes(id));
    const row = (id: TabId) => {
      const t = tabDef(id);
      const comps = componentsOfTab(id);
      const shown = comps.filter((c) => !p.hidden.includes(c.id)).length;
      const open = this.open.has(id);
      const i = movable.indexOf(id);
      return `
        <div class="profile-tab${shown ? "" : " off"}" data-ptab="${id}">
          <div class="profile-tab-row">
            <label class="profile-tick"><input type="checkbox" data-tabcheck="${id}"${shown === comps.length ? " checked" : ""} aria-label="Prikaži zavihek ${t.label}" /></label>
            <button type="button" class="profile-tab-name" data-act="fold" aria-expanded="${open}">${t.icon} ${t.label}
              <span class="form-hint">${shown === comps.length ? (comps.length > 1 ? "vsi deli" : "") : shown ? `${shown} od ${comps.length}` : "skrit"}${t.pwaOnly ? " · le samostojna aplikacija" : ""}</span></button>
            <button type="button" class="btn btn-secondary profile-move" data-act="up" aria-label="${t.label}: premakni naprej"${i === 0 ? " disabled" : ""}>↑</button>
            <button type="button" class="btn btn-secondary profile-move" data-act="down" aria-label="${t.label}: premakni nazaj"${i === movable.length - 1 ? " disabled" : ""}>↓</button>
          </div>
          ${open ? `<div class="profile-comps">${comps.map((c) => `<label class="profile-check"><input type="checkbox" data-comp-check="${c.id}"${p.hidden.includes(c.id) ? "" : " checked"} /><span>${c.label}</span></label>`).join("")}</div>` : ""}
        </div>`;
    };
    const host = this.layer.body.querySelector("#profile-tabs") as HTMLElement;
    host.innerHTML =
      `<div class="profile-fixed form-hint">Začetek in Preiskovanec sta vedno prva, Shrani je vedno zadnji.</div>` + movable.map(row).join("");
    host.querySelectorAll<HTMLInputElement>("[data-tabcheck]").forEach((el) => {
      const comps = componentsOfTab(el.dataset.tabcheck as TabId);
      const shown = comps.filter((c) => !p.hidden.includes(c.id)).length;
      el.indeterminate = shown > 0 && shown < comps.length;
    });
    this.renderProblems(p);
    scroll.scrollTop = top;
  }

  private renderProblems(p: Profile): void {
    const { blocking, warnings } = profileProblems(p, this.store.list());
    (this.layer.body.querySelector("#profile-problems") as HTMLElement).innerHTML =
      blocking.map((t) => `<p class="validation-banner visible">${escHtml(t)}</p>`).join("") +
      (warnings.length ? `<details class="anam-details"${warnings.length < 4 ? " open" : ""}><summary>Česa program s tem profilom ne izpolni sam (${warnings.length})</summary><ul class="profile-warnings">${warnings.map((t) => `<li>${escHtml(t)}</li>`).join("")}</ul></details>` : "");
    this.layer.body.querySelectorAll<HTMLButtonElement>('[data-act="save"], [data-act="save-use"]').forEach((b) => { b.disabled = blocking.length > 0; });
  }

  // ── Events ───────────────────────────────────────────────────────

  private onInput(el: HTMLInputElement): void {
    if (!this.draft) return;
    if (el.id === "profile-name") {
      this.draft.name = el.value;
      this.renderProblems(this.draft);
    } else if (el.dataset.identity) this.draft.identity[el.dataset.identity as keyof Profile["identity"]] = el.value;
  }

  private onChange(el: HTMLInputElement): void {
    if (el.id === "profile-file") return void this.importFile(el);
    const p = this.draft;
    if (!p) return;
    if (el.dataset.option) {
      p.options[el.dataset.option as keyof Profile["options"]] = el.checked;
      this.renderProblems(p);
    } else if (el.dataset.compCheck) this.show(p, [el.dataset.compCheck as CompId], el.checked);
    else if (el.dataset.tabcheck) this.show(p, componentsOfTab(el.dataset.tabcheck as TabId).map((c) => c.id), el.checked);
  }

  private show(p: Profile, comps: CompId[], on: boolean): void {
    const h = new Set(p.hidden);
    comps.forEach((c) => (on ? h.delete(c) : h.add(c)));
    p.hidden = COMPONENTS.filter((c) => h.has(c.id)).map((c) => c.id);
    this.renderTabs(p);
  }

  private onClick(b: HTMLButtonElement | null): void {
    const act = b?.dataset.act;
    if (!b || !act) return;
    const p = this.draft;
    if (p) {
      const tab = (b.closest("[data-ptab]") as HTMLElement | null)?.dataset.ptab as TabId;
      if (act === "fold") {
        if (!this.open.delete(tab)) this.open.add(tab);
        this.renderTabs(p);
      } else if (act === "up" || act === "down") {
        p.order = moveTab(p.order, tab, act === "up" ? -1 : 1);
        this.renderTabs(p);
        // Keep the finger and the keyboard on the same tab
        (this.layer.body.querySelector(`[data-ptab="${tab}"] [data-act="${act}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
      } else if (act === "save" || act === "save-use") {
        p.name = p.name.trim();
        this.store.save(p);
        if (act === "save-use") this.store.use(p.id);
        this.draft = null;
        this.render();
        this.layer.status(`Profil »${p.name}« je shranjen${act === "save-use" ? " in v uporabi" : ""}.`, "ok");
      }
      return;
    }
    if (act === "new") return this.edit(this.blankCopy());
    const chosen = this.store.find((b.closest("[data-profile]") as HTMLElement).dataset.profile || "");
    if (!chosen) return;
    if (act === "use") {
      this.store.use(chosen.id);
      this.render();
      this.layer.status(`V uporabi je profil »${chosen.name}«.`, "ok");
    } else if (act === "edit") this.edit(chosen);
    else if (act === "copy") this.edit(copyProfile(chosen, this.freeName(chosen.name)));
    else if (act === "export") {
      if (!hasIdentity(chosen)) return this.export(chosen, false);
      this.exporting = this.exporting === chosen.id ? "" : chosen.id;
      this.render();
    } else if (act === "export-with" || act === "export-without") this.export(chosen, act === "export-with");
    else if (act === "delete") {
      if (this.armed !== `delete:${chosen.id}`) {
        this.arm(`delete:${chosen.id}`);
        return this.render();
      }
      this.armed = "";
      this.store.remove(chosen.id);
      this.render();
      this.layer.status(`Profil »${chosen.name}« je izbrisan. Pregledi ostanejo.`, "ok");
    }
  }

  /** A new profile starts as the active one, without its name and the examiner. */
  private blankCopy(): Profile {
    const p = copyProfile(this.store.active());
    return { ...p, name: "", identity: { firstName: "", lastName: "", position: "", institution: "" } };
  }

  private freeName(name: string): string {
    const taken = new Set(this.store.list().map((p) => p.name.toLowerCase()));
    for (let i = 1; ; i++) {
      const n = `${name} (kopija${i > 1 ? ` ${i}` : ""})`;
      if (!taken.has(n.toLowerCase())) return n;
    }
  }

  private export(p: Profile, withIdentity: boolean): void {
    this.exporting = "";
    const name = `Profil_${p.name.replace(/[^\w\-čšžČŠŽ]+/g, "_")}.json`;
    downloadFile(new File([profileToFile(p, withIdentity)], name, { type: "application/json" }));
    this.render();
    this.layer.status(`Profil je izvožen v datoteko ${name}.`, "ok");
  }

  private async importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const p = this.store.importFile(await file.text());
      this.render();
      this.layer.status(`Profil »${p.name}« je uvožen. Za začetek dela z njim izberite »Uporabi«.`, "ok");
    } catch (err) {
      this.layer.status(err instanceof Error ? err.message : String(err), "error");
    }
  }
}

/** The line on Začetek: the active profile and the way to the profile screen. */
export function mountProfileBar(host: HTMLElement, store: ProfileStore): void {
  host.className = "profile-bar";
  host.innerHTML = `<label class="form-label" for="profile-select">Profil</label>
    <select id="profile-select" class="form-input"></select>
    <button type="button" class="btn btn-secondary" id="btn-profiles">Uredi profile</button>`;
  const select = host.querySelector("#profile-select") as HTMLSelectElement;
  const paint = () => {
    select.innerHTML = store.list().map((p) => `<option value="${p.id}">${escHtml(p.name)}</option>`).join("");
    select.value = store.active().id;
  };
  select.addEventListener("change", () => store.use(select.value));
  host.querySelector("#btn-profiles")?.addEventListener("click", () => openProfileLayer(store));
  store.onChange(paint);
  paint();
}
