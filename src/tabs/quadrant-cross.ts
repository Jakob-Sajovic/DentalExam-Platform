/**
 * Quadrant cross on the tooth charts (clinical team, 2026-12-04): a vertical
 * line at the midline, a horizontal line between the jaws, and the quadrant
 * numbers at the ends of the vertical line (1 | 2 above, 4 | 3 below).
 *
 * The chart host gets the class `q-cross` (CSS draws the vertical line with
 * ::before at --q-mid, 50% unless the chart sets it) and four label spans. The
 * first row of the lower jaw gets `q-jaw-break` (CSS draws the horizontal line).
 */

import type { Dentition, ToothSlot } from "../model/dentition";

/** Quadrant labels [upper right, upper left, lower left, lower right] = [1, 2, 3, 4]. */
export function quadrantLabels(d: Dentition): [string, string, string, string] {
  if (d === "primary") return ["5", "6", "7", "8"];
  if (d === "mixed") return ["1/5", "2/6", "3/7", "4/8"];
  return ["1", "2", "3", "4"];
}

/** The four label spans, positioned by CSS at the ends of the midline. */
export function quadrantLabelsHtml(d: Dentition): string {
  const [q1, q2, q3, q4] = quadrantLabels(d);
  return (
    `<span class="q-lab q-lab-ul" aria-hidden="true">${q1}</span>` +
    `<span class="q-lab q-lab-ur" aria-hidden="true">${q2}</span>` +
    `<span class="q-lab q-lab-ll" aria-hidden="true">${q4}</span>` +
    `<span class="q-lab q-lab-lr" aria-hidden="true">${q3}</span>`
  );
}

/** Marks an already built chart host. `midPct` moves the line (probing chart). */
export function applyQuadrantCross(host: HTMLElement, d: Dentition, midPct?: number): void {
  host.classList.add("q-cross");
  if (midPct !== undefined) host.style.setProperty("--q-mid", `${midPct}%`);
  host.querySelectorAll(":scope > .q-lab").forEach((el) => el.remove());
  host.insertAdjacentHTML("beforeend", quadrantLabelsHtml(d));
}

/** Class for a jaw element: the first lower row after an upper row gets the jaw line. */
export function jawBreakClass(jaws: { jaw: "upper" | "lower" }[], index: number): string {
  return index > 0 && jaws[index].jaw === "lower" && jaws[index - 1].jaw === "upper" ? "q-jaw-break" : "";
}

/** FDI quadrant digit of a half row (its first tooth), "" for an empty half. */
export function halfQuadrant(slots: ToothSlot[]): string {
  const t = slots.find((x) => x !== null);
  return t ? String(Math.floor(t / 10)) : "";
}
