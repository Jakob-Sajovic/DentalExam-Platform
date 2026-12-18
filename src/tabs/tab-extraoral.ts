import { TabController } from "./tab-manager";
import { SessionState } from "../model/session";
import {
  BREATHING_LABELS,
  CHEWING_LABELS,
  FACE_PROFILE_LABELS,
  FACE_SHAPE_LABELS,
  FORCED_BITE_LABELS,
  MUSCLE_TONE_LABELS,
  NODE_LABELS,
  OPENING_PATH_LABELS,
  ORAL_HABIT_LABELS,
  SIDES,
  SOUND_GROUP_LABELS,
  SWALLOWING_LABELS,
  THYROID_LABELS,
  TMJ_SIGNS,
  TMJ_SIGN_LABELS,
  bpRaised,
  normalizeExtraoral,
} from "../model/extraoral";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";

/**
 * Ekstraoralni pregled beside the jaw movements (plan P4). The tab is a stack
 * (CompositeTabController): this controller's "top" part (vital signs, face,
 * neck and glands, temporomandibular joint), the jaw movements and trismus of
 * FindingsTabController, then this controller's "bottom" part (orofacial
 * functions). Fields are bound by attribute to a path in ExtraoralData
 * (bound-form.ts, prefix "eo").
 */
export type ExtraoralPart = "top" | "bottom";

const { yn, textIn, numGroup, textGroup, chipRow, tog, show } = boundHtml("eo");

/** A row with a right and a left tick (the patient's sides). */
const sideRow = (path: string, text: string) =>
  `<div class="anam-yn-row"><span class="anam-yn-label">${text}</span>${tog(`${path}.right`, "D")}${tog(`${path}.left`, "L")}</div>`;

const SIDE_CHOICE = { right: "V desno", left: "V levo" };

const TOP = `
  <div class="tab-content-inner">
    <h2>Ekstraoralni pregled</h2>

    <section data-comp="vitalSigns">
    <h3 class="anam-heading find-first-heading">Vitalni znaki</h3>
    <div class="demo-grid">
      ${numGroup("systolic", "Krvni tlak, sistolični (mmHg)", 'min="50" max="300" step="1"')}
      ${numGroup("diastolic", "Krvni tlak, diastolični (mmHg)", 'min="20" max="200" step="1"')}
      ${numGroup("pulse", "Pulz (na minuto)", 'min="20" max="250" step="1"')}
      ${numGroup("temperatureC", "Telesna temperatura (°C)", 'min="30" max="45" step="0.1"')}
    </div>
    <div id="eo-bp" class="anam-warn"></div>
    </section>

    <section data-comp="face">
    <h3 class="anam-heading">Obraz</h3>
    ${chipRow("tog", "faceShape", "Oblika obraza", FACE_SHAPE_LABELS)}
    ${yn("asymmetry.had", "Asimetrija obraza")}
    ${show("asymmetry", textIn("asymmetry.text", "Opis (stran, predel)", "Asimetrija obraza: opis"))}
    ${chipRow("pick", "profile", "Obrazni profil", FACE_PROFILE_LABELS)}
    ${textGroup("otherFindings", "Druge ugotovitve", 2, "", "(koža, oči, nos, lasje, nohti)")}
    </section>

    <section data-comp="nodesGlands">
    <h3 class="anam-heading">Vrat in žleze</h3>
    ${chipRow("pick", "lymphNodes", "Bezgavke", NODE_LABELS)}
    ${show("lymphNodes", textIn("lymphNodesText", "Skupina, stran, občutljivost", "Povečane bezgavke: opis"))}
    ${chipRow("pick", "thyroid", "Ščitnica", THYROID_LABELS)}
    ${chipRow("pick", "salivaryGlands", "Velike žleze slinavke", NODE_LABELS)}
    ${show("salivaryGlands", textIn("salivaryGlandsText", "Katera žleza, stran", "Povečane žleze slinavke: opis"))}
    ${yn("swelling.had", "Ekstraoralna oteklina")}
    ${show("swelling", textIn("swelling.text", "Mesto, velikost", "Ekstraoralna oteklina: opis"))}
    ${yn("fistula.had", "Ekstraoralna fistula")}
    ${show("fistula", textIn("fistula.text", "Mesto", "Ekstraoralna fistula: mesto"))}
    </section>

    <section data-comp="tmjJoint">
    <h3 class="anam-heading">Čeljustni sklep</h3>
    <div class="anam-chips">${tog("tmjNormal", "Sklep brez posebnosti")}</div>
    <p class="form-hint">D = desno, L = levo (preiskovančeva stran).</p>
    ${TMJ_SIGNS.map((s) => sideRow(`tmj.${s}`, TMJ_SIGN_LABELS[s])).join("")}
    <div class="form-group" style="margin-top:8px;"><label class="form-label">Opombe o sklepu
      ${textIn("tmjText", "", "Opombe o čeljustnem sklepu")}</label></div>
    ${chipRow("pick", "openingPath", "Pot odpiranja ust", OPENING_PATH_LABELS)}
    ${show("openingSide", chipRow("pick", "openingPathSide", "Odklon", SIDE_CHOICE), "")}
    </section>

    <section data-comp="chewMuscles">
    <h3 class="anam-heading">Žvečne mišice</h3>
    ${chipRow("pick", "muscleTone", "Tonus žvečnih mišic", MUSCLE_TONE_LABELS)}
    <p class="form-hint">D = desno, L = levo (preiskovančeva stran).</p>
    ${sideRow("musclesTender", "Mišice boleče na otip")}
    <div class="form-group" style="margin-top:8px;"><label class="form-label">Opombe o mišicah
      ${textIn("musclesText", "", "Opombe o žvečnih mišicah")}</label></div>
    </section>
  </div>
`;

const BOTTOM = `
  <div class="tab-content-inner">
    <section data-comp="orofacial">
    <h3 class="anam-heading">Orofacialne funkcije</h3>
    ${yn("lipClosure", "Stik ustnic v mirovanju")}
    ${chipRow("pick", "breathing", "Dihanje", BREATHING_LABELS)}
    ${yn("openMouthPosture", "Drža odprtih ust")}
    ${chipRow("pick", "swallowing", "Požiranje", SWALLOWING_LABELS)}
    ${chipRow("pick", "chewing", "Žvečenje", CHEWING_LABELS)}
    ${yn("speechDisorder", "Motena izreka")}
    ${show("speech", chipRow("tog", "speechSounds", "Moteni glasovi", SOUND_GROUP_LABELS))}
    ${chipRow("tog", "oralHabits", "Razvade", ORAL_HABIT_LABELS)}
    <div class="form-group"><label class="form-label">Druge razvade
      ${textIn("oralHabitsOther", "", "Druge razvade")}</label></div>
    ${chipRow("pick", "forcedBite", "Vsiljen griz", FORCED_BITE_LABELS)}
    </section>

    <p class="tab-help-footer">
      Krvni tlak 140/90 mmHg ali več (ena od vrednosti) se označi kot povišan; meritev ponovite po nekaj minutah mirovanja.
      Pri vprašanjih da / ne in pri izbirah ponoven dotik izbranega odgovora odgovor izbriše. »Sklep brez posebnosti« pomeni,
      da je bil sklep pregledan in je brez znakov; znak (D ali L) to oznako izbriše. Deviacija je odklon spodnje čeljusti, ki se
      ob polnem odpiranju vrne v sredino, defleksija pa odklon brez vrnitve. Orofacialne funkcije, asimetrija in profil sledijo
      obrazcu prvega ortodontskega pregleda (OB 4924). Največje odpiranje ust vpišite pri gibih čeljusti.
    </p>
  </div>
`;

export class ExtraoralTabController implements TabController {
  private panel: HTMLElement | null = null;

  constructor(private session: SessionState, private part: ExtraoralPart) {}

  init(panel: HTMLElement): void {
    this.panel = panel;
    panel.innerHTML = this.part === "top" ? TOP : BOTTOM;
    wireBoundForm(panel, {
      prefix: "eo",
      ready: () => this.session.hasSession(),
      record: () => this.session.getExtraoral(),
      changed: () => this.apply(),
      afterClick: (kind, path, value) => {
        // "No findings" and a sign exclude each other; the later tap wins
        if (kind !== "tog" || value !== true) return;
        const d = this.session.getExtraoral();
        if (path === "tmjNormal") for (const s of TMJ_SIGNS) for (const x of SIDES) d.tmj[s][x] = false;
        else if (path.startsWith("tmj.")) d.tmjNormal = false;
      },
    });
  }

  /** Keep only what the answers ask, mark the session changed, redraw. */
  private apply(): void {
    const d = this.session.getExtraoral();
    Object.assign(d, normalizeExtraoral(d));
    this.session.touch();
    this.refresh();
  }

  private refresh(): void {
    const panel = this.panel;
    if (!panel || !this.session.hasSession()) return;
    const d = this.session.getExtraoral();
    paintBoundForm(panel, "eo", d, {
      asymmetry: d.asymmetry.had === true,
      lymphNodes: d.lymphNodes === "enlarged",
      salivaryGlands: d.salivaryGlands === "enlarged",
      swelling: d.swelling.had === true,
      fistula: d.fistula.had === true,
      openingSide: d.openingPath === "deviation" || d.openingPath === "deflection",
      speech: d.speechDisorder === true,
    });
    const bp = panel.querySelector<HTMLElement>("#eo-bp");
    if (bp) bp.textContent = bpRaised(d) ? `⚠ Krvni tlak ${d.systolic}/${d.diastolic} mmHg je povišan (≥ 140/90). Meritev ponovite po nekaj minutah mirovanja.` : "";
  }

  onActivate(): void {
    this.refresh();
  }

  onDeactivate(): void {
    // Saved as entered
  }
}
