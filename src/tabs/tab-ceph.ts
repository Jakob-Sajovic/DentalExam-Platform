/* global HTMLCanvasElement, window */

import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { ScanFileStore } from "../storage/scan-file-store";
import { isAcceptedImage } from "../images/image-utils";
import { ImageViewport, loadImg, renderPicture, sha256Hex } from "../images/image-viewport";
import {
  CEPH_ANALYSES, CEPH_ANALYSIS_LABELS, CEPH_ANALYSIS_TITLES, CEPH_LANDMARKS, CephAnalysis, CephData, Pt, activeLandmarks, activeLines, anbClass,
  cephStamp, cephValues, cephWarnings, cleanPt, growthPattern, makeDefaultCeph, measuresIn, mmPerPixel, perpLine, placedCount, toggleAnalysis,
} from "../model/ceph";
import { congenitalOf } from "../model/congenital";
import { cleanDate } from "../model/oncology";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dec = (v: number, d = 1) => v.toFixed(d).replace(".", ",");
const short = (id: string) => (CEPH_LANDMARKS.find((l) => l.id === id)?.label || id).split(" — ")[0];

const REPORT_W = 1200;
const REPORT_H = 900;

type Mode = "points" | "cal";

/** Colours of the drawn lines and points */
const COL = { ref: "#00b7ff", tooth: "#ffd400", soft: "#ff7ad9", point: "#ff3b30", active: "#34c759", cal: "#ff9500" };

/**
 * Draw the landmarks, lines and calibration on a 2D context whose transform
 * maps image pixels to the target. `k` is target pixels per image pixel, so
 * marks keep a constant size on screen and in the report picture.
 */
function drawOverlay(ctx: CanvasRenderingContext2D, c: CephData, k: number, opts: { labels: boolean; active: string | null; mode: Mode; unit: number }): void {
  const u = opts.unit / k; // one target "unit" (CSS px on screen) in image pixels
  ctx.lineCap = "round";
  for (const ln of activeLines(c)) {
    const p0 = c.points[ln.a], q0 = c.points[ln.b];
    if (!p0 || !q0) continue;
    let p = p0, q = q0, ext = ln.kind === "tooth" ? 0 : 0.15;
    if (ln.perp) {
      // The N-perpendicular: through a, at right angles to b–c, as long as the face
      const r = ln.c ? c.points[ln.c] : null;
      const seg = r ? perpLine(p0, q0, r, Math.max(200, (c.points.Me ? Math.abs(c.points.Me[1] - p0[1]) : 0) * 1.1)) : null;
      if (!seg) continue;
      [p, q] = seg;
      ext = 0;
      ctx.setLineDash([8 * u, 5 * u]);
    }
    ctx.strokeStyle = COL[ln.kind];
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    // Reference lines run a little past their points
    const dx = q[0] - p[0], dy = q[1] - p[1];
    ctx.moveTo(p[0] - dx * ext, p[1] - dy * ext);
    ctx.lineTo(q[0] + dx * ext, q[1] + dy * ext);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const { a, b } = c.calibration;
  for (const p of [a, b]) {
    if (!p) continue;
    ctx.strokeStyle = COL.cal;
    ctx.lineWidth = 2 * u;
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
  ctx.font = `600 ${12 * u}px "Segoe UI", sans-serif`;
  ctx.textBaseline = "middle";
  for (const l of activeLandmarks(c)) {
    const p = c.points[l.id];
    if (!p) continue;
    const act = opts.mode === "points" && opts.active === l.id;
    ctx.fillStyle = act ? COL.active : COL.point;
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.arc(p[0], p[1], (act ? 5 : 3.5) * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (opts.labels) {
      const txt = short(l.id);
      ctx.lineWidth = 3 * u;
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.strokeText(txt, p[0] + 7 * u, p[1] - 7 * u);
      ctx.fillStyle = "#fff";
      ctx.fillText(txt, p[0] + 7 * u, p[1] - 7 * u);
    }
  }
}

/**
 * Telerentgen (slice 11): load a lateral cephalogram, calibrate it on the
 * pictured ruler, click the Steiner landmarks, read the analysis. PWA only:
 * the original is kept in the device's file store by its SHA-256.
 */
export class CephTabController implements TabController {
  private panel: HTMLElement | null = null;
  private canvas!: HTMLCanvasElement;
  private vp!: ImageViewport;
  private mode: Mode = "points";
  private active: string | null = CEPH_LANDMARKS[0].id;
  private labels = true;
  private replaceArmedUntil = 0;
  private loading = false;

  constructor(private session: SessionState, private files: ScanFileStore) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner" data-comp="ceph">
        <h2>Telerentgen — stranski kefalogram</h2>
        <p class="icdas-help-text">Naložite sliko (JPG ali PNG), na ravnilu označite dve točki in vpišite njuno razdaljo,
          nato tapnite točke po Steinerju. Kote program izračuna brez kalibracije, razdalje v mm le s kalibracijo.</p>
        <input type="file" id="ceph-file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" hidden />
        <div class="ceph-file-row">
          <button type="button" id="ceph-load" class="btn-secondary ceph-btn">Naloži sliko</button>
          <div class="form-group ceph-date"><label class="form-label" for="ceph-date">Datum posnetka</label>
            <input type="date" id="ceph-date" class="form-input" /></div>
        </div>
        <div id="ceph-status" class="form-hint find-hint"></div>

        <div class="staging-final-row onc-btn-row ceph-modes"><span class="anam-yn-label">Tap na sliko</span>
          <button type="button" class="fdi-option-btn" data-cmode="points">Točke</button>
          <button type="button" class="fdi-option-btn" data-cmode="cal">Kalibracija (ravnilo)</button></div>
        <div id="ceph-cal-box" class="ceph-cal-box">
          <div class="form-group"><label class="form-label" for="ceph-cal-mm">Razdalja med točkama na ravnilu (mm)</label>
            <input type="number" id="ceph-cal-mm" class="form-input" min="1" max="500" step="0.1" inputmode="decimal" /></div>
          <div id="ceph-cal-result" class="form-hint"></div>
        </div>
        <div id="ceph-active" class="perio-wound-bar ceph-active"></div>

        <div id="ceph-stage" class="ceph-stage"><canvas id="ceph-canvas"></canvas>
          <div id="ceph-empty" class="ceph-empty">Slika ni naložena.</div></div>
        <div class="ceph-tools">
          <button type="button" class="fdi-option-btn" data-cview="in" aria-label="Povečaj">＋</button>
          <button type="button" class="fdi-option-btn" data-cview="out" aria-label="Pomanjšaj">－</button>
          <button type="button" class="fdi-option-btn" data-cview="fit">Prilagodi</button>
          <button type="button" class="fdi-option-btn" data-cview="labels">Oznake</button>
          <button type="button" class="fdi-option-btn" data-cview="prev" aria-label="Prejšnja točka">◀</button>
          <button type="button" class="fdi-option-btn" data-cview="next" aria-label="Naslednja točka">▶</button>
          <button type="button" class="fdi-option-btn" data-cview="clear">Izbriši točko</button>
        </div>

        <div class="staging-final-row onc-btn-row ceph-analyses"><span class="anam-yn-label">Analize</span>
          ${CEPH_ANALYSES.map((a) => `<button type="button" class="fdi-option-btn" data-canalysis="${a}">${CEPH_ANALYSIS_LABELS[a]}</button>`).join("")}</div>
        <h3 class="anam-heading">Točke (<span id="ceph-count">0</span>/<span id="ceph-total">0</span>)</h3>
        <div id="ceph-landmarks" class="ceph-landmarks">${CEPH_LANDMARKS.map((l) =>
          `<button type="button" class="fdi-option-btn ceph-lm${l.soft ? " ceph-soft" : ""}" data-clm="${l.id}" title="${esc(l.hint)}">${esc(l.label)}</button>`).join("")}</div>

        <div id="ceph-table"></div>
        <div id="ceph-class" class="perio-wound-bar"></div>
        <div id="ceph-warnings"></div>

        <div class="form-group"><label class="form-label" for="ceph-note">Opombe k telerentgenu</label>
          <textarea id="ceph-note" class="form-input" rows="3"></textarea></div>
        <p class="tab-help-footer">Izvirna slika ostane v tej napravi (shranjena po kontrolni vsoti SHA-256) in gre v paket .dentx;
          v Excel se zapišejo ime datoteke, kalibracija, točke in meritve ter pomanjšana slika za poročilo. Razdalje so pozitivne
          v smeri obraza (pred črto). Norme so za odrasle (Steiner, McNamara, Björk–Jarabak); za otroke in druge skupine so le
          orientacijske. Točke, ki si jih analize delijo, označite enkrat; točke izklopljene analize ostanejo shranjene.
          Povlecite za premik, s prsti ali kolescem povečajte.</p>
      </div>`;

    this.canvas = panel.querySelector("#ceph-canvas") as HTMLCanvasElement;
    const fileInput = panel.querySelector("#ceph-file") as HTMLInputElement;
    (panel.querySelector("#ceph-load") as HTMLButtonElement).addEventListener("click", () => this.loadClick(fileInput));
    fileInput.addEventListener("change", () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (f) void this.useFile(f);
    });
    (panel.querySelector("#ceph-date") as HTMLInputElement).addEventListener("change", (e) => {
      if (!this.session.hasSession()) return;
      this.session.getCeph().takenDate = cleanDate((e.target as HTMLInputElement).value);
      this.session.touch();
    });
    (panel.querySelector("#ceph-note") as HTMLTextAreaElement).addEventListener("input", (e) => {
      if (!this.session.hasSession()) return;
      this.session.getCeph().note = (e.target as HTMLTextAreaElement).value.slice(0, 3000);
      this.session.touch();
    });
    (panel.querySelector("#ceph-cal-mm") as HTMLInputElement).addEventListener("input", (e) => {
      if (!this.session.hasSession()) return;
      const n = Number((e.target as HTMLInputElement).value.replace(",", "."));
      this.session.getCeph().calibration.mm = Number.isFinite(n) && n > 0 && n <= 500 ? Math.round(n * 10) / 10 : null;
      this.session.touch();
      this.refresh(false);
    });
    panel.addEventListener("click", (e) => this.click(e.target as HTMLElement));

    this.vp = new ImageViewport(this.canvas, {
      onTap: (ix, iy) => this.tap(ix, iy),
      drawOverlay: (ctx, k, unit) => {
        if (this.session.hasSession()) drawOverlay(ctx, this.session.getCeph(), k, { labels: this.labels, active: this.active, mode: this.mode, unit });
      },
    });
  }

  // ── Controls ───────────────────────────────────────────────────

  private loadClick(input: HTMLInputElement): void {
    if (!this.session.hasSession()) return;
    const c = this.session.getCeph();
    const btn = this.panel!.querySelector("#ceph-load") as HTMLButtonElement;
    // Replacing a picture that has points takes a second press (confirm() is blocked in Office)
    if (c.image && placedCount(c) > 0 && this.vp.img && Date.now() > this.replaceArmedUntil) {
      this.replaceArmedUntil = Date.now() + 4000;
      btn.textContent = "Potrdi zamenjavo — točke se izbrišejo";
      btn.classList.add("ceph-armed");
      window.setTimeout(() => this.refresh(false), 4100);
      return;
    }
    this.replaceArmedUntil = 0;
    input.click();
  }

  private async useFile(file: File): Promise<void> {
    if (!this.session.hasSession() || this.loading) return;
    if (!isAcceptedImage(file)) {
      this.status("Izberite sliko JPG ali PNG.", true);
      return;
    }
    this.loading = true;
    this.status("Nalagam sliko …");
    try {
      const sha = await sha256Hex(file);
      const img = await loadImg(file);
      const stored = await this.files.put(sha, file, file.name);
      const c = this.session.getCeph();
      if (c.image?.sha256 !== sha) {
        // A different film: its points and ruler do not apply
        const fresh = makeDefaultCeph();
        c.points = fresh.points;
        c.calibration = fresh.calibration;
        c.report = null;
        this.active = activeLandmarks(c)[0].id;
        this.mode = "cal";
      }
      c.image = { name: file.name, size: file.size, sha256: sha, width: img.naturalWidth, height: img.naturalHeight };
      this.vp.setImage(img, sha);
      this.loading = false;
      this.session.touch();
      this.vp.fit();
      this.refresh(true);
      if (!stored) this.status("Slika je odprta, v napravi pa je ni bilo mogoče shraniti (prostor) — ob naslednjem odprtju jo naložite znova.", true);
    } catch (err) {
      this.loading = false;
      this.status((err as Error).message, true);
    }
  }

  private click(t: HTMLElement): void {
    if (!this.session.hasSession()) return;
    const c = this.session.getCeph();
    const an = t.closest("[data-canalysis]") as HTMLElement | null;
    if (an) {
      toggleAnalysis(c, an.dataset.canalysis as CephAnalysis);
      const ids = activeLandmarks(c).map((l) => l.id);
      if (!this.active || !ids.includes(this.active)) this.active = ids.find((id) => !c.points[id]) || ids[0];
      this.session.touch();
      this.refresh(false);
      return;
    }
    const m = t.closest("[data-cmode]") as HTMLElement | null;
    if (m) {
      this.mode = m.dataset.cmode as Mode;
      this.refresh(false);
      return;
    }
    const lm = t.closest("[data-clm]") as HTMLElement | null;
    if (lm) {
      this.active = lm.dataset.clm as string;
      this.mode = "points";
      this.refresh(false);
      return;
    }
    const v = t.closest("[data-cview]") as HTMLElement | null;
    if (!v) return;
    const ids = activeLandmarks(c).map((l) => l.id);
    const i = this.active ? ids.indexOf(this.active) : -1;
    switch (v.dataset.cview) {
      case "in": this.vp.zoomAt(1.4); break;
      case "out": this.vp.zoomAt(1 / 1.4); break;
      case "fit": this.vp.fit(); break;
      case "labels": this.labels = !this.labels; break;
      case "prev": this.active = ids[(i - 1 + ids.length) % ids.length]; this.mode = "points"; break;
      case "next": this.active = ids[(i + 1) % ids.length]; this.mode = "points"; break;
      case "clear":
        if (this.mode === "cal") c.calibration = { ...c.calibration, a: null, b: null };
        else if (this.active) delete c.points[this.active];
        this.session.touch();
        break;
    }
    this.refresh(false);
  }

  /** Place the active landmark (or a ruler point) where the image was tapped (image pixels). */
  private tap(ix: number, iy: number): void {
    if (!this.vp.img || !this.session.hasSession()) return;
    const pt = cleanPt([ix, iy]) as Pt;
    const c = this.session.getCeph();
    if (this.mode === "cal") {
      const cal = c.calibration;
      if (!cal.a || (cal.a && cal.b)) c.calibration = { ...cal, a: pt, b: null };
      else c.calibration = { ...cal, b: pt };
    } else if (this.active) {
      c.points[this.active] = pt;
      // Move on to the next landmark of the active analyses not yet placed
      const ids = activeLandmarks(c).map((l) => l.id);
      const start = ids.indexOf(this.active);
      const next = ids.slice(start + 1).concat(ids.slice(0, start)).find((id) => !c.points[id]);
      this.active = next || this.active;
    }
    this.session.touch();
    this.refresh(false);
  }

  /** The report picture: the film fitted into 4:3 with the overlays, as JPEG. */
  private renderReport(): void {
    if (!this.vp.img || !this.session.hasSession()) return;
    const c = this.session.getCeph();
    const stamp = cephStamp(c);
    if (c.report?.stamp === stamp || !c.image || c.image.sha256 !== this.vp.sha) return;
    const pic = renderPicture(this.vp.img, REPORT_W, REPORT_H, true, (ctx, k) => drawOverlay(ctx, c, k, { labels: true, active: null, mode: "points", unit: 1.6 }));
    if (!pic) return;
    c.report = { ...pic, stamp };
    this.session.touch();
  }

  // ── Tab ────────────────────────────────────────────────────────

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh(true);
    void this.ensureImage();
  }

  onDeactivate(): void {
    this.renderReport();
  }

  /** Open the stored original for this session's film, if the device has it. */
  private async ensureImage(): Promise<void> {
    const c = this.session.getCeph();
    if (!c.image) {
      this.vp.setImage(null, "");
      this.refresh(false);
      return;
    }
    if (this.vp.img && this.vp.sha === c.image.sha256) {
      this.vp.fit();
      return;
    }
    this.vp.setImage(null, "");
    const blob = await this.files.get(c.image.sha256);
    if (blob) {
      try {
        this.vp.setImage(await loadImg(blob), c.image.sha256);
      } catch {
        /* reported below as missing */
      }
    }
    this.vp.fit();
    this.refresh(false);
  }

  private status(msg: string, warn = false): void {
    const el = this.panel?.querySelector("#ceph-status") as HTMLElement | null;
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("onc-warn", warn);
  }

  private refresh(syncInputs: boolean): void {
    if (!this.panel || !this.session.hasSession()) return;
    const c = this.session.getCeph();
    const q = (sel: string) => this.panel!.querySelector(sel) as HTMLElement;
    if (syncInputs) {
      (q("#ceph-date") as HTMLInputElement).value = c.takenDate;
      (q("#ceph-note") as HTMLTextAreaElement).value = c.note;
      (q("#ceph-cal-mm") as HTMLInputElement).value = c.calibration.mm === null ? "" : String(c.calibration.mm);
    }
    const btn = q("#ceph-load") as HTMLButtonElement;
    if (Date.now() > this.replaceArmedUntil) {
      btn.textContent = c.image ? "Zamenjaj sliko" : "Naloži sliko";
      btn.classList.remove("ceph-armed");
    }
    if (!this.loading)
      this.status(
        !c.image
          ? "Slika ni naložena."
          : this.vp.img && this.vp.sha === c.image.sha256
            ? `${c.image.name} · ${c.image.width} × ${c.image.height} px`
            : `Izvirne slike (${c.image.name}) ni v tej napravi — naložite isto datoteko, točke ostanejo.`,
        !!c.image && !(this.vp.img && this.vp.sha === c.image.sha256)
      );
    q("#ceph-empty").style.display = this.vp.img ? "none" : "";

    this.panel.querySelectorAll<HTMLElement>("[data-cmode]").forEach((b) => b.classList.toggle("selected", b.dataset.cmode === this.mode));
    q("#ceph-cal-box").classList.toggle("ceph-cal-on", this.mode === "cal");
    const scale = mmPerPixel(c);
    const { a, b } = c.calibration;
    q("#ceph-cal-result").textContent = scale !== null
      ? `Kalibrirano: ${dec(scale, 4)} mm na piksel (${dec(c.calibration.mm!)} mm na ravnilu).`
      : !a ? "Tapnite prvo točko na ravnilu." : !b ? "Tapnite drugo točko na ravnilu." : "Vpišite razdaljo v mm.";
    const act = activeLandmarks(c).find((l) => l.id === this.active);
    q("#ceph-active").innerHTML = this.mode === "cal"
      ? `<strong>Kalibracija:</strong> ${!a || (a && b) ? "tapnite prvo točko na ravnilu" : "tapnite drugo točko na ravnilu"}`
      : act ? `<strong>Tapnite: ${esc(act.label)}</strong> — ${esc(act.hint)}${c.points[act.id] ? " (ponovni tap jo premakne)" : ""}` : "";
    this.panel.querySelectorAll<HTMLElement>("[data-canalysis]").forEach((b) => {
      const on = c.analyses.includes(b.dataset.canalysis as CephAnalysis);
      b.classList.toggle("selected", on);
      // The set for the diagnosis on Anamneza, when it was not switched on by itself (film already measured) or was switched off
      const dx = congenitalOf(this.session.getSession());
      b.classList.toggle("suggested", !on && b.dataset.canalysis === "cleft" && (dx.cleft === true || dx.craniosynostosis === true));
    });
    const shown = new Set(activeLandmarks(c).map((l) => l.id));
    q("#ceph-total").textContent = String(shown.size);
    this.panel.querySelectorAll<HTMLElement>("[data-clm]").forEach((b) => {
      b.style.display = shown.has(b.dataset.clm as string) ? "" : "none";
      b.classList.toggle("ceph-done", !!c.points[b.dataset.clm as string]);
      b.classList.toggle("selected", this.mode === "points" && b.dataset.clm === this.active);
    });
    q("[data-cview=\"labels\"]").classList.toggle("selected", this.labels);
    q("#ceph-count").textContent = String(placedCount(c));

    const all = cephValues(c);
    q("#ceph-table").innerHTML = c.analyses.map((an) => {
      const ids = new Set(measuresIn(an).map((m) => m.id));
      const vals = all.filter((v) => ids.has(v.m.id));
      return `<h3 class="anam-heading">${CEPH_ANALYSIS_TITLES[an]}</h3>
      <table class="ceph-table"><thead><tr><th>Meritev</th><th>Vrednost</th><th>Norma</th></tr></thead><tbody>${vals.map((v) => {
      const val = v.value !== null
        ? `<strong class="${v.deviation ? "ceph-dev" : ""}">${dec(v.value)} ${v.m.unit}</strong>${v.deviation === "high" ? " ↑" : v.deviation === "low" ? " ↓" : ""}`
        : v.needsCalibration ? `<span class="form-hint">potrebna kalibracija</span>` : `<span class="form-hint">manjka ${esc(v.missing.join(", "))}</span>`;
      const norm = v.m.norm === null ? (v.m.normNote ? `<span class="form-hint">${esc(v.m.normNote)}</span>` : "—") : `${dec(v.m.norm, v.m.norm % 1 ? 1 : 0)}${v.m.sd ? ` ± ${dec(v.m.sd, v.m.sd % 1 ? 1 : 0)}` : ""} ${v.m.unit}`;
      return `<tr><td>${esc(v.m.label)}</td><td>${val}</td><td>${norm}</td></tr>`;
    }).join("")}</tbody></table>`;
    }).join("");
    const cls = c.analyses.includes("steiner") ? anbClass(c) : null;
    const growth = c.analyses.includes("bjork") ? growthPattern(c) : [];
    const lines = [cls ? `<strong>${esc(cls)}</strong>` : c.analyses.includes("steiner") ? `<span class="form-hint">Za skeletni razred označite S, N, A in B.</span>` : "", ...growth.map((g) => `<div>${esc(g)}</div>`)].filter(Boolean);
    q("#ceph-class").innerHTML = lines.join("");
    q("#ceph-class").style.display = lines.length ? "" : "none";
    const w = cephWarnings(c);
    q("#ceph-warnings").innerHTML = w.length ? `<div class="perio-wound-note onc-warn">${w.map((x) => `<div>⚠ ${esc(x)}</div>`).join("")}</div>` : "";
    this.vp.draw();
  }
}
