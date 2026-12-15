import { TabController } from "./tab-manager";
import { CompositeTabController } from "./tab-composite";
import { OhipTabController } from "./tab-ohip";
import { FdiTabController } from "./tab-fdi";
import { ChasqTabController } from "./tab-chasq";
import { Rs14TabController } from "./tab-rs14";
import { SessionState } from "../model/session";

/**
 * The Vprašalniki tab: OHIP-49 and FDI, then the folded CHASQ and RS-14 parts
 * (plan P13). The two new parts share the parents' basic data, so an edit in
 * one redraws the other.
 */
export function makeQuestionnairesTab(session: SessionState): TabController {
  const chasq: ChasqTabController = new ChasqTabController(session, () => rs14.refreshParents());
  const rs14: Rs14TabController = new Rs14TabController(session, () => chasq.refreshParents());
  return new CompositeTabController([new OhipTabController(session), new FdiTabController(session), chasq, rs14]);
}
