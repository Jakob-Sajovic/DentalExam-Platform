# Orthodontic / occlusal / craniofacial variables from earlier studies vs DentalExam Platform

Survey date: 2026-12-03. Purpose: plan an orthodontics tab. Read-only survey; no patient-level
values are reproduced here (only variable names, definitions, scales and scoring rules).

Related: `docs/PROTOCOL_GAPS.md` section 2.4 already lists the occlusion gaps from the teaching
protocols (Angle class per side, overjet, overbite, midline, crossbite, rotations, guidance,
freeway space, retrusion, TMJ). They are only cross-referenced below, not repeated.

---

## 1. Sources surveyed

Root: `C:\Users\Uporabnik\Documents\Analize\Stoma\`

| Folder | Study | What was read |
|---|---|---|
| `Eva Veršič Birth to bite` | Retrospective longitudinal UCLP study: maxillary arch growth on casts/scans at 0, 6 mo, 2.5 y, 5 y; occlusion at 5 y vs non-cleft controls (Huddart–Bodenham index). Target journal: International Orthodontics. | `Raw_data.xlsx` row 1 only. Methods/table structure of `MANUSCRIPT_INTERNATIONAL_ORTHODONTICS_JS_10.3.2026.docx` (+ two earlier versions, for differences only). |
| `Andraž_kraniosinostoze` | Cross-sectional, unicoronal (COR) vs metopic (MET) non-syndromic craniosynostosis vs controls: clinical occlusion on TRIOS scans, dental age, CHASQ appearance satisfaction. | Row 1 of `Podatki_all_fin.xlsx`, `AK_breakdown_rezultati.xlsx`, result workbooks and CHASQ scoring workbooks (row 1). `build_unified_table.m` and other `.m` (analysis code), `CLAUDE.md`, `HANDOFF_writeup.md`, `KS_manuscript_methods_results.md`, `KS_report_by_hypothesis.md` (methods, variable dictionary), methods paragraphs of `Prešernova_Kraniosinostoze_c_JS_21_8_2026.docx`. Several source workbooks have an empty row 1 and were not inspected further. CHASQ item wording was **not** extracted (it lives below the header row). |
| `Žan_kraniosinostoze` | Same cohort family: 3D facial soft-tissue anthropometry (handheld Artec scanner), intra-rater reliability (ICC/TEM), COR vs MET vs controls, COR affected vs healthy side. | Row 1 of `Podatki_zan_clean.xlsx` and `RAZISKOVALNA ZAN - GLAVNE meritve (1).xlsx`; the `Variable_definitions` codebook sheet; `NACRT_ANALIZE.md`, `ZAN_manuscript_methods_results.md` (methods). |
| Other folders (header scan) | 519 `.xlsx` files under the root (row 1 only, keyword match) plus grep of all `.m/.R/.py/.md/.txt` | See 2.4. |

Skipped by rule: images, scans, `.mat` files, data rows, filled case records.

---

## 2. Per-study variable tables

Platform references: `findings.ts` = `src/model/findings.ts` (Izvidi tab); `scans3d.ts` =
`src/model/scans3d.ts` (3D tab landmark sets); `ceph.ts` = `src/model/ceph.ts`;
`oral-function.ts`; `photos.ts`.

### 2.1 Birth to bite (UCLP, Veršič)

Measured twice by one rater on digital models in Dolphin, 3 weeks apart; the mean was analysed.

| Variable | Definition / scale as found | Platform status | Suggested home |
|---|---|---|---|
| T–T′ | Distance between maxillary tuberosities (mm), all 4 timepoints | **covered**: `scans3d.ts` `tt` (infant, UCLP, deciduous sets) | 3D tab |
| S–S′ | Widest transverse arch width (mm) | **covered**: `ss` | 3D tab |
| C–C′ | Canine-region width: edentulous = ridge crest at the buccal plica; primary dentition = contact point 53/54 and 63/64 (mm) | **covered**: `cc` (infant: ridge points; deciduous: 53/54, 63/64 contacts) | 3D tab |
| A–X | Arch length from A (incisive papilla) perpendicular to T–T′ (mm) | **covered**: `ax` | 3D tab |
| L–G | Distance between lesser and greater cleft segments, 0 and 6 mo (mm) | **covered**: `lg` (UCLP infant set) | 3D tab |
| c–c′ | Cleft width on line C–C′, 0 mo (mm) | **covered**: `cl_cc` | 3D tab |
| t–t′ | Cleft width on line T–T′, 0 mo (mm) | **covered**: `cl_tt` | 3D tab |
| III–III cusp / gingival | Primary canine cusp tips / most gingival palatal points (mm), 5 y | **covered**: `d_iii_cusp`, `d_iii_ging` | 3D tab |
| IV–IV central / gingival | First primary molar central fossae / gingival palatal points | **covered**: `d_iv_central`, `d_iv_ging` | 3D tab |
| V–V central / gingival / dpc | Second primary molar central fossae / gingival / distopalatal cusps | **covered**: `d_v_central`, `d_v_ging`, `d_v_dpc` | 3D tab |
| AAL | Interdental papilla 51/61 perpendicular to III–III cusp line | **covered**: `aal` | 3D tab |
| TAL | Interdental papilla 51/61 perpendicular to V–V dpc line | **covered**: `tal` | 3D tab |
| Timepoints 0 / 0.5 / 2.5 / 5 y; age at each impression | Per-impression age | **covered** by session date + DOB (one session per timepoint) | Patient tab |
| Cleft side | Needed to split HB into cleft vs non-cleft side | **partial**: `CleftType` in `scans3d.ts` (unilateral-right/left/bilateral) is a 3D-tab attribute, not a patient-level diagnosis | Patient or Ortodontija tab (one place, read by 3D tab) |
| **Huddart–Bodenham index (HBI)**: per-tooth score, total, anterior, posterior, posterior cleft side, posterior non-cleft side | See section 3 | **missing** | **new Ortodontija tab** (per-tooth grid on the deciduous/permanent chart, auto subtotals) |
| Repeat measurement (intra-rater, mean of two) | Second measurement session | **missing** (no "repeat measurement" flag in the 3D tab) | 3D tab (optional "ponovitev" flag) |
| GOSLON / 5-year-olds' index / EUROCRAN | Only cited (HB calibration paper, Dobbyn 2012); **not scored** in the study | missing (not needed for this study) | Ortodontija tab, low priority |

Note: the I/C/T/U-type premaxilla points mentioned in the brief are the BCLP set
(Zgojznik et al.), already in `scans3d.ts` `intraoral-infant-bclp`; they do not occur in
Birth to bite.

### 2.2 Craniosynostosis occlusion, dental age, CHASQ (Andraž)

Exam: clinical exam + TRIOS intraoral scan with bite registration; measurements on the digital
models.

| Variable | Definition / scale as found | Platform status | Suggested home |
|---|---|---|---|
| Molar relation (`molar_rel`) | Angle class in maximal intercuspation, RI / RII / RIII; half-unit classes seen (e.g. ½ RII); when sides differ the **more severe side** is recorded as the patient value | **partial**: one patient-level `angleClass` (I, II/1, II/2, III, collapsed) in `findings.ts`; 3D `molar_r` / `molar_l` give mm only. No per-side class, no ½-unit. (= PROTOCOL_GAPS 2.4) | Ortodontija tab: class per side (I, ½ II, II, ½ III, III ...) + auto "worse side" |
| Sagittal step / overjet (`overjet`, `Sagitalna_stopnica`) | mm, measured at 4 sites (11, 21, 12, 22); the **worst (largest) value** is analysed | **partial**: 3D `oj_12/11/21/22` (per site, signed); no manual field, no "worst value" | Ortodontija tab: manual 4 sites or pulled from 3D; derived max |
| Overjet category (`overjet_cat`) | 1 = 0–3.4 mm, 2 = 3.5–5.49 mm, 3 = ≥ 5.5 mm, **4 = < 0 mm (reverse)** | **missing** | Ortodontija tab (auto from mm) |
| Incisal overbite (`overbite`, `Incizalni_previs`) | mm, same 4 sites, worst value | **partial**: 3D `ob_*` per site; `deepBiteMm` / `openBiteMm` two fields in `findings.ts` | Ortodontija tab (one signed field + derived) |
| Overbite category (`overbite_cat`) | 1 = ≤ 0 mm, 2 = 0.01–4.49 mm, 3 = ≥ 4.5 mm | **missing** | auto |
| Midline discrepancy (`midline`, `Neskladje_središčnic`) | Dental midline discrepancy upper vs lower, mm on the digital model (unsigned in the analysis) | **partial**: 3D `midline` (signed, + = upper to the left); no manual field | Ortodontija tab |
| Midline category (`midline_cat`) | 1 = 0–1 mm, 2 = 1.01–2.99 mm, 3 = ≥ 3 mm | **missing** | auto |
| Crossbite intercanine (`crossbite_ICW`) / transcanine (`crossbite_TCW`) | Björk et al. 1964 epidemiological registration of malocclusion; teeth pairs in crossbite in the intercanine (incisor/canine) sector and transcanine (buccal) sector. Recorded as present/absent in patients, as number of teeth (0–6) in controls; harmonised to binary for analysis | **missing** (= PROTOCOL_GAPS 2.4 "crossbite") | Ortodontija tab: per-tooth crossbite (anterior / posterior / scissor), sector counts auto. Recording per tooth avoids the count-vs-binary mismatch |
| Dental age (`dental_age`) | Years, recorded to the nearest year; method not stated in the code or thesis methods (no radiograph step mentioned) | **missing** | Ortodontija tab: value + method (Demirjian / Nolla / Willems / eruption stage) + auto gap vs chronological age |
| Chronological age at exam | (exam date − DOB) | **covered** (session date + DOB) | – |
| Dental−chronological gap | dental age − chronological age (y) | **missing** (derivable) | auto |
| CHASQ | Cleft Hearing, Appearance and Speech Questionnaire (Stiernman et al. 2021). 15 items, each 0 (very dissatisfied) – 10 (very satisfied), total max 150. Filled by the child with the examiner, without parents. Item 15 refers to the condition itself and was omitted in controls; the control total was prorated (a 9-item subscore × 9/8). Item wording not extracted | **missing** | New questionnaire tab next to OHIP-49 (needs Slovenian item text + licence check) |
| Craniosynostosis type | COR / MET (+ affected side for COR) | **built 2026-12-16**: sutures, type (COR / MET …) and affected side on Anamneza (`congenital.ts`) | Anamneza |

### 2.3 3D facial soft-tissue anthropometry (Žan)

Landmarks placed on Artec 3D face scans by one examiner; 34 raw measurements in three blocks.
"S" is a facial midline point used as reference for bilateral distances.

Checked again 2026-12-15 (study code and methods text only), for plan step P15:
- **S is not defined anywhere**; the methods text itself says its definition and the side convention
  (patient's or observer's right) still have to be verified.
- The mentolabial angle is li–**sup**–pog in the study's own labels. The gonial angle ar–go–gn is one value; the side is not stated.
- **Built in P15 (2026-12-15)** without S: Jakob decided to leave it out while it is unclear, and that right / left is always the
  patient's. Left out with it: the 12 distances to S and the six |R − L| values made from them.
- The study's facial index is gl–me / zy–zy × 100, and lower / middle face ratio is sn–me / gl–sn (no × 100).
- Repeatability: the |R − L| asymmetries were poor (ICC 0.22–0.70, error 0.5–1.0 mm), so a difference of about 1 mm is
  within landmark error. Bizygomatic width had the largest error (4.8 mm).

| Variable | Definition | Platform status (`scans3d.ts` HEAD_SET, draft) | Suggested home |
|---|---|---|---|
| Face height gl–me | mm | **partial**: `n_gn` exists (n–gn), not gl–me; no menton | 3D tab |
| Lower face height sn–me | mm | **partial**: `sn_gn` | 3D tab |
| Middle face height gl–sn | mm | **missing** | 3D tab |
| Bizygomatic width zy–zy | mm | **missing** (no zygion landmark) | 3D tab |
| Biocular ex–ex, intercanthal en–en | mm | **covered**: `ex_ex`, `en_en` | – |
| Eye (palpebral fissure) width R/L ex–en | mm per side | **missing** (landmarks exist) | 3D tab |
| Nasal width al–al, nasal height n–sn | mm | **covered** | – |
| Upper lip height sn–sto | mm | **covered**: `sn_sto` | – |
| Philtrum height sn–ls | mm | **missing** (landmarks exist) | 3D tab |
| Mouth width ch–ch, intergonial go–go | mm | **covered** | – |
| Upper / lower vermilion height ls–sto, sto–li | mm | **missing** (landmarks exist) | 3D tab |
| Midline-referenced distances ex, en, al, zy, go, ch to S, R and L (12) | mm | **missing** (no S point, no point-to-midline measure) | 3D tab (midline point or midsagittal plane) |
| Profile angle gl–sn–pog | ° | **covered**: `ang_convexity` (g–sn–pg) | – |
| Nasolabial angle cl–sn–ls | ° (columella tangent) | **partial**: platform uses prn–sn–ls | 3D tab: add columella point or note the definition difference |
| Mentolabial angle li–sm(sup)–pog | ° | **missing** (no sublabiale) | 3D tab |
| Nasofrontal angle gl–n–prn | ° | **missing** (landmarks exist) | 3D tab |
| Gonial angle ar–go–gn (soft tissue) | ° | **missing** (no soft-tissue articulare) | 3D tab |
| Facial convexity gl–prn–pog | ° | **partial**: platform has n–prn–pg | 3D tab |
| Asymmetry \|R−L\| per bilateral pair; signed affected−healthy | derived mm | **missing** | 3D tab derived / export |
| Canthal index en–en/ex–ex ×100; facial index gl–me/zy–zy; lower/middle face ratio sn–me/gl–sn | derived | **missing** | 3D tab derived |
| Repeat measurement (same rater, landmarks re-placed after ~1 month) | reliability | **missing** | 3D tab "ponovitev" flag |

### 2.4 Other folders (presence only)

- **No IOTN (DHC/AC), PAR, ICON, DAI, Little's irregularity index, Bolton ratio or space analysis**
  found in any header or analysis script.
- `Shize_doktorat` (morphology workbooks): angle between the dental midline and the facial
  symmetry line, number of missing teeth, sagittal step, midline drift between the jaws.
  Platform: missing teeth = covered (dental status); dental-vs-facial midline angle = **missing**
  (could be a photo-tab measure); sagittal step / midline as in 2.2.
- `Marhl_specialistična`: Angle class coded 1–4, deep bite (mm), open bite (mm), occlusal trauma.
  All **covered** by `findings.ts`.
- `Nikola epidemiologija`: LAHSHAL cleft classification column. Platform: **built 2026-12-16**
  on Anamneza (`src/model/congenital.ts`), in the register's graded form (`L3A3H3S3H0A0L0`).

---

## 3. Huddart–Bodenham index: scoring spec

### 3.1 What the study states (Birth to bite manuscript)

- Reference used: Dobbyn LM, Weir JT, Macfarlane TV, Mossey PA. *Calibration of the modified
  Huddart and Bodenham scoring system against the GOSLON/5-year-olds' index for UCLP.*
  Eur J Orthod 2012;34:762–7 (i.e. the **modified HB, mHB**). Scandcleft (Karsten et al. 2017)
  also cited.
- Each **upper tooth, or the alveolar ridge portion where the tooth is missing**, is scored
  against its lower antagonist in **maximum intercuspation**.
- **8 categories in the primary dentition, 10 in the mixed/permanent dentition.**
- Reported variables: **total HBI, anterior HBI, posterior HBI, posterior HBI cleft side,
  posterior HBI non-cleft side.** Anterior = central incisors and canines; posterior = primary
  molars (from the results text).
- **Score −2 or −3 = crossbite.** Higher (positive) posterior values approach "paraocclusion"
  (buccal / scissor relation). Lower total = worse occlusion.
- Not stated in the manuscript: the exact per-score definitions, the score range, whether
  lateral incisors are scored. The raw per-tooth HB scores are **not** in `Raw_data.xlsx`
  (it holds only the arch measurements).

Inference (consistent with the text, to confirm with the author): the 8 primary-dentition
units are, per side, central incisor, canine, first molar, second molar (lateral incisors
excluded as in mHB); the 10 mixed/permanent units are, per side, central incisor, canine,
first premolar, second premolar, first molar.

### 3.2 Literature definition (mHB, Mossey et al. 2003; Dobbyn et al. 2012) — LITERATURE, not from the study files

Per maxillary tooth (lateral incisors excluded), relation to the mandibular antagonist:

| Score | Buccal segments (canine, premolars/primary molars, first molar) | Incisors |
|---|---|---|
| +1 | Buccal (scissor) crossbite: upper palatal cusp buccal to lower buccal cusp | (not used / upper incisor in normal overjet scored 0) |
| 0 | Normal: upper buccal cusp buccal to lower buccal cusp | Normal overjet |
| −1 | Cusp-to-cusp (edge-to-edge) | Edge-to-edge |
| −2 | Crossbite: upper buccal cusp in the lower central fossa | Reverse overjet (upper incisal edge lingual to lower labial surface) |
| −3 | Complete crossbite: whole upper tooth lingual to lower tooth | Severe reverse overjet (upper tooth fully lingual) |

- Per-tooth range −3 … +1. Total = sum of all units: primary dentition (8 units) −24 … +8;
  mixed/permanent (10 units) −30 … +10. Subscores are sums over the chosen units.
- The original Huddart & Bodenham (1972) scored every maxillary tooth incl. lateral incisors;
  some groups report the original, which changes the range. **Record which version was used.**
- Exact incisor wording for −3 and the use of +1 should be checked against Mossey 2003 /
  Dobbyn 2012 before coding (flag for `docs/TO_CHECK.md`).

### 3.3 Implementation implications

- Store **per-tooth scores** (FDI number → −3..+1 or null = not assessable), not only totals;
  totals/subscores are computed. This also yields per-tooth crossbite for 2.2 (score ≤ −2).
- Cleft side must be known (patient-level) to compute cleft-side vs non-cleft-side posterior.
- Missing tooth: score the alveolar ridge in that position (as the study does), so the unit is
  not automatically null.

---

## 4. Prioritised candidates

| # | Candidate | Why | Home | Prio |
|---|---|---|---|---|
| 1 | **Angle molar class per side** (I, ½ II, II, ½ III, III; II/1 vs II/2 as a separate incisor descriptor) + optional canine class per side; auto patient-level "worse side" | Andraž (worse-side rule, ½ classes), Marhl, PROTOCOL_GAPS 2.4 | Ortodontija tab (replaces single `angleClass`; keep a migration) | H |
| 2 | **Overjet and overbite**: manual per incisor (12, 11, 21, 22) or pulled from 3D `oj_*`/`ob_*`; derived worst value and Andraž categories (OJ 1–4 incl. reverse; OB 1–3) | Andraž, Shize, PROTOCOL_GAPS 2.4; 3D already measures the same 4 sites | Ortodontija tab | H |
| 3 | **Huddart–Bodenham (mHB) per-tooth grid** with auto total / anterior / posterior / cleft-side / non-cleft-side; version field (original vs modified) | Birth to bite; Scandcleft-style outcome for the cleft cohort | Ortodontija tab | H |
| 4 | **Crossbite per tooth** (anterior, posterior lingual, scissor) with Björk sector summaries (intercanine / transcanine: present + tooth count) | Andraž; PROTOCOL_GAPS 2.4; can be filled from HB | Ortodontija tab | H |
| 5 | **Midline**: manual mm + direction (upper vs lower; dental vs facial) + category 1–3; optional angle dental midline vs facial symmetry line | Andraž, Shize; 3D/photo only today | Ortodontija tab (+ photo-tab measure for the facial line) | M |
| 6 | **Patient-level cleft / craniosynostosis diagnosis** (cleft type incl. side, LAHSHAL; synostosis type + affected side) used by the 3D tab and HB | Birth to bite, Andraž, Žan, Nikola | Patient / anamnesis | M |
| 7 | **Dental age** (years) + method + auto gap vs chronological age | Andraž H4 | Ortodontija tab | M |
| 8 | **CHASQ** questionnaire (15 × 0–10, total, condition-specific item optional) | Andraž | Questionnaire tab beside OHIP-49 | M (needs item text + permission) |
| 9 | **3D head set additions** (HEAD_SET is still draft): zygion R/L, menton, columella, sublabiale, soft-tissue articulare, midline point S; measures gl–me, gl–sn, zy–zy, ex–en R/L, sn–ls, ls–sto, sto–li, 12 midline-referenced distances, nasofrontal and mentolabial angles; derived \|R−L\| asymmetries, canthal / facial index, lower/middle face ratio | Žan | 3D tab | M |
| 10 | **Repeat-measurement flag** on 3D (and ceph) measurements for intra-rater reliability | Birth to bite, Žan | 3D / ceph tab | L |
| 11 | GOSLON / 5-year-olds' index / EUROCRAN rating (1–5 / 1–5 / 1–4 + palate 1–3) | Cited only; panel-rated, not per-patient clinical | Ortodontija tab | L |
| 12 | IOTN, PAR, ICON, DAI, Little, Bolton, space analysis | **Not used in any surveyed study**; add only if a new study needs them | – | L |

Not repeated here (see PROTOCOL_GAPS 2.4): guidance, freeway space, retrusion, rotations,
TMJ findings, opening path.
