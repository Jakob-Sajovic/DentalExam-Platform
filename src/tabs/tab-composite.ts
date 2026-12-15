import { TabController } from "./tab-manager";

/**
 * Several controllers in one tab panel, stacked in order (plan P2). Used where
 * a tab gathers parts that already have their own controller: Vprašalniki
 * (OHIP, FDI, CHASQ, RS-14), Stomatološka anamneza (its own record around the hygiene block
 * of AnamnesisData) and Ekstraoralni pregled (its own record around the jaw
 * movements of FindingsData). Each part gets its own host element, so its queries and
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
