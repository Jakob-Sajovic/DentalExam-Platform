import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { FdiToothNumber } from "../model/types";
import { Dentition, chartJaws, sessionDentition } from "../model/dentition";
import { toothGridHtml } from "./tooth-grid";
import {
  APICAL_DX, APICAL_DX_LABELS, ApicalDx, EndoTooth, PAI_LABELS, PAI_SCORES, PULP_DX, PULP_DX_LABELS, PulpDx,
  cleanEpt, endoAllowed, endoConflict, endoDxText, getEndoTooth, lesionStatus, setEndoValue, summarizeEndo, testsVital, vitalAnswer, vitality,
} from "../model/endo";
import { KepTotals, kepTotals } from "../model/dmft";

type BoolKey = "vital" | "cold" | "percussion" | "palpation" | "lesion";
type TickKey = "rootFilled" | "devDefect";

/**
 * Endodontija (plan P7): one tooth chart for vitality, the tests, the root
 * filling, the periapical lesion, PAI and the diagnosis; under it the KEP
 * totals from the ICDAS tab. Its own record (`session.endo`). Write-through.
 */
export class EndoTabController implements TabController {
  private panel: HTMLElement | null = null;
  private selected: FdiToothNumber | null = null;
  private builtFor: Dentition | null = null;

  constructor(private session: SessionState) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <div class="tab-content-inner">
        <h2>Endodontija</h2>
        <section data-comp="vitality">
        <h3 class="anam-heading find-first-heading">Endodontski izvid po zobeh</h3>
        <p class="icdas-help-text">Tapnite zob in vpišite teste, rentgenski izvid in diagnozo. Vitalnost določite sami;
          dokler je ne, jo predlagajo testi (odziv na katerikoli test = vitalen, le brez odziva = avitalen).</p>
        <p class="form-hint endo-legend">V vitalen · A avitalen (male črke v, a: iz testov) · Kp koreninsko polnjen · L periapikalna lezija · P1–P5 PAI · D diagnoza</p>
        <div id="endo-chart" class="endo-chart"></div>
        <div id="endo-detail"></div>
        <div id="endo-summary" class="perio-summary-box"></div>
        </section>

        <section data-comp="endoKep">
        <h3 class="anam-heading">KEP</h3>
        <p class="form-hint">Iz zavihka ICDAS (koda ICDAS ali poenostavljen vnos); tu se ne ureja.</p>
        <div id="endo-kep" class="perio-summary-box"></div>
        </section>
      </div>`;

    panel.querySelector("#endo-chart")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-tooth]") as HTMLButtonElement | null;
      if (!b || b.disabled || !this.session.hasSession()) return;
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      this.selected = this.selected === t ? null : t;
      this.refresh();
    });
    const det = panel.querySelector("#endo-detail") as HTMLElement;
    det.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || b.disabled || this.selected === null || !this.session.hasSession()) return;
      const s = this.session.getSession();
      const t = this.selected;
      const cur = getEndoTooth(s, t);
      const k = b.dataset.ek;
      const val = b.dataset.val as string;
      if (k === "vital" || k === "cold" || k === "percussion" || k === "palpation" || k === "lesion") {
        const v = val === "1";
        const now = k === "vital" ? vitalAnswer(s, t) : cur[k as BoolKey];
        setEndoValue(s, t, k as BoolKey, now === v ? null : v);
      } else if (k === "rootFilled" || k === "devDefect") {
        setEndoValue(s, t, k as TickKey, cur[k as TickKey] ? null : true);
      } else if (k === "eptNone") {
        setEndoValue(s, t, "ept", cur.ept === "none" ? null : "none");
      } else if (k === "pai") {
        const v = parseInt(val, 10) as EndoTooth["pai"];
        setEndoValue(s, t, "pai", cur.pai === v ? null : v);
      } else if (k === "dxPulp") {
        setEndoValue(s, t, "dxPulp", cur.dxPulp === val ? null : (val as PulpDx));
      } else if (k === "dxApical") {
        setEndoValue(s, t, "dxApical", cur.dxApical === val ? null : (val as ApicalDx));
      } else if (b.id === "endo-next") {
        this.advance();
        this.refresh();
        return;
      } else return;
      this.session.touch();
      this.refresh();
    });
    // EPT reading: typed in place; the panel is redrawn only when the field is left
    det.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.id !== "endo-ept" || this.selected === null || !this.session.hasSession()) return;
      setEndoValue(this.session.getSession(), this.selected, "ept", el.value.trim() === "" ? null : cleanEpt(el.value) ?? null);
      this.session.touch();
      this.refreshChart();
      this.refreshSummary();
    });
    det.addEventListener("change", (e) => {
      if ((e.target as HTMLElement).id === "endo-ept") this.refresh();
    });
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  /** Next tooth that can be recorded, in chart order; none after the last. */
  private advance(): void {
    if (this.selected === null) return;
    const s = this.session.getSession();
    const order = chartJaws(sessionDentition(s)).flatMap((j) => j.slots.filter((x): x is FdiToothNumber => x !== null));
    const i = order.indexOf(this.selected);
    this.selected = order.slice(i + 1).find((t) => endoAllowed(s, t)) ?? null;
  }

  private refresh(): void {
    if (!this.panel || !this.session.hasSession()) return;
    this.refreshChart();
    this.refreshDetail();
    this.refreshSummary();
    this.refreshKep();
  }

  private refreshChart(): void {
    const s = this.session.getSession();
    const d = sessionDentition(s);
    const chart = this.panel!.querySelector("#endo-chart") as HTMLElement;
    if (d !== this.builtFor) {
      this.builtFor = d;
      this.selected = null;
      chart.classList.add("q-host");
      chart.innerHTML = toothGridHtml(d, "Dojenček brez zob — ni zob za endodontski izvid.");
    }
    if (this.selected !== null && !endoAllowed(s, this.selected)) this.selected = null;

    chart.querySelectorAll<HTMLButtonElement>("[data-tooth]").forEach((b) => {
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const ok = endoAllowed(s, t);
      const x = getEndoTooth(s, t);
      const v = ok ? vitality(s, t) : { vital: null, from: null };
      const marks: string[] = [];
      if (v.vital !== null) {
        const m = v.vital ? "V" : "A";
        marks.push(v.from === "tests" ? m.toLowerCase() : m);
      }
      if (x.rootFilled) marks.push("Kp");
      if (x.pai !== undefined) marks.push(`P${x.pai}`);
      else if (lesionStatus(x).lesion) marks.push("L");
      if (endoDxText(x)) marks.push("D");
      (b.querySelector(".find-marks") as HTMLElement).textContent = marks.join(" ");
      b.classList.toggle("endo-nonvital", v.vital === false);
      b.classList.toggle("endo-vital", v.vital === true);
      b.classList.toggle("endo-lesion", ok && lesionStatus(x).lesion === true);
      b.classList.toggle("find-missing", !ok);
      b.classList.toggle("selected", this.selected === t);
      b.disabled = !ok;
      b.title = ok ? "" : "manjka";
    });
  }

  private refreshDetail(): void {
    const det = this.panel!.querySelector("#endo-detail") as HTMLElement;
    if (this.selected === null) {
      det.innerHTML = "";
      return;
    }
    const s = this.session.getSession();
    const t = this.selected;
    const x = getEndoTooth(s, t);
    const answer = vitalAnswer(s, t);
    const tv = testsVital(x);
    const les = lesionStatus(x);
    const legacy = answer === false && x.vital === undefined;
    const btn = (k: string, val: string, label: string, on: boolean, extra = "", title = "") =>
      `<button type="button" class="fdi-option-btn${on ? " selected" : ""}${extra}" data-ek="${k}" data-val="${val}" aria-pressed="${on}"${title ? ` title="${title}"` : ""}>${label}</button>`;
    const yn = (k: BoolKey, label: string, yes: string, no: string, cur: boolean | undefined, suggest: boolean | null = null) =>
      `<div class="staging-final-row endo-row"><span class="anam-yn-label">${label}</span>
        ${btn(k, "1", yes, cur === true, cur === undefined && suggest === true ? " suggested" : "")}
        ${btn(k, "0", no, cur === false, cur === undefined && suggest === false ? " suggested" : "")}</div>`;
    const conflict = endoConflict(s, t);
    const eptVal = typeof x.ept === "number" ? String(x.ept) : "";
    det.innerHTML = `
      <div class="find-detail-panel endo-detail-panel">
        <div class="find-detail-head">Zob ${t}</div>
        ${conflict ? `<div class="anam-warn">${conflict}</div>` : ""}
        ${yn("vital", "Vitalnost", "Vitalen", "Avitalen", answer, tv)}
        ${answer === undefined && tv !== null ? `<div class="form-hint endo-hint">Predlog iz testov: ${tv ? "vitalen" : "avitalen"}.</div>` : ""}
        ${legacy ? `<div class="form-hint endo-hint">Označen kot avitalen pred novim vnosom (stara oznaka A).</div>` : ""}
        ${yn("cold", "Test na hladno <span class=\"form-hint\">+ odziv, − brez</span>", "+", "−", x.cold)}
        <div class="staging-final-row endo-row endo-ept-row"><label class="anam-yn-label" for="endo-ept">EPT <span class="form-hint">odčitek ob odzivu</span></label>
          <input type="number" id="endo-ept" class="form-input endo-ept" min="0" max="99.9" step="0.1" inputmode="decimal" value="${eptVal}" />
          ${btn("eptNone", "1", "Brez odziva", x.ept === "none")}</div>
        ${yn("percussion", "Perkusija", "+", "−", x.percussion)}
        ${yn("palpation", "Apikalna palpacija", "+", "−", x.palpation)}
        <div class="find-flag-row endo-ticks">
          ${btn("rootFilled", "1", "Koreninsko polnjen", !!x.rootFilled)}
          ${btn("devDefect", "1", "Razvojna napaka zoba", !!x.devDefect)}
        </div>
        ${yn("lesion", "Periapikalna lezija", "Da", "Ne", x.lesion, les.from === "pai" ? les.lesion : null)}
        <div class="staging-final-row endo-row endo-pai-row"><span class="anam-yn-label">PAI <span class="form-hint">največji</span></span>
          ${PAI_SCORES.map((p) => btn("pai", String(p), String(p), x.pai === p, "", `${p} ${PAI_LABELS[p]}`)).join("")}</div>
        ${x.pai !== undefined ? `<div class="form-hint endo-hint">PAI ${x.pai}: ${PAI_LABELS[x.pai]}.</div>` : ""}
        <p class="form-label endo-dx-label">Diagnoza pulpe</p>
        <div class="find-flag-row endo-dx">${PULP_DX.map((k) => btn("dxPulp", k, PULP_DX_LABELS[k], x.dxPulp === k)).join("")}</div>
        <p class="form-label endo-dx-label">Periapikalna diagnoza</p>
        <div class="find-flag-row endo-dx">${APICAL_DX.map((k) => btn("dxApical", k, APICAL_DX_LABELS[k], x.dxApical === k)).join("")}</div>
        <div class="find-flag-row endo-tools"><button type="button" class="fdi-option-btn" id="endo-next">Naslednji zob →</button></div>
      </div>`;
  }

  private refreshSummary(): void {
    const s = this.session.getSession();
    const x = summarizeEndo(s);
    const list = (ts: number[]) => `${ts.length} (${ts.join(", ")})`;
    const lines = [
      x.nonVital.length ? `<div><strong>Avitalni zobje:</strong> ${list(x.nonVital)}${x.nonVitalFromTests.length ? ` <span class="form-hint">iz testov: ${x.nonVitalFromTests.join(", ")}</span>` : ""}</div>` : "",
      x.vital.length ? `<div><strong>Vitalni zobje:</strong> ${list(x.vital)}</div>` : "",
      x.percussionPos.length ? `<div>Perkusija +: ${x.percussionPos.join(", ")}</div>` : "",
      x.palpationPos.length ? `<div>Apikalna palpacija +: ${x.palpationPos.join(", ")}</div>` : "",
      x.rootFilled.length ? `<div>Koreninsko polnjeni: ${list(x.rootFilled)}</div>` : "",
      x.lesion.length ? `<div>Periapikalna lezija: ${list(x.lesion)}</div>` : "",
      x.paiTeeth ? `<div>PAI ocenjen na ${x.paiTeeth} zob${x.paiTeeth === 1 ? "u" : "eh"}; največji ${x.paiMax}${x.paiFrom3.length ? `; PAI 3 ali več: ${x.paiFrom3.join(", ")}` : ""}</div>` : "",
      ...x.withDx.map((t) => `<div>${t}: ${endoDxText(getEndoTooth(s, t))}</div>`),
    ].filter(Boolean);
    (this.panel!.querySelector("#endo-summary") as HTMLElement).innerHTML = lines.length
      ? lines.join("")
      : `<div class="form-hint">Ni še endodontskih vnosov.</div>`;
  }

  private refreshKep(): void {
    const s = this.session.getSession();
    const line = (name: string, x: KepTotals | null, l: [string, string, string]) =>
      x ? `<div><strong>${name} ${x.dmft}</strong> (${l[0]} ${x.d} · ${l[1]} ${x.m} · ${l[2]} ${x.f}) · ocenjenih zob ${x.assessed}</div>` : "";
    const perm = kepTotals(s, false), prim = kepTotals(s, true);
    const html = line("KEP", perm, ["K", "E", "P"]) + line("kep (mlečni zobje)", prim, ["k", "e", "p"]);
    (this.panel!.querySelector("#endo-kep") as HTMLElement).innerHTML = html || `<div class="form-hint">Ni še vrednosti za KEP.</div>`;
  }
}

