/* global document, window, history, HTMLElement, HTMLButtonElement, KeyboardEvent */

/**
 * A screen that blocks the whole app (the lock, the recovery code): nothing
 * behind it can be reached, and neither Escape nor the back gesture closes it.
 */
export interface BlockScreen {
  el: HTMLElement;
  close(): void;
}

const open: HTMLElement[] = [];

export function openBlockScreen(id: string, label: string, html: string): BlockScreen {
  const el = document.createElement("div");
  el.className = "block-screen";
  el.id = id;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", label);
  el.innerHTML = `<div class="block-box">${html}</div>`;
  const behind = (Array.from(document.body.children) as HTMLElement[]).filter((x) => !x.hasAttribute("inert"));
  behind.forEach((x) => x.setAttribute("inert", ""));
  document.body.appendChild(el);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") e.stopImmediatePropagation();
  };
  // The back gesture: put back the entry it took away. The layer underneath
  // hears it too, and leaves it alone while a block screen is open (app-layer.ts).
  const state = history.state as unknown;
  const onPop = () => {
    if (open[open.length - 1] === el) history.pushState(state, "");
  };
  open.push(el);
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("popstate", onPop);
  return {
    el,
    close() {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("popstate", onPop);
      open.splice(open.indexOf(el), 1);
      behind.forEach((x) => x.removeAttribute("inert"));
      el.remove();
    },
  };
}

/** Run one slow step with every button of `host` off, so it cannot be started twice. */
export async function whileBusy(host: HTMLElement, work: () => Promise<void>): Promise<void> {
  const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>("button")).filter((b) => !b.disabled);
  buttons.forEach((b) => { b.disabled = true; });
  try {
    await work();
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}
