import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { ScanFileStore } from "../storage/scan-file-store";
import { sha256Hex } from "../images/image-viewport";
import { MATERIAL_LIBRARY, MAX_MATERIAL_BYTES, PatientMaterial, materialTitle } from "../model/materials";

function escHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const sizeText = (n: number | null) => (n === null ? "" : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} kB` : `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);

/**
 * Opombe: free-text notes, and (standalone app only) the patient information
 * materials appended to the report PDF. Without a file store (Excel add-in)
 * the materials part is not shown.
 */
export class NotesTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;
  private files: ScanFileStore | null;

  private diagnosticTextarea: HTMLTextAreaElement | null = null;
  private qualitativeTextarea: HTMLTextAreaElement | null = null;

  constructor(session: SessionState, files: ScanFileStore | null = null) {
    this.session = session;
    this.files = files;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    const materials = this.files
      ? `
        <section data-comp="materials">
        <h3 class="anam-heading">Gradiva za pacienta</h3>
        <p class="icdas-help-text">Izbrana gradiva (npr. nega zobne proteze) se priložijo na konec PDF poročila, v izbranem vrstnem redu.</p>
        <div id="mat-library" class="mat-library">${
          MATERIAL_LIBRARY.length
            ? MATERIAL_LIBRARY.map((m) => `<button type="button" class="fdi-option-btn mat-lib-btn" data-matlib="${escHtml(m.id)}">${escHtml(m.title)}</button>`).join("")
            : `<p class="form-hint">Knjižnica pripravljenih gradiv je še prazna. Lastno gradivo dodajte kot PDF.</p>`
        }</div>
        <label class="btn btn-secondary mat-upload-btn">📎 Dodaj gradivo (PDF)
          <input type="file" id="mat-upload" accept="application/pdf,.pdf" hidden /></label>
        <div id="mat-status" class="form-hint"></div>
        <div id="mat-list" class="mat-list"></div>
        </section>`
      : "";
    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>Opombe</h2>
        <section data-comp="notes">
        <div class="tab-toolbar">
          <button class="btn btn-danger-outline btn-sm" id="notes-reset-btn">Ponastavi opombe</button>
        </div>
        <div class="form-group">
          <label class="form-label" for="notes-diagnostic">Diagnostične opombe</label>
          <textarea id="notes-diagnostic" class="form-textarea" rows="6"
            placeholder="Diagnostične ugotovitve, klinični opis ..."></textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="notes-qualitative">Kvalitativne opombe</label>
          <textarea id="notes-qualitative" class="form-textarea" rows="6"
            placeholder="Kvalitativne opombe, vedenje preiskovanca ..."></textarea>
        </div>
        </section>
        ${materials}
        <p class="tab-help-footer">
          Vnesite diagnostične in kvalitativne opombe o pregledu. Besedilo se shranjuje sproti.
        </p>
      </div>
    `;

    this.diagnosticTextarea = panel.querySelector("#notes-diagnostic") as HTMLTextAreaElement;
    this.qualitativeTextarea = panel.querySelector("#notes-qualitative") as HTMLTextAreaElement;
    // Saved as typed: the app may be closed or lock itself while this tab is open
    for (const el of [this.diagnosticTextarea, this.qualitativeTextarea]) el.addEventListener("input", () => this.writeToSession());

    const resetBtn = panel.querySelector("#notes-reset-btn") as HTMLButtonElement;
    if (resetBtn) {
      let armed = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      resetBtn.addEventListener("click", () => {
        if (!armed) {
          armed = true;
          resetBtn.textContent = "Ste prepričani?";
          resetBtn.classList.add("btn-danger-armed");
          timer = setTimeout(() => { armed = false; resetBtn.textContent = "Ponastavi opombe"; resetBtn.classList.remove("btn-danger-armed"); }, 3000);
        } else {
          if (timer) clearTimeout(timer);
          armed = false;
          resetBtn.textContent = "Ponastavi opombe";
          resetBtn.classList.remove("btn-danger-armed");
          if (!this.session.hasSession()) return;
          // The leaflets are a choice, not a note: the reset leaves them
          const notes = this.session.getNotes();
          notes.diagnosticNotes = "";
          notes.qualitativeNotes = "";
          if (this.diagnosticTextarea) this.diagnosticTextarea.value = "";
          if (this.qualitativeTextarea) this.qualitativeTextarea.value = "";
          this.session.touch();
        }
      });
    }

    if (!this.files) return;
    panel.querySelector("#mat-library")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-matlib]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const id = b.dataset.matlib as string;
      const lib = MATERIAL_LIBRARY.find((m) => m.id === id);
      const list = this.materials();
      const i = list.findIndex((m) => m.source === "library" && m.id === id);
      if (i >= 0) list.splice(i, 1);
      else if (lib) list.push({ source: "library", id, name: lib.title, size: null });
      this.session.touch();
      this.renderMaterials();
    });
    const input = panel.querySelector("#mat-upload") as HTMLInputElement;
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.value = "";
      if (file) void this.addUpload(file);
    });
    panel.querySelector("#mat-list")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || !this.session.hasSession()) return;
      const list = this.materials();
      const i = parseInt(b.dataset.i as string, 10);
      if (!(i >= 0 && i < list.length)) return;
      if (b.dataset.act === "remove") list.splice(i, 1);
      else if (b.dataset.act === "up" && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
      else if (b.dataset.act === "down" && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
      else return;
      this.session.touch();
      this.renderMaterials();
    });
  }

  private materials(): PatientMaterial[] {
    const n = this.session.getNotes();
    return (n.materials = n.materials || []);
  }

  private status(text: string): void {
    const el = this.panel?.querySelector("#mat-status") as HTMLElement | null;
    if (el) el.textContent = text;
  }

  private async addUpload(file: File): Promise<void> {
    if (!this.files || !this.session.hasSession()) return;
    const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (String.fromCharCode.apply(null, Array.from(head)) !== "%PDF-") {
      this.status(`${file.name} ni datoteka PDF.`);
      return;
    }
    if (file.size > MAX_MATERIAL_BYTES) {
      this.status(`${file.name} je prevelika (${sizeText(file.size)}; največ ${sizeText(MAX_MATERIAL_BYTES)}).`);
      return;
    }
    this.status(`Shranjujem ${file.name} …`);
    const sha = await sha256Hex(file);
    if (!(await this.files.put(sha, file, file.name))) {
      this.status("V napravi ni dovolj prostora za gradivo.");
      return;
    }
    const list = this.materials();
    if (list.some((m) => m.source === "upload" && m.id === sha)) {
      this.status(`${file.name} je že dodana.`);
      return;
    }
    list.push({ source: "upload", id: sha, name: file.name, size: file.size });
    this.session.touch();
    this.status("");
    this.renderMaterials();
  }

  private renderMaterials(): void {
    if (!this.panel || !this.files || !this.session.hasSession()) return;
    const list = this.materials();
    this.panel.querySelectorAll<HTMLElement>("[data-matlib]").forEach((b) =>
      b.classList.toggle("selected", list.some((m) => m.source === "library" && m.id === b.dataset.matlib))
    );
    const host = this.panel.querySelector("#mat-list") as HTMLElement;
    host.innerHTML = list.length
      ? list
          .map(
            (m, i) => `<div class="mat-row">
              <span class="mat-name">${i + 1}. ${escHtml(materialTitle(m))}<span class="form-hint"> ${m.source === "library" ? "pripravljeno" : sizeText(m.size)}</span></span>
              <button type="button" class="btn btn-sm" data-act="up" data-i="${i}" title="Višje"${i === 0 ? " disabled" : ""}>↑</button>
              <button type="button" class="btn btn-sm" data-act="down" data-i="${i}" title="Nižje"${i === list.length - 1 ? " disabled" : ""}>↓</button>
              <button type="button" class="btn btn-sm" data-act="remove" data-i="${i}" title="Odstrani">✕</button>
            </div>`
          )
          .join("")
      : `<p class="form-hint">Ni izbranih gradiv.</p>`;
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    const notes = this.session.getNotes();

    if (this.diagnosticTextarea) this.diagnosticTextarea.value = notes.diagnosticNotes;
    if (this.qualitativeTextarea) this.qualitativeTextarea.value = notes.qualitativeNotes;
    this.status("");
    this.renderMaterials();
  }

  onDeactivate(): void {
    this.writeToSession();
  }

  private writeToSession(): void {
    if (!this.session.hasSession()) return;
    const notes = this.session.getNotes();
    const diagnostic = this.diagnosticTextarea?.value || "";
    const qualitative = this.qualitativeTextarea?.value || "";
    // Looking at the tab is not a change
    if (notes.diagnosticNotes === diagnostic && notes.qualitativeNotes === qualitative) return;
    notes.diagnosticNotes = diagnostic;
    notes.qualitativeNotes = qualitative;
    this.session.touch();
  }
}
