/* global document, window, sessionStorage, setInterval, HTMLElement, HTMLInputElement, HTMLSelectElement, HTMLButtonElement */

import { SessionState } from "../model/session";
import { Profile } from "../model/profiles";
import { MIN_PASSWORD, ProfileLock, OpenKeys, WrongSecretError, changeLock, createLock, hintProblem, newRecoveryCode, openLock, passwordProblem } from "../crypto/lockbox";
import { ProfileStore } from "../storage/profile-store";
import { ProfileLocking } from "../tabs/profile-layer";
import { escHtml } from "../tabs/app-layer";
import { TabManager } from "../tabs/tab-manager";
import { BlockScreen, openBlockScreen, whileBusy } from "./block-screen";
import { LockedGroup } from "./local-sessions";
import { passwordScreen } from "./password-screen";
import { Locker } from "./profile-keys";
import { PwaStore } from "./pwa-store";
import { showRecoveryCode } from "./recovery-code";
import { studyScreen } from "./study-screen";

const RESUME_KEY = "dentalexam-platform.resume";
const WARN_MS = 60000;
const CHECK_MS = 5000;

export interface AppLockHost {
  profiles: ProfileStore;
  store: PwaStore;
  session: SessionState;
  tabs: TabManager;
  /** Writes the open examination to the device now; rejects when that fails */
  save(): Promise<void>;
  /** Opens an examination from the device on a tab */
  resume(sessionId: string, tab: string): Promise<void>;
  /** The profile was unlocked or its locked examinations changed */
  changed(): void;
}

/**
 * The lock of the app (plan P16c): asks for the password of the profile in
 * use, locks by itself after a time without use, and carries out everything
 * that changes a profile's password.
 *
 * The password fields ask the browser not to remember them: on a shared tablet
 * a remembered password would open the profile to anyone.
 *
 * Locking reloads the page. That leaves neither the key nor the examination
 * in memory; after the password the same examination opens on the same tab.
 */
export class AppLock implements ProfileLocking {
  private screen: BlockScreen | null = null;
  private lastUse = Date.now();
  private leaving = false;
  private button: HTMLButtonElement;
  private warning: HTMLElement;

  constructor(private readonly h: AppLockHost, bar: HTMLElement | null) {
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.id = "btn-lock";
    this.button.className = "lock-btn";
    this.button.textContent = "🔒 Zakleni";
    this.button.addEventListener("click", () => void this.lock());
    bar?.appendChild(this.button);
    this.warning = document.createElement("div");
    this.warning.className = "lock-warning";
    this.warning.setAttribute("role", "status");
    this.warning.textContent = "Aplikacija se bo čez manj kot minuto zaklenila. Za nadaljevanje se dotaknite zaslona.";
    this.warning.hidden = true;
    document.body.appendChild(this.warning);
  }

  /** Call once, when the tabs are ready. */
  start(): void {
    this.h.profiles.onChange(() => this.follow());
    for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"]) {
      document.addEventListener(type, () => this.used(), { capture: true, passive: true });
    }
    setInterval(() => this.check(), CHECK_MS);
    // A sleeping tablet runs no timers: look at the clock as soon as it wakes
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") this.check(); });
    window.addEventListener("pageshow", () => this.check());
    this.follow();
    if (!this.h.store.keys.locked()) void this.resume();
  }

  /** The profile in use changed, here or in another window. */
  private follow(): void {
    const { keys } = this.h.store;
    this.button.hidden = !keys.available();
    if (keys.locked() && !this.screen && !this.leaving) this.askAtStart(this.h.profiles.active());
  }

  // ── Time without use ─────────────────────────────────────────────

  private idleLeft(): number {
    const l = this.h.store.keys.available();
    return l && l.lock.autoLock ? l.lock.autoLock * 60000 - (Date.now() - this.lastUse) : Infinity;
  }

  private used(): void {
    // The touch that wakes the device comes before the timer: it must not count as use
    if (this.idleLeft() <= 0) return void this.lock();
    this.lastUse = Date.now();
    this.warning.hidden = true;
  }

  private check(): void {
    const left = this.idleLeft();
    if (left <= 0) void this.lock();
    else this.warning.hidden = left > WARN_MS;
  }

  // ── Locking and changing the profile ─────────────────────────────

  /** Save, forget everything and ask for the password again. */
  async lock(): Promise<void> {
    if (!this.h.store.keys.available()) return;
    const open = this.h.session.hasSession() ? this.h.session.getSession().sessionId : "";
    await this.leave(() => undefined, { sessionId: open, tab: this.h.tabs.getActiveTabId() || "landing" });
  }

  /** False when the examination could not be saved: then nothing is closed, because it would be lost. */
  private async leave(then: () => void, resume: { sessionId: string; tab: string }): Promise<boolean> {
    if (this.leaving) return false;
    this.leaving = true;
    this.warning.hidden = true;
    const cover = openBlockScreen("app-locking", "Zaklepanje", "<p>Shranjujem in zaklepam ...</p>");
    try {
      await this.h.save();
    } catch {
      // The status bar says why; try again after the next minute without use
      cover.close();
      this.leaving = false;
      this.lastUse = Date.now() - Math.max(0, (this.h.store.keys.available()?.lock.autoLock || 0) * 60000 - WARN_MS);
      return false;
    }
    try {
      sessionStorage.setItem(RESUME_KEY, JSON.stringify(resume));
    } catch {
      /* the examination is then opened from the list */
    }
    this.h.session.resetSession();
    then();
    this.h.store.keys.forget();
    window.location.reload();
    return true;
  }

  private async resume(): Promise<void> {
    let x: { sessionId?: string; tab?: string } = {};
    try {
      x = JSON.parse(sessionStorage.getItem(RESUME_KEY) || "{}") as typeof x;
      sessionStorage.removeItem(RESUME_KEY);
    } catch {
      /* nothing to come back to */
    }
    if (x.sessionId) await this.h.resume(x.sessionId, x.tab || "patient");
  }

  async use(id: string): Promise<boolean> {
    const from = this.h.profiles.active();
    const to = this.h.profiles.find(id);
    if (!to || to.id === from.id) return !!to;
    if (from.lock) {
      // Its examination and key leave the memory with the page; a password of the next profile is asked after it
      const ok = await this.leave(() => this.h.profiles.use(id), { sessionId: "", tab: "landing" });
      if (!ok) throw new Error("Pregleda ni bilo mogoče shraniti, zato profil ostaja isti.");
      return true;
    }
    if (to.lock) {
      const keys = await this.ask(to);
      if (!keys) return false;
      this.h.store.keys.set(to.id, keys);
      this.lastUse = Date.now();
    }
    this.h.profiles.use(id);
    if (to.lock) this.unlocked();
    return true;
  }

  // ── The password ─────────────────────────────────────────────────

  private form(p: Profile, below: string): string {
    const lock = p.lock!;
    return `
      <h2>🔒 ${escHtml(p.name)}</h2>
      <p>Profil je zaklenjen. Vpišite njegovo geslo.</p>
      <form class="block-form">
        <input type="password" class="form-input" id="lock-secret" placeholder="Geslo ali obnovitvena koda" aria-label="Geslo ali obnovitvena koda" autocomplete="off" />
        ${lock.hint ? `<p class="form-hint">Namig: ${escHtml(lock.hint)}</p>` : ""}
        <button type="submit" class="btn btn-primary" id="lock-open">Odkleni</button>
      </form>
      <p class="block-status" role="status"></p>
      ${below}`;
  }

  /** Wait for the right password; `cancel` gives up (null). */
  private ask(p: Profile, below = `<button type="button" class="btn btn-secondary" data-act="cancel">Prekliči</button>`, wire?: (s: BlockScreen) => void): Promise<OpenKeys | null> {
    return new Promise((resolve) => {
      const s = openBlockScreen("app-lock", `Odkleni profil ${p.name}`, this.form(p, below));
      this.screen = s;
      const input = s.el.querySelector("#lock-secret") as HTMLInputElement;
      const say = (t: string) => { (s.el.querySelector(".block-status") as HTMLElement).textContent = t; };
      const done = (keys: OpenKeys | null) => {
        s.close();
        this.screen = null;
        resolve(keys);
      };
      s.el.querySelector("form")!.addEventListener("submit", (e) => {
        e.preventDefault();
        const secret = input.value;
        if (!secret) return;
        say("Odklepam ...");
        void whileBusy(s.el, async () => {
          try {
            // Read again: the password may have been changed in another window meanwhile
            const lock = this.h.profiles.find(p.id)?.lock || p.lock!;
            const { keys, via } = await openLock(lock, secret);
            input.value = "";
            done(via === "recovery" ? await this.newPasswordAfterCode(p, lock, secret, keys) : keys);
          } catch (err) {
            input.value = "";
            input.focus();
            say(err instanceof WrongSecretError ? "Geslo ni pravo. Poskusite znova." : `Napaka: ${err instanceof Error ? err.message : String(err)}`);
          }
        });
      });
      s.el.querySelector('[data-act="cancel"]')?.addEventListener("click", () => done(null));
      wire?.(s);
      input.focus();
    });
  }

  /** Opened with the recovery code: the password is probably forgotten, so offer a new one. */
  private newPasswordAfterCode(p: Profile, lock: ProfileLock, code: string, keys: OpenKeys): Promise<OpenKeys> {
    return new Promise((resolve) => {
      const s = openBlockScreen("app-new-password", "Novo geslo", `
        <h2>Novo geslo</h2>
        <p>Profil <strong>${escHtml(p.name)}</strong> je odklenjen z obnovitveno kodo. Če ste geslo pozabili, nastavite novo. Obnovitvena koda ostane ista.</p>
        <form class="block-form">
          <input type="password" class="form-input" id="new-pw1" placeholder="Novo geslo (vsaj ${MIN_PASSWORD} znakov)" autocomplete="off" />
          <input type="password" class="form-input" id="new-pw2" placeholder="Ponovite geslo" autocomplete="off" />
          <input type="text" class="form-input" id="new-hint" placeholder="Namig (neobvezno, vidi ga vsak)" maxlength="120" autocomplete="off" />
          <button type="submit" class="btn btn-primary">Shrani novo geslo</button>
        </form>
        <p class="block-status" role="status"></p>
        <button type="button" class="btn btn-secondary" data-act="later">Pozneje</button>`);
      const val = (id: string) => (s.el.querySelector(id) as HTMLInputElement).value;
      const say = (t: string) => { (s.el.querySelector(".block-status") as HTMLElement).textContent = t; };
      const done = (k: OpenKeys) => { s.close(); resolve(k); };
      s.el.querySelector('[data-act="later"]')!.addEventListener("click", () => done(keys));
      s.el.querySelector("form")!.addEventListener("submit", (e) => {
        e.preventDefault();
        const problem = passwordProblem(val("#new-pw1"), val("#new-pw2")) || hintProblem(val("#new-hint"), val("#new-pw1"));
        if (problem) return say(problem);
        say("Shranjujem ...");
        void whileBusy(s.el, async () => {
          try {
            const next = await changeLock(lock, code, { password: val("#new-pw1"), hint: val("#new-hint").trim() });
            // Moving the saved examinations to the new key follows in unlocked()
            if (!this.h.profiles.setLock(p.id, next.lock)) throw new Error("novega gesla ni bilo mogoče shraniti.");
            done(next.keys);
          } catch (err) {
            say(`Napaka: ${err instanceof Error ? err.message : String(err)}`);
          }
        });
      });
      (s.el.querySelector("#new-pw1") as HTMLElement).focus();
    });
  }

  /** The app was opened, or locked itself, on a profile with a password. */
  private askAtStart(p: Profile): void {
    const others = this.h.profiles.list().filter((x) => x.id !== p.id);
    const below = `<div class="block-other"><label class="form-label" for="lock-other">Delo z drugim profilom</label>
      <select class="form-input" id="lock-other"><option value="">Izberite profil ...</option>${others.map((x) => `<option value="${x.id}">${x.lock ? "🔒 " : ""}${escHtml(x.name)}</option>`).join("")}</select>
      <p class="form-hint">Zaklenjeni pregledi ostanejo v napravi.</p></div>`;
    void this.ask(p, below, (s) => {
      const select = s.el.querySelector("#lock-other") as HTMLSelectElement;
      select.addEventListener("change", () => {
        if (!select.value) return;
        s.close();
        this.screen = null;
        if (this.h.session.hasSession()) this.h.session.resetSession();
        this.h.profiles.use(select.value); // a locked one asks for its own password
        this.h.changed();
      });
    }).then((keys) => {
      if (!keys) return;
      this.h.store.keys.set(p.id, keys);
      this.lastUse = Date.now();
      this.unlocked();
      if (!this.h.session.hasSession()) void this.resume();
    });
  }

  private unlocked(): void {
    this.follow();
    this.h.changed();
    const l = this.h.store.keys.available();
    if (l?.lock.old) void this.finishChange(l).then(() => this.h.changed(), () => undefined); // an interrupted change goes on
  }

  // ── Changing a password ──────────────────────────────────────────

  private locker(p: Profile, lock: ProfileLock, keys: OpenKeys): Locker {
    return { profileId: p.id, profileName: p.name, study: p.study, lock, keys };
  }

  /** Keep a lock on the device; the key comes first, so the app does not see its own profile as locked. */
  private keep(p: Profile, lock: ProfileLock, keys: OpenKeys): Locker {
    const active = this.h.profiles.active().id === p.id;
    const before = this.h.store.keys.available();
    if (active) this.h.store.keys.set(p.id, keys);
    if (!this.h.profiles.setLock(p.id, lock)) {
      if (active && before) this.h.store.keys.set(p.id, before.keys);
      else if (active) this.h.store.keys.forget();
      throw new Error("V tem okolju gesla ni mogoče shraniti.");
    }
    this.lastUse = Date.now();
    return this.locker(p, lock, keys);
  }

  private async finishChange(l: Locker): Promise<void> {
    await this.h.store.local.rekey(l);
    const now = this.h.profiles.find(l.profileId)?.lock;
    if (now?.keyId === l.lock.keyId) this.h.profiles.setLock(l.profileId, { ...now, old: undefined });
  }

  private mine(id: string): Profile {
    const p = this.h.profiles.find(id);
    if (!p || p.preset) throw new Error("Profila ni več.");
    return p;
  }

  countOpen = (id: string): Promise<number> => this.h.store.local.countOpen(id);
  countLocked = (id: string): Promise<number> => this.h.store.local.countLocked(id);

  /** Returns how many existing examinations were locked. */
  async setPassword(id: string, password: string, o: { hint: string; autoLock: number; lockExisting: boolean }): Promise<number> {
    const p = this.mine(id);
    if (p.lock) throw new Error("Profil že ima geslo.");
    if (this.h.session.hasSession()) await this.h.save();
    const code = newRecoveryCode();
    const { lock, keys } = await createLock(password, code, o);
    // The password starts only when the code is safe: leaving here changes nothing
    await showRecoveryCode(code, p.name);
    const l = this.keep(p, lock, keys);
    try {
      return o.lockExisting ? await this.h.store.local.lockOpen(l) : 0;
    } catch (err) {
      throw new Error(`Geslo je nastavljeno, vsi dosedanji pregledi pa niso zaklenjeni. ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      this.h.changed();
    }
  }

  async changePassword(id: string, secret: string, password: string, hint: string): Promise<void> {
    const p = this.mine(id);
    const { lock, keys } = await changeLock(p.lock!, secret, { password, hint });
    await this.finishChange(this.keep(p, lock, keys));
  }

  async newCode(id: string, password: string): Promise<void> {
    const p = this.mine(id);
    if ((await openLock(p.lock!, password)).via === "recovery") throw new WrongSecretError("Vpišite geslo, ne obnovitvene kode.");
    const code = newRecoveryCode();
    const { lock, keys } = await changeLock(p.lock!, password, { password, code });
    await showRecoveryCode(code, p.name, "Dosedanja koda odpira samo še pakete, shranjene do zdaj. Ne zavrzite je, če jih hranite.");
    await this.finishChange(this.keep(p, lock, keys));
  }

  /** Returns how many examinations are open again. */
  async removePassword(id: string, secret: string): Promise<number> {
    const p = this.mine(id);
    const { keys } = await openLock(p.lock!, secret);
    const active = this.h.store.keys.available()?.profileId === id;
    if (active && this.h.session.hasSession()) await this.h.save();
    const n = await this.h.store.local.unlockAll(this.locker(p, p.lock!, keys));
    if (await this.countLocked(id)) throw new Error("Vseh pregledov ni bilo mogoče odkleniti, zato geslo ostaja. Poskusite znova.");
    if (!this.h.profiles.setLock(id, undefined)) throw new Error("Spremembe ni bilo mogoče shraniti.");
    if (active) this.h.store.keys.forget();
    this.follow();
    this.h.changed();
    return n;
  }

  setAutoLock(id: string, minutes: number): boolean {
    const { lock } = this.mine(id);
    return !!lock && this.h.profiles.setLock(id, { ...lock, autoLock: minutes });
  }

  /** The profile and the examinations that only it opens. */
  async remove(id: string): Promise<void> {
    const p = this.mine(id);
    const active = this.h.profiles.active().id === id;
    if (p.lock) {
      if (active && this.h.session.hasSession()) this.h.session.resetSession();
      await this.h.store.local.removeLocked(id);
    }
    this.h.profiles.remove(id);
    if (active) this.h.store.keys.forget();
    this.follow();
    this.h.changed();
  }

  /** A profile that is gone from the device comes back from the copy its examinations carry. */
  restore(g: LockedGroup): void {
    if (this.h.profiles.find(g.profileId)) this.h.profiles.setLock(g.profileId, g.lock);
    else this.h.profiles.restore(g.profileId, g.profileName, g.lock);
    this.h.changed();
  }

  /** Whether the settings of this profile's password can be shown: it is open, or the password is entered now. */
  async openSettings(p: Profile): Promise<boolean> {
    if (!p.lock || this.h.store.keys.available()?.profileId === p.id) return true;
    return !!(await this.ask(p));
  }

  passwordScreen = (id: string) => passwordScreen(this, this.h.profiles, id);
  studyScreen = () => studyScreen();
}
