import { TabController } from "./tab-manager";

/**
 * Several controllers in one tab panel, stacked in order (plan P2). Used where
 * a tab gathers parts that already have their own controller: Vprašalniki
 * (OHIP + FDI) and Stomatološka anamneza (hygiene from AnamnesisData, habits
 * from FindingsData). Each part gets its own host element, so its queries and
 * listeners stay scoped to it.
 */
export class CompositeTabController implements TabController {
  constructor(private parts: TabController[]) {}

  init(panel: HTMLElement): void {
    panel.innerHTML = "";
    for (const p of this.parts) {
      const host = document.createElement("div");
      host.className = "tab-part";
      panel.appendChild(host);
      p.init(host);
    }
  }

  onActivate(): void {
    for (const p of this.parts) p.onActivate();
  }

  onDeactivate(): void {
    for (const p of this.parts) p.onDeactivate();
  }
}
