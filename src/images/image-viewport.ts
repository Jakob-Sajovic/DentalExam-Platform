/* global document, Image, URL, crypto, HTMLCanvasElement, PointerEvent, WheelEvent, window */

/**
 * The shared 2D measuring view (plan Part B): an image on a canvas with tap,
 * drag-to-pan, pinch and wheel zoom. The owner draws its overlay in image
 * pixels and receives taps in image pixels. Used by the Telerentgen and the
 * Fotografije tabs.
 */

/** A press that moves less than this (CSS px) is a tap, not a pan */
const TAP_SLOP = 8;
/** A pan or zoom always leaves this much of the picture (CSS px) inside the view */
const KEEP_VISIBLE = 48;

export interface ViewportHost {
  /** A tap inside the image, in image pixels */
  onTap(ix: number, iy: number): void;
  /**
   * Draw over the image. The context maps image pixels to the target; `k` is
   * target pixels per image pixel and `unit` one CSS px in target pixels, so
   * marks can keep a constant size on screen.
   */
  drawOverlay(ctx: CanvasRenderingContext2D, k: number, unit: number): void;
}

export async function sha256Hex(blob: Blob): Promise<string> {
  if (!crypto || !crypto.subtle) throw new Error("Brskalnik ne omogoča preverjanja datotek (potrebna je varna povezava https).");
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function loadImg(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Slike ni bilo mogoče odpreti."));
    };
    img.src = url;
  });
}

/**
 * A JPEG of the image with its overlay. `box` letterboxes into exactly w × h
 * (black bars); otherwise the long edge is scaled to fit w × h and the
 * picture keeps the image's proportions.
 */
export function renderPicture(
  img: HTMLImageElement, w: number, h: number, box: boolean,
  overlay: (ctx: CanvasRenderingContext2D, k: number) => void, quality = 0.85
): { dataUrl: string; width: number; height: number } | null {
  const k = Math.min(w / img.naturalWidth, h / img.naturalHeight, box ? Infinity : 1);
  const cw = box ? w : Math.max(1, Math.round(img.naturalWidth * k));
  const ch = box ? h : Math.max(1, Math.round(img.naturalHeight * k));
  const cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(k, 0, 0, k, (cw - img.naturalWidth * k) / 2, (ch - img.naturalHeight * k) / 2);
  ctx.drawImage(img, 0, 0);
  overlay(ctx, k);
  return { dataUrl: cv.toDataURL("image/jpeg", quality), width: cw, height: ch };
}

export class ImageViewport {
  img: HTMLImageElement | null = null;
  /** SHA-256 of the file `img` was opened from */
  sha = "";
  /** View: canvas CSS px per image px, and the image origin in CSS px */
  private zoom = 1;
  private tx = 0;
  private ty = 0;
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>();
  private moved = false;
  private pinch: { d: number; zoom: number; cx: number; cy: number; tx: number; ty: number } | null = null;

  constructor(private canvas: HTMLCanvasElement, private host: ViewportHost) {
    canvas.addEventListener("pointerdown", (e) => this.down(e));
    canvas.addEventListener("pointermove", (e) => this.move(e));
    canvas.addEventListener("pointerup", (e) => this.up(e));
    canvas.addEventListener("pointercancel", (e) => this.cancel(e));
    canvas.addEventListener("wheel", (e) => this.wheel(e), { passive: false });
    window.addEventListener("resize", this.onResize);
  }

  private onResize = (): void => {
    if (this.canvas.offsetParent) this.draw();
  };

  /** For a view that is thrown away (the full-screen picture viewer) */
  destroy(): void {
    window.removeEventListener("resize", this.onResize);
    this.img = null;
  }

  setImage(img: HTMLImageElement | null, sha: string): void {
    if (this.img && this.img !== img && this.img.src.startsWith("blob:")) URL.revokeObjectURL(this.img.src);
    this.img = img;
    this.sha = img ? sha : "";
  }

  // ── Pointer: tap places, drag pans, two fingers or the wheel zoom ─────

  private local(e: { clientX: number; clientY: number }): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  private down(e: PointerEvent): void {
    if (!this.img) return;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* not every pointer can be captured (e.g. one already released); the gesture still works */
    }
    const [x, y] = this.local(e);
    this.pointers.set(e.pointerId, { x, y, sx: x, sy: y });
    if (this.pointers.size === 1) this.moved = false;
    if (this.pointers.size === 2) {
      const [p, q] = Array.from(this.pointers.values());
      this.moved = true;
      this.pinch = { d: Math.hypot(p.x - q.x, p.y - q.y) || 1, zoom: this.zoom, cx: (p.x + q.x) / 2, cy: (p.y + q.y) / 2, tx: this.tx, ty: this.ty };
    }
  }

  private move(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const [x, y] = this.local(e);
    const dx = x - p.x, dy = y - p.y;
    p.x = x;
    p.y = y;
    if (this.pointers.size === 2 && this.pinch) {
      const [a, b] = Array.from(this.pointers.values());
      const z = Math.max(this.minZoom() / 2, Math.min(8, (this.pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / this.pinch.d));
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      // Keep the image point under the first midpoint under the current midpoint
      const ix = (this.pinch.cx - this.pinch.tx) / this.pinch.zoom, iy = (this.pinch.cy - this.pinch.ty) / this.pinch.zoom;
      this.zoom = z;
      this.tx = cx - ix * z;
      this.ty = cy - iy * z;
      this.draw();
      return;
    }
    if (!this.moved && Math.hypot(x - p.sx, y - p.sy) > TAP_SLOP) {
      this.moved = true;
      // Shows that the press now moves the picture (the resting cursor is the owner's)
      this.canvas.style.cursor = "grabbing";
    }
    if (this.moved) {
      this.tx += dx;
      this.ty += dy;
      this.draw();
    }
  }

  private cancel(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (!this.pointers.size) this.canvas.style.cursor = "";
  }

  private up(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (!this.pointers.size) this.canvas.style.cursor = "";
    if (!p || this.moved || this.pointers.size || !this.img) return;
    const ix = (p.x - this.tx) / this.zoom, iy = (p.y - this.ty) / this.zoom;
    if (ix < 0 || iy < 0 || ix > this.img.naturalWidth || iy > this.img.naturalHeight) return;
    this.host.onTap(ix, iy);
  }

  private wheel(e: WheelEvent): void {
    if (!this.img) return;
    e.preventDefault();
    const [x, y] = this.local(e);
    this.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y);
  }

  // ── View ───────────────────────────────────────────────────────

  private minZoom(): number {
    if (!this.img) return 1;
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    return Math.min(w / this.img.naturalWidth, h / this.img.naturalHeight);
  }

  fit(): void {
    if (!this.img) {
      this.draw();
      return;
    }
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    this.zoom = this.minZoom();
    this.tx = (w - this.img.naturalWidth * this.zoom) / 2;
    this.ty = (h - this.img.naturalHeight * this.zoom) / 2;
    this.draw();
  }

  zoomAt(f: number, x?: number, y?: number): void {
    if (!this.img) return;
    const cx = x ?? (this.canvas.clientWidth || 300) / 2, cy = y ?? (this.canvas.clientHeight || 300) / 2;
    const z = Math.max(this.minZoom() / 2, Math.min(8, this.zoom * f));
    this.tx = cx - ((cx - this.tx) / this.zoom) * z;
    this.ty = cy - ((cy - this.ty) / this.zoom) * z;
    this.zoom = z;
    this.draw();
  }

  /** A drag or zoom cannot push the picture out of the view: a strip of it always stays inside. */
  private keepInView(w: number, h: number): void {
    if (!this.img || !w || !h) return;
    const iw = this.img.naturalWidth * this.zoom, ih = this.img.naturalHeight * this.zoom;
    const kx = Math.min(KEEP_VISIBLE, iw, w), ky = Math.min(KEEP_VISIBLE, ih, h);
    this.tx = Math.max(kx - iw, Math.min(w - kx, this.tx));
    this.ty = Math.max(ky - ih, Math.min(h - ky, this.ty));
  }

  draw(): void {
    const cv = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    this.keepInView(w, h);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, cv.width, cv.height);
    if (!this.img) return;
    const k = this.zoom * dpr;
    ctx.setTransform(k, 0, 0, k, this.tx * dpr, this.ty * dpr);
    ctx.imageSmoothingEnabled = this.zoom < 2;
    ctx.drawImage(this.img, 0, 0);
    this.host.drawOverlay(ctx, k, dpr);
  }
}
