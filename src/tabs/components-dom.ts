import { ShowComp } from "../model/components";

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
