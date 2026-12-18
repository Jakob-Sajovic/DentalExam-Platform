/* global HTMLElement */

import { CompId, ShowComp } from "../model/components";

/**
 * Show or hide every component wrapper (`[data-comp]`) under `root` for a
 * profile (plan P1; the profile screen comes in P16). Hiding only removes the
 * entry from view: the data and everything computed from it stay.
 */
export function applyComponentVisibility(root: ParentNode, show: ShowComp): void {
  root.querySelectorAll<HTMLElement>("[data-comp]").forEach((el) => {
    el.hidden = !show(el.dataset.comp as Parameters<ShowComp>[0]);
  });
}

/** A box that only holds a part of a tab (a stacked controller, its inner box): its children are laid out as the tab's own. */
const isWrapper = (el: HTMLElement): boolean => !el.dataset.comp && (el.classList.contains("tab-part") || el.classList.contains("tab-content-inner"));

/**
 * Put the components of every tab in the profile's order (2026-12-18).
 *
 * A component stays where it is in the document: the controllers of a stacked
 * tab listen and search inside their own box, so an element moved out of it
 * would stop working. Only the drawing order changes (CSS `order`), and the
 * boxes between the tab and its components are looked through
 * (`display: contents`). A tab in the app's own order is left as it was.
 *
 * What stands before the first component (the title, a toolbar) stays on top;
 * everything else that is not a component (the help text, a summary box)
 * goes to the end.
 */
export function applyComponentOrder(root: ParentNode, order: readonly CompId[]): void {
  root.querySelectorAll<HTMLElement>(".tab-panel").forEach((panel) => {
    const scroll = panel.querySelector<HTMLElement>(".panel-scroll") || panel;
    const wrappers: HTMLElement[] = [];
    const items: HTMLElement[] = [];
    const walk = (el: HTMLElement) => {
      for (const c of Array.from(el.children) as HTMLElement[]) {
        if (isWrapper(c)) {
          wrappers.push(c);
          walk(c);
        } else items.push(c);
      }
    };
    walk(scroll);
    const comps = items.filter((e) => e.dataset.comp);
    if (comps.length < 2) return;
    const at = (e: HTMLElement) => order.indexOf(e.dataset.comp as CompId);
    const wanted = comps.map((e, i) => ({ e, i })).sort((a, b) => at(a.e) - at(b.e) || a.i - b.i).map((x) => x.e);
    const moved = wanted.some((e, i) => e !== comps[i]);
    scroll.classList.toggle("comp-flow", moved);
    wrappers.forEach((w) => w.classList.toggle("comp-through", moved));
    const first = wanted.find((e) => !e.hidden);
    let afterComp = false;
    for (const e of items) {
      if (e.dataset.comp) {
        afterComp = true;
        e.style.order = moved ? String(wanted.indexOf(e) + 1) : "";
        e.classList.toggle("comp-first", moved && e === first);
      } else e.style.order = moved && afterComp ? String(comps.length + 1) : "";
    }
  });
}
