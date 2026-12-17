/* global document, HTMLElement, HTMLInputElement, HTMLButtonElement */

import { TabController, TabManager } from "../tabs/tab-manager";
import { examText } from "../model/exam";
import { SessionState } from "../model/session";
import { ExaminationSession } from "../model/types";
import { openJoinLayer } from "./join-layer";
import { PwaStore } from "./pwa-store";
import { BUNDLE_EXTENSION, BundlePasswordError, bundleLock } from "./bundle";
import { bundleLockText, openWithoutAsking } from "./bundle-lock-text";
import { AppLock } from "./app-lock";
import { LockedGroup } from "./local-sessions";
import { ProfileStore } from "../storage/profile-store";
import { mountProfileBar } from "../tabs/profile-layer";
import { LocalSessionInfo } from "../storage/session-store";
import { storageEstimate, requestPersistence } from "./idb";
import { formatBytes } from "../images/image-utils";

function esc(str: string): string {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Landing page for the standalone app. Unlike the add-in there is no host
 * workbook to load from, so this lists the examinations held in this device's
 * browser storage and makes the un-exported ones impossible to miss.
 */
export class PwaLandingTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private store: PwaStore;
  private tabManager: TabManager | null = null;
  private listEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private confirmingDelete: string | null = null;
  // Guards against out-of-order refreshes: init(), onActivate() and every
  // list action can start one, and a slow earlier read must not overwrite a
  // faster later one.
  private refreshToken = 0;

  constructor(session: SessionState, store: PwaStore, private profiles: ProfileStore) {
    this.session = session;
    this.store = store;
  }

  setTabManager(tabManager: TabManager): void {
    this.tabManager = tabManager;
  }

  /** Before the controller is registered: the profile line needs it. */
  setLock(lock: AppLock): void {
    this.lock = lock;
  }
  private lock: AppLock | undefined;

  /** The profile, or what is locked with it, changed. */
  refresh(): void {
    this.updateStatus();
    void this.refreshList();
  }

  /** Open an examination from the device again after the app was locked. */
  async resume(sessionId: string, tab: string): Promise<void> {
    const data = await this.store.local.open(sessionId).catch(() => null);
    if (!data) return;
    this.session.loadSession(data);
    this.refresh();
    this.tabManager?.switchTo(tab);
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="landing-container">
        <h1 class="landing-title">Zobozdravstveni pregled</h1>
        <p class="landing-subtitle">Platforma · s 3D skeni</p>

        <div id="landing-profile"></div>

        <div class="landing-actions">
          <button id="btn-new-session" class="btn btn-primary btn-large">
            <span class="btn-icon">➕</span> Nov pregled
          </button>
          <button id="btn-import-file" class="btn btn-secondary btn-large">
            <span class="btn-icon">📁</span> Uvozi iz datoteke (.xlsx ali .dentx)
          </button>
          <input type="file" id="file-import-input" accept=".xlsx,.xls,.dentx" style="display:none;" />
          <button id="btn-join" class="btn btn-secondary btn-large">
            <span class="btn-icon">🔗</span> Združi preglede iste osebe
          </button>
        </div>

        <div class="bundle-unlock" id="bundle-unlock" hidden>
          <p><strong>Paket je zaščiten z geslom.</strong> <span id="bundle-unlock-name"></span></p>
          <p id="bundle-unlock-lock" class="form-hint"></p>
          <input type="password" id="bundle-unlock-pw" class="form-input" placeholder="Geslo" autocomplete="off" />
          <div class="bundle-unlock-actions">
            <button id="bundle-unlock-ok" class="btn btn-primary">Odpri</button>
            <button id="bundle-unlock-cancel" class="btn btn-secondary">Prekliči</button>
          </div>
        </div>

        <div id="session-status" class="session-status"></div>

        <div class="pwa-section">
          <div class="pwa-section-head">
            <h2 class="pwa-section-title">Shranjeni pregledi v tej napravi</h2>
            <button id="btn-export-all" class="btn btn-secondary btn-sm">Izvozi vse</button>
          </div>
          <div id="pwa-session-list"></div>
          <div id="pwa-locked"></div>
          <div id="pwa-storage-note" class="form-hint"></div>
        </div>

        <p class="tab-help-footer" id="landing-help">
          Pregledi se shranjujejo v pomnilnik te naprave in brskalnika, tudi brez povezave.
          <strong>Dokler pregleda ne izvozite v .xlsx ali .dentx, obstaja samo tukaj</strong> — če pobrišete
          podatke brskalnika ali odstranite aplikacijo, je izgubljen.
        </p>
      </div>
    `;

    this.listEl = panel.querySelector("#pwa-session-list") as HTMLElement;
    this.statusEl = panel.querySelector("#session-status") as HTMLElement;

    mountProfileBar(panel.querySelector("#landing-profile") as HTMLElement, this.profiles, this.lock);
    this.profiles.onChange(() => this.refresh());
    const fileInput = panel.querySelector("#file-import-input") as HTMLInputElement;
    (panel.querySelector("#btn-new-session") as HTMLButtonElement)
      .addEventListener("click", () => this.handleNewSession());
    (panel.querySelector("#btn-import-file") as HTMLButtonElement)
      .addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => void this.handleFileImport(fileInput));
    (panel.querySelector("#btn-join") as HTMLButtonElement)
      .addEventListener("click", () => openJoinLayer(this.store, this.profiles, (s, notes) => void this.handleJoined(s, notes)));
    panel.querySelector("#bundle-unlock-ok")?.addEventListener("click", () => void this.unlockBundle());
    panel.querySelector("#bundle-unlock-pw")?.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).key === "Enter") void this.unlockBundle();
    });
    panel.querySelector("#bundle-unlock-cancel")?.addEventListener("click", () => this.showUnlock(null));
    (panel.querySelector("#btn-export-all") as HTMLButtonElement)
      .addEventListener("click", () => void this.handleExportAll());

    void requestPersistence();
    void this.refreshList();
  }

  onActivate(): void {
    this.updateStatus();
    void this.refreshList();
  }

  onDeactivate(): void {
    this.confirmingDelete = null;
  }

  private handleNewSession(): void {
    this.session.newSession();
    this.updateStatus();
    this.tabManager?.switchTo("patient");
  }

  private async handleFileImport(fileInput: HTMLInputElement): Promise<void> {
    const file = fileInput.files?.[0];
    if (!file) return;
    fileInput.value = "";

    if (file.name.toLowerCase().endsWith(BUNDLE_EXTENSION)) {
      this.showUnlock(null);
      try {
        const lock = await bundleLock(file);
        if (!lock || openWithoutAsking(lock, this.store.keys)) await this.openBundle(file, null);
        else this.showUnlock(file, bundleLockText(lock, this.profiles), lock.version === 2);
      } catch (err) {
        this.setStatus(`Napaka pri odpiranju paketa: ${err instanceof Error ? err.message : String(err)}`, false);
      }
      return;
    }

    this.setStatus("Uvažanje datoteke ...", false);
    try {
      const data = await this.store.loadFromFile(file);
      if (!data) {
        this.setStatus("V izbrani datoteki ni podatkov pregleda.", false);
        return;
      }
      this.session.loadSession(data);
      this.updateStatus();
      await this.refreshList();
      this.tabManager?.switchTo("patient");
    } catch (err) {
      this.setStatus(`Napaka pri uvozu: ${err instanceof Error ? err.message : String(err)}`, false);
    }
  }

  /** The joined examination becomes the active one; what was decided along the way stays on Začetek. */
  private async handleJoined(joined: ExaminationSession, notes: string[]): Promise<void> {
    this.session.loadSession(joined);
    await this.refreshList();
    this.setStatus([`Združeni pregled je ustvarjen iz ${joined.joined?.sources.length} pregledov in odprt.`, ...notes].join(" "), true);
  }

  /** The bundle waiting for its password, shown in the unlock box; null hides it. */
  private pendingBundle: File | null = null;

  private showUnlock(file: File | null, lockText = "", code = false): void {
    this.pendingBundle = file;
    const box = this.panel?.querySelector("#bundle-unlock") as HTMLElement | null;
    if (!box) return;
    box.hidden = !file;
    (box.querySelector("#bundle-unlock-name") as HTMLElement).textContent = file ? file.name : "";
    (box.querySelector("#bundle-unlock-lock") as HTMLElement).textContent = lockText;
    const pw = box.querySelector("#bundle-unlock-pw") as HTMLInputElement;
    pw.placeholder = code ? "Geslo ali obnovitvena koda" : "Geslo";
    pw.value = "";
    if (file) pw.focus();
  }

  private async unlockBundle(): Promise<void> {
    if (!this.pendingBundle) return;
    const pw = (this.panel?.querySelector("#bundle-unlock-pw") as HTMLInputElement).value;
    if (!pw) return;
    await this.openBundle(this.pendingBundle, pw);
  }

  /** Open a .dentx: the examination becomes the active one, its scans go into this device's storage. */
  private async openBundle(file: File, password: string | null): Promise<void> {
    this.setStatus(password ? "Dešifriram in odpiram paket ..." : "Odpiram paket ...", false);
    try {
      const { session, restored } = await this.store.loadBundle(file, password);
      this.showUnlock(null);
      this.session.loadSession(session);
      await this.refreshList();
      this.tabManager?.switchTo("patient");
      this.setStatus(`Paket odprt: pregled in ${restored} datotek skenov.`, true);
    } catch (err) {
      if (err instanceof BundlePasswordError && !err.needed) {
        // Wrong password: keep the box open for another try
        this.setStatus(err.message, false);
        (this.panel?.querySelector("#bundle-unlock-pw") as HTMLInputElement).value = "";
        return;
      }
      this.showUnlock(null);
      this.setStatus(`Napaka pri odpiranju paketa: ${err instanceof Error ? err.message : String(err)}`, false);
    }
  }

  private async handleExportAll(): Promise<void> {
    try {
      const msg = await this.store.local.exportAll();
      this.setStatus(msg, true);
      await this.refreshList();
    } catch (err) {
      this.setStatus(err instanceof Error ? err.message : String(err), false);
    }
  }

  private async refreshList(): Promise<void> {
    if (!this.listEl) return;
    const token = ++this.refreshToken;
    const current = () => token === this.refreshToken;

    // Both awaits happen up front, then every DOM write lands in one
    // synchronous block: otherwise the list and the storage note could be
    // painted by two different refreshes and disagree with each other.
    let sessions: LocalSessionInfo[];
    let estimate: { usage: number; quota: number } | null;
    let elsewhere: LockedGroup[];
    try {
      [sessions, estimate, elsewhere] = await Promise.all([this.store.local.list(), storageEstimate(), this.store.local.lockedElsewhere()]);
    } catch (err) {
      if (!current()) return;
      this.listEl.innerHTML = `<p class="placeholder-text">Lokalna baza ni na voljo: ${esc(
        err instanceof Error ? err.message : String(err)
      )}</p>`;
      return;
    }
    if (!current()) return;

    if (sessions.length === 0) {
      this.listEl.innerHTML = `<p class="placeholder-text">Ni shranjenih pregledov.</p>`;
    } else {
      const activeId = this.session.hasSession() ? this.session.getSession().sessionId : null;
      this.listEl.innerHTML = sessions.map((s) => {
        const isActive = s.sessionId === activeId;
        const armed = this.confirmingDelete === s.sessionId;
        return `
          <div class="pwa-session-row${isActive ? " active" : ""}">
            <div class="pwa-session-info">
              <div class="pwa-session-title">
                ${s.locked ? `<span title="Šifriran z geslom profila">🔒</span> ` : ""}${esc(s.title)}
                ${s.exported ? `<span class="pwa-badge pwa-badge-ok">izvoženo</span>`
                             : `<span class="pwa-badge pwa-badge-warn">ni izvoženo</span>`}
              </div>
              <div class="pwa-session-sub">${esc(s.subtitle)} · ${new Date(s.modifiedAt).toLocaleString("sl-SI")}</div>
            </div>
            <div class="pwa-session-actions">
              <button class="btn btn-secondary btn-sm" data-open="${s.sessionId}">${isActive ? "Aktiven" : "Odpri"}</button>
              <button class="btn btn-danger-outline btn-sm${armed ? " btn-danger-armed" : ""}" data-del="${s.sessionId}">
                ${armed ? "Ste prepričani?" : "Izbriši"}
              </button>
            </div>
          </div>`;
      }).join("");

      this.listEl.querySelectorAll<HTMLButtonElement>("[data-open]").forEach((btn) => {
        btn.addEventListener("click", () => void this.handleOpen(btn.dataset.open as string));
      });
      this.listEl.querySelectorAll<HTMLButtonElement>("[data-del]").forEach((btn) => {
        btn.addEventListener("click", () => void this.handleDelete(btn.dataset.del as string));
      });
    }

    this.renderLockedElsewhere(elsewhere);
    const locked = this.store.lockedBy();
    const all = this.panel?.querySelector("#btn-export-all") as HTMLButtonElement | null;
    if (all) all.hidden = !!locked;
    const note = this.panel?.querySelector("#pwa-storage-note") as HTMLElement | null;
    if (note) {
      const unexported = sessions.filter((s) => !s.exported).length;
      const parts: string[] = [];
      if (unexported === 1) parts.push(`1 pregled še ni izvožen ${locked ? "kot paket .dentx" : "v .xlsx"}`);
      else if (unexported > 1) parts.push(`${unexported} pregledov še ni izvoženih ${locked ? "kot paket .dentx" : "v .xlsx"}`);
      if (estimate && estimate.quota > 0) {
        parts.push(`porabljeno ${formatBytes(estimate.usage)} od ${formatBytes(estimate.quota)}`);
      }
      note.textContent = parts.join(" · ");
      note.style.color = unexported > 0 ? "#a4262c" : "#605e5c";
    }
  }

  /** Examinations that another profile's password locks: how many, and the way back to a profile that is gone. */
  private renderLockedElsewhere(groups: LockedGroup[]): void {
    const host = this.panel?.querySelector("#pwa-locked") as HTMLElement | null;
    if (!host) return;
    host.innerHTML = groups.map((g, i) => {
      const gone = !this.profiles.find(g.profileId)?.lock;
      return `<div class="locked-note"><span>🔒 Zaklenjeni pregledi profila »${esc(g.profileName)}«: ${g.count}. ${gone ? "Profila v tej napravi ni več; obnovite ga in vpišite geslo." : "Vidni so, ko izberete ta profil."}</span>
        ${gone ? `<button class="btn btn-secondary btn-sm" data-restore="${i}">Obnovi profil</button>` : ""}</div>`;
    }).join("");
    host.querySelectorAll<HTMLButtonElement>("[data-restore]").forEach((b) =>
      b.addEventListener("click", () => this.lock?.restore(groups[Number(b.dataset.restore)]))
    );
  }

  private async handleOpen(sessionId: string): Promise<void> {
    try {
      const data = await this.store.local.open(sessionId);
      if (!data) {
        this.setStatus("Pregleda ni bilo mogoče odpreti.", false);
        return;
      }
      this.session.loadSession(data);
      this.updateStatus();
      await this.refreshList();
      this.tabManager?.switchTo("patient");
    } catch (err) {
      this.setStatus(`Napaka: ${err instanceof Error ? err.message : String(err)}`, false);
    }
  }

  // Two-click confirmation, same pattern the rest of the app uses.
  private async handleDelete(sessionId: string): Promise<void> {
    if (this.confirmingDelete !== sessionId) {
      this.confirmingDelete = sessionId;
      await this.refreshList();
      setTimeout(() => {
        if (this.confirmingDelete === sessionId) {
          this.confirmingDelete = null;
          void this.refreshList();
        }
      }, 3000);
      return;
    }

    this.confirmingDelete = null;
    try {
      await this.store.local.remove(sessionId);
      if (this.session.hasSession() && this.session.getSession().sessionId === sessionId) {
        this.session.resetSession();
      }
      this.updateStatus();
      await this.refreshList();
    } catch (err) {
      this.setStatus(`Napaka pri brisanju: ${err instanceof Error ? err.message : String(err)}`, false);
    }
  }

  private setStatus(text: string, ok: boolean): void {
    if (!this.statusEl) return;
    this.statusEl.textContent = text;
    this.statusEl.className = ok ? "session-status active" : "session-status";
  }

  private updateStatus(): void {
    if (!this.statusEl) return;
    if (this.session.hasSession()) {
      const s = this.session.getSession();
      const p = s.patient;
      const who = p.code || `${p.firstName} ${p.lastName}`.trim() || s.sessionId;
      this.statusEl.textContent = `Aktiven pregled: ${who} (${examText(p)})`;
      this.statusEl.className = "session-status active";
    } else {
      this.statusEl.textContent = "Ni aktivnega pregleda.";
      this.statusEl.className = "session-status";
    }
  }
}
