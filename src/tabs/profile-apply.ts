/* global document, HTMLElement */

import { SessionState } from "../model/session";
import { showFrom } from "../model/components";
import { TABS } from "../model/constants";
import { tabShown } from "../model/profiles";
import { ProfileStore } from "../storage/profile-store";
import { TabManager } from "./tab-manager";
import { applyComponentOrder, applyComponentVisibility } from "./components-dom";

/** Make the app follow the active profile: its tabs, their order, its parts and their order; new examinations start from it. */
export function wireProfiles(tabs: TabManager, panels: HTMLElement, session: SessionState, store: ProfileStore): void {
  const apply = () => {
    const p = store.active();
    applyComponentVisibility(panels, showFrom(p.hidden));
    applyComponentOrder(panels, p.compOrder);
    tabs.setTabOrder(p.order);
    for (const t of TABS) tabs.setTabVisible(t.id, tabShown(p, t.id), "patient", "profile");
  };
  session.setProfileSource(() => store.active());
  store.onChange(apply);
  apply();
}
