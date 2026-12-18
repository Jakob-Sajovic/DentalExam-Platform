# DentalExam Platform — Dentalni pregled s 3D skeni

Dental examination data entry, saving, loading and PDF report generation, extended with
**3D surface scans** (Artec head scans, TRIOS intraoral scans) and preset landmark
measurements. UI language is **Slovenian**.

The same application ships as **two front-ends** built from one source tree:

| | Excel add-in | Standalone app (PWA) |
|---|---|---|
| Runs in | Excel (desktop, web, tablet via Excel Online) | Any modern browser; installable to the home screen |
| Needs Excel | yes | no |
| Data lives in | the host workbook | the device (IndexedDB), exported to `.xlsx` |
| Works offline | no | yes, after first load |
| Install | sideload `manifest.xml` | open the URL, "Add to Home Screen" / install |

Both write **byte-compatible `.xlsx`**, so `DentalCompiler` / `dental_compiler.py` reads
output from either without changes.

**Live:** [https://jakob-sajovic.github.io/DentalExam-Platform/](https://jakob-sajovic.github.io/DentalExam-Platform/)

| URL | What |
|---|---|
| `…/` | chooser page — links to both front-ends and the manifest |
| `…/taskpane.html` | Excel add-in task pane |
| `…/pwa/` | standalone app |
| `…/manifest.xml` | add-in manifest for sideloading |

## Features

**Tab order (plan P2, 2026-12-03):** Začetek, Preiskovanec, Anamneza, Stomatološka anamneza, Ekstraoralni pregled, Ustna sluznica, VPI/GBI, Zalivke, ICDAS, Ohranjenost/anomalije, Endodontija, Parodontalni status, Parodontalna diagnoza (bone loss per tooth, staging, CPITN, prognosis per tooth since P8), Protetika, Okluzija, Onkologija, RTG, Telerentgen, Fotografije, 3D, Vprašalniki (OHIP-49, FDI; CHASQ and RS-14 since P13), Načrt zdravljenja (since P14), Opombe, Shrani. Only the panels moved; the data model, workbook columns and saved files are unchanged. Every tab part is a registered component (`src/model/components.ts`), the base for profiles.

- **Patient data** — date, name, surname, anonymized code, examiner; **exam type** (kontrolni, ortodontski specialistični, kirurški specialistični, začetni, celostni) and an optional exam number
- **Demographics** — sex, birth date (fills the age), residence, settlement type, statistical region; **dentition** (infant / primary / mixed / permanent) set once per patient drives every chart, index and the 3D landmark list; **"Kraj bivanja" is a type-ahead over the SURS list of 6,039 settlements** that fills in the občina, the statistical region and the municipality's degree of urbanisation (DEGURBA), and the SURS settlement type (5 levels, computed from the list year's population and SURS's urban-settlement list, split at 3,000), all editable, with free text kept for places abroad
- **Anamnesis (Anamneza)** — height and weight (measured or self-reported) with BMI and the ≥25 / ≥30 bands; education as a KLASIUS-SRV category (level and the Marhl study's 1–6 derived); occupation status and job; marital status; smoking (status, cigarettes per day, years, years since quitting) filling FDI Q3; diabetes (type, controlled, optional HbA1c + date, ever measured glucose) filling FDI Q4; other systemic diseases and pregnancy (yes/no each, Marhl's any-disease flag derived); medication (yes/no, count with 0/1/2+ derived, 15 class boxes with MRONJ and gingival-overgrowth warnings, names and doses, notes); oral hygiene and care (brushing per day, fluoride toothpaste, mouthwash, interdental brush and floss with Marhl's 0/1/2 and the two combined, dentist and family-doctor visits per year with the epidemiology study's bands and an "only when in trouble" answer, professional cleanings, periodontist before, complaint duration); each item tagged patient-reported or clinician **Since 2026-12-08 (plan P3):** on Anamneza the UKCL health questionnaire (OB 4729) items: allergies with substance boxes, the safety questions (doctor and hospital in the last two years, anaesthesia complications, bleeding disorder, head and neck radiotherapy, infectious disease, transfusion, HIV), the questionnaire's longer disease list (24 items, folded; a heart condition of its first group prints a reminder about antibiotic cover), the expected due date. **Stomatološka anamneza** holds, beside oral hygiene (now with handedness): chief complaint and present illness, pain history (0–10, quality, triggers, relief, duration), previous dental treatment and trauma, diet (meals, sweet snacks and drinks per day), habits (bruxism night / day, nail biting, childhood habits with "until age"), a family-history grid (mother, father, sisters, brothers) and development items (eruption ages, adenoidectomy, tonsillectomy, childhood diseases); its own record (`src/model/dental-history.ts`) and workbook columns `dh_…`.
- **Plaque index (VPI)** and **bleeding index (GBI)** — 4-surface tooth charts, auto-calculated percentages, missing-tooth sync
- **ICDAS assessment** — 5-surface cross-pattern chart, restoration + caries codes, whole-tooth special codes (missing, implant 90/91, code 60 full crown)
- **Fillings (Zalivke)** — brush editor over the ICDAS restoration codes; the tab comes before ICDAS, which then shows the codes as already filled
- **Probing depths** (tab Parodontalni status; staging and CPITN on Parodontalna diagnoza) — 6 sites per tooth, BOP, furcation per entrance, colour-coded charts; **periodontal wound** by the Skalerič 2012 method (total, inflammatory burden, bleeding wound); **periodontal summaries** (PPD mean/max, sites by band <4 / 4–<6 / ≥6 plus ≥5 and ≥5.5 mm, furcation entrances by grade, teeth present also on the 28-tooth basis); **recession per site** (−5…+15 mm) with **CAL = PPD + REC** (mean/max, interdental max with its tooth); **mobility** per tooth (Miller 0–3) and the **cause of each missing tooth** on the ICDAS tab, which answers FDI Q5; **staging panel** (2018 AAP/EFP stage, extent and grade suggested with the reasons, from interdental CAL or radiographic bone loss, depths, furcation, mobility, teeth lost to periodontitis, opposing pairs, clinician complexity items, bone loss / age, smoking and diabetes; the clinician accepts or overrides, both are stored); **API, SBI and CPITN** (true, with calculus per sextant, and the epidemiology study's modified version)
- **Extraoral examination (Ekstraoralni pregled, plan P4, 2026-12-08)** — vital signs (pressure with a 140/90 flag, pulse, temperature); face shape, asymmetry and profile; lymph nodes, thyroid, salivary glands, extraoral swelling and fistula; TMJ signs per side with "no findings", opening path with its side, masticatory muscles; jaw movements and trismus (FindingsData, now with retrusion); orofacial functions (lip contact, breathing, swallowing, chewing, speech by sound group, habits, forced bite); its own record (`src/model/extraoral.ts`) and workbook columns `eo_…`
- **Treatment plan (Načrt zdravljenja, plan P14, 2026-12-15)** — its own tab after Vprašalniki. A tooth chart with the seven per-tooth columns and the 31 legend codes of the SKUPNI 2021 protocol grid (hygiene phase, extraction, preventive, filling, endodontics, periodontal, fixed prosthodontics), several codes and a note per tooth. **Several teeth at a time**, also by quadrant. What can be planned depends on the place (tooth, retained root, gap, pontic, implant, unerupted tooth); a tooth marked missing keeps only what still fits. The program never fills in a plan: it shows the **findings of the other tabs** beside the tooth, suggests only an extraction already planned on Onkologija and a marked overhang (dashed), and warns without blocking (bone surgery in the high-dose field or with antiresorptives, extraction together with a conserving treatment, a complete prosthesis over teeth that stay). **Removable prosthesis per jaw** (ZTP / STP / ZPP / SPP, the Kennedy class read from Protetika). General part: systemic phase, description, recall in months. Own record (`src/model/treatment-plan.ts`), workbook columns `tp_…`, a report grid with the columns in use and the codes explained.
- **CHASQ and RS-14 on Vprašalniki (plan P13, 2026-12-14)** — two folded parts below OHIP-49 and FDI, filled by the person answering; each item is drawn whole (its text, one button per answer, the meaning of both ends), a second tap takes an answer back. **Three forms each**: the person examined (CHASQ: Mladostnik) and **two parents** (Starš 1, Starš 2), each with their own answers, so all can answer at one exam. A parent's form is headed by the parent's **basic data** (relation, name, surname, date of birth, code; all optional), kept in one shared record, so it is entered once for both questionnaires. **CHASQ-SI** (15 items, 10…0): the examiner picks the **condition** (shiza / kraniosinostoza / brez); the wording is word for word from the team's three templates. Item 15 (how noticeable the condition is) is not asked without a condition, nor of a parent for craniosynostosis (no template has that wording), and then counts as missing. Scores follow `CHASQ_vrednotenje.xlsx`: group 1 = items 1–6, 8, 13, 15; group 2 = items 7, 9–12, 14; missing answers prorated per group; total = the two groups. The condition is only suggested: craniosynostosis from Anamneza, a cleft from the 3D record or the Huddart–Bodenham cleft side. **RS-14** (14 statements, 1–7, a self-rating): the total 14–98 only when all 14 are answered; no score bands. Each questionnaire prints in the report once it has an answer, per respondent. Workbook: 73 `chasq_…`, 48 `rs14_…` and 10 `par1_…` / `par2_…` columns. Components `chasq`, `rs14`.
- **Profiles (plan P16, 2026-12-16)** — which tabs and parts are shown and in what order, what a new examination starts with, and the examiner's name, position and institution. Eight read-only presets, own profiles with an editor, export / import as `.json` (the examiner's data only when asked for). Hiding never deletes: the report prints the shown parts in the profile's order, and Shrani names hidden parts that hold data and can print them. Each examination is stamped with the profiles it was edited with (`profile`, `profile_hidden`), so an empty field of a hidden part reads "not assessed". `src/model/profiles.ts`, `src/storage/profile-store.ts` (localStorage, both targets), `src/tabs/profile-layer.ts`. Since 2026-12-18 a profile also orders the parts inside a tab (`compOrder`; drawn with CSS `order` in `src/tabs/components-dom.ts`, because the stacked controllers listen inside their own boxes; the report follows where a part is its own section), and a popup (`src/tabs/start-guard.ts`) answers a tap on a tab that has no open examination or no name / code yet. A part is every block that means something by itself (92 parts since 2026-12-18; `RETIRED_COMPS` in `src/model/components.ts` reads the ids of the eight blocks that were split).
- **Password of a profile (plan P16c, 2026-12-17, standalone app only)** — envelope encryption, AES-256-GCM (`src/crypto/lockbox.ts`): a random profile key, wrapped by the password and by a 24-character recovery code (PBKDF2, 600,000 rounds), wraps the key of each examination, picture, scan and `.dentx`. Neither the password nor the code is stored. **Locked on the device:** examinations (`src/pwa/local-sessions.ts`) and their files (`src/pwa/pwa-scan-files.ts`); other profiles see only how many there are. **Files:** such a profile saves only locked `.dentx` (format 2 in `src/pwa/bundle.ts`), never `.xlsx`; the PDF is not locked. **App lock** (`src/pwa/app-lock.ts`): asks at the start, by the button in the top bar, and by itself after 15 minutes without use (5–60 or never, per profile); locking saves, reloads the page so that nothing stays in memory, and returns to the same examination and tab. A changed password or code makes a new profile key; only the small wrapped keys are written again, and an interrupted change goes on at the next unlock. **Study key** (`src/crypto/study-key.ts`, RSA-OAEP 3072): the public part in a profile lets the coordinator's private part open that profile's bundles and collect them into one `.xlsx` (`src/pwa/study-screen.ts`). **The Excel add-in does not use a profile with a password** (Jakob, 2026-12-17), because Excel saves the workbook unlocked.
- **Joining examinations (2026-12-16, standalone app only)** — two or more examinations of one person, from the device or from `.xlsx` / `.dentx` files, become one new, more complete examination; the originals stay. `src/model/data-units.ts` assigns every field to one unit: answers complete each other field by field, charts and measurements are always taken whole from one examiner, and anything that disagrees is the user's choice. Checks that it is the same person, and records what came from whom (`joined_from`, `joined_text`). `src/model/join.ts`, `src/pwa/join-layer.ts`.
- **Congenital anomalies on Anamneza (2026-12-16)** — the one place for the diagnosis (`src/model/congenital.ts`): **cleft** with type, side and the graded LAHSHAL code of the team's register (`L3A3H3S3H0A0L0`, which sets type and side), **craniosynostosis** with the fused sutures (type COR / MET / SAG …, affected side), **syndromes** and the Robin sequence, genetic testing, **other congenital anomalies** by system (the heart one is the disease list's congenital heart defect). What depends on it follows by itself (`congenital-links.ts`): the CHASQ form, the Huddart–Bodenham cleft side, the infant landmark list and the affected-minus-healthy eye width on 3D, the cleft / craniosynostosis set on Telerentgen. Their own fields are used only while Anamneza has no answer. Columns `anam_cleft…`, `anam_cranio…`, `anam_syndrome…`, `anam_genetics…`, `anam_congenital_other…`; `anam_craniosynostosis` is kept.
- **Caries risk on ICDAS (plan P12, 2026-12-14)** — at the bottom of the ICDAS tab: the number of **new carious lesions in the last year**, the examiner's **level** (nizko / srednje / visoko) and a note. The program only **suggests** a level (dashed button): it reads the new lesions, the **teeth with caries now** (K on the KEP chart unless marked inactive, plus cavitated root lesions) and the **sweet intakes between meals** from Stomatološka anamneza (frequent above 3 a day); high at 3 or more lesions or any lesion with frequent sugar, medium at one or two lesions or frequent sugar alone, low only when all three are known and clean. Missing inputs are named. The report prints the section only when the examiner entered something. Its own record (`src/model/caries-risk.ts`), columns `cr_…`
- **Plaque indices on VPI/GBI (plan P11, 2026-12-11)** — under the VPI and GBI charts, three folded sections: the **Silness–Löe Plaque Index** 0–3 per surface (mesial, distal, buccal, oral) or for the whole tooth, with a score brush and the 1964 scale; tooth score = mean of its surfaces, index = mean of the teeth; **IPMP** (interdental plaque) and **ISK** (sulcus bleeding) + / − per interdental space, % of the spaces assessed. An interdental space lies between neighbouring teeth of one jaw on the VPI chart (a missing tooth leaves a gap; implants count, pontics do not; in a mixed dentition the primary tooth stands in its column). Unscored never counts as 0 (one tap fills the rest with 0 / −); nothing is derived from VPI / GBI. Workbook columns `ix_…` (Silness–Löe as `16:m0d1b2o3`, spaces as `17/16:1, 16/15:0`); report sections after GBI.
- **Ustna sluznica (plan P10, 2026-12-11)** — the mucosa **by site** (lips, buccal mucosa, gingiva and alveolar mucosa, hard and soft palate, pharynx, tongue, floor of mouth), each Normalna / Spremenjena, with **changes** under a changed site (type from the removable prosthodontics protocol's list, colour, side, size in mm, note; up to 30); a "rest normal" button; **site items** (labial frenula, buccal normal variants, torus palatinus, incisive papilla, soft palate, gag reflex, tonsils, tongue size / surface / papillae, lingual frenulum, torus mandibularis, floor-of-mouth palpation) that suggest "Spremenjena" where they are abnormal; the **gingiva** (phenotype, surface, deposits); xerostomia stays below. The old soft-tissue yes / no follows the grid (`find_soft_tissue` carries the derived answer), older exams show their stored answer. Its own record (`src/model/mucosa.ts`), columns `muc_…` (`muc_changes` = `tongue:left:ulceration:red:5, …`, notes in `muc_change_notes`)
- **Protetika (plan P9, 2026-12-10)** — the **Kennedy class** per jaw computed from the shared tooth chart (Applegate: a missing third molar is not considered, a present one is; implants and pontics count as teeth; permanent dentition only), with the examiner's override (I–IV, edentulous, no gap; modifications) kept separately; **existing dentures** per jaw (type, age, retention, hygiene, with a non-blocking hint when the type disagrees with the chart); the **edentulous ridge** per jaw (mucosa, form, undercuts, resorption), asked for a jaw with a gap or a denture; **freeway space** in mm. Its own record (`src/model/prostho.ts`), columns `prost_…` (e.g. `prost_kennedy_lower_override` = `II/1`, computed `prost_kennedy_lower_computed`, `…_class`, `…_mod`, `…_source`, `…_gaps`)
- **Parodont split (plan P8, 2026-12-10)** — **suppuration** per probing site (a "Supuracija" tick beside BOP on Parodontalni status); on Parodontalna diagnoza a **radiographic bone loss chart per tooth** (mesial / distal as a fraction of the root 0 ¼ ⅓ ½ ⅔ ¾ or a typed %, horizontal / vertical) whose worst permanent tooth feeds staging and grade (the old single manual value is kept and used only while there are no per-tooth entries; a vertical defect only suggests the "≥ 3 mm" answer), and a **prognosis chart per tooth** (1 dobra, 2 ugodna, 3 slaba, 4 brezupna, with the periodontal protocol's criteria) with general and local factor hints read from the other tabs (PD, CAL, BOP, pus, mobility, furcation, bone loss, ICDAS 7, caries, overhang, inadequate prosthetics, root filling, PAI; age, smoking, diabetes, bruxism), never set automatically; an "overhanging margin" tick per tooth. Its own record (`src/model/perio-dx.ts`), columns `pdx_…` (e.g. `pdx_bone_m` = `16:50V, 21:33`) plus `staging_bone_loss_used_pct`, `…_tooth`, `…_source`
- **Endodontija per tooth (plan P7, 2026-12-09)** — vitality yes / no suggested from the cold test and EPT until answered (any response = vital), percussion, apical palpation, root filling, periapical lesion (suggested from PAI 3+), PAI 1–5, pulpal and periapical diagnosis from the endodontic protocol list, developmental defect; a hint when the diagnosis does not fit; the pre-P7 non-vital flag reads as the answer "no"; the KEP totals from the ICDAS tab. Its own record (`src/model/endo.ts`), columns `endo_…` (one cell per item, e.g. `16:4, 46:2`)
- **KEP / DMFT and simplified caries (plan P6, 2026-12-09)** — a K / E / P / Z chart on the ICDAS tab with KEP for permanent and kep for primary teeth: values computed from ICDAS where it is filled (caries code 3+ = K, restoration 3–8 = P, 97/91/93 = E, retained root = K), entered by tap elsewhere; caries activity +/−; E / missing for another reason / not erupted go through the shared tooth presence (ICDAS 97 / 98 / 99); a full / simplified mode per exam folds the ICDAS chart away. Its own record (`src/model/dmft.ts`), columns `kep_…`
- **Erosive wear, BEWE (plan P6, 2026-12-09)** — on Ohranjenost/anomalije: 0–3 per surface (vestibular, occlusal / incisal, oral), sextant maxima without third molars, the cumulative score 0–18 and its risk level once every sextant with teeth is scored. Its own record (`src/model/bewe.ts`), columns `bewe_…` (scores as `16:b1o2l0`)
- **Occlusion (Okluzija, plan P5, 2026-12-08)** — Angle class per side for molars and canines with half classes (patient value = the worse side), class II division, primary terminal plane per side; overjet and overbite in signed mm with categories; upper and lower midline shift and the discrepancy; guidance per side; crowding and spacing by jaw and segment (IKS / TKS), collapsed support zone per quadrant, course of tooth exchange; arch form; the per-tooth grids of the first orthodontic exam OB 4924 (anterior crossbite, sagittal D / S / M, transverse S / K / BN / ON, vertical open bite mm) with the quadrant cross; the Huddart–Bodenham score per maxillary unit (mHB or original, cleft side, totals and anterior / posterior / cleft-side subscores); dental age with the gap to the chronological age; panoramic findings, summary and functional diagnosis, triage. The single Angle class and open / deep bite of older exams stay readable and can be copied over once. Its own record (`src/model/occlusion.ts`) and workbook columns `oc_…` (grids as `position:value`)
- **Clinical findings** — one data record edited on several tabs (split 2026-12-02, regrouped 2026-12-03): **Ohranjenost/anomalije** (fracture and wear chart, per-patient items), **Endodontija** (non-vital chart until P7; now its own record), **Protetika** (inadequate prosthetics chart), **Ekstraoralni pregled** (trismus), **Ustna sluznica** (xerostomia; the soft-tissue text is the notes field of the mucosa grid since P10), bruxism on **Stomatološka anamneza**; per-tooth charts (fracture, non-vital, wear 0–3, inadequate prosthetics, kept consistent with missing teeth, implants and pontics); per-patient items (inadequate fillings suggested from ICDAS code 7, erosion, abrasion, fistula, position anomalies, crowding, occlusal trauma, bruxism, soft-tissue pathology with text); the single Angle class, open and deep bite and the functional diagnosis are edited on Okluzija since P5; **trismus** (MIO with the ≤ 35 mm flag and bands, three-finger fallback, excursions, pain) and **xerostomia** (dry mouth and 0–10 severity, Challacombe CODS with score and band, saliva flow, optional Xerostomia Inventory)
- **Oncology (Onkologija, head and neck)** — shown while the patient is marked oncological on Anamneza (under the systemic diseases): ICD-10 with the site filled in from the code, TNM (c/p/yp, edition), histology, p16/HPV; surgery, radiotherapy (dates, dose, fractions, technique, organ doses) and chemotherapy; referral; exam phase suggested from the dates, months since the end of RT; per-tooth extraction plan before RT (with reason), plan after treatment and teeth in the high-dose field, with healing-time and osteoradionecrosis warnings; prevention (remineralisation agents, instruction), complications (WHO mucositis, candidiasis, taste change, osteoradionecrosis with site and Notani stage, MRONJ risk read from the anamnesis, a radiation-caries hint from ICDAS), referrals and the opinion. No patient contact data
- **Radiographs (RTG)** — composite or partial mode with tooth-range picker per film and radiographic opinion
- **Patient leaflets** (standalone app only) — on Opombe, pick ready-made leaflets (library still empty) or upload a PDF; they are appended to the report PDF in the chosen order (pdf-lib), travel in the .dentx bundle, and are listed in `notes_materials`
- **Root caries**, **notes**, **FDI questionnaire** (Q1–2 from demographics, Q3–4 from the anamnesis, Q5–8 auto-calculated; Q7 from BOP, Q7–8 unanswered without probing), **OHIP-49**
- **Telerentgen** (standalone app only) — lateral cephalogram (JPG/PNG) with ruler calibration (two taps + mm), tap-to-place landmarks with zoom and pan, the Steiner, McNamara and Björk–Jarabak analyses and a cleft / craniosynostosis set (switched on as needed, shared landmarks entered once) with norms, the ANB skeletal class and the Björk/Jarabak growth pattern, signed distances independent of the facing side; the original stays on the device by SHA-256 and travels in the `.dentx` bundle; report picture with the points and lines
- **Fotografije** (standalone app only) — the standard orthodontic photo set (face at rest and smiling, profiles, 45° views; intraoral front, buccal, occlusal) plus captioned extras; free distance, angle and ratio measurements on each photo, mm via a ruler in the picture or from a distance between two points placed on a 3D scan; each photo can be left out of the report; originals by SHA-256 on the device and in the `.dentx` bundle
- **3D scans** (standalone app only) — Artec head scans and TRIOS intraoral scans in a three.js viewer; landmark lists by dentition and cleft taken from the group's studies (the head list, still a draft, has 28 points and 34 measurements since plan P15, 2026-12-15: the craniosynostosis study's heights, widths, lip heights, angles and indices, without its undefined midline point S; right and left are always the patient's, and swapped pairs are pointed out); distances, angles, ratios, point-to-line and occlusal-frame bite measures, drawn as coloured lines; FDI **tooth labels** linked with missing teeth; **linked points** shared between the jaw and bite panels; mesh files stay on the device (IndexedDB, SHA-256)
- **Report pictures** — fixed views of each scan with the visible points, lines and tooth labels, retaken automatically
- **Examination bundle (.dentx)** — one file with the workbook, all scan files and the telerentgen original, optional AES-256 password; always locked under a profile with a password
- **Persistence** — worksheet rows with a split JSON backup (`_json` … `_json_6`), or IndexedDB + `.xlsx` export
- **PDF reports** — one section per tab, **in the tab bar's order** (`REPORT_SECTIONS` in `report-generator.ts`, keyed by tab id, so a tab without a report entry does not compile); sections without data are left out

**Planned next:** all planned slices are done (slice 16, DICOM, closed 2026-11-30: cephs are JPG). Next: the variables the 6th-year student protocols record that the platform lacks ([`docs/PROTOCOL_GAPS.md`](docs/PROTOCOL_GAPS.md)), report structures, then a customization layer (user profiles with chosen and reordered tabs, specialty presets, a student profile that picks a protocol, with an optional tutorial). Later phase: 3D→photo registration and the head-scan profile over the ceph — see [`docs/PLAN_parodont_anamneza.md`](docs/PLAN_parodont_anamneza.md).

## Architecture

Only the landing and save tabs ever touched Excel. They now depend on a **`SessionStore`**
port (`src/storage/session-store.ts`); every other tab is host-agnostic and shared verbatim
between the two front-ends.

```
src/storage/session-store.ts   the port: save / loadFromHost / loadFromFile + UI labels
src/storage/excel-store.ts     add-in implementation (host workbook)
src/pwa/pwa-store.ts           standalone implementation (IndexedDB + .xlsx download)
```

Serialization is a **single pure module** driven by two hosts:

```
src/excel/session-codec.ts   PURE session <-> sheet-row serialization (1502 columns)
src/excel/excel-io.ts        drives the codec through the Office JS API
src/pwa/workbook.ts          drives the SAME codec through SheetJS
```

> **Change the codec, never one side only** — that is what keeps the two outputs
> byte-compatible and `DentalCompiler` working.

### Standalone app specifics

- **Autosave** to IndexedDB 1.5 s after any change, plus on `pagehide` and `visibilitychange`.
- An examination exists **only on the device** until exported; the landing list flags
  un-exported sessions with a red *"ni izvoženo"* badge and a warning count.
- **Service worker** (`src/pwa/static/sw.js`) caches the app shell for offline use.
  Examination data never passes through it. The cache name carries the build id, so a
  redeploy replaces the old cache and the app shows an update banner.
- `PWA_BUILD_ID` (a timestamp) is injected into both `sw.js` and the bundle
  (`__PWA_BUILD_ID__`), and is displayed in the status bar as `različica …`. Quote it in
  bug reports.
- The PWA entry deliberately **bundles its own core-js/regenerator** instead of sharing the
  root `polyfill.js`: a service worker at `pwa/sw.js` can only intercept requests under
  `pwa/`, so a root-level polyfill would break offline mode.

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or later)
- npm (included with Node.js)

## Setup

```bash
cd DentalExam
npm install
```

## Development

Start the local dev server with HTTPS on port 3000:

```bash
npm run dev-server
```

- **Add-in:** sideload in Excel — `npm start` (Windows), or upload `manifest.xml` via
  Insert > Office Add-ins > Upload My Add-in. On Mac see
  [Microsoft's sideloading guide](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac).
- **Standalone app:** open `https://localhost:3000/pwa/`. A service worker needs a secure
  context, so plain `http://` on a LAN IP will silently run without offline support.

## Build

```bash
npm run build
```

Output goes to `dist/`, containing both front-ends. The production build replaces
`localhost:3000` URLs in the manifest with the GitHub Pages production URL configured in
`webpack.config.js`.

> `clean: true` wipes `dist/` on every build — do not keep anything of your own in there.

## Deployment (GitHub Pages)

One deploy publishes the chooser page, the add-in and the standalone app together:

```bash
npm run deploy      # = npm run build && node node_modules/gh-pages/bin/gh-pages.js -d dist
```

Notes:

- Run from **PowerShell** on Windows (`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`
  first). `npx gh-pages -d dist` does not work on this machine, which is why the script calls
  the binary directly.
- Enable GitHub Pages in repo settings (Settings > Pages > Source: `gh-pages` branch) if not
  already enabled.
- **Distributing the add-in:** users download `manifest.xml` from the GitHub Pages URL and
  sideload it:
  - **Desktop Excel:** Insert > Get Add-ins > Upload My Add-in > Browse to `manifest.xml`
  - **Excel Online:** Insert > Office Add-ins > Upload My Add-in
  - **Android tablet:** open the spreadsheet in Excel Online via Chrome (toggling Chrome's
    **"Desktop site"** on or off often decides whether the pane loads)
  - **Admin deployment:** upload the manifest in the
    [Microsoft 365 admin center](https://admin.microsoft.com/) under Integrated Apps
- **Distributing the standalone app:** send users the `…/pwa/` URL. Installed apps pick up a
  redeploy on their own and offer an *Osveži* banner.

### Slovenian end-user documentation

- [navodila-samostojna-aplikacija.html](navodila-samostojna-aplikacija.html) — the main guide,
  published as `…/navodila.html`: installation, files, profiles, passwords, every tab, the study
  coordinator's part, troubleshooting. Written by topic, not by date: change the text in place.
- [Navodila za uporabo — samostojna aplikacija.docx](Navodila%20za%20uporabo%20%E2%80%94%20samostojna%20aplikacija.docx)
  — the same text in Word, made from it with `tools/guide-to-word.py`; do not edit it by hand
- [Navodila za uporabo.docx](Navodila%20za%20uporabo.docx) — the Excel add-in and the data
  compiler; refers to the main guide for the tabs
- [Navodila za namestitev dodatka.docx](Navodila%20za%20namestitev%20dodatka.docx) — add-in
  installation only

## Project Structure

```
DentalExam/
  src/
    index.html               — chooser page served at the site root
    taskpane/
      taskpane.html          — add-in shell (tab container + panels)
      taskpane.ts            — add-in entry point, tab registration, bootstrap
      taskpane.css           — all shared styling
    tabs/                    — host-agnostic, shared by both front-ends
      tab-manager.ts         — tab switching & lifecycle
      tab-landing.ts         — session management (new/load/close), takes a SessionStore
      tab-patient.ts         — patient demographics
      tab-anamnesis.ts       — anamnesis: body, social, smoking, diabetes (fills FDI Q3–4), diseases, medication, allergies, safety questions
      tab-dental-history.ts  — Stomatološka anamneza: complaint, pain, previous treatment, diet, habits, family, development
      tab-extraoral.ts       — Ekstraoralni pregled: vital signs, face, neck and glands, TMJ, orofacial functions
      tab-occlusion.ts       — Okluzija: Angle per side, overjet/overbite, midline, space, per-tooth grids, Huddart–Bodenham, dental age, triage
      tab-endo.ts            — Endodontija: per-tooth vitality, tests, root filling, lesion, PAI, diagnosis, KEP totals
      tab-dmft.ts            — KEP / DMFT chart and simplified caries, hosted by the ICDAS tab (which also holds the full / simplified switch)
      tab-caries-risk.ts     — caries risk at the bottom of the ICDAS tab: new lesions, the suggestion, the examiner's level
      tab-bewe.ts            — BEWE erosive wear per surface, stacked under the findings on Ohranjenost/anomalije
      tooth-grid.ts          — the tap-a-tooth chart markup shared by findings, KEP and BEWE
      bound-form.ts          — fields bound by attribute to a path in a record (shared by the three tabs above)
      tab-plaque-bleeding.ts — VPI & GBI charts with missing-tooth buttons
      tab-plaque-indices.ts  — VPI/GBI lower part: Silness–Löe, IPMP and ISK sections (makePlaqueBleedingTab)
      tab-icdas.ts           — ICDAS assessment with special codes & code 60
      tab-probing.ts         — probing depths, recession, BOP, suppuration, mobility & furcation
      tab-perio-dx.ts        — Parodontalna diagnoza: the tab's three parts (makePerioDxTab), staging panel and CPITN
      tab-perio-teeth.ts     — Parodontalna diagnoza: the bone-loss and prognosis tooth charts
      tab-prostho.ts         — Protetika: Kennedy class with the override (top), dentures, ridge, freeway space (bottom), around the inadequate-prosthetics chart (makeProsthoTab)
      tab-mucosa.ts          — Ustna sluznica: sites with their changes, site items, gingiva, above the xerostomia part (makeMucosaTab)
      tab-radiographs.ts     — 10-film periapical mount, import, rotate, captions
      tab-notes.ts           — free-text notes
      tab-ohip.ts            — OHIP-49 questionnaire
      tab-fdi.ts             — FDI Periodontal Disease Profile (auto-calc)
      tab-chasq.ts           — CHASQ-SI: condition, a form for the adolescent and each of two parents, scores as in the team's workbook
      tab-rs14.ts            — RS-14: 14 statements 1–7, a form for the person examined and each of two parents, the total when all are answered
      parent-header.ts       — the basic-data header of a parent's questionnaire form (shared parents record)
      tab-questionnaires.ts  — the Vprašalniki tab: OHIP, FDI, CHASQ, RS-14 stacked (makeQuestionnairesTab)
      tab-treatment-plan.ts  — Načrt zdravljenja: tooth chart with the plan codes (one or several teeth), prosthesis per jaw, general part
      scale-items.ts         — one questionnaire item with its whole scale and both anchors; the two-click reset
      tab-save-report.ts     — save & summary view, takes a SessionStore
    storage/
      session-store.ts       — the storage port both front-ends program against
      excel-store.ts         — Excel implementation of the port
    model/
      types.ts               — TypeScript interfaces (session, tooth data, FDI, radiographs)
      constants.ts           — ICDAS codes, OHIP domains, tooth arrays, tab & RTG slot defs
      session.ts             — singleton session state, cross-tab tooth sync
      anamnesis.ts           — anamnesis model, BMI, KLASIUS-SRV levels, FDI Q3–4, workbook columns
      dental-history.ts      — dental history model (pain, previous treatment, diet, habits, family grid, development), workbook columns dh_…
      extraoral.ts           — extraoral exam model (vital signs, face, glands, TMJ, orofacial functions), workbook columns eo_…
      occlusion.ts           — occlusion model (Angle per side, overjet/overbite categories, midline, space, grids, HB scoring, dental age), workbook columns oc_…
      perio-dx.ts            — suppuration per site, bone loss per tooth (worst tooth for staging), prognosis 1–4 and its factor hints, workbook columns pdx_…
      prostho.ts             — Kennedy class from the tooth chart (Applegate) and the override, dentures, ridge, freeway space, workbook columns prost_…
      plaque-indices.ts      — Silness–Löe PI per surface, IPMP / ISK per interdental space, the spaces from the chart, workbook columns ix_…
      mucosa.ts              — mucosa by site, changes per site, site items, gingiva, the derived soft-tissue answer, workbook columns muc_…
      endo.ts                — endodontics per tooth: vitality from the answer or the tests, PAI, lesion, diagnoses, workbook columns endo_…
      dmft.ts                — KEP / DMFT from ICDAS + simplified entries, caries activity, missing via presence, totals, workbook columns kep_…
      chasq.ts               — CHASQ-SI: item wording of the three templates, item 15 rule, group scores with proration, workbook columns chasq_…
      rs14.ts                — RS-14: statements, three respondents, total only when complete, workbook columns rs14_…
      parents.ts             — the two parents who answer questionnaires: relation, name, date of birth, code; workbook columns par1_…, par2_…
      treatment-plan.ts      — treatment plan: the codes of the paper grid, what each place can carry, suggestions, facts and warnings from other tabs, workbook columns tp_…
      caries-risk.ts         — caries risk: the examiner's record, the suggestion from new lesions, KEP, root caries and sugar intakes, workbook columns cr_…
      bewe.ts                — BEWE per surface, sextants, cumulative score and risk level, workbook columns bewe_…
    dental/
      tooth-map.ts           — FDI tooth numbering helpers
      tooth-outlines.ts      — SVG tooth outline paths
      chart-renderer.ts      — interactive tooth chart rendering
    images/
      image-utils.ts         — client-side downscale/re-encode, byte formatting
    excel/
      session-codec.ts       — pure session <-> row serialization (shared by both hosts)
      excel-io.ts            — Office JS API driver for the codec, image sheet handling
    pwa/
      pwa.html / pwa.ts      — standalone shell and entry (no Office.js), autosave, SW wiring
      pwa.css                — standalone-only layout (status bar, update banner, session list)
      pwa-store.ts           — SessionStore implementation: IndexedDB + .xlsx export
      local-sessions.ts      — examinations on the device, open or locked
      profile-keys.ts        — the unlocked profile's key, in memory only
      app-lock.ts            — lock screen, automatic lock, changes of a password
      password-screen.ts, recovery-code.ts, study-screen.ts, block-screen.ts — its screens
      tab-pwa-landing.ts     — landing with the device's session list
      workbook.ts            — SheetJS driver for the codec, download helper
      idb.ts                 — minimal IndexedDB wrapper, no dependencies
      static/                — manifest.webmanifest, sw.js, icons/
    report/
      report-generator.ts    — report HTML (add-in: print window; PWA: in-app layer)
      report-layer.ts        — PWA: report as an in-app layer, PDF share (iOS) / download
      report-pdf.ts          — PWA: rendered report → vector A4 PDF (jsPDF, svg2pdf, autotable)
      fonts.ts               — DejaVu Sans subset embedded in the PDF (standard PDF fonts lack č)
    commands/                — ribbon command page & handlers (add-in only)
  assets/                    — icons and reference images
  manifest.xml               — Office Add-in XML manifest
  webpack.config.js          — build configuration for both targets
  package.json               — dependencies and scripts
```

## Technology

- TypeScript, vanilla HTML/CSS (no framework)
- Office JavaScript API (`Excel.run`, worksheets, ranges) — add-in target
- SheetJS (`xlsx`) + IndexedDB + a service worker — standalone target
- Webpack + Babel (the project builds via **babel**, not `tsc`)
- PDF: add-in via the browser print dialog; standalone app generates the PDF itself (jsPDF)

### PDF in the standalone app

An app installed to the iOS home screen hands `window.open` to Safari (no way back into the app)
and ignores `window.print()`. So the PWA shows the report as a full-screen layer inside the app
and **builds the PDF in the browser**: `report-pdf.ts` walks the report the layer has laid out
(the same HTML the add-in prints) — charts through svg2pdf (vector), tables through
jspdf-autotable with their cell colours, radiographs as JPEGs. On iOS/iPadOS the file goes to the
share sheet (`navigator.share` with files: Save to Files, Print, Mail); elsewhere it downloads,
and *Natisni* (printing the layer) stays available. Patient leaflets chosen on Opombe are
appended after the report pages by `report-merge.ts` (pdf-lib, loaded on demand); a leaflet that
is missing on the device or unreadable is skipped and named, and *Natisni* does not include them. iOS only opens the share sheet from inside the
tap, so the PDF is built when the report opens and the button enables when it is ready.

`pwa/report-pdf.js` is a named on-demand chunk inside the service worker's scope and on its
pre-cache list, so the PDF works offline. The add-in is unchanged.

## Data sources

The settlement list (`src/data/settlements-data.ts`, built by `tools/build-settlements.py`) combines:

- **SURS** (Statistični urad Republike Slovenije), SiStat tables 05C5006S (settlements, municipalities and population on 1 January 2026) and H232S (urban settlements). Vir: SURS.
- **Eurostat**, Local Administrative Units table `EU-27-LAU-2024-NUTS-2024.xlsx`: NUTS 3 region and degree of urbanisation (DEGURBA) of each municipality.

Both allow reuse with the source named; they were joined into one table, and the settlement type is computed from them (see `sursTypeOf` in `src/model/settlements.ts`).

**The list is a 2026 snapshot.** Rebuild it with `python3 tools/build-settlements.py` when SURS publishes a new year (each spring): populations change, settlements are renamed or merged, and the computed settlement type follows the population. Eurostat's LAU file (`LAU_URL` in the script) also gets a new edition every year.

## License

MIT
