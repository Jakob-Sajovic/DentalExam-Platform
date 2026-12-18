/* global document, HTMLElement, HTMLButtonElement, KeyboardEvent */

import { SessionState } from "../model/session";
import { TabManager } from "./tab-manager";

/**
 * A popup for a tap that cannot do anything yet (users, 2026-12-18).
 *
 * - Without an open examination the tabs are empty and keep nothing: choosing
 *   a tab other than Začetek, or tapping inside one, says so and leads to
 *   Začetek.
 * - An examination without a name and surname or a code cannot be told from
 *   the others: leaving Preiskovanec for another tab asks for them. "Nadaljuj
 *   brez" is accepted once per examination, so entering the code at the end
 *   stays possible.
 *
 * Built in the page, because the Office frame blocks the browser's dialogs.
 */

interface NoticeButton {
  label: string;
  run?: () => void;
}

let open: HTMLElement | null = null;

function showNotice(title: string, text: string, primary: NoticeButton, secondary: NoticeButton): void {
  if (open) return;
  const before = document.activeElement as HTMLElement | null;
  const el = document.createElement("div");
  el.className = "notice-layer";
  el.innerHTML = `
    <div class="notice-box" role="alertdialog" aria-modal="true" aria-labelledby="notice-title" aria-describedby="notice-text">
      <h2 id="notice-title"></h2>
      <p id="notice-text"></p>
      <div class="notice-actions">
        <button type="button" class="btn btn-primary" data-notice="primary"></button>
        <button type="button" class="btn btn-secondary" data-notice="secondary"></button>
      </div>
    </div>`;
  (el.querySelector("#notice-title") as HTMLElement).textContent = title;
  (el.querySelector("#notice-text") as HTMLElement).textContent = text;
  const first = el.querySelector('[data-notice="primary"]') as HTMLButtonElement;
  const second = el.querySelector('[data-notice="secondary"]') as HTMLButtonElement;
  first.textContent = primary.label;
  second.textContent = secondary.label;

  const close = (then?: () => void) => {
    document.removeEventListener("keydown", onKey, true);
    el.remove();
    open = null;
    if (before?.isConnected) before.focus({ preventScroll: true });
    then?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      // Two buttons: the focus stays between them
      e.preventDefault();
      (document.activeElement === first ? second : first).focus();
    }
  };
  first.addEventListener("click", () => close(primary.run));
  second.addEventListener("click", () => close(secondary.run));
  el.addEventListener("click", (e) => {
    if (e.target === el) close();
  });
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(el);
  open = el;
  first.focus();
}

export function wireStartGuard(tabs: TabManager, panels: HTMLElement, session: SessionState): void {
  /** Examinations for which "Nadaljuj brez" was chosen */
  const skipped = new Set<string>();

  const noExamination = () =>
    showNotice(
      "Najprej začnite pregled",
      "Zavihki se izpolnjujejo za odprt pregled. Na zavihku Začetek izberite »Nov pregled« ali odprite shranjenega. Nato na zavihku Preiskovanec vpišite ime in priimek ali kodo preiskovanca.",
      { label: "Na Začetek", run: () => tabs.switchTo("landing") },
      { label: "Zapri" }
    );

  const identified = (): boolean => {
    const p = session.getPatient();
    return (!!p.firstName?.trim() && !!p.lastName?.trim()) || !!p.code?.trim();
  };

  tabs.onUserSwitch((tab) => {
    if (tab === "landing") return;
    if (!session.hasSession()) return noExamination();
    if (tab === "patient" || identified()) return;
    const id = session.getSession().sessionId;
    if (skipped.has(id)) return;
    showNotice(
      "Vpišite preiskovanca",
      "Pregled še nima imena in priimka ali kode preiskovanca. Vpišite ime in priimek ali kodo na zavihku Preiskovanec, da bo pregled pozneje mogoče najti.",
      { label: "Na Preiskovanca", run: () => tabs.switchTo("patient") },
      { label: "Nadaljuj brez", run: () => skipped.add(id) }
    );
  });

  // A tap inside a tab that has nothing to work on; the folding help and links stay as they are
  panels.addEventListener(
    "click",
    (e) => {
      if (session.hasSession()) return;
      const target = e.target as HTMLElement | null;
      const panel = target?.closest?.(".tab-panel") as HTMLElement | null;
      if (!panel || panel.dataset.tab === "landing" || target?.closest("summary, a[href]")) return;
      noExamination();
    },
    true
  );
}
