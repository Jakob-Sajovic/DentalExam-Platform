import { TABS } from "../model/constants";

// Interface that each tab controller must implement
export interface TabController {
  init(panel: HTMLElement): void;
  onActivate(): void;
  onDeactivate(): void;
}

export class TabManager {
  private controllers: Map<string, TabController> = new Map();
  private activeTabId: string | null = null;
  private tabBar: HTMLElement;
  private panelContainer: HTMLElement;
  private includePwaOnly: boolean;
  private strip: HTMLElement;
  private scrollButtons: { prev: HTMLButtonElement; next: HTMLButtonElement };

  constructor(tabBar: HTMLElement, panelContainer: HTMLElement, includePwaOnly = false) {
    this.tabBar = tabBar;
    this.panelContainer = panelContainer;
    this.includePwaOnly = includePwaOnly;
    this.renderTabBar();
    this.strip = document.createElement("div");
    this.scrollButtons = this.makeScrollable();
  }

  // Register a controller for a tab
  registerController(tabId: string, controller: TabController): void {
    this.controllers.set(tabId, controller);

    // Initialize the controller with the scrollable inner panel
    const panelOuter = this.panelContainer.querySelector(`[data-tab="${tabId}"]`) as HTMLElement | null;
    if (panelOuter) {
      const panelInner = panelOuter.querySelector(".panel-scroll") as HTMLElement || panelOuter;
      controller.init(panelInner);
    }
  }

  // Switch to a specific tab
  switchTo(tabId: string): void {
    if (this.activeTabId === tabId) return;

    // Deactivate current tab
    if (this.activeTabId) {
      const currentController = this.controllers.get(this.activeTabId);
      if (currentController) {
        currentController.onDeactivate();
      }
      this.setTabActive(this.activeTabId, false);
    }

    // Activate new tab
    this.activeTabId = tabId;
    this.setTabActive(tabId, true);
    this.showTabButton(tabId);

    const newController = this.controllers.get(tabId);
    if (newController) {
      newController.onActivate();
    }
  }

  /** Why a tab is hidden: the examination (Onkologija without the flag) and the profile decide separately. */
  private hiddenBy: Map<string, Set<string>> = new Map();

  /** Show or hide a tab's button for one reason; a hidden active tab falls back to `fallback`. */
  setTabVisible(tabId: string, visible: boolean, fallback = "patient", reason = "exam"): void {
    const reasons = this.hiddenBy.get(tabId) || new Set<string>();
    this.hiddenBy.set(tabId, reasons);
    if (visible) reasons.delete(reason);
    else reasons.add(reason);
    const btn = this.tabBar.querySelector(`[data-tab-id="${tabId}"]`) as HTMLElement | null;
    if (btn) btn.hidden = reasons.size > 0;
    this.updateScrollButtons();
    if (reasons.size && this.activeTabId === tabId) this.switchTo(fallback);
  }

  /** Put the tab buttons in this order; tabs this app does not have are skipped. */
  setTabOrder(order: string[]): void {
    for (const id of order) {
      const btn = this.tabBar.querySelector(`[data-tab-id="${id}"]`);
      if (btn) this.tabBar.appendChild(btn);
    }
    this.updateScrollButtons();
  }

  /** The tabs this app has (the add-in leaves some out). */
  hasTab(tabId: string): boolean {
    return !!this.tabBar.querySelector(`[data-tab-id="${tabId}"]`);
  }

  /** Told after the user chose a tab on the bar (not after the app changed the tab itself). */
  private userSwitch: ((tabId: string) => void)[] = [];

  onUserSwitch(fn: (tabId: string) => void): void {
    this.userSwitch.push(fn);
  }

  getActiveTabId(): string | null {
    return this.activeTabId;
  }

  private renderTabBar(): void {
    this.tabBar.innerHTML = "";
    for (const tab of TABS) {
      if (tab.pwaOnly && !this.includePwaOnly) continue;
      const btn = document.createElement("button");
      btn.className = "tab-btn";
      btn.dataset.tabId = tab.id;
      btn.innerHTML = `<span class="tab-icon">${tab.icon}</span><span class="tab-label">${tab.label}</span>`;
      btn.addEventListener("click", () => {
        this.switchTo(tab.id);
        this.userSwitch.forEach((f) => f(tab.id));
      });
      this.tabBar.appendChild(btn);
    }
  }

  // ── Reaching the tabs that do not fit ──
  // The bar has no visible scrollbar: a finger swipes it, but a mouse needs
  // the arrows at its ends (CSS shows them for a mouse only) or the wheel.

  private makeScrollable(): { prev: HTMLButtonElement; next: HTMLButtonElement } {
    const bar = this.tabBar;
    const arrow = (dir: -1 | 1, text: string, title: string): HTMLButtonElement => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tab-scroll-btn";
      b.textContent = text;
      b.title = title;
      b.setAttribute("aria-label", title);
      b.addEventListener("click", () => bar.scrollBy({ left: dir * bar.clientWidth * 0.8, behavior: "smooth" }));
      return b;
    };
    const buttons = { prev: arrow(-1, "‹", "Prejšnji zavihki"), next: arrow(1, "›", "Naslednji zavihki") };
    this.strip.className = "tab-strip";
    bar.replaceWith(this.strip);
    this.strip.append(buttons.prev, bar, buttons.next);

    bar.addEventListener("scroll", () => this.updateScrollButtons());
    bar.addEventListener(
      "wheel",
      (e) => {
        if (bar.scrollWidth <= bar.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        e.preventDefault();
        bar.scrollLeft += e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
      },
      { passive: false }
    );
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => this.updateScrollButtons()).observe(this.strip);
    else window.addEventListener("resize", () => this.updateScrollButtons());
    return buttons;
  }

  /** Arrows only while the tabs do not fit; the one with nothing left on its side is disabled. */
  private updateScrollButtons(): void {
    const bar = this.tabBar;
    // Against the whole strip, so the arrows' own width cannot bring them back
    const overflow = bar.scrollWidth > this.strip.clientWidth + 1;
    const { prev, next } = this.scrollButtons;
    prev.hidden = next.hidden = !overflow;
    prev.disabled = bar.scrollLeft <= 1;
    next.disabled = bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 1;
  }

  /** Bring a tab's button to the middle of the bar, without scrolling anything else. */
  private showTabButton(tabId: string): void {
    const btn = this.tabBar.querySelector(`[data-tab-id="${tabId}"]`) as HTMLElement | null;
    if (!btn) return;
    const b = btn.getBoundingClientRect();
    const bar = this.tabBar.getBoundingClientRect();
    this.tabBar.scrollBy({ left: b.left + b.width / 2 - (bar.left + bar.width / 2), behavior: "smooth" });
  }

  private setTabActive(tabId: string, active: boolean): void {
    // Update tab button
    const btn = this.tabBar.querySelector(`[data-tab-id="${tabId}"]`) as HTMLElement | null;
    if (btn) {
      btn.classList.toggle("active", active);
    }

    // Update panel
    const panel = this.panelContainer.querySelector(`[data-tab="${tabId}"]`) as HTMLElement | null;
    if (panel) {
      panel.classList.toggle("active", active);
    }
  }
}
