/* global document, HTMLElement, HTMLInputElement, HTMLButtonElement, File */

import { ExaminationSession } from "../model/types";
import { examText } from "../model/exam";
import { JoinPlan, UnitJoin, conflictLines, examinerText, joinSessions, planJoin } from "../model/join";
import { showFrom, COMPONENTS } from "../model/components";
import { TABS } from "../model/constants";
import { REPORT_CSS, REPORT_SECTIONS } from "../report/report-generator";
import { ProfileStore } from "../storage/profile-store";
import { LocalSessionInfo } from "../storage/session-store";
import { AppLayer, escHtml, openAppLayer } from "../tabs/app-layer";
import { BUNDLE_EXTENSION, BundlePasswordError, bundleLock } from "./bundle";
import { bundleLockText, openWithoutAsking } from "./bundle-lock-text";
import { PwaStore } from "./pwa-store";

/** An examination that can be joined: on this device, or read from a file here. */
interface Candidate {
  key: string;
  title: string;
  sub: string;
  session: ExaminationSession | null;
  fromFile: boolean;
}

const LETTERS = "ABCDEFGHIJ";
const MAX_JOIN = LETTERS.length;
/** Examinations further apart than this may be two visits, not one divided examination. */
const FAR_APART_DAYS = 60;

const dateText = (iso: string) => {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return d ? `${Number(d[3])}. ${Number(d[2])}. ${d[1]}` : "brez datuma";
};
const whoText = (s: ExaminationSession) => s.patient.code || [s.patient.firstName, s.patient.lastName].filter(Boolean).join(" ") || "neimenovan";
const sourceText = (s: ExaminationSession) => [examinerText(s) || "izvajalec ni vpisan", s.profile?.names.join(" + "), dateText(s.patient.date)].filter(Boolean).join(", ");

/**
 * »Združi preglede«: choose two or more examinations of one person, settle
 * what disagrees, and get a new, more complete examination. The chosen ones
 * stay as they are.
 */
export function openJoinLayer(store: PwaStore, profiles: ProfileStore, done: (joined: ExaminationSession, notes: string[]) => void): void {
  void new JoinLayer(store, profiles, done).start();
}

class JoinLayer {
  private layer: AppLayer;
  private candidates: Candidate[] = [];
  private chosen: string[] = [];
  private locked: { file: File; text: string; code: boolean } | null = null;
  private plan: JoinPlan | null = null;
  private choices: Record<string, number> = {};
  private confirmed = false;
  private busy = false;

  constructor(private store: PwaStore, private profiles: ProfileStore, private done: (joined: ExaminationSession, notes: string[]) => void) {
    this.layer = openAppLayer("join-layer", "Združi preglede", { mayClose: () => this.back() });
    const body = this.layer.body;
    body.addEventListener("click", (e) => void this.onClick((e.target as HTMLElement).closest("button")));
    body.addEventListener("change", (e) => void this.onChange(e.target as HTMLInputElement));
  }

  async start(): Promise<void> {
    const list: LocalSessionInfo[] = await this.store.local.list().catch(() => []);
    this.candidates = list.map((s) => ({ key: s.sessionId, title: s.title, sub: s.subtitle, session: null, fromFile: false }));
    this.renderChoice();
  }

  /** From the second step back to the first; true = the layer may close. */
  private back(): boolean {
    if (!this.plan) return true;
    this.plan = null;
    this.layer.status("");
    this.renderChoice();
    return false;
  }

  // ── Step 1: which examinations ───────────────────────────────────

  private renderChoice(): void {
    const row = (c: Candidate) => {
      const n = this.chosen.indexOf(c.key);
      return `<label class="join-row${n >= 0 ? " active" : ""}"><input type="checkbox" data-join="${escHtml(c.key)}"${n >= 0 ? " checked" : ""} />
        <span><span class="join-row-title">${escHtml(c.title)}${c.fromFile ? ` <span class="pwa-badge pwa-badge-ok">iz datoteke</span>` : ""}</span>
        <span class="form-hint">${escHtml(c.sub)}</span></span></label>`;
    };
    this.layer.body.innerHTML = `
      <p class="form-hint">Izberite dva ali več pregledov <strong>iste osebe</strong>, na primer delne preglede različnih specialistov. Nastane nov, popolnejši pregled; izbrani pregledi ostanejo, kakršni so.</p>
      <label class="btn btn-secondary profile-import">📁 Dodaj iz datoteke (.xlsx ali .dentx)<input type="file" id="join-file" accept=".xlsx,.xls,.dentx" multiple /></label>
      ${this.locked ? `<div class="bundle-unlock"><p><strong>Paket je zaščiten z geslom.</strong> ${escHtml(this.locked.file.name)}</p>
        ${this.locked.text ? `<p class="form-hint">${escHtml(this.locked.text)}</p>` : ""}
        <input type="password" id="join-pw" class="form-input" placeholder="${this.locked.code ? "Geslo ali obnovitvena koda" : "Geslo"}" autocomplete="off" />
        <div class="bundle-unlock-actions"><button type="button" class="btn btn-primary" data-act="unlock">Odpri</button>
        <button type="button" class="btn btn-secondary" data-act="skip">Preskoči</button></div></div>` : ""}
      <div class="join-list">${this.candidates.length ? this.candidates.map(row).join("") : `<p class="placeholder-text">V tej napravi ni shranjenih pregledov. Dodajte jih iz datotek.</p>`}</div>
      <div class="profile-save"><button type="button" class="btn btn-primary" data-act="compare"${this.chosen.length < 2 ? " disabled" : ""}>Primerjaj izbrane (${this.chosen.length})</button></div>`;
  }

  private async onChange(el: HTMLInputElement): Promise<void> {
    if (el.id === "join-file") {
      const files = Array.from(el.files || []);
      el.value = "";
      for (const f of files) await this.addFile(f, null);
    } else if (el.dataset.join) {
      const key = el.dataset.join;
      if (!el.checked) this.chosen = this.chosen.filter((k) => k !== key);
      else if (this.chosen.length < MAX_JOIN) this.chosen.push(key);
      else this.layer.status(`Naenkrat je mogoče združiti največ ${MAX_JOIN} pregledov.`, "error");
      this.renderChoice();
      (this.layer.body.querySelector(`[data-join="${key}"]`) as HTMLElement | null)?.focus();
    } else if (el.dataset.choice) {
      this.choices[el.dataset.choice] = Number(el.value);
      this.renderState();
    } else if (el.id === "join-same-person") {
      this.confirmed = el.checked;
      this.renderState();
    }
  }

  private async addFile(file: File, password: string | null): Promise<void> {
    this.layer.status(`Berem ${file.name} ...`);
    try {
      const lock = !password && file.name.toLowerCase().endsWith(BUNDLE_EXTENSION) ? await bundleLock(file) : null;
      if (lock && !openWithoutAsking(lock, this.store.keys)) {
        this.locked = { file, text: bundleLockText(lock, this.profiles), code: lock.version === 2 };
        this.layer.status("");
        this.renderChoice();
        (this.layer.body.querySelector("#join-pw") as HTMLElement).focus();
        return;
      }
      const sessions = await this.store.readForJoin(file, password);
      if (!sessions.length) throw new Error("V datoteki ni podatkov pregleda.");
      sessions.forEach((s, i) => {
        const key = `file:${file.name}:${s.sessionId}:${i}`;
        // The same examination on the device or read twice: the file's copy stands beside it
        if (this.candidates.some((c) => c.key === key)) return;
        this.candidates.unshift({ key, title: whoText(s), sub: [examText(s.patient), sourceText(s), file.name].join(" · "), session: s, fromFile: true });
        if (sessions.length === 1 && this.chosen.length < MAX_JOIN) this.chosen.push(key);
      });
      this.locked = null;
      this.layer.status("");
    } catch (err) {
      this.layer.status(err instanceof BundlePasswordError ? err.message : `${file.name}: ${err instanceof Error ? err.message : String(err)}`, "error");
    }
    this.renderChoice();
  }

  private async compare(): Promise<void> {
    const sessions: ExaminationSession[] = [];
    for (const key of this.chosen) {
      const c = this.candidates.find((x) => x.key === key)!;
      const s = c.session || (await this.store.local.open(key));
      if (!s) return this.layer.status(`Pregleda »${c.title}« ni bilo mogoče odpreti.`, "error");
      sessions.push(s);
    }
    if (new Set(sessions.map((s) => s.sessionId)).size < sessions.length) {
      return this.layer.status("Isti pregled je izbran dvakrat (v napravi in iz datoteke). Pustite le enega.", "error");
    }
    this.layer.status("");
    this.plan = planJoin(sessions);
    this.choices = {};
    this.confirmed = false;
    this.renderCompare();
    this.layer.body.parentElement!.scrollTop = 0;
  }

  // ── Step 2: what disagrees ───────────────────────────────────────

  private renderCompare(): void {
    const { sessions, units, person } = this.plan!;
    const name = (i: number) => `<span class="join-letter">${LETTERS[i]}</span>`;
    const conflicts = units.filter((u) => u.state === "conflict");
    const rest = units.filter((u) => u.state !== "conflict");
    const STATE: Record<string, string> = { one: "samo v enem", same: "enako", merged: "dopolnjeno" };
    const personNote =
      person.verdict === "different"
        ? `<div class="join-warn"><strong>Pregledi morda niso od iste osebe:</strong> ${escHtml(person.reasons.join(", "))}.</div>`
        : person.verdict === "unknown"
          ? `<div class="join-warn">Iz podatkov ni mogoče potrditi, da gre za isto osebo: nimajo skupne kode ali imena in priimka.</div>`
          : "";
    this.layer.body.innerHTML = `
      <div class="join-sources">${sessions.map((s, i) => `<div>${name(i)} <strong>${escHtml(whoText(s))}</strong> · ${escHtml(examText(s.patient))} · ${escHtml(sourceText(s))}</div>`).join("")}</div>
      ${personNote}
      ${personNote ? `<label class="profile-check"><input type="checkbox" id="join-same-person" /><span>Potrjujem, da so vsi pregledi od iste osebe</span></label>` : ""}
      ${person.days !== null && person.days > FAR_APART_DAYS ? `<div class="join-warn">Med pregledi je ${person.days} dni. Če gre za zaporedna pregleda, ju raje pustite ločena: združen pregled ima en sam datum (zadnjega).</div>` : ""}
      ${conflicts.length ? `<h3 class="anam-heading">Razlike: izberite, kateri pregled velja (${conflicts.length})</h3>
        <p class="form-hint">Kjer izbrani pregled nima podatka, ga dopolnijo drugi.</p>
        ${conflicts.length > 1 ? `<div class="join-all"><span class="form-label">Povsod velja</span>${sessions.map((_, i) => `<button type="button" class="btn btn-secondary btn-sm" data-act="all" data-i="${i}">${LETTERS[i]}</button>`).join("")}</div>` : ""}
        ${conflicts.map((u) => this.conflictHtml(u, conflicts.length <= 3)).join("")}` : `<p class="join-ok">Pregledi se nikjer ne razlikujejo.</p>`}
      ${rest.length ? `<details class="anam-details"><summary>Ostalo se združi samo (${rest.length})</summary>
        <table class="join-table"><tbody>${rest.map((u) => `<tr><td>${escHtml(u.unit.label)}</td><td>${u.from.map(name).join(" ")}</td><td>${STATE[u.state]}</td></tr>`).join("")}</tbody></table></details>` : ""}
      <div class="profile-save"><button type="button" class="btn btn-primary" data-act="join">Ustvari združeni pregled</button></div>
      <p class="form-hint" id="join-missing"></p>`;
    for (const u of conflicts) this.fillShadows(u);
    this.renderState();
  }

  private conflictHtml(u: UnitJoin, unfolded: boolean): string {
    const { sessions } = this.plan!;
    const lines = conflictLines(this.plan!, u);
    const radios = u.from.concat(sessions.map((_, i) => i).filter((i) => !u.from.includes(i) && u.unit.id === "teeth")).sort((a, b) => a - b);
    const pick = radios
      .map((i) => `<label class="join-pick"><input type="radio" name="join-${u.unit.id}" data-choice="${u.unit.id}" value="${i}" /><span><span class="join-letter">${LETTERS[i]}</span> ${escHtml(sourceText(sessions[i]))}</span></label>`)
      .join("");
    const table = lines
      ? `<div class="join-scroll"><table class="join-table"><thead><tr><th></th>${sessions.map((_, i) => `<th>${LETTERS[i]}</th>`).join("")}</tr></thead>
          <tbody>${lines.map((l) => `<tr><td>${escHtml(l.label)}</td>${l.values.map((v) => `<td>${escHtml(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : `<details class="anam-details"${unfolded ? " open" : ""}><summary>Primerjaj vsebino</summary>${u.from.map((i) => `<div class="join-version"><div class="join-version-head"><span class="join-letter">${LETTERS[i]}</span></div><div class="join-scroll" data-shadow="${u.unit.id}:${i}"></div></div>`).join("")}</details>`;
    return `<fieldset class="join-conflict" data-unit="${u.unit.id}"><legend>${escHtml(u.unit.label)}</legend>${pick}${table}</fieldset>`;
  }

  /** The same part of both examinations as the report prints it; rows that differ are marked. */
  private fillShadows(u: UnitJoin): void {
    const hosts = Array.from(this.layer.body.querySelectorAll<HTMLElement>(`[data-shadow^="${u.unit.id}:"]`));
    if (!hosts.length) return;
    const show = showFrom(COMPONENTS.map((c) => c.id).filter((c) => !u.unit.comps.includes(c)));
    const html = u.from.map((i) =>
      TABS.flatMap((t) => REPORT_SECTIONS[t.id]).filter((p) => p.comps.some(show)).map((p) => p.build(this.plan!.sessions[i], show)).join("")
    );
    const rows = html.map((h) => {
      const d = document.createElement("div");
      d.innerHTML = h;
      return new Set(Array.from(d.querySelectorAll("tr")).map((tr) => tr.innerHTML));
    });
    hosts.forEach((host, n) => {
      const root = host.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${REPORT_CSS} .report{max-width:none} h2{font-size:14px} .join-diff>*{background:#fff4ce !important}</style><div class="report">${html[n] || "<p>—</p>"}</div>`;
      root.querySelectorAll("tr").forEach((tr) => { if (!rows.every((r) => r.has(tr.innerHTML))) tr.classList.add("join-diff"); });
    });
  }

  private renderState(): void {
    const plan = this.plan!;
    this.layer.body.querySelectorAll<HTMLInputElement>("[data-choice]").forEach((r) => { r.checked = this.choices[r.dataset.choice!] === Number(r.value); });
    this.layer.body.querySelectorAll<HTMLElement>(".join-conflict").forEach((f) => f.classList.toggle("settled", this.choices[f.dataset.unit!] !== undefined));
    const open = plan.units.filter((u) => u.state === "conflict" && this.choices[u.unit.id] === undefined);
    const needPerson = plan.person.verdict !== "same" && !this.confirmed;
    (this.layer.body.querySelector('[data-act="join"]') as HTMLButtonElement).disabled = open.length > 0 || needPerson;
    (this.layer.body.querySelector("#join-missing") as HTMLElement).textContent = [
      needPerson ? "Potrdite, da gre za isto osebo." : "",
      open.length ? `Še neizbrano: ${open.map((u) => u.unit.label).join(", ")}.` : "",
    ].filter(Boolean).join(" ");
  }

  // ── Events ───────────────────────────────────────────────────────

  private async onClick(b: HTMLButtonElement | null): Promise<void> {
    const act = b?.dataset.act;
    if (!b || !act || this.busy) return;
    this.busy = true;
    try {
      if (act === "unlock" && this.locked) {
        const pw = (this.layer.body.querySelector("#join-pw") as HTMLInputElement).value;
        if (pw) await this.addFile(this.locked.file, pw);
      } else if (act === "skip") {
        this.locked = null;
        this.layer.status("");
        this.renderChoice();
      } else if (act === "compare") await this.compare();
      else if (act === "all") {
        const i = Number(b.dataset.i);
        for (const u of this.plan!.units) if (u.state === "conflict" && (u.from.includes(i) || u.unit.id === "teeth")) this.choices[u.unit.id] = i;
        this.renderState();
      } else if (act === "join") {
        const { session, notes } = joinSessions(this.plan!, this.choices);
        await this.store.local.autosave(session);
        this.layer.close();
        this.done(session, notes);
      }
    } catch (err) {
      this.layer.status(`Napaka: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      this.busy = false;
    }
  }
}
