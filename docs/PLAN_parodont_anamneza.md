# Plan: periodontal summaries, recession/mobility/staging, clinical findings, anamnesis

Status: **decided in the grill-me session (2026-11-05)**; slices below are the build order. Slices 1–4 built 2026-11-05; slice 5 built 2026-11-10; slice 6 built 2026-11-11/12 (SURS settlement type computed from 2026 population and SURS's urban-settlement list, split at 3,000 — rule agreed with Jakob; the list is a 2026 snapshot to be rebuilt yearly). Slice 7 built 2026-11-13 (recession per site, CAL = PPD + REC with a negative sum kept, interdental CAL over the four mesial/distal sites). Slice 8 built 2026-11-16 (mobility per tooth; cause per lost tooth on codes 90–93/97/98, keeping the ICDAS caries/non-caries code in step; FDI Q5 yes on any periodontitis loss, no when none lost or all have another known cause, else unanswered; permanent teeth only, 99/06 excluded). Slice 9 built 2026-11-18 (staging panel: stage from interdental CAL, bone-loss % only when no CAL; case definition checked; teeth lost to periodontitis 1–4 → ≥ III, ≥ 5 → IV; complexity PPD ≥ 5 → ≥ II, PPD ≥ 6 / vertical defect / furcation II–III / moderate ridge defect → ≥ III; stage IV factors raise only a stage III case; extent from teeth at the CAL band; grade from bone loss / age, raised by smoking and diabetes; opposing pairs counted from the chart instead of a checkbox; tested on cases built from the classification table, no numeric published case set found). Slice 10 built 2026-11-18 (Klinični izvid tab "Izvid" after Globine: per-tooth fracture / non-vital / wear 0–3 / inadequate prosthetics, natural-tooth items dropped when a tooth is missing, prosthetics kept on implants and pontics; per-patient items with inadequate fillings suggested from ICDAS code 7 until answered; Angle class, open/deep bite with 3D hints; functional diagnosis; trismus MIO ≤ 35 mm with 35/25/15 bands and a three-finger fallback; xerostomia yes/no + 0–10, CODS with bands, saliva flow, optional Xerostomia Inventory in a working Slovenian translation). Empty recession = not measured, never 0 (Jakob, 2026-11-18). Slice 10a built 2026-11-23 (Onkologija tab after Izvid, shown while the patient is flagged on Preiskovanec; the data stay when the flag is removed but leave the report; ICD-10 with the site filled in from the code; TNM with c/p/yp and edition; RT dates, dose, fractions, technique and five organ doses; chemotherapy; phase suggested from the exam date and RT dates, months since RT end; no patient contact data). Slice 10b built 2026-11-23 (plan charts on the Onkologija tab: extraction before RT with one of seven reasons, plan after treatment with fill / endo / crown combinable and extract / monitor alone, teeth in the high-dose field with a whole-jaw toggle and a threshold in Gy; natural teeth only for the plans, implants allowed in the field; warnings for < 14 days to the RT start, RT already started, and an extraction after RT in the high-dose field). Slice 10c built 2026-11-23 (prevention, complications and referrals on the Onkologija tab: remineralisation agents (multi-choice) and instruction given; WHO mucositis 0–4, emphasised during RT; candidiasis; taste change on CTCAE dysgeusia grades; osteoradionecrosis yes/no with quadrant sites and Notani I–III; MRONJ risk read from the anamnesis antiresorptives, not re-entered; radiation caries only as a hint from smooth-surface ICDAS caries after RT; referrals (multi-choice) and the free-text opinion; three plausibility warnings). Part C complete. Slice 11 built 2026-11-23 (PWA-only Telerentgen tab after RTG: JPG/PNG lateral ceph kept by SHA-256 in the device file store and the .dentx bundle; ruler calibration by two taps + mm; tap-to-place Steiner landmarks (20, incl. soft tissue for the S-line) with pinch/wheel zoom and pan; Steiner measures with norms and the ANB class; signed distances positive towards the face, facing side from S→N; report picture 1200×900 with overlays on the image sheet as P2_ceph; `ceph_*` columns). Slice 12 built 2026-11-23 (McNamara and Björk–Jarabak as switchable analyses over one landmark list (27 points, set v2), shared points entered once, inactive points kept; McNamara: N-perpendicular to FH, Co–A / Co–Gn / differential / ANS–Me without a single norm (size table), FH–MP, facial axis, U1–A vertical, L1–APog; Björk–Jarabak: polygon angles and sum, upper/lower gonial, cranial base, ramus and body lengths, Jarabak ratio, growth pattern; `ceph_analyses`, `ceph_mcn_*`, `ceph_bj_*`), committed 2026-11-24 (`448465b`). Slice 13 built 2026-11-24: the survey found no ceph analysis in the study folders (Eva Veršič UCLP: arch and cleft widths on casts and the Huddart–Bodenham index; Žan: 3D facial soft-tissue anthropometry; Andraž: clinical occlusion, dental age, CHASQ; Shize_doktorat: EEG), so Jakob chose a literature set: a fourth analysis "Razcep / kraniosinostoza" (PNS added, set v3; N–S–Ba, S–Ba, SN–NL, NL–ML, SN–ML, ANS–PNS, N–ANS, N–ANS / N–Me, U1–NL, L1–ML without a single norm; SNA, SNB, ANB, S–N, ANS–Me, N–Me shared from the other tables; `ceph_cl_*`), committed 2026-11-24 (`67604fa`). Slice 14 built 2026-11-24: Fotografije tab (PWA only) with the Q-P3 slots (6 face, 5 intraoral, 6 captioned extras), free distance / angle / ratio measurements, ruler calibration, per-photo "in report" switch, originals by SHA-256 in the bundle (`slike/foto/`), 4:3 report pictures on the image sheet (`P3_<slot>`), `foto_*` columns; the 2D view is now shared (`src/images/image-viewport.ts`) by the Telerentgen and Fotografije tabs; committed 2026-11-25 (`9e8efc0`). Slice 15 built 2026-11-25: Merilo »3D posnetek« on a photo — a distance measurement of the head or intraoral scan with both points placed, or a free pair of placed points on one scan; the two photo taps mark the same points; the length follows the 3D points (workbook and report at once, the tab on opening), a removed point keeps the last length with a warning; plane-validity note on the tab and in the report; `foto_<slot>_cal_ref3d`; committed 2026-11-25 (`fc7cf7e`). Slice 16 closed 2026-11-30 without code: the clinics use JPG cephs (Jakob), read since slice 11; no DICOM. Part B is complete apart from the later phase.
Scope agreed by Jakob: groups 1–4 from the Marhl study, medication with class
checkboxes plus free-text names/notes; checked against two more study folders.

## Sources checked

| Folder | What it is | Contributes |
|---|---|---|
| `Analize/Stoma/Marhl_specialistična` | ~140 patients referred to a periodontist; H1: >50 % stage III–IV (2017 AAP/EFP); stage vs OHIP-49 / BIPQ | the four groups below |
| `Analize/Stoma/Epidemiologija_parodonto_2026` | Periodontitis prevalence by SURS region, adults born 1965–86 (n≈191); clinical charting export + 1KA questionnaire | API, SBI, modified CPITN, itemised staging inputs, extra anamnesis items, **different codings** (see Harmonisation) |
| `Analize/Stoma/Shize - podatki 1974-2024` | Slovenian **cleft** birth register (not dental) | nothing for groups 1–4; LAHSHAL / cleft type for the later cleft-diagnosis form |

No patient-level data was read or copied, only headers, legends and methods.

## What already exists (don't duplicate)

| Wanted | Already in the app | Action |
|---|---|---|
| FMPS (plaque %) | **VPI %** — 4 surfaces/tooth, `vpi_score_pct` | Reuse, label "VPI (FMPS)"; don't add a second plaque % |
| FMBS (bleeding %) | **BOP %** on the probing tab, `bop_score_pct` | Reuse; FMBS = BOP % |
| Teeth present | `present_teeth_count` (codec only) | Show it on screen and in the report |
| Urban/rural | `demo_settlement` urban / suburban / rural | Keep; see Q-H5 for the SURS scales |
| Smoking | FDI Q3: no / <10 / 10–15 / >15 cig/day | Anamnesis becomes the source and **fills Q3** (as demographics fill Q1–2) |
| Diabetes | FDI Q4: no / well / poorly controlled | Anamnesis becomes the source and **fills Q4** |
| Inadequate fillings | ICDAS restoration code 7 (lost/damaged filling) | Checklist item pre-ticked from code 7, overridable |
| Prosthetics present | Restoration 5/6, special 60, 90–93 | Only "inadequate" is new |
| Overjet/overbite (3D) | `oj_*`, `ob_*` in the bite panel | Open/deep bite (mm) stays a clinician entry; show the 3D value beside it when it exists |
| Molar relation (3D) | `molar_r/l` | Angle class stays a clinician entry; 3D value shown as a hint |
| Furcation | `furcationInvolvement` per entrance (live UI); legacy `ProbingToothData.furcation` (no UI, exported) | Summaries from the live one; decide the legacy column (Q-X3) |

Two existing quirks found on the way:
- **FDI Q7** ("Krvavitev ob sondiranju") is computed from **GBI**, not BOP. Fix (Q-X1).
- **FDI Q5** ("tooth loss due to periodontitis") counts *any* missing tooth. Group 2 adds the cause (Q-S3).

## Group 1 — computed periodontal summaries (no new input)

On the probing tab under the BOP line, in the report, and as computed columns (never read back):
- PPD: mean, max; site counts and % by band (bands: Q-H1)
- Furcation: entrances per grade 1/2/3, teeth affected
- Teeth present (and present excluding third molars, the epidemiology study's 28-tooth basis: Q-H2)
- From the epidemiology study, cheap to add: **API** (Lange; from VPI mesial/distal), **SBI-like %** of teeth with any GBI, **modified CPITN** per sextant + person max + treatment need (Q-X2)
- After group 2: mean/max recession, mean CAL

## Group 2 — new periodontal input + staging

- **Recession per site** (6 sites, mm, beside PPD on the probing tab); **CAL = PPD + REC** per site.
- **Mobility per tooth** 0–3 (Miller), on the probing tab.
- **Staging suggestion** (2018 AAP/EFP): stage I–IV, extent (localised <30 % / generalised ≥30 % / molar–incisor), grade A/B/C, each **suggested, clinician confirms or overrides**; both stored.
  - From data: interdental CAL max, PPD, furcation II/III, tooth count, mobility ≥2.
  - New per-patient inputs: radiographic bone loss % (worst site) for stage and %BL/age for grade; vertical bone loss ≥3 mm; teeth lost to periodontitis (Q-S3); complexity factors (bite collapse, drifting/flaring, <10 opposing pairs, ridge defects).
  - Grade modifiers from anamnesis: smoking (<10 / ≥10 cig/day), diabetes (HbA1c ≥7 %).

## Group 3 — clinical findings ("Klinični izvid")

New section (tab or panel: Q-U1). Marhl's KS sheet:
wear 0–3; erosion/abrasion; fractures; non-vital teeth; inadequate fillings (from code 7); inadequate prosthetics; fistula; Angle class (I / II/1 / II/2 / III / collapsed); position anomalies; crowding; occlusal trauma; bruxism; open bite mm; deep bite mm; functional diagnosis; soft-tissue pathology (+ text).
Per-patient yes/no vs per-tooth: Q-C1.

## Group 4 — anamnesis ("Anamneza" tab, Excel add-in and PWA)

- **Body:** height, weight → BMI (shown); epidemiology's "overweight problem" derived as BMI ≥ 25 or asked (Q-H6).
- **Social:** education, occupation, marital status (categories: Q-H4).
- **Systemic:** diabetes (type?, controlled, HbA1c optional, "ever measured glucose"), hypertension, hyperlipidaemia, cardiovascular, rheumatic, depression, osteoporosis/osteopenia, immune-compromising disease, pregnancy, other (text).
- **Medications:** none / yes; **class checkboxes** (union of both studies, plus two with direct dental relevance):
  antidiabetics, antihypertensives, statins, antidepressants, NSAIDs/anti-inflammatories, analgesics, anticoagulants/antiplatelets, anti-reflux (PPI), thyroid, corticosteroids, immunosuppressants, antiepileptics, **antiresorptives (bisphosphonates, denosumab — MRONJ risk)**, **calcium-channel blockers (gingival overgrowth)**, other;
  **count** (number, or 0 / 1 / 2+); **free text: names and doses**; **free text: notes**.
- **Smoking:** never / current / former; cig/day (number); years smoked; years since quitting (former) → fills FDI Q3 and the grade modifier.
- **Oral hygiene & care:** brushing per day; fluoride toothpaste; mouthwash (yes/no/sometimes); interdental brushes / floss (each yes/no/sometimes); dentist visits per year; professional cleanings per year; previously treated by a periodontist; family-doctor visits per year; duration of complaints (years).

## Harmonisation — the same thing coded differently

| | Marhl | Epidemiology | Proposal |
|---|---|---|---|
| Q-H1 PPD bands | <4, 4–5, ≥5, ≥6 | CPITN 4.0–5.4, ≥5.5 (PD to 0.1 mm) | Store raw sites; report <4, 4–<6, ≥6 **and** ≥5 / ≥5.5; app accepts decimals already |
| Q-H2 tooth basis | all teeth | 28 (no third molars) | Report both |
| Q-H3 Stage/Grade | 1–4 / 1–3 | 0-based, hand-set | Store I–IV and A–C as text; analysis maps |
| Q-H4 Education | 1–6 primary → postgraduate | not asked; cleft register uses SOK levels | SOK/KLASIUS levels (map to 1–6) |
| Q-H5 Settlement | urban / rural | SURS 5-level type + DEGURBA 3-level | Keep ours; add SURS type + DEGURBA, ideally looked up from the settlement name |
| Q-H6 Weight | height + weight | "overweight problem" yes/no | Height + weight; derive BMI ≥25 |
| Smoking | yes/no, cig/day, years, former, quit | yes/no + ≤10 / >10 | Ours is a superset; both derivable |
| Interdental aids | 0/1/2 | one question for brush+floss | Separate items, both derivable |
| Dentist visits | — | per year 0–4/other | Number per year |
| Mobility | 1–3 | unspecified, empty | Miller 0–3 |
| Furcation | count per grade | 4 sites per tooth | Per entrance (as now); counts derived |

## Cross-cutting

- New columns in the codec (computed ones never read back); the `_json` backup grows (split cells already handle it); `DentalCompiler.bas` used to drop columns missing from the first file; since 2026-11-30 it takes the union of all files' columns and skips every `_json*` column (T-03/T-04).
- Report: new sections; save-tab FDI summary; `SCHEMA_VERSION` bump with back-fill.
- Desktop add-in gets the anamnesis and findings too (not PWA-only).
- UI reorganisation later (Jakob: "finesse, not concern now").

## Open questions (answered 2026-11-05, see Decisions)

- **Q-X1** Fix FDI Q7 to use BOP (changes stored answers in old sessions when recomputed)?
- **Q-X2** Add API, SBI-like and modified CPITN now, or only Marhl's set?
- **Q-X3** Drop the legacy per-tooth `furcation` column, or fill it as max entrance grade?
- **Q-S1** Staging: suggestion + override, or override only?
- **Q-S2** Radiographic bone loss: one worst-site % per patient, or per tooth?
- **Q-S3** Tooth lost to periodontitis: a cause flag per missing tooth, or a count?
- **Q-S4** Recession sign: allow negative (gingival overgrowth / margin coronal to CEJ)?
- **Q-C1** Findings per patient (yes/no) or per tooth where it makes sense (fracture, non-vital, wear)?
- **Q-U1** Anamnesis and findings: two tabs, or one tab with sections? Order in the tab bar?
- **Q-A1** Medication count: entered, or counted from the class boxes?
- **Q-A2** Diabetes: HbA1c value optional field?
- **Q-A3** Which items are patient-reported (could later be a patient-filled form) vs clinician-entered?
- **Q-H4–H6** as in the table.

## Part B — pictures: telerentgen, intraoral and face photos (added 2026-11-02)

One shared **2D measuring view** (image, versioned landmark list per picture type, lines, measurement table, report picture with overlays), like the 3D tab but flat.

- **Telerentgen (lateral ceph):** calibration by clicking two points on the pictured ruler (whole or part) and entering their real distance → mm per pixel; all distances use it, angles need none. The calibration (points, mm, scale) is stored and shown in the report. Landmark list + analysis to agree (Steiner / Ricketts / McNamara / Björk / cleft-specific).
- **Photos (intraoral + face):** standard sets as slots (e.g. face: front, smile, profile R/L, 45°; intraoral: front, buccal R/L, upper/lower occlusal). Scale, in order of effort:
  1. **No scale:** angles and ratios only (scale-free; most photo analyses are these).
  2. **Reference in the photo:** ruler or a known object, as on the ceph.
  3. **Scale from the 3D model:** pick a 3D measurement whose two points are visible (e.g. exocanthion–exocanthion, or 11 crown width), click them on the photo → scale. Valid only near the plane of that segment, roughly perpendicular to the camera; the app says so.
  4. **Later: register the 3D model to the photo.** Click ~6 matching points, solve the camera pose (PnP), and every 3D point/line is projected onto the photo (with reprojection error shown); also head-scan profile over the ceph. Research grade, a separate phase.
- **Storage:** originals outside the workbook by SHA-256 (like scans), carried in the `.dentx` bundle; the workbook gets points, calibration, measurements and a downscaled report picture. Face photos are identifiable — same handling as head scans.

Questions: Q-P1 ceph analysis and landmark list; Q-P2 does the ceph come as DICOM or JPEG/PNG, and is the ruler at the midsagittal plane (nasion relator); Q-P3 photo slot sets; Q-P4 is 3D→photo registration wanted in the first round; Q-P5 order relative to the perio/anamnesis slices.

## Part C — trismus, xerostomia, head and neck cancer (added and decided 2026-11-05)

Source: Jakob's old VBA/Word form "Zobozdravstvena obravnava onkološkega bolnika" (UKC Ljubljana; one blank template, one filled exam — structure only read). Its fields:
date; diagnosis; operation; radiotherapy; chemotherapy; referring department/physician; personal dentist; OPG; intraoral photos; other relevant diseases/medications; dry mouth; trismus; remineralisation agents; dental status chart; **extraction plan chart**; **post-treatment plan chart**; instructions/opinion. Embedded references: the **Challacombe Clinical Oral Dryness Score** (10 signs, 1 point each; 1–3 mild, 4–6 moderate, 7–10 severe) and a **trismus scale by maximal interincisal opening** (MIO; ~35 / 25 / 15 mm for mild / moderate / severe; three-finger test).

**For every patient (not only oncology)** — Klinični izvid / Anamneza:
- **Xerostomia:** patient-reported dry mouth (yes/no, or a short scale); **CODS** — 10 sign checkboxes, score and band computed; optional unstimulated / stimulated saliva flow (ml/min).
- **Trismus:** **MIO in mm** (ruler/calliper), trismus flag ≤ 35 mm (Dijkstra) and band computed; three-finger test as a fallback; optional lateral excursion R/L and protrusion (mm); pain on opening (yes/no).

**Head and neck cancer module** (shown when the patient is flagged "onkološki bolnik — glava in vrat"):
- **Diagnosis:** ICD-10 code (C00–C14, C30–C32…), site, TNM (+ edition), histology, p16/HPV.
- **Treatment:** surgery (planned/done, date, type), radiotherapy (planned/started/finished dates, total dose Gy, fractions, technique; optional mean mandible dose / teeth in high-dose field), chemotherapy (agent, concurrent/induction, dates); referring department/physician; personal dentist.
- **Phase of this exam:** pre-treatment (dental clearance) / during RT / after RT — the time since RT end computed from the dates, so follow-ups line up.
- **Per-tooth plan charts:** **extraction plan before RT** (with reason) and **plan after treatment** (fill / crown / endo / extract / monitor) — both on the tooth chart, linked to tooth presence like the other charts.
- **Prevention:** remineralisation agents (fluoride gel in trays, 5000 ppm toothpaste, fluoride varnish, CPP-ACP, chlorhexidine; other), instruction given (yes/no).
- **Complications to follow up:** oral mucositis (WHO 0–4) during RT; osteoradionecrosis (present, site, stage e.g. Notani I–III); radiation caries (from ICDAS over time); candidiasis; taste change; MRONJ risk via antiresorptives in the anamnesis.
- **Instructions / opinion** (free text) and the referrals issued.
- OPG and intraoral photos link to the RTG tab and the photo slots (Part B), not separate fields.

Questions: Q-C2 HNC as its own tab vs a section of Klinični izvid; Q-C3 exam type list gets oncology phases or keeps phase as a separate field; Q-C4 patient-reported xerostomia: yes/no, or a validated questionnaire (Xerostomia Inventory, 11 items); Q-C5 RT dose detail (only dates/total dose, or also mandible dose/teeth in field); Q-C6 contact phone (the old form stressed it; the app stores no contact data today); Q-C7 where Part C goes in the build order.

## Decisions (grill-me session, 2026-11-05)

| # | Decision |
|---|---|
| Q-S1 | Staging = **suggestion + clinician override**; both suggested and final stage/extent/grade stored |
| Q-S2 | Radiographic bone loss = **one worst-site % per patient** + the tooth |
| Q-S3 | **Cause per missing tooth** (periodontitis / caries / trauma / orthodontic / agenesis / unknown), set on the ICDAS tab; FDI Q5 follows it |
| Q-S4 | Recession **may be negative** (−5…+15 mm); CAL = PPD + REC, **a negative sum is kept** (pocket short of the CEJ; Jakob, 2026-11-16); **an empty recession is "not measured", not 0** — no CAL at that site (Jakob, 2026-11-18) |
| Staging UI | Panel on the **probing tab** under the summaries |
| Q-X1 | FDI Q7 **from BOP** (changelog note) |
| Q-X1b | FDI Q8 **stays unanswered when no depth is measured** (was "< 4 mm"); decided 2026-11-11 |
| Education | KLASIUS → Marhl 1–6 confirmed 2026-11-11: 16204 and level 7 → 5, **Bologna master 17003 → 6**, rest of 6/2 → 4 |
| Q-X2 | **API, SBI-like %, CPITN, and calculus per sextant** (true CPITN when calculus is recorded; plaque-based modified CPITN always, for the epidemiology study) |
| Q-X3 | Legacy per-tooth furcation column **filled with the highest entrance grade** |
| Q-C1 | Findings **mixed**: per tooth for fracture, non-vital, wear 0–3, inadequate prosthetics; per patient for the rest |
| Q-U1 | **Two new tabs**: "Anamneza" after Preiskovanec, "Klinični izvid" after probing |
| Q-A1 | Medication count **entered**; 0/1/2+ band and class sum derived |
| Q-A2 | Diabetes: yes/no → type, controlled, **optional HbA1c + date**, ever measured glucose |
| Q-A3 | Items **tagged patient-reported vs clinician**; patient mode later |
| Q-H1 | PPD bands: **both sets** (<4, 4–<6, ≥6, plus ≥5 and ≥5.5) |
| Q-H2 | All teeth, **plus 28-tooth columns** |
| Q-H3 | Stage I–IV and grade A–C stored as text (default, not asked) |
| Q-H4 | Education: **SOK/KLASIUS** levels; Marhl 1–6 derived |
| Q-H5 | "Kraj bivanja" becomes a **type-ahead over the SURS settlement list**, autofilling region, občina, SURS settlement type, DEGURBA (all editable; free text kept for abroad) |
| Q-H6 | **Height + weight** (measured / self-reported), BMI and ≥25 / ≥30 derived |
| Q-P1 | Ceph: **Steiner, McNamara, Björk/Jarabak, and a cleft/craniosynostosis set** (survey those study folders first) |
| Q-P2 | Ceph files: **images first, DICOM after checking a real file**. Settled 2026-11-30 (Jakob): the clinics here use JPG cephs, so JPG stays the format and DICOM is not built; no public DICOM ceph sample exists to test against. |
| Q-P3 | Photos: **standard ortho set** (face: rest, smile, profile R/L, 45° R/L; intraoral: front, buccal R/L, upper/lower occlusal) + free captioned extras |
| Q-P4/5 | **Perio/anamnesis first**, then pictures; 3D→photo registration a later phase |
| Q-C2 | Head-and-neck cancer = **own "Onkologija" tab**, shown when the patient is flagged on Preiskovanec; trismus and xerostomia stay in Klinični izvid for everyone |
| Q-C3 | Oncology **phase is its own field** (pre-treatment / during RT / after RT) with RT dates; months since RT end computed; exam type unchanged |
| Q-C4 | Dry mouth: **yes/no + 0–10 severity always**; the **Xerostomia Inventory** (11 items) as an optional questionnaire |
| Q-C5 | Radiotherapy: **full dosimetry** — dates, total dose, fractions, technique, plus mean/max doses to mandible, parotids, oral cavity; teeth in the high-dose field on the chart |
| Q-C6 | **No contact data** (no phone) |
| Q-C7 | Trismus (MIO) and xerostomia (CODS) **in slice 10**; the oncology tab as **slices 10a–10c**, after Part A and before Part B |

## Vertical slices (build order)

Every slice: model + UI + workbook columns + report section + Node tests + headless check + guide update, then a commit (push on request).

**Part A — periodontal, anamnesis, findings**
1. **Perio summaries**: PPD mean/max and both band sets, furcation counts, legacy furcation = max entrance, teeth present (+28 basis) shown; FDI Q7 from BOP.
2. **Extra indices**: API, SBI-like %, calculus per sextant input, CPITN (true + modified) and treatment need.
3. **Anamneza tab I**: body (height, weight, measured/self, BMI), education (KLASIUS), occupation, marital status, smoking (→ FDI Q3), diabetes (→ FDI Q4); patient-reported tags.
4. **Anamneza tab II**: systemic diseases, pregnancy, immune, other; medications (yes/no, count, class boxes, names/doses, notes).
5. **Anamneza tab III**: oral hygiene and care (brushing, fluoride paste, mouthwash, interdental brush, floss, dentist visits, cleanings, periodontist before, GP visits, complaint duration).
6. **Settlement lookup**: source and licence check of the SURS/GURS lists; type-ahead; autofill region, občina, settlement type, DEGURBA.
7. **Recession + CAL** per site; summaries extended (REC mean/max, CAL mean/max, interdental CAL).
8. **Mobility** per tooth (Miller 0–3) + **missing-tooth cause** on ICDAS; FDI Q5 from the cause.
9. **Staging panel**: worst bone loss % + tooth, vertical defect, complexity factors; suggested stage/extent/grade with reasons; final selects; tested on AAP/EFP case examples.
10. **Klinični izvid tab**: per-tooth chart (fracture, non-vital, wear, inadequate prosthetics) + per-patient items; inadequate fillings pre-ticked from code 7; 3D overbite/molar relation shown as hints; **trismus** (MIO mm, band, three-finger fallback, lateral/protrusion, pain) and **xerostomia** (yes/no + 0–10, CODS 10 signs with score and band, optional saliva flow); Xerostomia Inventory as an optional questionnaire.

**Part C — oncology (head and neck)**
10a. **Onkologija tab I**: patient flag on Preiskovanec; diagnosis (ICD-10, site, TNM + edition, histology, p16/HPV); surgery, radiotherapy (dates, dose, fractions, technique, dosimetry), chemotherapy; referring department, personal dentist; exam phase + months since RT end.
10b. **Plan charts**: extraction plan before RT (with reason) and plan after treatment (fill / crown / endo / extract / monitor) on the tooth chart; teeth in the high-dose field.
10c. **Prevention and complications**: remineralisation agents and instruction; mucositis (WHO 0–4), osteoradionecrosis (site, stage), candidiasis, taste change; referrals; instructions/opinion; report section.

**Part B — pictures**
11. **2D measuring view + telerentgen** (JPG/PNG), ruler calibration, Steiner list; storage by SHA-256, in the bundle, report picture.
12. McNamara and Björk/Jarabak lists.
13. Survey of the cleft and craniosynostosis folders → group ceph set.
14. **Photo slots** (standard ortho set + extras); measuring without scale or with a ruler.
15. **Scale from a 3D measurement.**
16. ~~DICOM telerentgen, after a real file.~~ **Closed 2026-11-30**: the clinics use JPG cephs (Jakob, Q-P2), which the Telerentgen tab has read since slice 11.
Later phase: 3D→photo registration (PnP), head-scan profile over the ceph.
