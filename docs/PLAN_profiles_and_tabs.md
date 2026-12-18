# Plan: new clinical content, tab regrouping, profiles with component pickers

Status of P16: **P16a (profiles without passwords) and P16b (joining examinations, added by Jakob 2026-12-16) built 2026-12-16**; **P16c (passwords, recovery code, automatic lock, study key, §4.5) built 2026-12-17**; next is P17. Differs from §4.2: profiles are kept in localStorage in both targets, so no database version bump. Differs from §4.1: a tab has no switch of its own, it is shown while any of its parts is. **Users' requests built 2026-12-18** (checklist X-15): the order of the components inside a tab (`Profile.compOrder`, arrows in the editor, drawn with CSS `order` by `applyComponentOrder` in `src/tabs/components-dom.ts`, report parts sorted by `partsInOrder`), a popup when a tab is used without an open examination or without a name / code (`src/tabs/start-guard.ts`), and the treatment-plan code SOO. The fourth request was settled by Jakob the same day (X-16): an item is a block that means something by itself, so eight components were split into 25 (92 components; `RETIRED_COMPS` maps the old ids, which are never used again).

Status: **decided 2026-12-03** (Jakob answered Q-1 to Q-9, section 7). **P1 committed** (`15dbd7d`): `src/model/components.ts` (`checkHidden`, `showFrom`), a `data-comp` wrapper per component in every panel, `REPORT_SECTIONS` as parts per component with a `show` predicate, `tabs/components-dom.ts` for P16; no visible change. **P2 built 2026-12-03**: tab regrouping as in section 2 (without Načrt zdravljenja, which comes with P14); 36 components (new: habits, softTissue, vitality, prosthetics); `CompositeTabController` stacks controllers in one tab (Vprašalniki, Stomatološka anamneza); `PerioDxTabController`; data model unchanged; checklist Y-01…Y-05; committed `1a96d5b`. **P2a built 2026-12-04**: quadrant cross + larger tooth numbers on every chart and in the report (`tabs/quadrant-cross.ts`, `markToothMidlines`); checklist Z-01…Z-04. **P3 drug picker built 2026-12-04** (ahead of the rest of P3): CBZ full export `sif22.csv` → `tools/build-drugs.py` → `src/data/drugs-data.ts` (lazy chunk `drugs.js`), `model/drugs.ts`, rows on Anamneza with dose, ATC → class ticks; record field `medicationList`, columns `anam_meds_list` (+ text, ATC, count); checklist DR-01…DR-04. Licence: Jakob 2026-12-04, use as is for research and teaching, due diligence before any commercial use. **Rest of P3 built 2026-12-08**: Anamneza gains allergies, the OB 4729 safety questions and its longer disease list (components `systemicExtra`, `allergies`, `safety`); Stomatološka anamneza gains chief complaint, pain history, previous treatment, diet, habits with "until age", family grid and development (`src/model/dental-history.ts`, `src/tabs/tab-dental-history.ts`, columns `dh_…`; components `complaint`, `pain`, `previousTreatment`, `diet`, `familyHistory`, `development`); 45 components; checklist AN-01…AN-13, T-09. **P4 built 2026-12-08**: Ekstraoralni pregled gains vital signs, face, neck and glands, TMJ with opening path and muscles, retrusion, and orofacial functions (`src/model/extraoral.ts`, `src/tabs/tab-extraoral.ts`, columns `eo_…`; components `vitalSigns`, `face`, `nodesGlands`, `tmj`, `orofacial`; shared form binding in `src/tabs/bound-form.ts`); 50 components; checklist EO-01…EO-08, T-10. **P5 built 2026-12-08** (HB kept in P5, not split): Okluzija gets its own record `session.occlusion` (`src/model/occlusion.ts`, `src/tabs/tab-occlusion.ts`, columns `oc_…`): Angle per side with half classes and the worse side, class II division, primary terminal plane, overjet / overbite in signed mm with categories, midline shifts and discrepancy, guidance, crowding / spacing by IKS / TKS, collapsed support zones, tooth exchange, arch form, the OB 4924 per-tooth grids, Huddart–Bodenham (version, cleft side, subscores), dental age, panoramic notes, summary diagnosis, triage; the old single Angle class and open / deep bite stay in their columns with a one-tap copy; components `occlusion`, `occlusionSpace`, `occlusionTeeth`, `hb`, `dentalAge`, `orthoDiagnosis` (55 components); checklist OC-01…OC-12, T-11; committed `1b74e2a`. **P6 built 2026-12-09**: KEP / DMFT chart on the ICDAS tab (`src/model/dmft.ts`, `src/tabs/tab-dmft.ts`, columns `kep_…`; values from ICDAS where it is filled, K / P / Z entries elsewhere, E / missing / not erupted through the shared presence, caries activity +/−, full / simplified mode per exam) and BEWE per surface on Ohranjenost (`src/model/bewe.ts`, `src/tabs/tab-bewe.ts`, columns `bewe_…`; sextants, cumulative score, risk level); components `dmft` (marks presence) and `bewe` (57 components); checklist KE-01…KE-07, BE-01…BE-04, T-12. The DMFT totals on Endodontija come with P7. P6 committed `00ef186`. **P7 built 2026-12-09**: Endodontija gets its own record `session.endo` (`src/model/endo.ts`, `src/tabs/tab-endo.ts`, columns `endo_…`): per tooth the vitality answer (suggested from the cold test and EPT until given; the old `nonVital` flag reads as the answer "ne"), cold test, EPT, percussion, apical palpation, root filling, periapical lesion (suggested from PAI 3+), PAI 1–5, pulpal and periapical diagnosis from the endodontic protocol list, developmental defect; the KEP totals from ICDAS; the findings controller no longer has an endo part; components `vitality` (now the whole chart) and `endoKep` (58 components); checklist EN-01…EN-10, T-13. **P8 built 2026-12-10** (not split): own record `session.perioDx` (`src/model/perio-dx.ts`, columns `pdx_…`); **suppuration** per probing site as a "Supuracija" tick beside BOP on Parodontalni status (part of the `probing` component); on Parodontalna diagnoza (`makePerioDxTab`, three stacked parts) a **bone-loss chart per tooth** (M / D, fraction buttons or %, H / V; `src/tabs/tab-perio-teeth.ts`) whose worst permanent tooth replaces the manual staging fields (`boneLossForStaging`; the old value stays, shown as "prejšnji vnos" and used only while there are no per-tooth entries; S-05 unchanged; V only suggests the "≥ 3 mm" answer), and a **prognosis chart per tooth** 1–4 with the PA criteria and factor hints, never set automatically, plus an "overhang" tick; components `boneLoss`, `prognosis` (60 components); new staging columns `staging_bone_loss_used_pct / _tooth / _source`; checklist PD-01…PD-10, T-14. **P9 built 2026-12-10**: Protetika gets its own record `session.prostho` (`src/model/prostho.ts`, `src/tabs/tab-prostho.ts`, columns `prost_…`): the **Kennedy class** per jaw computed from the shared tooth chart (Applegate: a missing third molar is not considered, a present one is; implants and pontics count as teeth; permanent dentition only) with the examiner's override kept separately (I–IV, edentulous, no gap; modifications); **existing dentures** per jaw (type, age, retention, hygiene; a non-blocking hint when the type disagrees with the chart); the **edentulous ridge** per jaw (mucosa, form, undercuts, resorption), asked for a jaw with a gap or a denture; **freeway space**; components `kennedy`, `dentures`, `ridge`, `freeway` (64 components); one Protetika report section; checklist PR-01…PR-11, T-15. **P10 built 2026-12-11** (not split): Ustna sluznica gets its own record `session.mucosa` (`src/model/mucosa.ts`, `src/tabs/tab-mucosa.ts`, columns `muc_…`): the mucosa **by site** (the seven MF-form sites plus gingiva and alveolar mucosa) Normalna / Spremenjena, with the **changes** of a changed site as entries (type from the SN surface list, colour, side, size, note; one compact cell `site:side:type:colour:size` plus a notes cell), a "rest normal" button; **site items** (labial frenula, buccal normal variants, torus palatinus, incisive papilla, soft palate resilience, gag reflex, tonsils, tongue size / surface / papillae, lingual frenulum, torus mandibularis, floor palpation) that suggest "Spremenjena"; the **gingiva** (phenotype, surface, deposits); the old soft-tissue yes / no is no longer asked and follows the grid (`find_soft_tissue` carries it; older exams show their answer as a previous entry); xerostomia unchanged below; components `softTissue` (now the grid), `oralStructures`, `gingiva` (66 components); checklist MU-01…MU-10, T-16. **P11 built 2026-12-11** (not split): own record `session.plaqueIndices` (`src/model/plaque-indices.ts`, `src/tabs/tab-plaque-indices.ts`, columns `ix_…`) under VPI and GBI on the VPI/GBI tab, as three folded sections: the **Silness–Löe PI** 0–3 per surface of the VPI chart, or one score for the whole tooth (stored on all four surfaces), tooth score = mean of its surfaces, index = mean of the teeth; **IPMP** and **ISK** + / − per interdental space (between neighbouring teeth of one jaw on the VPI chart; a missing tooth leaves a gap, an implant counts, a pontic does not), % of the spaces assessed. Unscored never counts as 0; one tap fills the rest. Nothing is derived from VPI / GBI. Tooth presence stays with the VPI ✕ row and clears the scores of a tooth that leaves the chart. Components `silnessLoe`, `ipmp`, `isk` (69 components); checklist IX-01…IX-08, T-17. **P12 built 2026-12-14**: caries risk at the bottom of the ICDAS tab, own record `session.cariesRisk` (`src/model/caries-risk.ts`, `src/tabs/tab-caries-risk.ts`, hosted by the ICDAS controller; columns `cr_…`): the examiner gives the **number of new carious lesions in the last year**, the **level** (nizko / srednje / visoko) and a note; the program only **suggests** a level (dashed button, as on the staging panel) from the new lesions, the **teeth with caries now** (K on the KEP chart unless marked inactive, plus cavitated root lesions) and the **sweet intakes between meals** from Stomatološka anamneza (frequent above 3 a day): high at 3 or more lesions or any lesion with frequent sugar, medium at one or two lesions or frequent sugar alone, low only with all three inputs known and no finding. The report prints the section only when the examiner entered something. Component `cariesRisk` (70 components); checklist CR-01…CR-09, T-18. **P13 built 2026-12-14**: Vprašalniki gains CHASQ-SI and RS-14 as two folded parts below OHIP-49 and FDI (which moved in with P2), own records `session.chasq`, `session.rs14` and `session.parents` (`src/model/chasq.ts`, `rs14.ts`, `parents.ts`; `src/tabs/tab-chasq.ts`, `tab-rs14.ts`, `parent-header.ts`, shared item drawing in `scale-items.ts`, `makeQuestionnairesTab`; columns `chasq_…`, `rs14_…`, `par1_…`, `par2_…`). **Each questionnaire has three forms** (Jakob, 2026-12-14: "There should be otions for the parents also for the RS-14 and two parents with basic data headers should be available"): the person examined (CHASQ: the adolescent) and two parents, each with their own answers; a parent's form is headed by the parent's basic data (relation, name, surname, date of birth, code), one shared record for both questionnaires. **CHASQ**: the examiner picks the condition (cleft / craniosynostosis / none); wording word for word from the three templates; item 15 is not asked without a condition nor of a parent for craniosynostosis (no template) and then counts as missing; scoring as in `CHASQ_vrednotenje.xlsx` (group 1 = items 1–6, 8, 13, 15; group 2 = items 7, 9–12, 14; raw sums; missing answers prorated per group; total = the two groups). **RS-14**: 14 statements 1–7, the total 14–98 only when all are answered, no bands (the user guide is not at hand). **Craniosynostosis is a condition on Anamneza** (Jakob, same day: "The craniosynostosis should probably be somewhere on the anamneza tab option of conditions"): a yes / no item in a new group "Prirojena stanja" of the extended disease list (`anam_craniosynostosis`); it suggests the CHASQ condition, as a cleft on the 3D record or the Huddart–Bodenham cleft side does. Each questionnaire prints in the report once it has an answer. Components `chasq`, `rs14` (72 components); checklist QU-01…QU-14, T-19; wording and scoring from the five files in `Documents/Vprašalniki in drug psihološki material/`; committed `b5de46c`. **P14 built 2026-12-15** (not split): new tab **Načrt zdravljenja** between Vprašalniki and Opombe, own record `session.treatmentPlan` (`src/model/treatment-plan.ts`, `src/tabs/tab-treatment-plan.ts`, columns `tp_…`): a tooth chart with the **seven per-tooth columns and 31 legend codes of the SKUPNI 2021 grid**, stored by unambiguous keys (PP, AP and I each mean two things on paper), a note per tooth, and **several teeth at a time** (tap or quadrant); what a place can carry depends on it (tooth or retained root: all; gap and pontic: implant and crowns; implant: crowns and surgery around it; unerupted: extraction, implant, crowns), and a tooth that changes keeps only what still fits. The program **never fills in a plan**: it lists the other tabs' findings beside the tooth and suggests only an extraction already planned on Onkologija and a marked overhang; warnings never block. The **removable column is per jaw** (ZTP / STP / ZPP / SPP) with the Kennedy class read from Protetika. General part: systemic phase, description, recall in months (Plombe protocol: 3 / 6 / 12). Components `treatmentPlan`, `planGeneral` (74 components); checklist TP-01…TP-11, T-20. Planned sessions, the 5-year prognosis text and the student sign-off fields are left for P18. **P15 built 2026-12-15**: the head list of the 3D tab goes to version 2 (28 points, 34 measurements, 40 new workbook columns): heights to menton, zy–zy, eye width per side and their difference, philtrum and vermilion heights, five more angles of the study (the gonial one per side), canthal and facial index, lower / middle face ratio. New measurement kinds `difference` and `ratio`, headings in the table and the report. Jakob: "leave the S out if unclear. Left/right should always be the patients." So the 12 distances to the study's midline point S and the six asymmetries made from them are left out, and the tab names pairs whose right and left look swapped (`swappedSides`). Still one component, `scans3d`; checklist FM-01…FM-09, T-21, X-09, X-10 (2026-12-16: all close variants stay, the user decides what to use and where the points go). Sources:
- `docs/PROTOCOL_GAPS.md`: the 6th-year teaching protocols compared with the platform.
- `docs/ORTHO_GAPS.md`: the earlier study folders (Birth to bite, Andraž, Žan) compared with the platform.
- Jakob's answers of 2026-12-03, quoted where they decide something.

Decisions still open are marked **Q-n** and collected in section 7.

---

## 1. What Jakob decided (2026-12-03)

| Area | Decision |
|---|---|
| Anamnesis | "Anamnesis should be updated": chief complaint, present illness, allergies, dental history (previous treatments), family history, habits and parafunctions, diet. **Pain history** goes here. Jakob also suggests the **endodontic diagnosis list** goes here (see Q-2). |
| Extraoral, TMJ | "Extraoral and TMJ should be added." |
| Occlusion | "Occlusion should be added, along with Huddart Bodenham". Also check the earlier orthodontic work: done in `ORTHO_GAPS.md`. Jakob will supply an orthodontic checklist later. |
| Teeth | Caries activity stays with ICDAS, plus **a simplified yes/no version**. Add **erosion per surface**. The vitality flag gets **"yes/no, or the tests if available"**. |
| Endodontics | New tab: **root-filled status, percussion, PAI, DMFT** (DMFT "communicates two-way with ICDAS"). |
| Periodontal | A periodontal tab: check how much can talk to ICDAS (two-way). Add **suppuration**, **bone loss** and **prognosis**. |
| Prosthodontics | A tab with the **Kennedy class (calculated)** and **dentures**. |
| Student profile | Agreed (last stage). |
| Profiles | Component pickers *inside* tabs, not only tab choice. For example, ICDAS without root caries. |
| Tab groups | "Go over our groupings of items in tabs and review it." Done in section 2. |

### 1a. Additions of 2026-12-04

| Area | Decision / request |
|---|---|
| First-visit forms | Jakob sent the UKCL / MF first-visit forms (folder `Fw__prvi_pregled`); compared in `docs/ORTHO_FORMS.md`. Their items go into P3 (health-questionnaire safety items, disease list, child orthodontic history), P4 (face shape, profile, orofacial functions, forced bite), P5 (primary terminal plane, IKS/TKS space, per-tooth sagittal / transverse / vertical grids, arch form, triage) and P10 (soft-tissue grid). Teaching consent flag → P18. **Answer bands: "Keep our bands."** |
| Tooth grids (clinical team) | "When looking at any tooth grid – make a cross between the tooth representations that clearly delineate the quadrants (with quadrant markings if possible). Also, the tooth numbers should be larger in all." → slice **P2a**, before P3. |
| Drug picker (clinical team) | On Anamneza, drug **names and doses** chosen from a list, like the settlement lookup, from the Slovenian register of medicines → part of **P3**, **built 2026-12-04**. Source: Centralna baza zdravil (cbz.si), full export `sif22.csv` (all medicines, 27,815 packs; Jakob downloaded it). The EU Union Register (CC BY 4.0) was checked and rejected: only ~2,100 mostly centrally authorised products, English, no strength, and it lacks everyday Slovenian brands (Lekadol, Nalgesin, Concor, Euthyrox, Marevan …). CBZ footer says "Vse pravice pridržane"; **Jakob decided to use the list as is for research and teaching, and to clear the rights before any commercial use.** |

---

## 2. Proposed tab layout

The order follows the examination: history, then extraoral, soft tissues, teeth, periodontium, occlusion, imaging, questionnaires, close.
- **New** marks a new tab.
- **←** marks content that moves from another tab.

| # | Tab (label) | Contents | Change |
|---|---|---|---|
| 0 | Začetek | as now | – |
| 1 | Preiskovanec | demographics, examiner | – |
| 2 | Anamneza | body measures, social, smoking, diabetes, systemic diseases + oncology flag, **allergies**, medication | allergies new |
| 3 | **Stomatološka anamneza** (new) | **chief complaint, present illness, pain history** (status, intensity 0–10, quality, triggers, relief, duration), **previous dental treatment**, oral hygiene ← Anamneza, **diet / sugar**, **habits and parafunctions** (bruxism night/day ← Ohranjenost, nail biting, other), family history | splits the long Anamneza |
| 4 | **Ekstraoralni pregled** (new) | **vital signs** (BP, pulse, temperature), face (shape, symmetry), **lymph nodes**, salivary glands, extraoral swelling/fistula, **TMJ** (sounds, pain, tenderness), **opening path** (straight / deviation / deflection, side), masticatory muscles, **jaw movements** (MIO, laterotrusion R/L, protrusion, retrusion) ← Trizmus, **trismus result** ← Trizmus | the trismus measures *are* the jaw-movement measures, so they join the TMJ |
| 5 | **Ustna sluznica** (new) | lips, mucosa (structured lesion list by site), frenula, palate (torus), tongue, floor of mouth; **xerostomia + CODS + saliva flow + XI questionnaire** ← Kserostomija; soft-tissue flag ← Ohranjenost | CODS signs are mucosa and tongue signs |
| 6 | VPI/GBI | as now, plus **Silness–Löe PI 0–3** and **IPMP / ISK** (interdental plaque and sulcus bleeding, % of sites) as components; the profile picks which | new indices |
| 7 | Zalivke | as now | – |
| 8 | ICDAS | full ICDAS (as now); **simplified mode** (caries yes/no, activity +/−); root caries; **caries risk** (low / medium / high, with new lesions in the last year and the diet answer from Stomatološka anamneza as inputs) | simplified mode, caries risk new |
| 9 | Ohranjenost/anomalije | fracture, **erosion per surface (BEWE 0–3)** + abrasion, enamel defects / MIH, shape anomalies, position anomalies, crowding | erosion per surface new; vitality → Endodontija (Q-3); prosthetics → Protetika |
| 10 | **Endodontija** (new) | **vitality** (yes/no, or cold ± / EPT value; the flag follows the tests) ← Ohranjenost, **percussion**, apical palpation, **root-filled tooth**, periapical lesion, **PAI 1–5**, **DMFT/KEP** chart and totals, endodontic diagnosis per tooth (Q-2) | |
| 11 | **Parodontalni status** (renamed Globine) | probing chart: PD, recession/CAL, BOP, **suppuration**, mobility, furcation; summary, wound surface | suppuration new |
| 12 | **Parodontalna diagnoza** (new, split from Globine) | **radiographic bone loss per tooth** (M/D, fraction, H/V; it fills the staging bone loss instead of manual entry), staging and grade, CPITN, **prognosis per tooth 1–4** | bone loss and prognosis new |
| 13 | **Protetika** (new) | **Kennedy class** upper/lower + modifications (calculated from the tooth map, override allowed), **existing dentures** per jaw (type, age, retention, hygiene), edentulous ridge (mucosa, form, resorption), freeway space; inadequate prosthetics per tooth ← Ohranjenost | |
| 14 | Okluzija | **Angle class per side** (molar and canine, half classes), **overjet / overbite** mm with categories, midline mm + side, **crossbite per tooth**, guidance, open/deep bite; **Huddart–Bodenham** grid (when a cleft is recorded, or chosen in the profile); functional diagnosis; dental age | big extension |
| 15 | Onkologija | as now, shown from the Anamneza flag | – |
| 16–19 | RTG, Telerentgen, Fotografije, 3D | as now; 3D head landmark set extended with the measurements from Žan's study that are missing (zygion, gl–me, gl–sn, philtrum and lip heights, eye widths, distances to a facial midline point, nasofrontal and mentolabial angles, asymmetry values; `docs/ORTHO_GAPS.md` 2.3) | 3D face measures new |
| 20 | **Vprašalniki** (new, replaces the OHIP and FDI tabs) | sub-sections: OHIP-49, FDI, **CHASQ** (adolescent / parent; cleft or craniosynostosis wording; item 15 left out without either condition), **RS-14**; the Xerostomia Inventory stays on Ustna sluznica next to CODS | Jakob: "Questionnaires - should probably be its own tab, including OHIP etc." |
| 21 | **Načrt zdravljenja** (new) | per-tooth treatment plan grid (hygiene phase, extraction, preventive, filling, endo, perio, fixed, removable, notes; legend codes from the SKUPNI / Parodonto protocols) | Jakob added it under Q-9 |
| 22 | Opombe | as now | – |
| 23 | Shrani | as now | – |

**Why move Kserostomija/Trizmus again** (it was renamed yesterday): with TMJ and extraoral tabs added, the trismus measurements (MIO, laterotrusion, protrusion) duplicate the TMJ jaw-movement fields. Xerostomia signs (CODS) are mucosa and tongue findings. Keeping the old tab means two places for jaw opening. If Jakob prefers the current tab, the TMJ tab can read MIO from it instead. That is **Q-1**.

**Tab bar.** Flat bar, filtered and ordered by the profile (Jakob, Q-6). About 23 tabs with everything on; most profiles show 8 to 12.

---

## 3. Links between tabs (how much can be two-way)

**Tooth presence** is already two-way across VPI/GBI, ICDAS, probing and 3D (`setToothPresence`). New tabs join that list: Endodontija, Protetika and the HB grid read it and do not keep a separate copy.

**DMFT / KEP ↔ ICDAS.**
- **From ICDAS, computed:**
  - D = a caries code at or above the threshold on any surface (Q-5: ICDAS ≥ 3 or ≥ 4).
  - M = codes 97/98 with the loss cause "caries". Other causes are not M. The cause buttons already exist.
  - F = restoration codes 3/4/5/6/8 (code 7 = failed or defective: D if caries is present, else F).
- **Entered on the simplified chart (K / E / P per tooth, or caries yes/no):**
  - "E" sets the tooth missing through `setToothPresence` (two-way, as now).
  - "K" and "P" are stored as their own per-tooth field. They are **not** written into ICDAS surfaces, because that would invent surface codes the examiner never gave.
  - When ICDAS data exist for a tooth, the simplified cell shows the derived value, locked, with "iz ICDAS".
- So: two-way for presence, ICDAS → simple for caries and fillings, and the simple layer only where ICDAS is empty. That is **Q-4**.

**Simplified caries** is the same chart as DMFT, so one component serves both. It sits on ICDAS as a mode (full / simplified), and the DMFT totals also show on Endodontija.

**Periodontium ↔ ICDAS**, honestly limited:
- presence (as now);
- implants 90/91 switch probing off (as now);
- tooth-loss cause feeds staging (as now).
- New:
  - root caries is offered only where recession > 0, or with a hint when recession is 0;
  - ICDAS code 7 and a "previs" (overhang) appear as local prognostic factors next to the prognosis;
  - root-filled and PAI from Endodontija appear in the prognosis factors.
- Nothing in the periodontal chart can sensibly write back into ICDAS surface codes.

**Bone loss → staging:** the per-tooth radiographic bone loss replaces the manual "največja izguba kosti % + zob" fields. Staging takes the worst tooth. Old sessions keep their manual value.

**Kennedy** comes from the presence map:
- implants and pontics (90–93) count as teeth for the class, with a note (to check, U-list);
- third molars are ignored (Applegate rules);
- the examiner can override, and the override is kept separately.

**Vitality → Ohranjenost / report:** the old `nonVital` flag becomes derived ("avitalen" when a test is negative, or when the yes/no is "ne"). Old sessions keep their flag.

---

## 4. Profiles with component pickers

### 4.1 Model
- **Component registry** (`src/model/components.ts`), one entry per piece a user could hide:
  - `{ id: "icdas.rootCaries", tab: "icdas", label: "Koreninski karies", required?: true, feeds?: [...] }`.
  - The inventory found about 60 such pieces today. Each new tab registers its own from the start.
- **Panels** wrap each component in `data-comp="<id>"`. One function, `applyProfile(panel, profile)`, sets `hidden`. No tab code changes beyond the wrappers.
- **Report:** `REPORT_SECTIONS` becomes per component (`{ comp, build }`). The same map that orders the report also decides what is printed. **By default the report leaves out components the profile hides**; an option on Shrani, "natisni tudi skrite komponente", prints them as well when they hold data (Jakob, Q-8).
- **Profile:** `{ id, name, preset?: true, tabs: TabId[] (order = shown order), hidden: CompId[], options: { icdasMode: "full" | "simple", plaqueIndex: "vpi" | …, hbVersion: … } }`.
- **Dependency rules** in the registry, checked by the picker. These warn or block; they never silently break:
  - at least one tooth-presence source stays visible;
  - hiding BOP warns "FDI Q7 and CPITN code 1 will not fill in by themselves";
  - hiding the Anamneza systemic-disease block warns that the Onkologija tab can then only be opened from the profile;
  - Začetek, Preiskovanec and Shrani cannot be hidden.

### 4.2 Storage
- **On the device:**
  - PWA: an IndexedDB `profiles` store, which needs a DB version bump.
  - Excel add-in: there is no per-user store, so use `localStorage` in the add-in frame, with a fallback to the built-in default profile.
- **Export and import** a profile as a small `.json` file, so a team can share one.
- **Each session records the profile it was taken with:** profile id, name and hidden components, as columns `profile`, `profile_hidden` and the JSON backup.
  - This matters for the data: an empty field must read as "not assessed in this profile", not "absent".
  - The compiler and the dashboard get that distinction for free.

### 4.3 Presets (read-only; "Podvoji" makes an editable copy)
- **COMFORTage raziskava**: everything (today's set). This is the default.
- **Splošni pregled**: anamnesis ×2, extraoral, mucosa, VPI/GBI, ICDAS simplified, Ohranjenost, perio status, notes.
- **Parodontologija**: anamnesis ×2, VPI/GBI (+ IPMP/ISK later), perio status + diagnosis, RTG, FDI.
- **Restorativa / Endodontija**: dental anamnesis with pain, Zalivke, ICDAS full, Ohranjenost, Endodontija, RTG.
- **Protetika**: anamnesis, extraoral/TMJ, Protetika, Okluzija, perio status, OHIP.
- **Ortodontija**: extraoral/TMJ, Okluzija (+ HB), Telerentgen, Fotografije, 3D.
- **Onkologija (glava in vrat)**: anamnesis with the flag on, Onkologija, mucosa/xerostomia, extraoral/TMJ, ICDAS, RTG.
- Each preset is a short list and easy to change after Jakob or colleagues review it (U-list).

### 4.5 Who the profile belongs to, and password protection (Jakob, 2026-12-03; to think through before P16)

Jakob: "the profiles you create should have the option for a name/surname/position etc. field. Maybe a password protection option. The password should then apply (if checked) to every file generated by the profile … this probably has to be thought through a bit more."

**Identity fields** (optional): first name, surname, position (e.g. zobozdravnik, specializant, študent 6. letnik), institution / department.
- They prefill "Izvajalec pregleda" on Preiskovanec and the report signature line, so they are not typed for every patient.
- They are stored with the profile on the device, never in the profile's exported `.json` unless the user ticks it.

**What a profile password could protect, and how strong each can be:**

| File | Possible | Strength |
|---|---|---|
| `.dentx` bundle | yes, exists today | strong: AES-256-GCM, key from PBKDF2-SHA-256, 600,000 iterations (`pwa/bundle.ts`) |
| Sessions autosaved on the device (IndexedDB) | yes: encrypt each saved row with the profile key; the profile is unlocked once when the app opens | strong (same scheme) |
| PDF report | yes, through jsPDF's PDF encryption | **weak**: standard PDF password (RC4), opens in any PDF reader with the password, but easy to crack. Useful against casual viewing only. |
| Excel workbook (add-in, and the PWA's `.xlsx`) | **no**: Office.js cannot set a file-open password; sheet protection is not encryption | – |

**Problems to settle first:**
1. **A forgotten password loses the files.** Proposal: envelope encryption.
   - Each file gets its own random key.
   - That key is stored inside the file twice, once locked by the profile password and once by a **recovery code** (24 characters, shown and printed once when the password is set).
   - A forgotten password is then recoverable with the code. Without either, the file is gone, and the app must say so plainly when the password is set.
2. **Changing the password.** With envelope encryption, a new password applies to new files only. Old files still open with the old password or the recovery code. Files already handed out cannot be re-locked. The file records which password generation and hint locked it, so the app can say "zaklenjeno s prejšnjim geslom profila X (namig: …)".
3. **The research pipeline.**
   - The compiler (`DentalCompiler.bas`, `dental_compiler.py`) reads plain `.xlsx` workbooks.
   - Locked files cannot be compiled without first being opened in the app. Workbooks cannot be locked at all.
   - Options:
     - (a) the password protects the bundle, device storage and PDF, while workbooks stay plain for the study;
     - (b) a **study / team key** as a second unlock for the coordinator, so a coordinator tool can open every bundle (same envelope, one more wrapped key).
4. **Shared devices.** With several profiles on one tablet, each profile's autosaved sessions are visible only after that profile is unlocked. The patient list on Začetek shows only the unlocked profile's sessions.
5. **The password itself is never stored.** Only a salted check value is kept, to verify it at unlock. The derived key is held in memory until the app is closed or locked (auto-lock after N minutes idle).

**Jakob's answers (2026-12-03):** "good for all proposed", "Everything else password-wise seems good."
- **The profile password locks** the `.dentx` bundle and the sessions saved on the device. **Workbooks stay plain** for the study pipeline.
- **Envelope encryption with a recovery code: yes.** **A study / team key as a second unlock: yes.**
- **PDF: not under the profile password.** Jakob: "the pdf should be under explicit optional lock in the final tab, with its own settable password - if you send it electronically to a patient, then you should be able to use a different password, that is unique to them".
  - On Shrani: a "Zakleni PDF z geslom" checkbox, off by default, with its own password field (typed twice).
  - The password is set per report, can be unique to each patient, and is never stored.
  - It applies to the PDF made at that moment only.
  - The app states that a PDF password is weaker than the bundle encryption: it keeps out casual readers, not a determined attacker.
- **A password profile saves only as `.dentx`** (Jakob, 2026-12-03: "when a password is set for the profile, allow saving only in the .dentx format, which can be password locked").
  - The plain workbook / `.xlsx` save and export are switched off for that profile, and the bundle is always encrypted.
  - The PDF report stays available, with its own optional lock.
  - Consequences:
    - The study gets those patients' data through the **study key**: a coordinator step that opens the bundles and writes the workbook rows for the compiler. Built with P16c (`src/pwa/study-screen.ts`).
    - The **Excel add-in** saves into the workbook by design, so it cannot offer password profiles. **In the add-in, such a profile cannot be used at all** (Jakob, 2026-12-17: "yes for blocking to excel").
- **Recovery code window** (Jakob: "make the popup an app lock, with confirm after close alert - so you have to click and then confirm to close").
  - When the password is set, the code appears in a window that blocks the whole app, with "Natisni" and "Kopiraj".
  - Closing takes two steps: "Zapri", then a confirmation "Ste kodo shranili? Brez nje in brez gesla datotek ni mogoče odpreti." with "Da, shranil(a) sem" / "Nazaj".
  - It is built in-app, because the Office frame blocks the browser's `confirm()`. This is the same two-step pattern as the reset buttons.
- **Auto-lock:** 15 minutes idle by default, settable in the profile's password settings (Jakob, 2026-12-17: "Yes for the default locking in 15 minutes, settable in settings").
- **Technical note for building the PDF lock.**
  - jsPDF (4.2.1, already used) can set a user password, but only on the pages it renders itself.
  - When patient leaflets are appended (pdf-lib), the lock has to be the last step, on the merged file. pdf-lib cannot encrypt, and it drops any encryption it loads.
  - So the build needs either an encrypting pdf-lib variant (e.g. the `@cantoo/pdf-lib` fork; licence to check) or a small encryption step of our own after the merge.
  - To decide when P17 is built.

### 4.6 Institutional logo on the report (Jakob, 2026-12-03)

Jakob: "In the save/export part there should also be an option to upload a png or jpeg of an institutional logo to append to the results - the patient report pdf."

- **On Shrani:** "Logotip ustanove (PNG ali JPEG)", with choose / replace / remove and a small preview.
  - The file is checked by its first bytes (PNG / JPEG signature), not only its extension.
  - It is scaled down on the device to at most 600 px on the long side, which keeps the PDF small.
- **Where it prints:** top of the report header on the first page, left of the title, at most about 18 mm high, with the aspect ratio kept. Every page could also carry a small copy in the footer, if wanted (to confirm with Jakob when built).
- **Storage:** kept on the device as the default for the next reports, not per patient. With profiles (P16) the logo belongs to the profile's institution fields and travels in the profile's exported `.json`. It is not written into the workbook or the patient's bundle.
- **Excel add-in:** the logo also shows in the print view, since it is plain HTML.


### 4.4 Student profile (last stage)
- **Pick a protocol** (SKUPNI, Plombe, Endo, Parodonto, Snemna, Otroško). The protocol is a preset plus:
  - a **required-field list**, shown as a progress check ("8 / 11 izpolnjeno"; missing fields marked);
  - **tutorial steps**: a sequence of `{ target: data-comp or field selector, text }`.
- **Tutorial on/off:** an overlay highlights the target, scrolls to it, shows the text, and has Naprej / Nazaj / Končaj. It is stored per profile.
- **What the protocols need that the platform still lacks:**
  - a per-tooth **treatment plan** grid (SKUPNI, Parodonto);
  - a **work log** (date, tooth, service, supervisor);
  - a **supervisor confirmation** flag. A typed "signature" has no legal weight, so it is only a flag.

  These belong to the student stage and are listed there, not earlier.

---

## 5. Build order (slices)

Each slice: model + Node test → tab → report section → workbook columns → headless phase → 320 px screenshot → checklist rows (letter per slice).

| Slice | Content | Why here |
|---|---|---|
| P1 | **Component registry + `data-comp` wrappers + report per component.** Everything is still visible, no UI change. | Every later tab registers its components once instead of being retrofitted. |
| P2 | **Tab regrouping** as approved in Q-1. New empty tabs, contents moved, old sessions load unchanged (data model does not move, only the panels). | Cheap once P1 exists; settles the layout before content is added. |
| P2a | **Tooth grids**: a quadrant cross (midline + jaw line) with quadrant marks 1–4 on every tooth chart, on screen and in the report; larger tooth numbers everywhere. | Clinical-team request 2026-12-04; cross-cutting, best done before new charts are added. |
| P3 | Anamneza: allergies, **drug picker** (CBZ list: name + strength, own dose / frequency field, free text for others), safety items and longer disease list from OB 4729; **Stomatološka anamneza**: chief complaint, present illness, pain history, previous treatment table, diet, habits with "until age", family grid, development, childhood diseases (`ORTHO_FORMS.md` 2–3). | Most-used items, from 4 protocol families and the first-visit forms. |
| P4 | **Ekstraoralni pregled**: vital signs, nodes, glands, face (shape, symmetry, profile), TMJ, opening path, muscles, jaw movements, **orofacial functions** (lip closure, breathing, swallowing, chewing, speech by sound group, habits), forced bite (`ORTHO_FORMS.md` 4.1). | |
| P5 | **Okluzija**: Angle L/R + canine, **primary terminal plane**, OJ/OB categories, midline upper / lower, crossbite per tooth, guidance; **space** (IKS/TKS crowding and spacing, collapsed support zone per quadrant, tooth exchange), **arch form**, per-tooth sagittal / transverse / vertical grids, panoramic notes, summary diagnosis, **triage**; **HB grid** (mHB, version recorded, cleft side); dental age. Orthodontic checklist received 2026-12-04 (`ORTHO_FORMS.md` 4.3). | |
| P6 | Teeth: **simplified caries / DMFT chart**, activity +/−, **BEWE per surface**. | Needed by P7. |
| P7 | **Endodontija**: vitality tests, percussion, palpation, root-filled, periapical lesion, PAI, DMFT totals, endo diagnosis. | |
| P8 | **Parodont** split: suppuration; per-tooth bone loss → staging; prognosis 1–4 with factor hints. | |
| P9 | **Protetika**: Kennedy (computed + override), dentures, ridge, freeway space. | |
| P10 | **Ustna sluznica**: structured lesion list; normal / changed grid by site, frenula, tonsils, incisive papilla, tongue size, lingual frenulum, gingival biotype and surface (`ORTHO_FORMS.md` 4.2). | |
| P11 | **Plaque and bleeding indices**: Silness–Löe PI 0–3, IPMP, ISK as components of VPI/GBI. | |
| P12 | **Caries risk** on ICDAS. | Uses P3 diet and P6 lesions. |
| P13 | **Vprašalniki** tab: OHIP and FDI moved in; CHASQ (three variants, scoring and proration as in the team's workbook, V-03); RS-14 (V-04). | |
| P14 | **Načrt zdravljenja**: per-tooth treatment plan grid. | Also needed by the student protocols. |
| P15 | **3D face measurements** from Žan's study on the 3D tab. | Then Jakob tests P2–P15 by hand; **P16 starts after those tests pass** (Jakob, 2026-12-15). |
| P16 | **Profiles UI**: profile list, tab order (↑↓), component checkboxes with dependency warnings, presets, export/import, profile stamp in sessions; **identity fields** prefilling the examiner; **password protection** as settled in §4.5. | After all the clinical tabs (Jakob, Q-9). |
| P17 | **Report structures** (the phase Jakob named): per-profile report layouts, built on the per-component map; **institutional logo** (§4.6) and the **optional PDF password** on Shrani (§4.5). | After the content exists. The logo and the PDF lock are small and independent, so they can move earlier if Jakob wants them sooner. |
| P18 | **Student protocols + tutorial** (+ work log, supervisor confirmation). | Last, as agreed. |

---

## 6. Data-model notes

- New data goes into new objects (`dentalHistory`, `extraoral`, `endo`, `perioDx`, `prostho`, `ortho`), never by renaming existing fields.
  - Old sessions and workbooks keep loading.
  - The codec matches columns by name, so new columns just append.
- **The `_json` cell is at about 85 % of Excel's 32,767-character limit** (memory `excel-json-cell-limit`). The JSON backup is split over `_json` … `_json_6`, so per-tooth additions are fine. Still, per-tooth × per-surface data (BEWE, HB, endo tests) use compact cell formats like the existing ones.
- Moving vitality and prosthetics between tabs does not move their data. Only the panel that edits them changes.

---

## 7. Jakob's answers (2026-12-03)

| Q | Answer |
|---|---|
| Q-1 Regrouping | "Agreed": layout of section 2, trismus → Ekstraoralni pregled, xerostomia → Ustna sluznica. |
| Q-2 Endo diagnosis | "Agreed": on Endodontija; pain history on Stomatološka anamneza. |
| Q-3 Vitality | "Agreed on the move": Endodontija. |
| Q-4 DMFT two-way | "DMFT agreed" (section 3). |
| Q-5 D threshold | "On decay probably 3, but make a note to validate this with my clinician colleagues." → ICDAS ≥ 3, checklist V-01. |
| Q-6 Tab bar | "Flat bar". |
| Q-7 Questionnaires | "Questionnaires - should probably be its own tab, including OHIP etc." plus CHASQ (adolescent, parent, craniosynostosis edit, scoring workbook) and RS-14, from `Documents/Vprašalniki in drug psihološki material/`. "For now we can implement them as they are, but there will need to be some modifications (e.g. if a person without a cleft/craniosynostosis fills it in, the the last question is redundant etc.)" |
| Q-8 Report vs profile | "Default hide, make option to print hidden ones also". |
| Q-9 Profiles timing | "After all the clinical tabs". |
| Not-yet-planned items | "Add all of these": Silness–Löe / IPMP / ISK, caries risk, treatment plan grid, 3D face measurements (P11–P15). |
