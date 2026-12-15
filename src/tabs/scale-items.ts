/**
 * Pieces shared by the scored questionnaires on the Vprašalniki tab (plan
 * P13: CHASQ, RS-14). Each item is drawn whole: its text, the scale as one
 * button per answer, and the meaning of the two ends, so the person answering
 * never has to scroll back to a legend. The answer buttons are bound-form
 * picks (bound-form.ts), so a second tap takes an answer back.
 */

export interface ScaleItemView {
  /** Item number as shown (1-based) */
  number: number;
  /** The line the item continues, or "" */
  lead: string;
  text: string;
  /** Meaning of the first button of the scale */
  first: string;
  /** Meaning of the last button of the scale */
  last: string;
}

/** One item; `prefix` is the bound-form prefix and `path` the record path of its answer. */
export function scaleItemHtml(prefix: string, path: string, item: ScaleItemView, scale: number[], scaleClass: string): string {
  const buttons = scale
    .map((v) => `<button type="button" class="fdi-option-btn" data-${prefix}-pick="${path}" data-val="${v}" data-num aria-pressed="false">${v}</button>`)
    .join("");
  return `<div class="q-item" data-q-item="${item.number}">
      ${item.lead ? `<div class="q-lead">${item.lead}</div>` : ""}
      <div class="q-text">${item.number}. ${item.text}</div>
      <div class="q-anchor">${scale[0]} – ${item.first}</div>
      <div class="q-scale ${scaleClass}" role="group" aria-label="${item.number}. ${item.text}">${buttons}</div>
      <div class="q-anchor q-anchor-last">${scale[scale.length - 1]} – ${item.last}</div>
    </div>`;
}

/** Mirrors the chosen answers into aria-pressed (the bound form only sets the class). */
export function markPressed(panel: HTMLElement, prefix: string): void {
  panel.querySelectorAll<HTMLElement>(`[data-${prefix}-pick]`).forEach((b) => b.setAttribute("aria-pressed", String(b.classList.contains("selected"))));
}

/**
 * Two-click confirmation for a reset button (the Office frame blocks
 * confirm()): the first click arms it for three seconds, the second runs.
 * Returns the click handler; it answers true when the reset ran.
 */
export function armedReset(button: HTMLButtonElement, label: string, run: () => void): () => boolean {
  let armed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const disarm = () => {
    armed = false;
    if (timer) clearTimeout(timer);
    timer = null;
    button.textContent = label;
    button.classList.remove("btn-danger-armed");
  };
  return () => {
    if (!armed) {
      armed = true;
      button.textContent = "Ste prepričani?";
      button.classList.add("btn-danger-armed");
      timer = setTimeout(disarm, 3000);
      return false;
    }
    disarm();
    run();
    return true;
  };
}
