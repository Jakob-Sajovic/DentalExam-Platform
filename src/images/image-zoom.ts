/* global document, Image, HTMLCanvasElement, HTMLElement, HTMLButtonElement, KeyboardEvent, requestAnimationFrame */

import { ImageViewport } from "./image-viewport";

let closeActive: (() => void) | null = null;

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
}

/**
 * A picture opened over the whole app: press and drag moves it, two fingers
 * or the wheel zoom, the buttons zoom in steps (Jakob, 2026-12-07). The same
 * view as on Telerentgen and Fotografije, without marks. Used by the RTG tab,
 * whose pictures are otherwise shown small.
 */
export function openImageZoom(src: string, title: string): void {
  closeActive?.();

  const overlay = document.createElement("div");
  overlay.className = "img-zoom";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", title);
  overlay.innerHTML = `
    <div class="img-zoom-bar">
      <button type="button" class="btn btn-secondary" data-zoom="close">← Nazaj</button>
      <span class="img-zoom-title">${esc(title)}</span>
      <button type="button" class="btn btn-secondary" data-zoom="out" aria-label="Pomanjšaj">−</button>
      <button type="button" class="btn btn-secondary" data-zoom="in" aria-label="Povečaj">+</button>
      <button type="button" class="btn btn-secondary" data-zoom="fit">Cela slika</button>
    </div>
    <div class="img-zoom-stage"><canvas></canvas></div>
    <div class="img-zoom-hint">Povlecite za premik · dva prsta ali kolešček za povečavo</div>`;
  document.body.appendChild(overlay);

  const canvas = overlay.querySelector("canvas") as HTMLCanvasElement;
  const vp = new ImageViewport(canvas, { onTap: () => undefined, drawOverlay: () => undefined });

  const img = new Image();
  img.onload = () => {
    vp.setImage(img, "");
    // After layout, so the picture is fitted to the real size of the stage
    requestAnimationFrame(() => vp.fit());
  };
  img.onerror = () => {
    (overlay.querySelector(".img-zoom-hint") as HTMLElement).textContent = "Slike ni bilo mogoče odpreti.";
  };
  img.src = src;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "+" || e.key === "=") vp.zoomAt(1.4);
    else if (e.key === "-") vp.zoomAt(1 / 1.4);
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    vp.destroy();
    overlay.remove();
    if (closeActive === close) closeActive = null;
  };
  closeActive = close;
  document.addEventListener("keydown", onKey);

  overlay.querySelectorAll<HTMLButtonElement>("[data-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switch (btn.dataset.zoom) {
        case "close": close(); break;
        case "in": vp.zoomAt(1.4); break;
        case "out": vp.zoomAt(1 / 1.4); break;
        case "fit": vp.fit(); break;
      }
    });
  });
  (overlay.querySelector('[data-zoom="close"]') as HTMLButtonElement).focus();
}
