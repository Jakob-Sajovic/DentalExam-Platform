/* global document, window, history, HTMLElement, HTMLButtonElement, KeyboardEvent, File, URL */

/**
 * A full-screen layer over the app, for work that is not part of an
 * examination (profiles, joining examinations). Built in the page, because
 * the Office frame blocks the browser's own dialogs.
 */
export interface AppLayer {
  body: HTMLElement;
  /** Text under the toolbar; "" hides it */
  status(text: string, kind?: "info" | "ok" | "error"): void;
  /** Close, without asking `mayClose` */
  close(): void;
}

let active: AppLayer | null = null;

export function openAppLayer(id: string, title: string, o: { mayClose?: () => boolean; onClose?: () => void } = {}): AppLayer {
  active?.close();
  const el = document.createElement("div");
  el.className = "app-layer";
  el.id = id;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", title);
  el.innerHTML = `
    <div class="app-layer-bar">
      <button type="button" class="btn btn-secondary" data-layer-close>← Nazaj</button>
      <span class="app-layer-title"></span>
    </div>
    <div class="app-layer-status" role="status" hidden></div>
    <div class="app-layer-scroll"><div class="app-layer-body"></div></div>`;
  (el.querySelector(".app-layer-title") as HTMLElement).textContent = title;
  const statusEl = el.querySelector(".app-layer-status") as HTMLElement;
  document.body.appendChild(el);

  // A history entry lets the Android back gesture close the layer
  let pushed = false;
  const remove = () => {
    window.removeEventListener("popstate", onPop);
    document.removeEventListener("keydown", onKey);
    el.remove();
    active = null;
    o.onClose?.();
  };
  const onPop = () => {
    if (document.querySelector(".block-screen")) return; // it puts the entry back itself
    // Back inside an unfinished step: stay, and put the entry back
    if (o.mayClose && !o.mayClose()) return void history.pushState({ layer: id }, "");
    pushed = false;
    remove();
  };
  const layer: AppLayer = {
    body: el.querySelector(".app-layer-body") as HTMLElement,
    status(text, kind = "info") {
      statusEl.textContent = text;
      statusEl.hidden = !text;
      statusEl.dataset.kind = kind;
    },
    close() {
      const back = pushed;
      pushed = false;
      remove();
      if (back) history.back();
    },
  };
  const ask = () => { if (!o.mayClose || o.mayClose()) layer.close(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") ask(); };
  try {
    history.pushState({ layer: id }, "");
    pushed = true;
    window.addEventListener("popstate", onPop);
  } catch {
    /* no history in this host: the button still works */
  }
  document.addEventListener("keydown", onKey);
  el.querySelector("[data-layer-close]")?.addEventListener("click", ask);
  (el.querySelector("[data-layer-close]") as HTMLButtonElement).focus();
  active = layer;
  return layer;
}

export const escHtml = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Hand a file made here to the user. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 30000);
}
