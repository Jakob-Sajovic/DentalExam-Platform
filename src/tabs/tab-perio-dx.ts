import { TabController } from "./tab-manager";
import { SessionState, sessionDentition } from "../model/session";
import { CPITN_SEXTANTS, CpitnCode, CpitnResult, computeCpitn } from "../model/cpitn";
import {
  EXTENTS, EXTENT_LABELS, GRADES, RIDGE_DEFECTS, RIDGE_LABELS, STAGES, STAGING_FLAGS, STAGING_FLAG_LABELS,
  PerioExtent, PerioGrade, PerioStage, RidgeDefect, StagingFlag, boneLossForStaging, stagingText, suggestStaging,
} from "../model/staging";
import { boneVerticalTeeth } from "../model/perio-dx";
import { CompositeTabController } from "./tab-composite";
import { BoneLossPart, PrognosisPart } from "./tab-perio-teeth";

/**
 * The Parodontalna diagnoza tab (plan P2, P8): the per-tooth bone loss, then
 * staging and CPITN, then the per-tooth prognosis. A change of the bone loss
 * refreshes the staging suggestion and the prognosis factors.
 */
export function makePerioDxTab(session: SessionState): TabController {
  const dx = new PerioDxTabController(session);
  const prognosis = new PrognosisPart(session);
  const bone = new BoneLossPart(session, () => {
    dx.onActivate();
    prognosis.onActivate();
  });
  return new CompositeTabController([bone, dx, prognosis]);
}

/**
 * Staging and grade (AAP/EFP 2018) and CPITN, split from the probing tab (now
 * Parodontalni status) in P2. Both read the probing chart; they are recomputed
 * each time the tab opens. Write-through. Since P8 the bone loss comes from
 * the per-tooth chart above (the old single value only while it is empty).
 */
export class PerioDxTabController implements TabController {
  private panel: HTMLElement | null = null;
  private session: SessionState;

  constructor(session: SessionState) {
    this.session = session;
  }

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <div id="staging-section" data-comp="staging">
          <h2>Stadij in stopnja parodontitisa</h2>
          <p class="icdas-help-text">
            Predlog po klasifikaciji AAP/EFP 2018 iz interdentalnega CAL, globin, razcepišč in majavosti (zavihek Parodontalni status),
            RTG izgube kosti po zobeh (zgoraj), zob, izgubljenih zaradi parodontitisa (vzrok na zavihku ICDAS), ter kajenja in
            sladkorne bolezni (zavihek Anamneza). Predlog preverite in izberite končno oceno spodaj.
          </p>
          <div id="staging-bone-used" class="perio-wound-note staging-bone-used"></div>
          <div class="anam-yn-row staging-ridge-row"><span class="anam-yn-label">Defekt alveolarnega grebena</span>
            ${RIDGE_DEFECTS.map((r) => `<button type="button" class="fdi-option-btn" data-ridge="${r}">${RIDGE_LABELS[r]}</button>`).join("")}</div>
          ${STAGING_FLAGS.map((f) => `<div class="anam-yn-row" data-row="${f}"><span class="anam-yn-label">${STAGING_FLAG_LABELS[f]}</span>
            <button type="button" class="fdi-option-btn" data-sflag="${f}" data-val="1">Da</button>
            <button type="button" class="fdi-option-btn" data-sflag="${f}" data-val="0">Ne</button></div>${
            f === "verticalDefect" ? `<div id="staging-vertical-hint" class="form-hint endo-hint" hidden></div>` : ""}`).join("")}
          <div id="staging-suggestion" class="perio-summary-box staging-suggestion"></div>
          <h3 class="anam-heading">Končna ocena</h3>
          <div class="staging-final">
            <div class="staging-final-row"><span class="anam-yn-label">Stadij</span>
              ${STAGES.map((v) => `<button type="button" class="fdi-option-btn" data-final="stage" data-val="${v}">${v}</button>`).join("")}</div>
            <div class="staging-final-row"><span class="anam-yn-label">Obseg</span>
              ${EXTENTS.map((v) => `<button type="button" class="fdi-option-btn" data-final="extent" data-val="${v}">${EXTENT_LABELS[v]}</button>`).join("")}</div>
            <div class="staging-final-row"><span class="anam-yn-label">Stopnja</span>
              ${GRADES.map((v) => `<button type="button" class="fdi-option-btn" data-final="grade" data-val="${v}">${v}</button>`).join("")}</div>
            <button type="button" class="btn btn-sm" id="staging-accept">Prevzemi predlog</button>
            <div id="staging-final-note" class="perio-wound-note"></div>
          </div>
        </div>
        <div id="cpitn-section" data-comp="cpitn">
          <h2 style="margin-top:24px;">CPITN</h2>
          <p class="icdas-help-text">
            Koda sekstanta je najvišja ugotovitev: 4 = žep &#8805; 5,5 mm, 3 = žep 4–5,4 mm, 2 = obloge, 1 = krvavitev ob sondiranju, 0 = nič.
            Za pravi CPITN označite zobni kamen ali drug zadrževalni dejavnik (npr. previsni rob zalivke) v vsakem sekstantu.
            Prirejeni CPITN kot kodo 2 vzame aproksimalni plak iz VPI (kot epidemiološka študija).
          </p>
          <div id="cpitn-panel"></div>
        </div>
      </div>
    `;
    this.bindCpitnPanel();
    this.bindStaging();
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refreshStaging();
    this.refreshCpitn();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  // ── CPITN ───────────────────────────────────────────────────────

  /** Calculus buttons cycle not recorded → no → yes; one listener for the whole panel. */
  private bindCpitnPanel(): void {
    const el = this.panel?.querySelector("#cpitn-panel") as HTMLElement | null;
    el?.addEventListener("click", (e: Event) => {
      if (!this.session.hasSession()) return;
      const target = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!target) return;
      const calc = this.session.getCalculus();
      if (target.dataset.calc !== undefined) {
        const i = parseInt(target.dataset.calc, 10);
        calc[i] = calc[i] === null ? false : calc[i] === false ? true : null;
      } else if (target.id === "cpitn-calc-rest-no") {
        for (let i = 0; i < calc.length; i++) if (calc[i] === null) calc[i] = false;
      } else return;
      this.session.touch();
      this.refreshCpitn();
    });
  }

  private refreshCpitn(): void {
    const section = this.panel?.querySelector("#cpitn-section") as HTMLElement | null;
    const el = this.panel?.querySelector("#cpitn-panel") as HTMLElement | null;
    if (!section || !el || !this.session.hasSession()) return;
    const s = this.session.getSession();
    // Sextants are defined on permanent teeth
    section.hidden = sessionDentition(s) !== "permanent";
    if (section.hidden) return;
    const calc = this.session.getCalculus();
    const c = computeCpitn(s);
    const codeText = (r: CpitnResult | null | undefined, i: number) => {
      if (!c || !r) return "–";
      const v = r.sextants[i];
      return v === null ? "X" : String(v);
    };
    const cell = (i: number, label: string) => {
      const v = calc[i];
      const calcText = v === null ? "ni vneseno" : v ? "da" : "ne";
      return `
        <div class="cpitn-cell" data-sextant="${CPITN_SEXTANTS[i].id}">
          <div class="cpitn-cell-head">${CPITN_SEXTANTS[i].id} <span>${label}</span></div>
          <div class="cpitn-codes">
            <span title="Prirejeni CPITN">prir. <strong>${codeText(c?.modified, i)}</strong></span>
            <span title="CPITN z zobnim kamnom">pravi <strong>${codeText(c?.true, i)}</strong></span>
          </div>
          <button type="button" class="cpitn-calc-btn${v === true ? " yes" : v === false ? " no" : ""}" data-calc="${i}">Kamen: ${calcText}</button>
        </div>`;
    };
    const TN_TEXT: Record<string, string> = {
      "TN 0": "TN 0 — ni potrebe po zdravljenju",
      "TN 1": "TN 1 — navodila za ustno higieno",
      "TN 2": "TN 2 — navodila in odstranjevanje oblog in kamna",
      "TN 3": "TN 3 — kompleksno parodontalno zdravljenje",
    };
    const line = (label: string, r: CpitnResult | null | undefined, missing: string) =>
      `<div><strong>${label}:</strong> ${
        r && r.max !== null ? `najvišja koda ${r.max as CpitnCode} · ${TN_TEXT[r.tn as string]}` : missing
      }</div>`;
    const notes: string[] = [];
    if (c && c.reassigned) notes.push(`${c.reassigned} osamljen${c.reassigned === 1 ? "i zob pripisan" : "a zoba pripisana"} sosednjemu sekstantu (pravilo WHO).`);
    if (c && c.validSextants < 6) notes.push(`X = sekstant z manj kot 2 zoboma.`);
    el.innerHTML = `
      <div class="cpitn-grid">
        ${cell(0, "17–14")}${cell(1, "13–23")}${cell(2, "24–27")}
        ${cell(5, "47–44")}${cell(4, "43–33")}${cell(3, "34–37")}
      </div>
      <button type="button" class="btn btn-sm cpitn-rest-btn" id="cpitn-calc-rest-no"${calc.some((v) => v === null) ? "" : " disabled"}>Ostali sekstanti brez kamna</button>
      <div class="cpitn-result">
        ${line("CPITN (zobni kamen)", c?.true, c ? "vnesite zobni kamen za vse sekstante z zobmi" : "brez sondiranja")}
        ${line("Prirejeni CPITN (koda 2 iz aproksimalnega plaka)", c?.modified, "brez sondiranja")}
        ${notes.length ? `<div class="perio-wound-note">${notes.join(" ")}</div>` : ""}
      </div>`;
  }

  // ── Staging ─────────────────────────────────────────────────────

  private bindStaging(): void {
    const sec = this.panel?.querySelector("#staging-section") as HTMLElement | null;
    if (!sec) return;
    sec.addEventListener("click", (e: Event) => {
      if (!this.session.hasSession()) return;
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b) return;
      const st = this.session.getStaging();
      if (b.dataset.ridge) {
        const r = b.dataset.ridge as RidgeDefect;
        st.ridgeDefect = st.ridgeDefect === r ? null : r;
      } else if (b.dataset.sflag) {
        const f = b.dataset.sflag as StagingFlag;
        const v = b.dataset.val === "1";
        st[f] = st[f] === v ? null : v;
      } else if (b.dataset.final) {
        const v = b.dataset.val as string;
        if (b.dataset.final === "stage") st.stage = st.stage === v ? null : (v as PerioStage);
        else if (b.dataset.final === "extent") st.extent = st.extent === v ? null : (v as PerioExtent);
        else st.grade = st.grade === v ? null : (v as PerioGrade);
      } else if (b.id === "staging-accept") {
        const g = suggestStaging(this.session.getSession());
        st.stage = g.stage;
        st.extent = g.extent;
        st.grade = g.grade;
      } else return;
      this.session.touch();
      this.refreshStaging();
    });
  }

  /** Bone loss used, suggestion and button states. */
  private refreshStaging(): void {
    const sec = this.panel?.querySelector("#staging-section") as HTMLElement | null;
    if (!sec || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const st = this.session.getStaging();
    const used = boneLossForStaging(s);
    const tooth = used.tooth !== null ? `zob ${used.tooth}` : "zob ni vpisan";
    (sec.querySelector("#staging-bone-used") as HTMLElement).innerHTML =
      used.from === "teeth" ? `<strong>RTG izguba kosti za stadij:</strong> ${used.pct} % (${tooth}, najslabši zob iz vnosa po zobeh zgoraj).`
      : used.from === "manual" ? `<strong>Prejšnji vnos RTG izgube kosti:</strong> ${used.pct} % (${tooth}). Velja, dokler ne vpišete izgube kosti po zobeh zgoraj.`
      : "RTG izguba kosti ni vpisana; vpišete jo po zobeh zgoraj.";
    const vertical = boneVerticalTeeth(s);
    const suggestV = st.verticalDefect === null && vertical.length > 0;
    sec.querySelector<HTMLButtonElement>('[data-sflag="verticalDefect"][data-val="1"]')?.classList.toggle("suggested", suggestV);
    const vHint = sec.querySelector("#staging-vertical-hint") as HTMLElement;
    vHint.hidden = !suggestV;
    vHint.textContent = suggestV ? `Na RTG vertikalna izguba kosti (${vertical.join(", ")}): ali je 3 mm ali več?` : "";
    sec.querySelectorAll<HTMLButtonElement>("[data-ridge]").forEach((b) => b.classList.toggle("selected", st.ridgeDefect === b.dataset.ridge));
    sec.querySelectorAll<HTMLButtonElement>("[data-sflag]").forEach((b) => {
      const v = st[b.dataset.sflag as StagingFlag];
      b.classList.toggle("selected", v !== null && v === (b.dataset.val === "1"));
    });
    const g = suggestStaging(s);
    sec.querySelectorAll<HTMLButtonElement>("[data-final]").forEach((b) => {
      const key = b.dataset.final as "stage" | "extent" | "grade";
      b.classList.toggle("selected", st[key] === b.dataset.val);
      b.classList.toggle("suggested", g[key] === b.dataset.val);
    });
    const li = (xs: string[]) => xs.map((x) => `<li>${x}</li>`).join("");
    const x = g.inputs;
    const text = stagingText(g.stage, g.extent, g.grade);
    (sec.querySelector("#staging-suggestion") as HTMLElement).innerHTML = `
      <div class="staging-suggested"><strong>Predlog:</strong> ${text || "ni predloga"}</div>
      <div class="staging-why"><strong>Stadij</strong><ul>${li(g.stageReasons)}</ul></div>
      ${g.stage ? `<div class="staging-why"><strong>Obseg</strong><ul>${li(g.extentReasons)}</ul></div>
      <div class="staging-why"><strong>Stopnja</strong><ul>${li(g.gradeReasons)}</ul></div>` : ""}
      ${g.notes.length ? `<div class="staging-why staging-notes"><strong>Preverite</strong><ul>${li(g.notes)}</ul></div>` : ""}
      <div class="perio-wound-note">Iz kartona: ${x.naturalTeeth} naravnih stalnih zob, ${x.opposingPairs} nasprotnih parov${
        sessionDentition(s) !== "permanent" ? " · razvrstitev velja za stalno zobovje, upoštevani so le stalni zobje" : ""}.</div>`;
    const accept = sec.querySelector("#staging-accept") as HTMLButtonElement;
    accept.disabled = !g.stage || (st.stage === g.stage && st.extent === g.extent && st.grade === g.grade);
    const finalText = stagingText(st.stage, st.extent, st.grade);
    const differs = !!finalText && (st.stage !== g.stage || st.extent !== g.extent || st.grade !== g.grade);
    (sec.querySelector("#staging-final-note") as HTMLElement).textContent = !finalText
      ? "Končna ocena še ni izbrana."
      : `Končna ocena: ${finalText}${differs ? " (razlikuje se od predloga)" : ""}.`;
  }
}
