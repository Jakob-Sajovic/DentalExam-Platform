import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import { FdiToothNumber } from "../model/types";
import { Dentition, sessionDentition } from "../model/dentition";
import { SPECIAL_CASE_LABELS } from "../model/constants";
import { toothGridHtml } from "./tooth-grid";
import {
  DMFT_D_THRESHOLD, KEP_ACTIVITY_LABELS, KEP_CLASS_LABELS, KEP_CLASS_SHORT, KEP_MISSING, KEP_MISSING_LABELS,
  KepActivity, KepEntry, KepMissing, KepTotals,
  applyKepMissingCode, canEnterKep, canSetKepMissing, fillRemainingSound, kepActivityTeeth, kepChartOrder,
  kepMissingKind, kepTooth, kepTotals, setKepActivity, setKepEntry,
} from "../model/dmft";

const ENTRY_LABELS: Record<KepEntry, string> = { sound: "Zdrav (Z)", decayed: "Kariozen (K)", filled: "Zalit (P)" };
const ENTRY_ORDER: KepEntry[] = ["sound", "decayed", "filled"];
const ACT_SIGN: Record<KepActivity, string> = { active: "+", inactive: "−" };

/**
 * KEP / DMFT chart and simplified caries (plan P6), a part of the ICDAS tab.
 * The ICDAS controller hosts it (between the ICDAS chart and root caries) so
 * that it follows every ICDAS change at once; `onPresence` tells the host
 * which tooth's presence this chart changed, `onChange` that any value on
 * this chart changed (the caries-risk suggestion reads it). Write-through.
 */
export class DmftChartPart implements TabController {
  private panel: HTMLElement | null = null;
  private selected: FdiToothNumber | null = null;
  private builtFor: Dentition | null = null;

  constructor(
    private session: SessionState,
    private onPresence: (t: FdiToothNumber) => void = () => undefined,
    private onChange: () => void = () => undefined
  ) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = `
      <h3 class="anam-heading">KEP (DMFT) in poenostavljen karies</h3>
      <p class="icdas-help-text" id="kep-help"></p>
      <div id="kep-chart" class="kep-chart"></div>
      <div id="kep-detail"></div>
      <div class="kep-actions"><button type="button" class="btn btn-secondary" id="kep-fill-sound">Ostali zobje zdravi</button></div>
      <div id="kep-summary" class="perio-summary-box"></div>`;

    panel.querySelector("#kep-chart")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-tooth]") as HTMLElement | null;
      if (!b || !this.session.hasSession()) return;
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      this.selected = this.selected === t ? null : t;
      this.refresh();
    });
    panel.querySelector("#kep-detail")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
      if (!b || b.disabled || this.selected === null || !this.session.hasSession()) return;
      const t = this.selected;
      const s = this.session.getSession();
      let advance = false;
      if (b.dataset.kep) {
        const v = b.dataset.kep as KepEntry;
        const cur = s.caries?.teeth?.[t] ?? null;
        setKepEntry(s, t, cur === v ? null : v);
        // K stays on the tooth so its activity can be given; Z and P move on
        advance = cur !== v && v !== "decayed";
      } else if (b.dataset.kmiss) {
        const kind = b.dataset.kmiss as KepMissing;
        if (kepMissingKind(s, t) === kind) {
          this.session.setToothPresence(t, true);
        } else {
          this.session.setToothPresence(t, false);
          applyKepMissingCode(s, t, kind);
          advance = true;
        }
        this.onPresence(t);
      } else if (b.dataset.kact) {
        const a = b.dataset.kact as KepActivity;
        const cur = kepTooth(s, t).activity;
        setKepActivity(s, t, cur === a ? null : a);
        advance = cur !== a;
      } else return;
      this.session.touch();
      if (advance) this.advance();
      this.refresh();
      this.onChange();
    });
    panel.querySelector("#kep-fill-sound")!.addEventListener("click", () => {
      if (!this.session.hasSession()) return;
      if (fillRemainingSound(this.session.getSession())) this.session.touch();
      this.refresh();
      this.onChange();
    });
  }

  onActivate(): void {
    if (!this.session.hasSession()) return;
    this.refresh();
  }

  onDeactivate(): void {
    // Write-through — no-op
  }

  /** Select the next tooth in chart order, or none after the last. */
  private advance(): void {
    if (this.selected === null) return;
    const order = kepChartOrder(this.session.getSession());
    const i = order.indexOf(this.selected);
    this.selected = i >= 0 && i < order.length - 1 ? order[i + 1] : null;
  }

  refresh(): void {
    if (!this.panel || !this.session.hasSession()) return;
    const s = this.session.getSession();
    const d = sessionDentition(s);
    const chart = this.panel.querySelector("#kep-chart") as HTMLElement;
    if (d !== this.builtFor) {
      this.builtFor = d;
      this.selected = null;
      chart.classList.add("q-host");
      chart.innerHTML = toothGridHtml(d, "Dojenček brez zob — ni zob za KEP.");
    }
    const simple = s.caries?.mode === "simple";
    (this.panel.querySelector("#kep-help") as HTMLElement).textContent = simple
      ? `Tapnite zob in izberite Z zdrav, K kariozen ali P zalit; manjkajoč zob označite spodaj (E = manjka zaradi kariesa). Pri kariesu lahko označite aktivnost (+ / −). Zobje s kodami ICDAS dobijo vrednost iz njih (zaklenjeno).`
      : `Izračunano iz kod ICDAS (K = koda kariesa ${DMFT_D_THRESHOLD} ali več na kateri koli ploskvi; P = zalivka ali prevleka, kode 3–8). Kjer ICDAS ni vnesen, lahko zob vnesete tu (Z / K / P). Oznaka s piko = iz ICDAS.`;

    chart.querySelectorAll<HTMLButtonElement>("[data-tooth]").forEach((b) => {
      const t = parseInt(b.dataset.tooth as string, 10) as FdiToothNumber;
      const k = kepTooth(s, t);
      const marks = k.cls === null ? "" : k.cls === "X" ? (k.code ?? "–") : KEP_CLASS_SHORT[k.cls] + (k.activity ? ACT_SIGN[k.activity] : "");
      (b.querySelector(".find-marks") as HTMLElement).textContent = marks;
      for (const c of ["D", "M", "F", "S", "X"]) b.classList.toggle(`kep-${c}`, k.cls === c);
      b.classList.toggle("kep-icdas", k.from === "icdas");
      b.classList.toggle("find-missing", k.cls === "M" || k.cls === "X" || k.from === "presence");
      b.classList.toggle("selected", this.selected === t);
      b.title = k.cls === null ? "ni vneseno" : `${KEP_CLASS_LABELS[k.cls]}${k.code ? ` — ICDAS ${k.code}` : k.from === "icdas" ? " — iz ICDAS" : ""}`;
    });

    this.refreshDetail();
    this.refreshSummary();
  }

  private refreshDetail(): void {
    const det = this.panel!.querySelector("#kep-detail") as HTMLElement;
    if (this.selected === null) {
      det.innerHTML = "";
      return;
    }
    const s = this.session.getSession();
    const t = this.selected;
    const k = kepTooth(s, t);
    const entry = s.caries?.teeth?.[t] ?? null;
    const canEnter = canEnterKep(s, t);
    const canMiss = canSetKepMissing(s, t);
    const miss = kepMissingKind(s, t);
    let note = "";
    if (k.from === "icdas" && k.code) note = `ICDAS koda ${k.code} (${SPECIAL_CASE_LABELS[k.code]})${canMiss ? "" : " — spremenite jo na zavihku ICDAS v polnem načinu"}.`;
    else if (k.from === "icdas") note = `Iz kod ICDAS: ${KEP_CLASS_LABELS[k.cls!]}. Spremenite jih v polnem načinu.`;
    else if (k.from === "presence") note = "Zob je označen kot manjkajoč na drugem zavihku.";
    const btn = (attr: string, val: string, label: string, on: boolean, enabled: boolean) =>
      `<button type="button" class="fdi-option-btn${on ? " selected" : ""}" data-${attr}="${val}" aria-pressed="${on}"${enabled ? "" : " disabled"}>${label}</button>`;
    det.innerHTML = `
      <div class="find-detail-panel kep-detail-panel">
        <div class="find-detail-head">Zob ${t}</div>
        ${note ? `<p class="form-hint kep-note">${note}</p>` : ""}
        <div class="find-flag-row">${ENTRY_ORDER.map((v) => btn("kep", v, ENTRY_LABELS[v], k.from === "simple" && entry === v, canEnter)).join("")}</div>
        <div class="find-flag-row kep-miss-row">${KEP_MISSING.map((m) => btn("kmiss", m, KEP_MISSING_LABELS[m], miss === m, canMiss)).join("")}</div>
        ${k.cls === "D" ? `<div class="staging-final-row kep-act-row"><span class="anam-yn-label">Aktivnost kariesa</span>
          ${(["active", "inactive"] as KepActivity[]).map((a) => btn("kact", a, `${ACT_SIGN[a]} ${KEP_ACTIVITY_LABELS[a]}`, k.activity === a, true)).join("")}</div>` : ""}
      </div>`;
  }

  private refreshSummary(): void {
    const s = this.session.getSession();
    const box = this.panel!.querySelector("#kep-summary") as HTMLElement;
    const line = (name: string, x: KepTotals | null, letters: [string, string, string]) =>
      x ? `<div><strong>${name} ${x.dmft}</strong> (${letters[0]} ${x.d} · ${letters[1]} ${x.m} · ${letters[2]} ${x.f}) · ocenjenih zob ${x.assessed}</div>` : "";
    const perm = kepTotals(s, false), prim = kepTotals(s, true);
    const act = kepActivityTeeth(s);
    const empty = kepChartOrder(s).filter((t) => kepTooth(s, t).cls === null).length;
    const lines = [
      line("KEP", perm, ["K", "E", "P"]),
      line("kep (mlečni zobje)", prim, ["k", "e", "p"]),
      act.active.length ? `<div>Aktivni karies: ${act.active.join(", ")}</div>` : "",
      act.inactive.length ? `<div>Neaktivni karies: ${act.inactive.join(", ")}</div>` : "",
      (perm || prim) && empty ? `<div class="form-hint">Brez vrednosti: ${empty} zob.</div>` : "",
    ].filter(Boolean);
    box.innerHTML = lines.length ? lines.join("") : `<div class="form-hint">Ni še vrednosti za KEP.</div>`;
  }
}
