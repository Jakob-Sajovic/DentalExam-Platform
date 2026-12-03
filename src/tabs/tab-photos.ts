/* global HTMLCanvasElement, URL, window */

import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { ScanFileStore } from "../storage/scan-file-store";
import { isAcceptedImage } from "../images/image-utils";
import { ImageViewport, loadImg, renderPicture, sha256Hex } from "../images/image-viewport";
import { Pt, cleanPt } from "../model/ceph";
import { cleanDate } from "../model/oncology";
import {
  PHOTO_3D_PLANE_NOTE, PHOTO_GROUP_LABELS, PHOTO_MEASURE_LABELS, PHOTO_MEASURE_MAX, PHOTO_MEASURE_POINTS, PHOTO_SLOTS, PhotoGroup, PhotoItem,
  PhotoMeasureKind, cleanLabel, cleanRef3d, photo3DOptions, photoScale, photoStamp, photoTitle, photoValue, photoWarnings, placed3DPoints,
  ref3dCell, ref3dInfo, slotOf, synced3DMm,
} from "../model/photos";
import { SCAN_KIND_LABELS } from "../model/scans3d";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dec = (v: number, d = 1) => v.toFixed(d).replace(".", ",");

/** Report picture, letterboxed to 4:3 (the PDF lays pictures out in 4:3 frames) */
const REPORT_W = 1000;
const REPORT_H = 750;
/** Measurement colours, in turn */
const MCOL = ["#00b7ff", "#ffd400", "#ff7ad9", "#7cff6b", "#ff9f40", "#b388ff"];
const ACTIVE = "#34c759";
const CAL = "#ff9500";

type Mode = "measure" | "cal";
type CalSource = "ruler" | "3d";

/** Draw the calibration and the measurements on a context that maps image pixels to the target. */
function drawPhotoOverlay(ctx: CanvasRenderingContext2D, it: PhotoItem, k: number, opts: { labels: boolean; active: number | null; unit: number }): void {
  const u = opts.unit / k;
  ctx.lineCap = "round";
  const { a, b } = it.calibration;
  ctx.strokeStyle = CAL;
  ctx.lineWidth = 2 * u;
  for (const p of [a, b]) {
    if (!p) continue;
    ctx.beginPath();
    ctx.moveTo(p[0] - 9 * u, p[1]); ctx.lineTo(p[0] + 9 * u, p[1]);
    ctx.moveTo(p[0], p[1] - 9 * u); ctx.lineTo(p[0], p[1] + 9 * u);
    ctx.stroke();
  }
  if (a && b) {
    ctx.setLineDash([6 * u, 4 * u]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.font = `600 ${13 * u}px "Segoe UI", sans-serif`;
  ctx.textBaseline = "middle";
  it.measures.forEach((m, i) => {
    const act = opts.active === i;
    const col = act ? ACTIVE : MCOL[i % MCOL.length];
    const p = m.pts;
    const seg = (x: Pt, y: Pt, dash = false) => {
      ctx.setLineDash(dash ? [7 * u, 5 * u] : []);
      ctx.beginPath(); ctx.moveTo(x[0], x[1]); ctx.lineTo(y[0], y[1]); ctx.stroke();
      ctx.setLineDash([]);
    };
    ctx.strokeStyle = col;
    ctx.lineWidth = (act ? 3 : 2) * u;
    if (m.kind === "angle") {
      if (p[1] && p[0]) seg(p[1], p[0]);
      if (p[1] && p[2]) seg(p[1], p[2]);
    } else {
      if (p[0] && p[1]) seg(p[0], p[1]);
      if (m.kind === "ratio" && p[2] && p[3]) seg(p[2], p[3], true);
    }
    for (const q of p) {
      ctx.fillStyle = col;
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1.2 * u;
      ctx.beginPath(); ctx.arc(q[0], q[1], (act ? 5 : 3.5) * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (opts.labels && p.length) {
      const v = photoValue(it, m);
      const txt = `${i + 1}${v.value !== null ? ` · ${dec(v.value)} ${v.unit}` : ""}`;
      const at = m.kind === "angle" && p[1] ? p[1] : p[0];
      ctx.lineWidth = 3 * u;
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.strokeText(txt, at[0] + 8 * u, at[1] - 9 * u);
      ctx.fillStyle = "#fff";
      ctx.fillText(txt, at[0] + 8 * u, at[1] - 9 * u);
    }
  });
}

/**
 * Fotografije (slice 14): the standard orthodontic photo set and extras,
 * each with a ruler calibration and free measurements (distance, angle,
 * ratio). PWA only: originals are kept in the device's file store by SHA-256.
 */
export class PhotosTabController implements TabController {
  private panel: HTMLElement | null = null;
  private vp!: ImageViewport;
  private slot = PHOTO_SLOTS[0].id;
  private mode: Mode = "measure";
  private active: number | null = null;
  private labels = true;
  private loading = false;
  /** Where the photo's scale comes from (slice 15); a 3D pair may be chosen later */
  private calSrc: CalSource = "ruler";
  /** The free pair pickers are open (a pair that is not one of the scan's measurements) */
  private freePair = false;
  /** Two-press actions (confirm() is blocked in Office): "replace" | "remove", until a time */
  private armed: { what: string; until: number } | null = null;

  constructor(private session: SessionState, private files: ScanFileStore) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    const groups: PhotoGroup[] = ["face", "intra", "extra"];
    panel.innerHTML = `
      <div class="tab-content-inner" data-comp="photos">
        <h2>Fotografije</h2>
        <p class="icdas-help-text">Izberite mesto v naboru, naložite fotografijo (JPG ali PNG) in dodajte meritve. Kote in razmerja
          program izračuna brez merila; razdalje v mm le, če na fotografiji označite ravnilo ali predmet znane velikosti.</p>
        <div class="form-group ceph-date"><label class="form-label" for="photo-date">Datum fotografiranja</label>
          <input type="date" id="photo-date" class="form-input" /></div>
        ${groups.map((g) => `<h3 class="anam-heading">${PHOTO_GROUP_LABELS[g]}</h3>
          <div class="ceph-landmarks photo-slots">${PHOTO_SLOTS.filter((s) => s.group === g).map((s) =>
            `<button type="button" class="fdi-option-btn ceph-lm" data-pslot="${s.id}">${esc(s.label)}</button>`).join("")}</div>`).join("")}

        <h3 class="anam-heading" id="photo-title"></h3>
        <input type="file" id="photo-file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" hidden />
        <div class="ceph-file-row">
          <button type="button" id="photo-load" class="btn-secondary ceph-btn">Naloži fotografijo</button>
          <button type="button" id="photo-remove" class="btn-secondary ceph-btn">Odstrani</button>
        </div>
        <div id="photo-status" class="form-hint find-hint"></div>
        <div id="photo-edit">
          <div class="form-group"><label class="form-label" for="photo-caption">Opis</label>
            <input type="text" id="photo-caption" class="form-input" maxlength="60" /></div>
          <div class="staging-final-row onc-btn-row"><span class="anam-yn-label">V poročilu</span>
            <button type="button" class="fdi-option-btn" data-pinrep="1">Da</button>
            <button type="button" class="fdi-option-btn" data-pinrep="0">Ne</button></div>
          <div class="staging-final-row onc-btn-row ceph-modes"><span class="anam-yn-label">Tap na sliko</span>
            <button type="button" class="fdi-option-btn" data-pmode="measure">Meritve</button>
            <button type="button" class="fdi-option-btn" data-pmode="cal">Kalibracija</button></div>
          <div id="photo-cal-box" class="ceph-cal-box">
            <div class="staging-final-row onc-btn-row"><span class="anam-yn-label">Merilo</span>
              <button type="button" class="fdi-option-btn" data-pcalsrc="ruler">Ravnilo</button>
              <button type="button" class="fdi-option-btn" data-pcalsrc="3d">3D posnetek</button></div>
            <div id="photo-cal-ruler" class="form-group"><label class="form-label" for="photo-cal-mm">Razdalja med točkama (mm)</label>
              <input type="number" id="photo-cal-mm" class="form-input" min="1" max="500" step="0.1" inputmode="decimal" /></div>
            <div id="photo-cal-3dbox">
              <div class="form-group"><label class="form-label" for="photo-cal-3d">Razdalja na 3D posnetku</label>
                <select id="photo-cal-3d" class="form-input"></select></div>
              <div id="photo-cal-free" class="photo-cal-free">
                <div class="form-group"><label class="form-label" for="photo-cal-3da">Prva točka</label><select id="photo-cal-3da" class="form-input"></select></div>
                <div class="form-group"><label class="form-label" for="photo-cal-3db">Druga točka</label><select id="photo-cal-3db" class="form-input"></select></div>
              </div>
              <div class="form-hint">${esc(PHOTO_3D_PLANE_NOTE)} Na fotografiji tapnite isti točki kot na 3D posnetku.</div>
            </div>
            <div id="photo-cal-result" class="form-hint"></div>
          </div>
          <div id="photo-active" class="perio-wound-bar ceph-active"></div>
        </div>

        <div id="photo-stage" class="ceph-stage"><canvas id="photo-canvas"></canvas>
          <div id="photo-empty" class="ceph-empty">Fotografija ni naložena.</div></div>
        <div class="ceph-tools">
          <button type="button" class="fdi-option-btn" data-pview="in" aria-label="Povečaj">＋</button>
          <button type="button" class="fdi-option-btn" data-pview="out" aria-label="Pomanjšaj">－</button>
          <button type="button" class="fdi-option-btn" data-pview="fit">Prilagodi</button>
          <button type="button" class="fdi-option-btn" data-pview="labels">Oznake</button>
        </div>

        <div id="photo-measures-box">
          <div class="ceph-tools photo-add">
            ${(Object.keys(PHOTO_MEASURE_POINTS) as PhotoMeasureKind[]).map((k) =>
              `<button type="button" class="fdi-option-btn" data-padd="${k}">＋ ${PHOTO_MEASURE_LABELS[k]}</button>`).join("")}
          </div>
          <div id="photo-measures"></div>
          <div id="photo-warnings"></div>
        </div>

        <div class="form-group"><label class="form-label" for="photo-note">Opombe k fotografijam</label>
          <textarea id="photo-note" class="form-input" rows="3"></textarea></div>
        <p class="tab-help-footer">Izvirne fotografije ostanejo v tej napravi (shranjene po kontrolni vsoti SHA-256) in gredo v paket
          .dentx; v Excel se zapišejo ime datoteke, kalibracija, meritve in pomanjšana slika za poročilo. Fotografije obraza
          razkrivajo identiteto — z »V poročilu: Ne« jih iz poročila izpustite. Razdalja v mm velja le v ravnini ravnila,
          približno pravokotni na smer fotografiranja. Povlecite za premik, s prsti ali kolescem povečajte.</p>
      </div>`;

    this.vp = new ImageViewport(panel.querySelector("#photo-canvas") as HTMLCanvasElement, {
      onTap: (ix, iy) => this.tap(ix, iy),
      drawOverlay: (ctx, k, unit) => {
        const it = this.item();
        if (it) drawPhotoOverlay(ctx, it, k, { labels: this.labels, active: this.mode === "measure" ? this.active : null, unit });
      },
    });
    const fileInput = panel.querySelector("#photo-file") as HTMLInputElement;
    (panel.querySelector("#photo-load") as HTMLButtonElement).addEventListener("click", () => this.loadClick(fileInput));
    (panel.querySelector("#photo-remove") as HTMLButtonElement).addEventListener("click", () => this.removeClick());
    fileInput.addEventListener("change", () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (f) void this.useFile(f);
    });
    (panel.querySelector("#photo-date") as HTMLInputElement).addEventListener("change", (e) => {
      if (!this.session.hasSession()) return;
      this.session.getPhotos().takenDate = cleanDate((e.target as HTMLInputElement).value);
      this.session.touch();
    });
    (panel.querySelector("#photo-note") as HTMLTextAreaElement).addEventListener("input", (e) => {
      if (!this.session.hasSession()) return;
      this.session.getPhotos().note = (e.target as HTMLTextAreaElement).value.slice(0, 3000);
      this.session.touch();
    });
    (panel.querySelector("#photo-caption") as HTMLInputElement).addEventListener("input", (e) => {
      const it = this.item();
      if (!it) return;
      it.caption = cleanLabel((e.target as HTMLInputElement).value);
      this.session.touch();
      this.refreshSlots();
    });
    (panel.querySelector("#photo-cal-mm") as HTMLInputElement).addEventListener("input", (e) => {
      const it = this.item();
      if (!it) return;
      const n = Number((e.target as HTMLInputElement).value.replace(",", "."));
      it.calibration.mm = Number.isFinite(n) && n > 0 && n <= 500 ? Math.round(n * 10) / 10 : null;
      this.session.touch();
      this.refresh(false);
    });
    (panel.querySelector("#photo-cal-3d") as HTMLSelectElement).addEventListener("change", (e) => {
      const v = (e.target as HTMLSelectElement).value;
      this.freePair = v === "free";
      if (!this.freePair) this.setRef3d(v ? cleanRef3d(Object.fromEntries(["scan", "a", "b"].map((k, i) => [k, v.split(":")[i]]))) : null);
      this.refresh(true);
    });
    for (const id of ["#photo-cal-3da", "#photo-cal-3db"])
      (panel.querySelector(id) as HTMLSelectElement).addEventListener("change", () => {
        const [sa, a] = (panel.querySelector("#photo-cal-3da") as HTMLSelectElement).value.split(":");
        const [sb, b] = (panel.querySelector("#photo-cal-3db") as HTMLSelectElement).value.split(":");
        const mixed = !!a && !!b && sa !== sb;
        if (a && b && !mixed) this.setRef3d(cleanRef3d({ scan: sa, a, b }));
        this.refresh(false);
        // After the refresh, which rewrites the status line
        if (mixed) this.status("Obe točki morata biti na istem 3D posnetku.", true);
      });
    panel.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.plabel === undefined) return;
      const it = this.item();
      const m = it?.measures[Number(el.dataset.plabel)];
      if (!m) return;
      m.label = cleanLabel(el.value) || PHOTO_MEASURE_LABELS[m.kind];
      this.session.touch();
      this.vp.draw();
    });
    panel.addEventListener("click", (e) => this.click(e.target as HTMLElement));
  }

  /** Scale the open photo from a 3D pair (or stop following one); its mm is taken from the scan. */
  private setRef3d(ref: ReturnType<typeof cleanRef3d>): void {
    const it = this.item();
    if (!it) return;
    it.ref3d = ref;
    it.calibration.mm = synced3DMm(it, this.session.getSession().scans3d);
    this.session.touch();
  }

  private item(): PhotoItem | undefined {
    return this.session.hasSession() ? this.session.getPhotos().items[this.slot] : undefined;
  }

  // ── Controls ───────────────────────────────────────────────────

  private isArmed(what: string): boolean {
    return !!this.armed && this.armed.what === what && Date.now() < this.armed.until;
  }

  private arm(what: string): void {
    this.armed = { what, until: Date.now() + 4000 };
    window.setTimeout(() => this.refresh(false), 4100);
    this.refresh(false);
  }

  private loadClick(input: HTMLInputElement): void {
    if (!this.session.hasSession()) return;
    const it = this.item();
    // Replacing a photo that has measurements takes a second press
    if (it && it.measures.some((m) => m.pts.length) && !this.isArmed("replace")) {
      this.arm("replace");
      return;
    }
    this.armed = null;
    input.click();
  }

  private removeClick(): void {
    if (!this.item()) return;
    if (!this.isArmed("remove")) {
      this.arm("remove");
      return;
    }
    this.armed = null;
    delete this.session.getPhotos().items[this.slot];
    this.vp.setImage(null, "");
    this.active = null;
    this.session.touch();
    this.vp.fit();
    this.refresh(true);
  }

  private async useFile(file: File): Promise<void> {
    if (!this.session.hasSession() || this.loading) return;
    if (!isAcceptedImage(file)) {
      this.status("Izberite sliko JPG ali PNG.", true);
      return;
    }
    const slot = this.slot;
    this.loading = true;
    this.status("Nalagam fotografijo …");
    try {
      const sha = await sha256Hex(file);
      const img = await loadImg(file);
      const stored = await this.files.put(sha, file, file.name);
      const photos = this.session.getPhotos();
      const old = photos.items[slot];
      const image = { name: file.name, size: file.size, sha256: sha, width: img.naturalWidth, height: img.naturalHeight };
      if (old && old.image.sha256 === sha) old.image = image;
      else {
        // A different photo: the old ruler and measurements do not apply
        photos.items[slot] = { image, caption: old?.caption || "", inReport: old ? old.inReport : true, calibration: { a: null, b: null, mm: null }, ref3d: null, measures: [], report: null };
        this.active = null;
      }
      this.loading = false;
      if (this.slot === slot) {
        this.vp.setImage(img, sha);
        this.vp.fit();
      }
      this.session.touch();
      this.refresh(true);
      if (!stored) this.status("Fotografija je odprta, v napravi pa je ni bilo mogoče shraniti (prostor) — ob naslednjem odprtju jo naložite znova.", true);
    } catch (err) {
      this.loading = false;
      this.status((err as Error).message, true);
    }
  }

  private click(t: HTMLElement): void {
    if (!this.session.hasSession()) return;
    const sl = t.closest("[data-pslot]") as HTMLElement | null;
    if (sl) {
      void this.selectSlot(sl.dataset.pslot as string);
      return;
    }
    const it = this.item();
    const ir = t.closest("[data-pinrep]") as HTMLElement | null;
    if (ir && it) {
      it.inReport = ir.dataset.pinrep === "1";
      this.session.touch();
      this.refresh(false);
      return;
    }
    const cs = t.closest("[data-pcalsrc]") as HTMLElement | null;
    if (cs && it) {
      this.calSrc = cs.dataset.pcalsrc as CalSource;
      // Back to the ruler: the length stays as it was, editable
      if (this.calSrc === "ruler" && it.ref3d) {
        it.ref3d = null;
        this.session.touch();
      }
      this.freePair = false;
      this.refresh(true);
      return;
    }
    const md = t.closest("[data-pmode]") as HTMLElement | null;
    if (md) {
      this.mode = md.dataset.pmode as Mode;
      this.refresh(false);
      return;
    }
    const add = t.closest("[data-padd]") as HTMLElement | null;
    if (add && it) {
      if (it.measures.length >= PHOTO_MEASURE_MAX) return;
      const kind = add.dataset.padd as PhotoMeasureKind;
      const n = it.measures.filter((m) => m.kind === kind).length + 1;
      it.measures.push({ kind, label: `${PHOTO_MEASURE_LABELS[kind]} ${n}`, pts: [] });
      this.active = it.measures.length - 1;
      this.mode = "measure";
      this.session.touch();
      this.refresh(false);
      return;
    }
    const sel = t.closest("[data-psel]") as HTMLElement | null;
    if (sel && it) {
      this.active = Number(sel.dataset.psel);
      this.mode = "measure";
      this.refresh(false);
      return;
    }
    const del = t.closest("[data-pdel]") as HTMLElement | null;
    if (del && it) {
      const i = Number(del.dataset.pdel);
      it.measures.splice(i, 1);
      if (this.active !== null) this.active = this.active === i ? null : this.active > i ? this.active - 1 : this.active;
      this.session.touch();
      this.refresh(false);
      return;
    }
    const v = t.closest("[data-pview]") as HTMLElement | null;
    if (!v) return;
    switch (v.dataset.pview) {
      case "in": this.vp.zoomAt(1.4); break;
      case "out": this.vp.zoomAt(1 / 1.4); break;
      case "fit": this.vp.fit(); break;
      case "labels": this.labels = !this.labels; break;
    }
    this.refresh(false);
  }

  private async selectSlot(id: string): Promise<void> {
    if (id === this.slot) return;
    this.renderReport(this.slot);
    this.slot = id;
    this.active = null;
    this.mode = "measure";
    this.armed = null;
    this.calSrc = "ruler";
    this.freePair = false;
    this.refresh(true);
    await this.ensureImage();
  }

  /** A tap in image pixels: a ruler point, the next point of the active measurement, or moves its nearest point. */
  private tap(ix: number, iy: number): void {
    const it = this.item();
    if (!it || !this.vp.img) return;
    const pt = cleanPt([ix, iy]) as Pt;
    if (this.mode === "cal") {
      const cal = it.calibration;
      if (!cal.a || (cal.a && cal.b)) it.calibration = { ...cal, a: pt, b: null };
      else it.calibration = { ...cal, b: pt };
    } else {
      const m = this.active !== null ? it.measures[this.active] : undefined;
      if (!m) {
        this.status("Najprej dodajte meritev (＋ Razdalja, ＋ Kot ali ＋ Razmerje).", true);
        return;
      }
      if (m.pts.length < PHOTO_MEASURE_POINTS[m.kind]) m.pts.push(pt);
      else {
        let best = 0;
        m.pts.forEach((q, i) => {
          if (Math.hypot(q[0] - ix, q[1] - iy) < Math.hypot(m.pts[best][0] - ix, m.pts[best][1] - iy)) best = i;
        });
        m.pts[best] = pt;
      }
    }
    this.session.touch();
    this.refresh(false);
  }

  // ── Report pictures ────────────────────────────────────────────

  private renderOne(it: PhotoItem, img: HTMLImageElement): void {
    const stamp = photoStamp(it);
    if (it.report?.stamp === stamp) return;
    const pic = renderPicture(img, REPORT_W, REPORT_H, true, (ctx, k) => drawPhotoOverlay(ctx, it, k, { labels: true, active: null, unit: 2.4 }), 0.8);
    if (pic) {
      it.report = { ...pic, stamp };
      this.session.touch();
    }
  }

  /** The report picture of a slot whose image is open. */
  private renderReport(slot: string): void {
    const it = this.session.hasSession() ? this.session.getPhotos().items[slot] : undefined;
    if (it && this.vp.img && this.vp.sha === it.image.sha256) this.renderOne(it, this.vp.img);
  }

  /** Every stale report picture, opening originals from the device store as needed. */
  private async renderAllReports(): Promise<void> {
    if (!this.session.hasSession()) return;
    for (const it of Object.values(this.session.getPhotos().items)) {
      if (it.report?.stamp === photoStamp(it)) continue;
      if (this.vp.img && this.vp.sha === it.image.sha256) {
        this.renderOne(it, this.vp.img);
        continue;
      }
      const blob = await this.files.get(it.image.sha256);
      if (!blob) continue;
      try {
        const img = await loadImg(blob);
        this.renderOne(it, img);
        URL.revokeObjectURL(img.src);
      } catch {
        /* the original is unreadable; the report keeps the old picture */
      }
    }
  }

  // ── Tab ────────────────────────────────────────────────────────

  onActivate(): void {
    if (!this.session.hasSession()) return;
    // Photos scaled from a 3D pair follow points moved on the 3D tab
    const scans = this.session.getSession().scans3d;
    for (const it of Object.values(this.session.getPhotos().items)) {
      const mm = synced3DMm(it, scans);
      if (mm !== it.calibration.mm) {
        it.calibration.mm = mm;
        this.session.touch();
      }
    }
    this.refresh(true);
    void this.ensureImage();
  }

  onDeactivate(): void {
    this.renderReport(this.slot);
    void this.renderAllReports();
  }

  private async ensureImage(): Promise<void> {
    const it = this.item();
    if (!it) {
      this.vp.setImage(null, "");
      this.vp.fit();
      this.refresh(false);
      return;
    }
    if (this.vp.img && this.vp.sha === it.image.sha256) {
      this.vp.fit();
      return;
    }
    const slot = this.slot;
    this.vp.setImage(null, "");
    const blob = await this.files.get(it.image.sha256);
    if (blob && this.slot === slot) {
      try {
        this.vp.setImage(await loadImg(blob), it.image.sha256);
      } catch {
        /* reported below as missing */
      }
    }
    this.vp.fit();
    this.refresh(false);
  }

  private status(msg: string, warn = false): void {
    const el = this.panel?.querySelector("#photo-status") as HTMLElement | null;
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("onc-warn", warn);
  }

  private refreshSlots(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const items = this.session.getPhotos().items;
    this.panel.querySelectorAll<HTMLElement>("[data-pslot]").forEach((b) => {
      const id = b.dataset.pslot as string;
      const slot = slotOf(id)!;
      b.textContent = slot.group === "extra" && items[id]?.caption ? items[id].caption : slot.label;
      b.classList.toggle("ceph-done", !!items[id]);
      b.classList.toggle("selected", id === this.slot);
    });
    (this.panel.querySelector("#photo-title") as HTMLElement).textContent = photoTitle(this.slot, items[this.slot]);
  }

  private refresh(syncInputs: boolean): void {
    if (!this.panel || !this.session.hasSession()) return;
    const photos = this.session.getPhotos();
    const it = photos.items[this.slot];
    const q = (sel: string) => this.panel!.querySelector(sel) as HTMLElement;
    if (syncInputs) {
      (q("#photo-date") as HTMLInputElement).value = photos.takenDate;
      (q("#photo-note") as HTMLTextAreaElement).value = photos.note;
      (q("#photo-caption") as HTMLInputElement).value = it?.caption || "";
      (q("#photo-cal-mm") as HTMLInputElement).value = it?.calibration.mm == null ? "" : String(it.calibration.mm);
      this.fill3DPickers(it);
    }
    this.refreshSlots();
    const load = q("#photo-load"), remove = q("#photo-remove");
    load.textContent = this.isArmed("replace") ? "Potrdi zamenjavo — meritve se izbrišejo" : it ? "Zamenjaj fotografijo" : "Naloži fotografijo";
    load.classList.toggle("ceph-armed", this.isArmed("replace"));
    remove.textContent = this.isArmed("remove") ? "Potrdi odstranitev" : "Odstrani";
    remove.classList.toggle("ceph-armed", this.isArmed("remove"));
    remove.style.display = it ? "" : "none";
    const open = !!it && !!this.vp.img && this.vp.sha === it.image.sha256;
    if (!this.loading)
      this.status(!it ? "Fotografija ni naložena." : open ? `${it.image.name} · ${it.image.width} × ${it.image.height} px`
        : `Izvirne fotografije (${it.image.name}) ni v tej napravi — naložite isto datoteko, meritve ostanejo.`, !!it && !open);
    q("#photo-empty").style.display = this.vp.img ? "none" : "";
    q("#photo-edit").style.display = it ? "" : "none";
    q("#photo-measures-box").style.display = it ? "" : "none";
    this.panel.querySelectorAll<HTMLElement>("[data-pinrep]").forEach((b) => b.classList.toggle("selected", !!it && (b.dataset.pinrep === "1") === it.inReport));
    this.panel.querySelectorAll<HTMLElement>("[data-pmode]").forEach((b) => b.classList.toggle("selected", b.dataset.pmode === this.mode));
    q("[data-pview=\"labels\"]").classList.toggle("selected", this.labels);
    q("#photo-cal-box").classList.toggle("ceph-cal-on", this.mode === "cal");
    this.panel.querySelectorAll<HTMLElement>("[data-pcalsrc]").forEach((b) => b.classList.toggle("selected", b.dataset.pcalsrc === this.calSrc));
    q("#photo-cal-ruler").style.display = this.calSrc === "ruler" ? "" : "none";
    q("#photo-cal-3dbox").style.display = this.calSrc === "3d" ? "" : "none";
    q("#photo-cal-free").style.display = this.calSrc === "3d" && this.freePair ? "" : "none";
    if (it) {
      const scale = photoScale(it);
      const { a, b } = it.calibration;
      const on3d = this.calSrc === "3d";
      const where = on3d ? "na fotografiji" : "na ravnilu";
      const info = it.ref3d ? ref3dInfo(this.session.getSession().scans3d, it.ref3d) : null;
      q("#photo-cal-result").textContent = on3d && !info
        ? (photo3DOptions(this.session.getSession().scans3d).length || this.freePair
          ? "Izberite razdaljo na 3D posnetku." : "Na 3D posnetkih še ni postavljenih točk — postavite jih na zavihku 3D.")
        : scale !== null
          ? `Kalibrirano: ${dec(scale, 4)} mm na piksel (${dec(it.calibration.mm!)} mm${info ? ` iz 3D: ${info.label}` : ""}).`
          : !a ? `Tapnite prvo točko ${where}.` : !b ? `Tapnite drugo točko ${where}.` : on3d ? "Dolžine na 3D posnetku ni (točka manjka)." : "Vpišite razdaljo v mm.";
      const m = this.active !== null ? it.measures[this.active] : undefined;
      q("#photo-active").innerHTML = this.mode === "cal"
        ? `<strong>Kalibracija:</strong> ${!a || (a && b) ? `tapnite prvo točko ${where}` : `tapnite drugo točko ${where}`}${info ? ` (${esc(info.label)})` : ""}`
        : m ? `<strong>${esc(m.label)}:</strong> ${m.pts.length < PHOTO_MEASURE_POINTS[m.kind]
          ? `tapnite ${m.pts.length + 1}. točko od ${PHOTO_MEASURE_POINTS[m.kind]}${m.kind === "angle" ? (m.pts.length === 1 ? " (vrh kota)" : "") : m.kind === "ratio" ? (m.pts.length < 2 ? " (prva razdalja)" : " (druga razdalja)") : ""}`
          : "končano — tap premakne najbližjo točko"}`
          : "Dodajte meritev.";
      q("#photo-measures").innerHTML = it.measures.length
        ? `<table class="ceph-table photo-mtable"><thead><tr><th>Meritev</th><th>Vrednost</th><th></th></tr></thead><tbody>${it.measures.map((mm, i) => {
          const v = photoValue(it, mm);
          const val = v.value !== null ? `<strong>${dec(v.value)} ${v.unit}</strong>`
            : `<span class="form-hint">${v.missing ? `manjka ${v.missing} ${v.missing === 1 ? "točka" : v.missing === 2 ? "točki" : "točke"}` : v.needsCalibration ? "potrebna kalibracija" : "–"}</span>`;
          return `<tr class="${i === this.active ? "photo-mactive" : ""}"><td><span class="photo-mno">${i + 1}.</span>
            <input type="text" class="form-input photo-mlabel" data-plabel="${i}" maxlength="60" value="${esc(mm.label)}" aria-label="Ime meritve ${i + 1}" />
            <span class="form-hint">${PHOTO_MEASURE_LABELS[mm.kind]}</span></td><td>${val}</td>
            <td class="photo-mbtns"><button type="button" class="fdi-option-btn" data-psel="${i}">Izberi</button>
            <button type="button" class="fdi-option-btn" data-pdel="${i}" aria-label="Izbriši meritev ${i + 1}">✕</button></td></tr>`;
        }).join("")}</tbody></table>`
        : `<p class="form-hint">Ni meritev. Dodajte razdaljo (2 točki), kot (3 točke, vrh v sredini) ali razmerje dveh razdalj (4 točke).</p>`;
      const w = photoWarnings(it, this.session.getSession().scans3d);
      q("#photo-warnings").innerHTML = w.length ? `<div class="perio-wound-note onc-warn">${w.map((x) => `<div>⚠ ${esc(x)}</div>`).join("")}</div>` : "";
    }
    this.vp.draw();
  }

  /** Options of the 3D pickers from the points placed now; the source follows the open photo. */
  private fill3DPickers(it: PhotoItem | undefined): void {
    const q = (sel: string) => this.panel!.querySelector(sel) as HTMLSelectElement;
    const scans = this.session.getSession().scans3d;
    const opts = photo3DOptions(scans);
    const cur = it?.ref3d ? ref3dInfo(scans, it.ref3d) : null;
    if (it) this.calSrc = it.ref3d ? "3d" : this.calSrc;
    if (cur && !cur.preset) this.freePair = true;
    const mmText = (mm: number | null) => (mm === null ? "točka manjka" : `${dec(mm)} mm`);
    const curKey = cur ? ref3dCell(cur) : "";
    const presetOpts = opts.map((o) => `<option value="${ref3dCell(o)}">${esc(o.label)} — ${mmText(o.mm)}</option>`);
    // A chosen preset whose point has since been removed stays listed
    if (cur && cur.preset && !opts.some((o) => ref3dCell(o) === curKey)) presetOpts.push(`<option value="${curKey}">${esc(cur.label)} — ${mmText(cur.mm)}</option>`);
    q("#photo-cal-3d").innerHTML = `<option value="">— izberite —</option>${presetOpts.join("")}<option value="free">Poljuben par točk …</option>`;
    q("#photo-cal-3d").value = this.freePair ? "free" : cur ? curKey : "";
    const pts = placed3DPoints(scans);
    const ptOpts = (["head", "intraoral"] as const).map((k) => {
      const list = pts.filter((x) => x.scan === k);
      return list.length ? `<optgroup label="${SCAN_KIND_LABELS[k]}">${list.map((x) => `<option value="${k}:${x.id}">${esc(x.abbr)} — ${esc(x.label)}</option>`).join("")}</optgroup>` : "";
    }).join("");
    for (const [sel, id] of [["#photo-cal-3da", cur?.a], ["#photo-cal-3db", cur?.b]] as const) {
      q(sel).innerHTML = `<option value="">— izberite —</option>${ptOpts}`;
      q(sel).value = cur && id ? `${cur.scan}:${id}` : "";
    }
  }
}
