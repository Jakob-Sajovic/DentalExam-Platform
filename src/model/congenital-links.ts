/**
 * What follows from the congenital diagnosis on Anamneza in other parts of the
 * examination. CHASQ and Huddart–Bodenham read the diagnosis each time
 * (effectiveChasq, hbCleft); the 3D record and the Telerentgen analyses are
 * stored choices, so they are moved here when the diagnosis changes.
 *
 * Pure module: no DOM.
 */

import type { ExaminationSession } from "./types";
import type { TabId } from "./constants";
import { CongenitalData, LATERALITY_LABELS, congenitalOf, cranioSide, cranioType } from "./congenital";
import { chasqConditionFromAnamnesis } from "./chasq";
import { followDiagnosis } from "./ceph";
import { hbCleft, normalizeOcclusion } from "./occlusion";
import { cleftFromAnamnesis, followCleft } from "./scans3d";

const needsCleftSet = (c: CongenitalData) => c.cleft === true || c.craniosynostosis === true;

/** Run after the diagnosis changed; `before` is how it was. */
export function applyCongenital(s: ExaminationSession, before: CongenitalData): void {
  if (s.ceph) followDiagnosis(s.ceph, needsCleftSet(before), needsCleftSet(congenitalOf(s)));
  if (s.scans3d?.intraoral) followCleft(s, s.scans3d.intraoral, before);
}

/** What the diagnosis has set elsewhere, for the note on Anamneza; empty without a cleft or craniosynostosis. */
export function congenitalEffects(s: ExaminationSession): { tab: TabId; text: string }[] {
  const c = congenitalOf(s);
  if (!needsCleftSet(c)) return [];
  const out: { tab: TabId; text: string }[] = [];
  const form = chasqConditionFromAnamnesis(s);
  out.push({
    tab: "questionnaires",
    text: form === "cleft" ? "CHASQ: vprašalnik za shizo" : form === "craniosynostosis" ? "CHASQ: vprašalnik za kraniosinostozo" : "CHASQ: zabeleženi sta obe stanji, zato vprašalnik izberite na zavihku Vprašalniki",
  });
  const hb = hbCleft(s, normalizeOcclusion(s.occlusion));
  if (hb.source === "anamnesis" && hb.side && hb.side !== "none") out.push({ tab: "occlusion", text: `Huddart–Bodenham: stran razcepa ${LATERALITY_LABELS[hb.side].toLowerCase()}` });
  const ridge = cleftFromAnamnesis(s);
  if (c.cleft && ridge) out.push({ tab: "scans3d", text: `3D skeni: pri dojenčku seznam točk ${ridge === "none" ? "brez razcepa grebena" : ridge === "bilateral" ? "za obojestranski razcep" : "za enostranski razcep"}` });
  if (cranioType(c) === "COR") out.push({ tab: "scans3d", text: `3D skeni: razlika širine očesnih rež, prizadeta (${LATERALITY_LABELS[cranioSide(c)!].toLowerCase()}) minus zdrava stran` });
  if (s.ceph?.analyses.includes("cleft")) out.push({ tab: "ceph", text: "Telerentgen: vklopljena analiza Razcep / kraniosinostoza" });
  return out;
}
