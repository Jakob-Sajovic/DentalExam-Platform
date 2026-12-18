# To check with the clinical team

Mirrored in Jakob's vault (`Docs/DentalExam Platform/To check with the clinical team.md`, where the quoted titles are links to the decision notes). Update both together.

Choices made while building that a clinician should confirm, and the technical loose ends. Each slice adds its own items here when it is built. When an item is settled, move it to **Resolved** with the date, who decided and what.

**Status:** *open* = not yet checked; *Jakob OK* = Jakob accepts it, colleagues still to confirm; *resolved* = settled (see the last section).

## For the clinical team

### Plan for new tabs and profiles (decided 2026-12-03, not built yet) — `docs/PLAN_profiles_and_tabs.md`

| ID | Choice to confirm | Status |
|---|---|---|
| V-01 | DMFT/KEP: a tooth counts as **decayed (K)** from **ICDAS caries code ≥ 3** (localised enamel breakdown). Jakob: "probably 3, but make a note to validate this with my clinician colleagues." | Jakob OK |
| V-02 | DMFT/KEP: **missing (E)** = ICDAS 97/98 with the loss cause "caries" only; **filled (P)** = restoration codes 3/4/5/6/8; code 7 (defective restoration) counts as K when caries is present, else P. | open |
| V-03 | CHASQ scoring as in `CHASQ_vrednotenje.xlsx`: items 0–10 (10 = very satisfied); "značilnosti 1. vrste" = items 1–6, 8, 13, 15; "2. vrste" = items 7, 9–12, 14; missing answers prorated per group (sum ÷ answered share). Item 15 ("how noticeable is your cleft / craniosynostosis") is left out for a person without either condition and then counts as missing (prorated). Variants: adolescent, parent, craniosynostosis wording. The licence question is settled (X-05). **Built with P13 (2026-12-14)** from the workbook's formulas; the single choices are rows QU-01…QU-07 and QU-13, QU-14. The scoring and proration are still to confirm. | open |
| V-04 | RS-14 (Wagnild & Young, Slovenian translation by Selič, Miroševič, Klemenc Ketiš): 14 items 1–7, total 14–98. The permission question is settled (X-06). Score bands, if shown, follow the RS-14 user guide (to check against the guide). **Built with P13 (2026-12-14)** without bands, because the guide is not at hand; rows QU-08…QU-10. | open |

### Profiles and joining examinations, plan P16 (built 2026-12-16)

Sources: plan §4 (Jakob's answers of 2026-12-03) and his request of 2026-12-16 (X-13).

| ID | What the app does now | Status |
|---|---|---|
| PF-01 | **The content of the ready-made profiles** is the AI's choice, from the plan's list of 2026-12-03 with the newer parts added: which tabs and parts Splošni pregled, Parodontologija, Zobne bolezni in endodontija, Protetika, Ortodontija and Onkologija show. Each specialist should look at their own. | open |
| PF-02 | **"Shize in kraniosinostoze" is an added profile** (not in the plan): congenital anomalies, speech, occlusion with Huddart–Bodenham, telerentgen, photos, 3D, CHASQ, RS-14. | open |
| PF-03 | **Five profiles start a new examination with the simplified caries entry** (all but COMFORTage, Zobne bolezni and Onkologija), and Onkologija marks the patient as oncological. Both can be changed in the examination. | open |
| PF-04 | **A part added by a later version of the app appears in every profile** until it is hidden there. | open |
| PF-05 | **"Not assessed"** (`profile_hidden`) holds only for parts hidden in every profile the examination was edited with. An examination from before profiles says nothing about it. | open |
| PF-06 | **The parts of a tab can be put in another order** (users, 2026-12-18; arrows beside each part in the profile editor). On screen the order holds everywhere. What is not a part stays where it belongs: the title and a toolbar on top, the help text and summary boxes (the FDI box on Anamneza, "Ponastavi načrt") at the end. **The report follows the order only where each part is its own section** (VPI/GBI, ICDAS, Endodontija, Parodontalni status, Parodontalna diagnoza, Vprašalniki, and BEWE against the rest of Ohranjenost). Where a tab prints as one table (Anamneza, Stomatološka anamneza, Ekstraoralni pregled, Ustna sluznica, Protetika, Okluzija, Načrt zdravljenja, Opombe) the rows keep the app's order; changing that belongs to the report structures (P17). Is that enough for now? | open |
| PF-07 | **A popup when a tab is used too early** (users, 2026-12-18). Without an open examination: choosing any tab but Začetek, or tapping inside one, shows "Najprej začnite pregled" with the two steps (Nov pregled or open a saved one, then name and surname or code) and a button to Začetek. With an examination that has neither a code nor name and surname: choosing a tab other than Začetek and Preiskovanec shows "Vpišite preiskovanca" with a button to Preiskovanec. **"Nadaljuj brez" is accepted once per examination** (until the app is closed), so the code can still be entered at the end; nothing is blocked. Should the name or code be truly required before any entry? | open |
| PF-08 | **A part is every block that means something by itself** (Jakob, 2026-12-18, X-16): a headed block of questions or a whole chart, never a single tooth or a single question. Eight parts that bundled several such blocks were split, 92 parts now: **Okluzija**: Sagitalni odnosi / Sagitalna stopnica in incizalni previs / Središčnica in vodenje / Prostor in menjava zob / Oblika zobnih lokov; **Onkologija** (was one part): Diagnoza / Operacija / Obsevanje in dozimetrija / Kemoterapija / Napotitev / Faza tega pregleda / Načrt po zobeh / Preventiva / Zapleti / Napotitve in mnenje; **Načrt zdravljenja**: Načrt po zobeh / Snemna protetika; **Stomatološka anamneza**: Dosedanje zdravljenje / Poškodbe, and Navade in parafunkcije / Navade v otroštvu; **Ekstraoralni pregled**: Čeljustni sklep (with the opening path) / Žvečne mišice; **Ustna sluznica**: Kserostomija / Vprašalnik o kserostomiji (XI). The AI drew the lines; are they the right ones? | open |
| PF-09 | **Left whole, although one could split further**: the four per-tooth grids of "Odnosi po zobeh" on Okluzija (one heading, one summary); Prirojene nepravilnosti (cleft, craniosynostosis, syndromes share one summary and feed CHASQ, HB, 3D and Telerentgen); Vrat in žleze (bezgavke, ščitnica, slinavke, oteklina, fistula); the disease groups of the longer disease list; the rows of the probing chart (depths, recession, BOP, suppuration, mobility); 3D (intraoral scans and the head scan with the face measurements are one part); Fotografije (face, intraoral, extra); the two text boxes of Opombe. Which of these should be parts of their own? | open |
| PF-10 | **A profile, an examination's stamp or a `profile_hidden` cell saved before the split** names the old block (`occlusion`, `occlusionSpace`, `oncology`, `treatmentPlan`, `previousTreatment`, `habits`, `tmj`, `xerostomia`); it is read as all the parts the block became. New files write the new names, so an analysis of `profile_hidden` across old and new files must treat an old name as its parts (`RETIRED_COMPS` in `src/model/components.ts`). The joiner's list of parts is finer in the same way. | open |
| JN-01 | **Charts, measurements and questionnaires are never mixed** from two examiners; the whole part comes from the chosen one: VPI, GBI, plaque indices, probing with BOP, recession, suppuration and mobility, furcation, root caries, calculus, BEWE, Huddart–Bodenham, dental age, OHIP, each CHASQ / RS-14 form, telerentgen, scans. ICDAS, endodontics, bone loss, prognosis and the treatment plan complete each other tooth by tooth. | open |
| JN-02 | **Ticks are added together** (allergens, medicine groups, habits …) and free texts are written one after the other, without asking. "No" against "yes" is always the user's choice. | open |
| JN-03 | **Missing teeth**: a tooth marked missing (or special) in one examination and left unmarked in another counts as marked, unless the other recorded something on it; then the user decides. | open |
| JN-04 | **The joined examination takes the date and the age of the latest one**, and the type "celostni" when the types differ. Its examiner field stays empty when the examiners differ; the report lists them all. | open |
| JN-05 | **Over 60 days apart** the app warns that these may be two visits. Is another limit better? | open |
| JN-06 | **The same person** is accepted from an equal code or an equal name and surname; a different code, name, birth date or sex gives a warning, and the user can still confirm. | open |

### Passwords, locking and the study key, plan P16c (built 2026-12-17)

Sources: plan §4.5 (Jakob's answers of 2026-12-03) and his answers of 2026-12-17 (X-14). Everything below is the AI's choice within them.

| ID | What the app does now | Status |
|---|---|---|
| PW-01 | **Pictures, scans and leaflets on the device are locked as well**, not only the examinations: a face photo or a head scan identifies the patient more than the record does. | open |
| PW-02 | **An open examination that is changed under a profile with a password becomes locked** and is no longer seen under other profiles. Only looking at it leaves it open. | open |
| PW-03 | **A password has at least 8 characters**, with no other rule and no limit on wrong attempts. Should the team ask for longer ones (e.g. 12)? | open |
| PW-04 | **The recovery code stays the same when the password is changed**; a new code can be made separately, with the password. | open |
| PW-05 | **The time without use** can be 5, 10, 15, 30 or 60 minutes, or never (then the app locks only when it is closed or reloaded). Should "never" be allowed? | open |
| PW-06 | **The hint is readable by anyone** who has the device or a bundle; the app says so and refuses a hint that contains the password. The profile's name is readable too. | open |
| PW-07 | **The name of a locked file** carries the patient's code, or the start of the examination's id when there is no code; never the patient's name. | open |
| PW-08 | **The study key is a pair**: examiners get a part that only locks, the coordinator alone can open. Who in the study holds the private part, and where its copy and password are kept, is for the team to decide. Without the private part or its password the coordinator cannot open anything. | open |
| PW-09 | **The coordinator's workbook** holds each examination once, in its last version, without scans and original pictures. It is not locked and contains names where the examiners entered them. | open |
| PW-10 | **The report PDF and printing are not locked** under a profile with a password (the PDF password per report comes with P17). | open |

### Congenital anomalies on Anamneza (built 2026-12-16)

Sources: Jakob's request (X-11); the legend of the cleft register `Analize/Stoma/Shize - podatki 1974-2024` and counts per term in its syndrome and anomaly columns (no patient rows copied); `docs/ORTHO_GAPS.md` §2.2–2.4.

| ID | What the app does now | Status |
|---|---|---|
| CG-01 | **Cleft types**: lip; lip and alveolar ridge; lip, ridge and palate; palate; submucous palate; atypical. The register has CL / CLP / CP, submucous (CS, until 2012) and atypical (SC); "lip and ridge" is the AI's addition, because the infant landmark lists depend on the ridge. The workbook also has the register's basic type (`anam_cleft_base`: CL, CLP, CP, SMCP, ATYP). | open |
| CG-02 | **LAHSHAL grades**: 3 complete, 2 incomplete, 1 the mildest form (microform, submucous palate, bifid uvula), 0 none, from the patient's right to the left. 0 and 3 are described in the cleft epidemiology manuscript; the meaning of 1 and 2 was **inferred** from how the register uses them. | open |
| CG-03 | **Type from the code**, as the register sorts its patients: a palate of grade 1 alone is submucous; beside a cleft lip it does not make a cleft lip and palate; a cleft of the ridge alone is atypical. A cleft lip with a cleft palate and a whole ridge becomes "lip, ridge and palate" (the register has most of these under CP). | open |
| CG-04 | **Craniosynostosis by sutures** (sagittal, metopic, coronal and lambdoid right / left); the type (SAG, MET, COR, BICOR, LAMB, BILAMB, MULTI) and the affected side are derived. Only a one-sided coronal or lambdoid synostosis has a side. | open |
| CG-05 | **Syndromes**: Pierre Robin sequence, Van der Woude, 22q11.2 deletion, Stickler, Kabuki, Goldenhar, Treacher Collins, orofaciodigital, CHARGE, EEC, Apert, Crouzon, Pfeiffer, Muenke, Saethre–Chotzen, craniofrontonasal dysplasia, Turner, Down, fetal alcohol; any other as text. Chosen from the register and, for craniosynostosis, general knowledge. Is the list right? | open |
| CG-06 | **The three groups of the register** are derived: isolated only when syndrome and other anomalies are both answered no; syndromic with any syndrome or a genetically confirmed anomaly; the **Robin sequence alone counts as an associated anomaly, not a syndrome**. | open |
| CG-07 | **Other congenital anomalies by system** (heart, ear and hearing, urogenital, face, limbs, tongue, lower lip fistulas, eye, brain, gut, skeleton, development). The heart one also ticks "Prirojena srčna okvara", which brings the note about antibiotic cover, whatever the defect is. | open |
| CG-08 | **Anamneza decides.** Once answered there, the CHASQ condition, the Huddart–Bodenham cleft side and the cleft on 3D are shown on their tabs but cannot be changed there. Without an answer they are chosen there as before. Both conditions answered no gives the CHASQ form without item 15. | open |
| CG-09 | **3D**: only a cleft of the ridge changes the infant landmark list; a cleft of the lip or the palate alone uses the list without a cleft. **Telerentgen**: the cleft / craniosynostosis set is switched on with the diagnosis, but only suggested on a film that already has landmarks. | open |
| CG-10 | **Affected minus healthy eye width** on 3D, for a one-sided coronal synostosis (as in the craniosynostosis study). The other pairs of the study need its point S (X-09). | open |
| CG-11 | **Congenital anomalies do not count in "any systemic disease"** (Marhl's flag); craniosynostosis did from 2026-12-14 to 2026-12-16. Not recorded: prenatal diagnosis, number of anomalies, clefts on the mother's or father's side of the family (the family history on Stomatološka anamneza has parents and siblings). | open |

### 3D face measurements, plan P15 (built 2026-12-15)

Sources: plan §2 rows 16–19 and §5 row P15; `docs/ORTHO_GAPS.md` §2.3 (the craniosynostosis study: definitions in its code and methods text, no patient data). Jakob's two decisions are row X-09.

| ID | What the app does now | Status |
|---|---|---|
| FM-01 | **The study's point S is left out** (X-09), and with it the 12 distances ex, en, al, zy, go, ch to S and the six right–left differences made from them. Once S is defined, they can be added without changing anything already stored. | open |
| FM-02 | **Close variants stand side by side**, told apart by the points in the label: n–gn and g–me, sn–gn and sn–me, nasolabial angle prn–sn–ls and c–sn–ls, convexity g–sn–pg, g–prn–pg and n–prn–pg. All stay. | resolved (X-10) |
| FM-03 | **Gnation and menton are two points.** In Farkas's anthropometry the soft-tissue gnathion is the lowest point of the chin and is also called menton. Both stay; the user decides which to place. | resolved (X-10) |
| FM-04 | **How the new points are placed** is up to the user: the columella point, sublabiale and soft-tissue articulare carry only their names, as the other points do. The study gives no placement rule either. | resolved (X-10) |
| FM-05 | **Gonial angle ar–go–gn on each side.** The study has one value and does not say which side. | open |
| FM-06 | **Right–left difference only for the eye width**, as an absolute value, with the remark that about 1 mm is within landmark error (the study's repeat measurements: 0.5–1.0 mm). Since 2026-12-16 the affected side is recorded on Anamneza and affected minus healthy is added (CG-10). | open |
| FM-07 | **Indices as in the study**: canthal en–en / ex–ex × 100, facial g–me / zy–zy × 100, lower / middle face sn–me / g–sn as a plain ratio. No norms are shown. | open |
| FM-08 | **Swapped sides**: with n, sn and prn placed, the tab and the report name pairs whose right point lies on the patient's left. It only warns, and it does not check single points. | open |
| FM-09 | **No repeat-measurement flag.** A repeat is a second exam with the same scan file. The list stays marked as a draft. | open |

### Načrt zdravljenja, plan P14 (built 2026-12-15)

Sources: plan §2 row 21 and §5 row P14; `docs/PROTOCOL_GAPS.md` §2.13; the grid "NAČRT ZDRAVLJENJA" with its legend on page 13 of `SKUPNI ZOBNE PROTOKOL 2021`, the same grid in the periodontal protocol (legend only), and the last line of the `Plombe Protokol 2021` ("Kontrola pri nas čez tri mesece / pol leta / 1 leto").

| ID | What the app does now | Status |
|---|---|---|
| TP-01 | **Columns and codes are those of the SKUPNI 2021 legend**, word for word (31 codes in seven columns; SOO was added later, TP-12). The legend has no glass ionomer, no all-ceramic crown, no veneer and no bridge code; these can only go into the note. Which codes should be added, and are any out of use (amalgam, odontomy)? | open |
| TP-02 | **The periodontal protocol's grid is the same without "Preventivni posegi"**, and its endodontic column has one mark (● = "potrebno koreninsko zdravljenje") where the SKUPNI grid has EZ / PEZ / AP / DE. The app uses the SKUPNI codes for both. | open |
| TP-03 | **Several codes per tooth are allowed in every column**, as on paper; only EZ and PEZ exclude each other. Nothing records the order of the treatments, a date or who does them. | open |
| TP-04 | **What can be planned depends on the place.** Tooth and retained root (06): every code. Gap and pontic: implant and the crowns AP / FP / PP / KK (read as the pontic of a bridge). Implant: the same crowns, the surgical periodontal codes, SB and OTO (and SOO, TP-12); no extraction (an explantation goes into the note). Unerupted tooth (99): extraction, implant, crowns. | open |
| TP-05 | **A tooth that becomes missing loses the codes that no longer fit** (also an extraction that has been done); implant, crown and note stay. The plan is therefore a plan for what is still to be done, not a record of what was planned at this exam. Should the original plan be kept unchanged for comparison at the next exam? | open |
| TP-06 | **The removable column is per jaw** (ZTP / STP / ZPP / SPP), not per tooth as on paper, because a prosthesis belongs to the jaw. **KI–KIV is not asked**: the class comes from Protetika, so it describes the teeth as they are today, not after the planned extractions. | open |
| TP-07 | **The program does not fill in the plan.** It suggests (dashed button) only what another tab already decided: an extraction on the Onkologija plans and an overhang marked beside the prognosis. Not suggested: EZ from an irreversible pulpitis, extraction from prognosis 4, a filling from caries, PP from ICDAS 7, LGK from deep pockets. These findings are listed beside the tooth. Should any of them suggest a code? | open |
| TP-08 | **Warnings, none of which blocks**: bone surgery (●, DE, apicectomy, implant) in the high-dose field or with antiresorptives ticked on Anamneza; extraction together with a hygiene, preventive, filling or endodontic code; EZ on a root-filled tooth; a complete prosthesis over teeth not planned for extraction. The high-dose and antiresorptive warnings and the prosthesis warning also print in the report. Anticoagulants and endocarditis risk give no warning. Should they? | open |
| TP-09 | **The recall interval** (3 / 6 / 12 months or another number) is the examiner's and is not suggested from the caries risk or the periodontal diagnosis. | open |
| TP-10 | **Report**: only planned teeth and the columns in use, codes explained underneath. A patient who gets the PDF sees the codes of the plan. | open |
| TP-11 | **Left out**: planned sessions with their services (Otroške), prognosis for 5 years, consequences of no treatment, alternative plans, assessment of success, and the student's and tutor's signatures. The order of the visits can be written in "Opis načrta". They belong to the student protocols (P18). | open |
| TP-12 | **"Supragingivalno odstranjevanje mehkih in trdih oblog" is a code of its own** (users, 2026-12-18), first in the Higienska faza column, alone or with any other code (32 codes now). The AI's choices: the short code **SOO** (the paper legend has none); it is entered per tooth like the rest, so for the whole mouth one uses "Več zob hkrati" and the four quadrants; it can also be given to an **implant and a pontic** (not to a gap or an unerupted tooth); together with an extraction it gives **no** "extraction with a conserving treatment" hint, because deposits are removed from such a tooth as well. | open |

### Vprašalniki: CHASQ and RS-14, plan P13 (built 2026-12-14)

Sources: plan §2 row 20, §5 row P13 and §7 row Q-7; `docs/ORTHO_GAPS.md` §2.2; the team's files in `Documents/Vprašalniki in drug psihološki material/`: `CHASQ_SI_za_mladostnike_v1.docx`, `CHASQ_SI_za_starše_v1.docx`, `CHASQ_SI_za_mladostnike_v1_edit_CranSin.docx`, `CHASQ_vrednotenje.xlsx` (formulas only, no data rows) and `Lestvica za samooceno žilavosti (RS-14)_končna.pdf`. The item wording in the app was compared with the three CHASQ templates by a test, word for word. Jakob's two additions of 2026-12-14 are rows X-07 and X-08.

| ID | What the app does now | Status |
|---|---|---|
| QU-01 | **CHASQ: which form is shown.** The examiner picks the condition (Shiza / Kraniosinostoza / Brez) and the form on screen (Mladostnik / Starš 1 / Starš 2). Adolescent + cleft: the adolescent template. Adolescent + craniosynostosis: the craniosynostosis template ("videz" in the introduction, "kraniosinostoza" in item 15). Parent + cleft: the parent template. **Parent + craniosynostosis: there is no template**, so the parent template is shown without item 15; the app does not invent the wording. Without a condition: the plain adolescent or parent template without item 15 (its introduction says "izgled"; whether the craniosynostosis study's controls were given the "videz" wording is not known). Is a parent form with the craniosynostosis wording wanted? | open |
| QU-02 | **Three forms per questionnaire** (X-07): the person examined (CHASQ: Mladostnik; RS-14: Preiskovanec), Starš 1 and Starš 2, each with their own answers, so all can answer at the same visit. The form on screen is a view choice and is not saved; a second tap on its button hides the questions. Whoever holds the tablet can open another person's form and see the answers and the scores (ORTHO_GAPS §2.2: the child answers with the examiner, without the parents), so the examiner has to mind the screen. Should the other respondents' answers be locked or hidden? | open |
| QU-03 | **CHASQ item 15** (how noticeable the condition is) is not asked without a condition, nor of a parent for craniosynostosis. An item that is not asked counts as a missing answer, so "značilnosti 1. vrste" is prorated from 8 items (× 9/8). This is what the workbook does with an empty item 15 and what the craniosynostosis study did for its controls (ORTHO_GAPS §2.2). An item-15 answer given before the condition was changed is deleted. | open |
| QU-04 | **CHASQ scoring follows the workbook's formulas**: group 1 = items 1–6, 8, 13, 15; group 2 = items 7, 9–12, 14; raw value = the sum of the answered items; adjusted value = raw ÷ (answered ÷ items of the group); total = the sum of the two groups. A test compares 300 random answer sets with the formulas. **There is no minimum number of answers**: one answer of nine is multiplied by 9, as in the workbook; the screen and the report always show how many were answered. Should a group with too few answers get no value (for example under half)? | open |
| QU-05 | **CHASQ: where the app differs from the workbook.** A group with no answer shows no value (the workbook shows 0 as the raw sum and a division error as the adjusted value), and then there is no adjusted total. The screen and the report show the adjusted value first, rounded to two decimals, and the raw value beside it only when answers are missing; the workbook columns hold the values unrounded. The adjusted total is shown while the form is still being filled in. | open |
| QU-06 | **CHASQ wording is kept word for word**, including "Prosim označi en kvadratek" (on the screen it is a button). The part's title is "CHASQ-SI: zadovoljstvo s sluhom, izgledom in govorom": the form's header "za osebe s shizo in njihove starše" is left out of the title, because people without a cleft see it too. Additions that are not on the paper: the lead line ("Kako zadovoljen(a) si s svojim:") is repeated above each item it belongs to, and each item shows both ends with their number ("10 – Zelo zadovoljen(a)", "0 – Zelo nezadovoljen(a)"). The scale runs 10 to 0 as on the paper; on a narrow screen it takes two rows (10–5, then 4–0). The condition buttons ("Shiza", "Kraniosinostoza", "Brez") are on the same screen the person answering sees. | open |
| QU-07 | **CHASQ: the condition comes from Anamneza** since 2026-12-16 (X-11, CG-08); the examiner chooses it only while Anamneza has no answer or has both conditions. The part has no age limit and no adult form: the templates are for adolescents and parents. | open |
| QU-08 | **RS-14: the total (14–98) is given only when all 14 statements are answered.** With fewer the app shows how many are answered and no sum, and the workbook cell stays empty: the form says "Odgovorite na vse trditve", and a partial sum would read as a low total. No proration. What the RS-14 user guide says about missing answers is not known. | open |
| QU-09 | **RS-14 has no score bands** (V-04): they come from the user guide, which is not at hand. The report says "Višji rezultat pomeni večjo žilavost. Rezultat ni razvrščen v razrede." Bands can be added once the guide's cut-offs are supplied. | open |
| QU-10 | **RS-14 wording is kept word for word**, including the instruction "obkrožite številko na desni strani vsake trditve" (on the screen the numbers are below the statement). The same form serves the person examined and the parents: each rates themselves. Additions that are not on the paper: the statements are numbered 1–14, and each shows both ends ("1 – sploh se ne strinjam", "7 – popolnoma se strinjam"). The screen and the report carry the copyright line and the translators' names from the template. The template's sentence "Za uporabo smo pridobili ustrezno dovoljenje avtorice" is not shown, because it is the translators' own statement (see X-06). | open |
| QU-11 | **The report prints every single answer** of both questionnaires beside the scores, as it does for OHIP-49, and prints a questionnaire once it has one answer. Each respondent has a block of their own; a parent's block starts with the parent's basic data (relation, name, date of birth, code). A patient or parent who is given the PDF sees everyone's answers side by side. Should the report print the scores only, or leave the questionnaires out of a report handed to the family (a profile can hide the components `chasq` and `rs14`, P16)? | open |
| QU-12 | **Both parts are folded** on the Vprašalniki tab and open by themselves once they hold an answer. Each has its own reset button; it clears that questionnaire for all three respondents (and the CHASQ condition) but **not the parents' basic data**, which the other questionnaire uses too. Neither questionnaire has a free-text note or its own date; the examination date stands for the date of filling in. | open |
| QU-13 | **A parent's basic data** (X-07) were chosen by the AI from the heads of the paper forms and the Preiskovanec tab: **relation** to the person examined (Mati / Oče / Skrbnik / Drugo), **name**, **surname**, **date of birth**, **code**. All are optional; a code can stand in for the name. Left out: sex (the relation mostly says it), contact data, education, and a date of filling in. One record serves both questionnaires, so "Starš 1" is the same person in CHASQ and in RS-14. The names are saved with the examination (workbook columns `par1_…`, `par2_…`, the `.dentx` file, the device storage) under the same protection as the patient's name. Are these the right items, and should a study that works with codes be able to switch the name fields off? | open |
| QU-14 | **Craniosynostosis on Anamneza** (X-08) had no type or side, and a cleft was not a condition there. Both were added on 2026-12-16 in a visible section of their own (CG-01 to CG-11). | resolved (X-11) |

### Caries risk, plan P12 (built 2026-12-14)

Sources: plan §2 row 8 and §5 row P12; `docs/PROTOCOL_GAPS.md` §2.5 ("Število novih karioznih lezij v zadnjem letu", SK) and §2.10 ("Ocena tveganja za karies", free text without a scheme in SK and PL). The thresholds were compared on 2026-12-14 with web copies of the ADA Caries Risk Assessment Form (age over 6) and the CAMBRA form for age 6 through adult; these were third-party copies, not the publishers' own files, and neither form is in the repo.

| ID | What the app does now | Status |
|---|---|---|
| CR-01 | **The level is the examiner's**: nizko / srednje / visoko, chosen by tap, with a free-text note. The program only suggests a level (dashed button, "Predlog"), as on the staging panel; a suggestion is never saved as the answer. Three levels only: no "extreme" level (CAMBRA has one for high risk with hyposalivation). | open |
| CR-02 | **The suggestion rule is the platform's own**, a mix of two published forms, neither applied whole. Lesions = the larger of "new lesions in the last year" and "teeth with caries now". **Visoko**: 3 or more lesions, or any lesion together with frequent sugar. **Srednje**: one or two lesions without frequent sugar (or with the diet unknown), or frequent sugar without lesions. **Nizko**: no lesion and no frequent sugar. The lesion steps follow the ADA form (none / 1 or 2 / 3 or more new lesions or restorations, there counted over 36 months; here one year, as the SK protocol asks). CAMBRA is stricter: any disease indicator already means high risk. Is this the rule you want, or should one published form be built in whole? | open |
| CR-03 | **"Teeth with caries now"**: K on the KEP chart, i.e. ICDAS caries code 3 or more on any surface (V-01, KE-01), a retained root (06) or a simplified K entry, **unless the tooth is marked inactive** (KE-05); plus teeth with a **cavitated root lesion** (root caries code 2). Not counted: initial lesions (ICDAS caries 1–2, root caries code 1) and fillings (the ADA form also counts new restorations). The examiner can count initial lesions in the number of new lesions. | open |
| CR-04 | **New lesions and present lesions are not added**: the larger number is used, because a lesion that appeared this year may be one of the teeth with caries now. | open |
| CR-05 | **Frequent sugar** = more than 3 sweet intakes between meals a day (CAMBRA: snacking more than 3 times daily), read as sweet snacks + sweet or acidic drinks from Stomatološka anamneza (AN-09). The number of main meals and the diet note are not read. The drinks question joins sweet and acidic drinks, so an acidic drink without sugar counts too. | open |
| CR-06 | **Missing data**: with a finding the suggestion is made on what is known and the panel names what is missing ("Manjka: …"). **Nizko is never suggested on partial data**: it needs the number of new lesions (0 is an answer), a value on the KEP chart and the diet answer. | open |
| CR-07 | **Not in the suggestion**: plaque (VPI, Silness–Löe), saliva (dry mouth, flow rate, CODS), fluoride (the toothpaste question on Stomatološka anamneza), brushing frequency, orthodontic appliances, exposed roots, head and neck radiotherapy, medication that dries the mouth, age and social factors. The examiner weighs them and can name them in the note. Which of these should enter the suggestion, or be listed beside it? | open |
| CR-08 | **Report**: the section "Tveganje za karies" is printed only when the examiner entered something (level, number of new lesions or note), so a suggestion nobody looked at never reaches a report. It prints the examiner's level, the suggestion with what it read, "razlikuje se od predloga" when they differ, the note and the rule in one sentence. | open |
| CR-09 | **Ponastavi ICDAS** also clears the caries-risk entries (as it clears the KEP entries). **No recall interval** follows from the level (PL has "Kontrola čez tri mesece / pol leta / 1 leto"); that belongs to the treatment plan (P14). Workbook: `cr_rule_version` = 1 is written beside `cr_suggested`, so suggestions saved under a later rule can be told apart. | open |

### Plaque and bleeding indices, plan P11 (built 2026-12-11)

Sources: plan §2 row 6 and §5 row P11; `docs/PROTOCOL_GAPS.md` §2.5, §2.6 and §4 items 1–2 (the restorative SK and PL, removable prosthodontics SN and periodontal PA protocols, as summarised there); the Silness & Löe 1964 scores from the AI's knowledge (no source in the repo).

| ID | What the app does now | Status |
|---|---|---|
| IX-01 | **Silness–Löe PI** on the four surfaces of the VPI chart (mezialno, distalno, vestibularno, oralno), 0–3 each, with the 1964 meaning in short Slovenian wording: 0 ni plaka; 1 tanka plast ob robu dlesni, vidna šele s sondo; 2 zmerne obloge, vidne s prostim očesom; 3 obilne mehke obloge v sulkusu in ob robu dlesni. Tooth score = mean of its scored surfaces; **index = mean of the tooth scores** (as in the original), two decimals. All teeth, not Ramfjord's six index teeth. PL scores five surfaces incl. the occlusal one: not offered. | open |
| IX-02 | **Per tooth or per surface**: SK and SN give one score per tooth, PL per surface. "Cel zob" stores the same score on all four surfaces, so both give the same tooth score in one data format (`16:m2d2b2o2`). The entry mode is remembered on the device, not in the exam. | open |
| IX-03 | **Unscored is not 0**: a surface or space counts only once scored, and the tab and report say how many were left. "Neocenjene ploskve: 0" and "Neocenjeni prostori: −" fill the rest in one tap. (VPI / GBI work the other way: an untouched surface is "no plaque".) | open |
| IX-04 | **IPMP and ISK**: + / − per interdental space, % = positive / assessed × 100 (PTPMP / SŠMT and PTSK / SŠMT on SK and PA). A space lies between two neighbouring teeth of one jaw on the VPI chart: 15 per jaw in a full permanent dentition, incl. the midline (11/21, 41/31). An implant counts as a tooth, a pontic does not. A missing tooth leaves a gap, not a space, so 15 and 13 around a missing 14 form no space even when they touch. No side rule (Lange's API scores the oral side in quadrants 1 and 3 and the vestibular in 2 and 4): wanted? | open |
| IX-05 | **Mixed dentition**: where a permanent tooth and its primary predecessor are both marked present, the space goes to the **primary** tooth (16/55); marking 55 missing gives 16/15 and 15/54. | open |
| IX-06 | **Nothing is derived from VPI / GBI**, and VPI / GBI are not filled from the new indices: the definitions differ (PROTOCOL_GAPS §4). The API and SBI shares derived from VPI / GBI stay on Parodontalni status; FDI Q6 and the modified CPITN still read VPI. | open |
| IX-07 | **No interpretation bands**: none for PI (e.g. Löe 1967: 0 odlično, 0,1–0,9 dobro, 1,0–1,9 zadovoljivo, 2,0–3,0 slabo) and none for IPMP / ISK. Wanted? | open |
| IX-08 | The three indices are **folded sections under VPI and GBI** that open by themselves once they hold data; the tab keeps its name "VPI/GBI". Each index is its own component, so a profile (P16) can hide it. One exam is one session: the PA protocol's per-session IPMP / ISK table is the series of checkups. | open |

### Ustna sluznica, plan P10 (built 2026-12-11)

Sources: plan §2 row 5 and §5 row P10; the MF orthodontic clinical exam checklist (`Fw__prvi_pregled/Ortodontija_MF_checklist.pdf`, blank; `docs/ORTHO_FORMS.md` §4.2) for the site list and the wording of the frenula, tonsils, papilla, tongue and gingiva items; `docs/PROTOCOL_GAPS.md` §2.3 for the removable prosthodontics (SN) vocabulary (the filled protocol itself was not opened).

| ID | What the app does now | Status |
|---|---|---|
| MU-01 | **Sites**: the seven of the MF form (ustnice, lična sluznica, trdo nebo, mehko nebo, žrelo in goltna ožina, jezik, ustno dno) plus **dlesen in alveolarna sluznica**, added so that a change there has a place. Each starts unanswered and is answered **Normalna / Spremenjena**. Gland ducts (SN) are not a site of their own: a change at a duct goes under lična sluznica or ustno dno with a note. | open |
| MU-02 | **Changes** of a changed site, as entries: type from the SN surface list (vezikula, bula, papula, nodul, plak, hipertrofija, ulceracija, fisura, brazgotina, atrofija, drugo; "plak" is the lesion type, as on SN, not dental plaque); colour normalna barva / bela / rdeča / belo-rdeča / pigmentirana (AI choice; the SN colour list holds normal variants instead, see MU-07); side desno / levo / sredina / obojestransko; size as the largest diameter in mm; a note. Up to 30 per exam. **No diagnosis list** (levkoplakija, lihen planus, kandidoza, afta …): the clinical impression goes in the note. Is a structured diagnosis wanted for research? | open |
| MU-03 | A site with a change is always "Spremenjena": "Normalna" is locked until its changes are removed, and removing a change takes a second tap. "Spremenjena" may stand without an entry (e.g. diffuse redness, described in the notes). | open |
| MU-04 | **Suggestions** (dashed "Spremenjena" until the site is answered): inflamed incisive papilla → trdo nebo; enlarged or inflamed tonsils → žrelo; red tongue, lingua geographica or atrophic papillae → jezik; any palpation finding → ustno dno. Normal variants (tori, Fordyce granules, leukoedema, linea alba, coated or fissured tongue) and the tongue size suggest nothing. **"Preostali predeli: normalna"** fills every unanswered site except the suggested ones. | open |
| MU-05 | The old yes / no **"Patologija mehkih tkiv" is no longer asked**. It follows the grid: "da" with any changed site, "ne" when all eight sites are normal, otherwise no answer; the workbook column `find_soft_tissue` carries this value. So a change of the gingiva also counts as soft-tissue pathology. Exams saved before show their stored answer above the grid as "Prejšnji vnos", and it counts until the grid gives an answer; the old text is the "Opis in opombe" field. | open |
| MU-06 | **Frenula**: upper and lower labial frenulum each **ustrezno / neustrezno (visoko)** (the MF form has one item "ustrezno / neustrezno" for both; SN "nizko / visoko", read as visoko = attached near the gingival margin or ridge crest). Placek's classes (mukozno / gingivalno / papilarno / penetrantno) would be finer: wanted? Buccal frenula are not recorded. **Lingual frenulum** ustrezen / kratek (MF form), under Jezik. | open |
| MU-07 | **Palate and floor of mouth** (SN, prosthodontic): torus palatinus da / ne; papila inciziva ustrezna / vneta (MF form); soft palate izrazito podajno / slabo podajno; "izrazit refleks draženja" da / ne; **torus mandibularis** da / ne, placed under Ustno dno (AI choice); palpation of the floor "brez posebnosti" or any of bolečina / zatrdlina / oteklina. **Buccal normal variants** Fordyceova zrnca, levkedem, linea alba as ticks (the SN colour list for the buccal mucosa). | open |
| MU-08 | **Tongue**: size ustrezna / povečan (MF form); surface ticks obložen, rdeč, lingua geographica (SN) and lingua plicata (added by the AI); papillae normalne / velike (SN) / atrofične (added by the AI, cf. the CODS sign). **Palatine tonsils** ustrezni / povečani / vneti / ju ni (MF wording), without a size grade (e.g. Brodsky 0–4). | open |
| MU-09 | **Gingiva** (MF form): fenotip tanka / debela (the 2017 classification's "thick scalloped" is not offered); površina "čvrsta, nepodajna / mehka, podajna, vneta"; obloge da / ne, independent of VPI (no suggestion from the plaque chart). This answers the gingival phenotype part of PD-10; keratinised gingiva width is still not recorded; recessions are on Parodontalni status. | open |
| MU-10 | **Left out of P10**: mucosa at a tooth (EN / PL protocols: redness, ulcer, swelling, fistula, vestibular / oral, per tooth; the patient-level fistula flag stays on Ohranjenost); gland ducts as a site; saliva character and amount (SN "serozna / mukozna", "mnogo / primerno / malo"); visible foveolae palatinae; the lip line (rima oris vs the bipupillary line; lip contact at rest is on Ekstraoralni pregled); the OB 4924 free-text rows "ustna higiena", "stanje obzobnih tkiv", "potreba po sanaciji" (covered by the indices and charts or the notes). Related items elsewhere: WHO oral mucositis on Onkologija, the edentulous-ridge mucosa on Protetika (PR-09). Which are wanted? | open |

### Protetika, plan P9 (built 2026-12-10)

Sources: plan §2 row 13 and §3 "Kennedy"; `docs/PROTOCOL_GAPS.md` §2.7 and note 6 (the option lists of the removable prosthodontics protocol SN, as summarised there; the filled protocol itself was not opened again); Applegate's rules for the Kennedy class from the AI's knowledge.

| ID | What the app does now | Status |
|---|---|---|
| PR-01 | **Kennedy class is computed from the shared tooth chart** (a tooth missing on any tab). Applegate's rules as far as the chart allows: a **missing third molar is not considered, a present one is** (it can be an abutment; the plan said "third molars ignored"); the most posterior gap decides the class; every further gap is a modification. Rules that depend on the treatment plan (a missing second molar that will not be replaced) cannot be read from the chart: use the override. | open |
| PR-02 | **Implants (ICDAS 90 / 91) and pontics (92 / 93) count as teeth**, because fixed work closes the gap. The chart cannot tell an implant with a crown from an implant under an overdenture, so overdenture implants also count as teeth; use the override. | open |
| PR-03 | A **retained root (06)** and a **tooth not erupted (99)** count as gaps (they count as missing on every tab). Is that right, e.g. for a retained root under an overdenture? | open |
| PR-04 | **Class IV** only for one gap that crosses the midline; a midline gap together with any other gap is class III with modifications (class IV has none). Gaps are listed in arch order from the patient's right (e.g. "44, 35–37"). | open |
| PR-05 | Computed **only for a permanent dentition**; with a mixed or primary dentition only the override gives a class. **Override** per jaw: I, II, III, IV, Brezzoba, Ni vrzeli (e.g. a gap closed orthodontically), with 0–5 modifications as buttons; choosing the computed class starts from its modifications. An override stays when the chart changes later. The report prints the Kennedy rows only when a jaw has a gap or an override. | open |
| PR-06 | **Denture types** per jaw (one denture per jaw): Brez proteze, Totalna proteza, Totalna na vsadkih, Delna z ulito kovinsko bazo, Delna akrilatna, Drugo (with text), from the protocol's list (ZTP / STP / ZPP / SPP, DP z UKB, akrilatna DP, implantatno podprta TP). Relining ("podložitev") is not recorded. | open |
| PR-07 | **Retention** dobra / zadovoljiva / slaba (as on the protocol); **denture hygiene** uses the same three grades (the protocol has free text). Age in whole years. | open |
| PR-08 | **Hints, never blocking**: a complete denture on a jaw where the chart shows natural teeth; a partial denture on a jaw that the chart shows as edentulous or without a gap. Implant-supported dentures are not checked. | open |
| PR-09 | **Edentulous ridge** is asked only for a jaw with a gap (the class in force is not "ni vrzeli"), with a denture, or with ridge findings already entered. Per jaw, not per gap: mucosa (normalna / podajna / nepodajna / vneta, one choice), form (adhezijska / retencijska / vmesna), undercuts da / ne with the place, resorption (minimalna / zmerna / močna). | open |
| PR-10 | **Freeway space** in mm (0–20), one value; "običajno 2–4 mm" is shown as a hint only, with no category or warning. | open |
| PR-11 | **Left out of P9** (on the SN protocol, not in the plan's P9 row): maxillary tuber and mandibular tubercle, mandibular body height on the OPG, the ACP PDI class, implant system and attachment, the RPD design drawing, the work-log items (try-in occlusion, impressions, number of controls), fixed work by type (crown material, post). Which are wanted? | open |

### Parodont split, plan P8 (built 2026-12-10)

Sources: plan §2 rows 11–12 and §3 "Periodontium ↔ ICDAS" and "Bone loss → staging"; `docs/PROTOCOL_GAPS.md` §2.6 (suppuration in PA and SK, RTG resorption M / D as a fraction of the root + H / V, prognosis 1–4); the prognosis criteria of the periodontal protocol (PA "Vzorec za vaje": only the criteria and the factor headings were read, not the case).

| ID | What the app does now | Status |
|---|---|---|
| PD-01 | **Suppuration** is recorded **per site** (the six probing sites, like BOP) as a yes / no "Supuracija" tick beside "Krvavitev", on teeth with probing (Jakob 2026-12-10: the screen and the report say "supuracija", not "gnoj", because the patient may see the screen). The protocols say "teeth / sites". The report gives the share of probed sites and the teeth with their sites. | open |
| PD-02 | **Bone loss per tooth**: mesial and distal separately, as **% of the root length**; the buttons store 0, ¼ = 25, ⅓ = 33, ½ = 50, ⅔ = 67, ¾ = 75, and any other % can be typed. Each side has its own **H / V**. The report prints % (the PDF font has no ⅓ ⅔). Is the root length the right reference, and are these fractions enough? | open |
| PD-03 | **Staging takes the worst side of the worst present permanent tooth**, for the stage (only without CAL, S-05 unchanged) and for the grade (% / age). A per-tooth 0 also counts and replaces the old value. The **old single value** ("največja izguba kosti % + zob") is no longer typed; an exam that has one shows it as "prejšnji vnos" and uses it only while there are no per-tooth entries. | open |
| PD-04 | A **vertical defect (V)** on the radiograph never ticks "Vertikalna izguba kosti ≥ 3 mm" by itself (the radiograph gives no depth in mm). It marks "Da" as suggested (dashed) with a hint and, while the stage is below III, adds a note to the suggestion. | open |
| PD-05 | **Which teeth**: suppuration on any tooth with probing; bone loss and prognosis on **present permanent teeth only** (primary teeth are locked, as staging counts permanent teeth). Missing teeth, implants and pontics are locked, and a tooth that becomes missing loses its entries. | open |
| PD-06 | **Prognosis labels**: 1 dobra, 2 ugodna, 3 slaba, 4 brezupna. The protocol writes "1. dober"; the app uses "dobra" to agree with "prognoza". The criteria shown are the protocol's, slightly shortened. | open |
| PD-07 | **The prognosis is never suggested**; the factors beside it are hints. Shown in orange (speaking for a worse prognosis): depth 5 mm or more, interdental CAL 5 mm or more, bleeding at 3 or more of 6 sites, any pus, mobility 2 or more, furcation grade 2 or more, bone loss over 50 % or vertical, ICDAS restoration code 7, caries ICDAS 3 or more, overhang, inadequate prosthetics, PAI 3 or more or a periapical lesion. A root filling is shown, not orange. Confirm the cut-offs. | open |
| PD-08 | **General factors** shown above the chart: age, smoking (cigarettes per day), diabetes (controlled or not), bruxism. Not shown, though on the protocol: compliance / motivation, obstacles to hygiene, family history, other systemic disease, parafunctions other than bruxism. Which should be added? | open |
| PD-09 | **"Previsni rob" (overhanging margin)** is a tick per tooth on the prognosis panel; nothing else records it. It does not count as a plaque-retentive factor for the true CPITN (calculus is still entered per sextant). Should it live on Zalivke / ICDAS instead, or feed CPITN? | open |
| PD-10 | **Left out of P8** (on the SK / PA protocols, not in the plan's P8 row): radiographic furcation per tooth, the RTG diagnosis per tooth (PL / PG / PLC / PGC), the clinical diagnosis per tooth (G / PS / PP / PI), the recurrence risk group and recall interval, keratinised gingiva width, gingival phenotype. Which are wanted? P10 (2026-12-11) records the gingival phenotype on Ustna sluznica (MU-09). | open |

### Endodontija per tooth, plan P7 (built 2026-12-09)

Sources: plan §2 row 10 and §3 "Vitality"; the Endodontski protokol 2021 of the 6th year (blank interactive PDF: per-tooth percussion, apical palpation, EPT, cold test; "Največji PAI 1–5"; the diagnosis list); PAI after Ørstavik, Kerekes and Eriksen (1986), from the AI's knowledge (the paper was not read).

| ID | What the app does now | Status |
|---|---|---|
| EN-01 | **Vitality**: the clinician's yes / no decides. Without it, the tests suggest it: **any response** (cold + or an EPT reading) = vital; non-vital only when every entered test had no response. The plan said "non-vital when a test is negative"; here a negative cold test with an EPT response counts as **vital** (cold tests give false negatives, e.g. in calcified canals). Confirm. | open |
| EN-02 | **EPT** is stored as the reading at the response (0–99.9, any device, no threshold) or "brez odziva" (no response). Only response / no response is used; the reading itself decides nothing. Should the device or its scale be recorded? | open |
| EN-03 | **The old flag**: a tooth marked "avitalen" before P7 reads as the answer "ne" until a new answer is given, which replaces it. Column `find_nonvital_<t>` keeps that meaning (the answer "ne"); `find_nonvital_n` now also counts teeth that are non-vital from the tests. | open |
| EN-04 | A **root-filled tooth** is not counted as non-vital by itself; it is listed separately ("koreninsko polnjeni"). Should it count as non-vital? | open |
| EN-05 | **Periapical lesion**: yes / no; without an answer **PAI 3 or more suggests a lesion** and PAI 1–2 none (the usual cut-off for apical periodontitis). One PAI per tooth, the worst root ("Največji PAI", as on the protocol). PAI wording is ours: 1 normalne periapikalne strukture, 2 majhne spremembe v strukturi kosti, 3 spremembe z nekaj izgube minerala, 4 parodontitis z dobro omejenim radiolucentnim področjem, 5 huda oblika z znaki širjenja. | open |
| EN-06 | **Diagnoses** from the protocol list: one **pulp** diagnosis (reverzibilni pulpitis, ireverzibilni pulpitis, nekroza pulpe) and one **periapical** diagnosis (akutni AP, kronični AP (KAP), AP z abscesom, AP s fistulo, osteoskleroza) per tooth, plus "razvojna napaka zoba". No "zdrava pulpa", "predhodno zdravljen" or the AAE symptomatic / asymptomatic terms. A hint (never a block) shows for necrosis on a vital tooth, pulpitis on a non-vital tooth, and a pulp diagnosis on a root-filled tooth. | open |
| EN-07 | **Which teeth**: present teeth, primary teeth and retained roots (06) included, crowned teeth too; missing teeth, implants and pontics are locked, and a tooth that becomes missing loses its entries. | open |
| EN-08 | **Percussion and apical palpation** are + / − per tooth (the protocol's two states), without a grade. | open |
| EN-09 | **Left out of P7** (on the protocol, not in the plan's P7 list): etiology, prognosis, treatment difficulty, per-root radiograph details (PDL space, lesion size in mm, resorption, broken instrument, immature root), the treatment record and the 6 m / 1 y / 2 y follow-up. Pain history is on Stomatološka anamneza (P3). Which of these are wanted? | open |
| EN-10 | **KEP on Endodontija** is read-only (the totals from the ICDAS tab). In the report it prints under Endodontija only when the KEP chart on ICDAS is not printed, so it never appears twice. | open |

### KEP / DMFT and BEWE, plan P6 (built 2026-12-09)

Sources: plan §3 "DMFT / KEP ↔ ICDAS" with Jakob's answers Q-4 and Q-5 (V-01, V-02 above); BEWE as published by Bartlett, Ganss and Lussi (2008), from the AI's knowledge of the paper (the paper itself was not read in this session).

| ID | What the app does now | Status |
|---|---|---|
| KE-01 | **K / P / Z from ICDAS surface codes**: K when any surface has caries code **3 or more** (V-01), also under a filling; otherwise P when any surface has restoration code 3–8 (code 7 without caries 3+ is P, as V-02 says); otherwise Z when any code is entered. Initial lesions (caries 1–2) and sealants (restoration 1–2) count as Z. | open |
| KE-02 | **Special codes**: 97, and also **91 and 93** (implant or pontic after a tooth lost to caries), count as **E**; V-02 named only 97/98 with the cause "caries", and in the app a caries cause always turns 98 into 97. The **retained root 06 counts as K** (WHO: the crown was lost to caries). 98, 90, 92 (lost for another reason), 99 (not erupted) and 96 (cannot be examined) are not counted. A tooth marked missing on another tab with no ICDAS code is E only with the loss cause "caries". | open |
| KE-03 | **Which teeth count**: all charted teeth, **third molars included** (KEP over 32 teeth, as in the WHO surveys). Primary teeth give a separate **kep** (k / e / p), so a mixed dentition shows both. "Ocenjenih zob" = teeth with K, E, P or Z. | open |
| KE-04 | **Two-way rules**: a simplified entry is never written into ICDAS surfaces; where ICDAS is filled, ICDAS decides and the entry is kept underneath (it shows again if the ICDAS codes are cleared). The chart's missing buttons set the shared presence: **E → ICDAS 97 with the cause "caries"; "Manjka, drug vzrok" → 98; "Ni izrasel" → 99**; a second tap makes the tooth present again. Implants, pontics, retained roots and 96 are changed only on the ICDAS chart. | open |
| KE-05 | **Caries activity** (+ aktiven / − neaktiven) is one value **per tooth**, not per surface or lesion, and is not an ICDAS code (no ICDAS-LAA or Nyvad scoring). It can be given to a tooth that is K from ICDAS or from the simplified entry and counts only while the tooth is K. | open |
| KE-06 | **Full / simplified mode** is saved with each exam (`kep_mode`), default full, until profiles (P16) set a default. Simplified folds only the full ICDAS chart away (its data stay and still count); root caries stays shown. | open |
| KE-07 | "**Ponastavi ICDAS**" now also clears the KEP entries and the activity (the mode stays). "**Ostali zobje zdravi**" marks Z on every present tooth that has no value yet, without a confirmation, because it only fills empty teeth. | open |
| BE-01 | **BEWE scores**, our Slovenian wording: 0 ni erozivne obrabe; 1 začetna izguba površinske teksture; 2 jasen defekt, izguba trdih tkiv na manj kot polovici površine; 3 izguba trdih tkiv na polovici površine ali več. Surfaces **V vestibularno, Ok okluzalno / incizalno, O oralno**. | open |
| BE-02 | **Sextants** 17–14, 13–23, 24–27, 37–34, 33–43, 44–47; **third molars are left out** and locked on the chart; primary teeth count at their successor's place (55 in 17–14, 53 in 13–23). The sextant score is the highest surface score in it. | open |
| BE-03 | **Cumulative score** (0–18) only when every sextant with a present tooth has at least one score; a sextant without teeth adds nothing. **Risk levels**: 2 or less brez tveganja, 3–8 nizko, 9–13 srednje, 14 or more visoko (the published BEWE levels; the paper's management advice per level is not shown). | open |
| BE-04 | BEWE stands **beside** the older "obraba 0–3" per tooth (wear of any cause) and the per-patient "Erozije" yes / no; the flag does not follow BEWE. Should "Erozije: da" be suggested from BEWE (e.g. any score 2 or more)? Crowned teeth are not locked; missing teeth, implants and pontics are. | open |

### Okluzija contents, plan P5 (built 2026-12-08)

Sources: first specialist orthodontic exam OB 4924 and the MF student form (`docs/ORTHO_FORMS.md` 4.3), the earlier study folders
(`docs/ORTHO_GAPS.md` 2.2 and 3: Andraž, Birth to bite), and the teaching protocols (`docs/PROTOCOL_GAPS.md` 2.4).

| ID | What the app does now | Status |
|---|---|---|
| OC-01 | **Angle class per side** for the molars and the canines: I, ½ II, II, ½ III, III. The class II division (II/1, II/2) is one patient-level choice, shown while a molar or canine side is II or ½ II. The **patient value** is the more severe molar side (the Andraž rule, column `oc_molar_worse`); when the two sides are equally far from class I in opposite directions (II and III, ½ II and ½ III) no value is given. "Kolaps griza" has no per-side equivalent; the collapsed support zone per quadrant (Prostor) covers it. | open |
| OC-02 | **The single Angle class and open / deep bite of older exams** stay in their columns (`find_angle_class`, `find_open_bite_mm`, `find_deep_bite_mm`) and are never rewritten. The tab shows them as "Prejšnji vnos" with a one-tap copy, not an automatic one: Angle → both molar sides (II/1 and II/2 → II + division; "kolaps griza" is not copied); open bite *x* → overbite −*x*; deep bite *x* → overbite +*x* (this reads "globoki griz" as the overbite itself, not the excess over normal). The report prints the old values only while the new entries are empty. | open |
| OC-03 | **Overjet and overbite** in signed mm: a reverse overjet and an open bite are negative (the ± button flips the sign, because iPad number keyboards have no minus). Categories from the mm: overjet reverse < 0, edge-to-edge 0, normal up to 3.4, **increased from 3.5 mm**; overbite open < 0, decreased below 1 mm, normal up to 4.4, **increased from 4.5 mm**. The cut-offs follow the Andraž study (overjet category 2 from 3.5 mm, overbite category 3 from 4.5 mm); the "decreased" limit of 1 mm is ours. OB 4924 has only increased / edge-to-edge / reverse and increased / decreased; "normal" was added. Without mm the category can be picked by hand. | open |
| OC-04 | **Midline**: upper and lower dental midline shift from the facial midline, side + mm each (the patient's side); a 0 mm shift has no side. The discrepancy is entered, or computed from the two shifts when left empty (`oc_midline_discrepancy_eff_mm`). **Guidance** per side: podočniško / skupinsko / drugo. | open |
| OC-05 | **Transverse grid S / K / BN / ON** (OB 4924, 7–4 per side) uses the form's letters because the form does not explain them. The tab says "probably S skladno, K križni griz, BN bukalna and ON oralna neokluzija"; confirm the meanings. Counts per letter are exported (`oc_transverse_k_n`, `…_bn_n`, `…_on_n`). | open |
| OC-06 | **Space**: crowding per jaw and segment (IKS = intercanine, TKS = transcanine) as mild / moderate / severe, without mm; spacing as ticks per jaw and segment, without severity; collapsed support zone per quadrant 1–4; course of tooth exchange (adequate / inadequate) shown for primary and mixed dentitions only. **Arch form** labels are our Slovenian for the form's words: zgoraj polkrožna / šiljasta / široka / omega, spodaj eliptična / šiljasta / široka / omega; check them against the printed form. | open |
| OC-07 | **Per-tooth grids** as on OB 4924: anterior crossbite IKS (3 2 1 \| 1 2 3, both jaws; a tap toggles), sagittal D / S / M (7–3 per side), transverse (7–4 per side), vertical open bite in mm (7–7, both jaws). The sagittal and transverse grids have **one row per side**, read as the upper tooth against the lower; confirm the form means that and not one row per jaw. Places are stored by the permanent tooth number (in the workbook too, e.g. `16:D`); a primary dentition shows and prints the primary numbers (55, 54 …). Crossbite is counted as **pairs** (12/42 counts once; 0–6, as Björk). Missing places are grey and locked. | open |
| OC-08 | **Huddart–Bodenham**, literature definition (modified HB, Mossey 2003 / Dobbyn 2012, as summarised in `ORTHO_GAPS.md` 3.2; the papers themselves were not read): +1 buccal (scissor) crossbite, 0 normal, −1 cusp-to-cusp / edge-to-edge, −2 crossbite / reverse overjet, −3 complete crossbite; **incisors −3 to 0** (no +1). Units per side: central incisor, canine, first and second premolar (primary molars), first molar; 10 units in a permanent or mixed dentition, 8 in a primary one (no first permanent molar). The "original (1972)" choice only adds the lateral incisors; its real unit set is unverified. Anterior = incisors + canines, posterior = the rest. Totals print only when every unit of the group is scored, with the range. A missing tooth is scored on the ridge (not locked). The cleft side comes from the 3D tab until it is chosen here; mHB is assumed when no version is picked. Confirm all of this with the Birth to bite author. | open |
| OC-09 | The **primary terminal plane** (ravna / mezialna stopnica / distalna stopnica) shows per side only in a primary or mixed dentition with both primary second molars of that side present (55 and 85, 65 and 75). | open |
| OC-10 | **Dental age**: years (one decimal) and method (Demirjian, Willems, Nolla, po izraščanju, drugo); the gap is dental minus chronological age. The chronological age is the one Preiskovanec shows: the age entered, or the birth date counted **to today, not to the exam date**, so an old exam reopened later shows a larger age. The same holds for staging. | open |
| OC-11 | **Triage** as on OB 4924 (lahka nepravilnost / skupina za opazovanje / čakalni seznam / prednostno zdravljenje), with "EF = …" as free text beside a mild anomaly. **What EF means is unknown**; ask the orthodontists. | open |
| OC-12 | The **HB block** is a folded section on Okluzija. It opens by itself when a cleft is recorded (here or on the 3D tab) or HB scores exist; profiles (P16) will be able to show or hide it. Panoramic findings and the summary diagnosis are free text; the functional diagnosis (same column as before) moved into that last section. | open |

### Ekstraoralni pregled contents, plan P4 (built 2026-12-08)

Sources: first orthodontic exam OB 4924, the MF student form, and the teaching protocols (`docs/PROTOCOL_GAPS.md` 2.2 and 2.4,
`docs/ORTHO_FORMS.md` 4.1).

| ID | What the app does now | Status |
|---|---|---|
| EO-01 | **Vital signs**: systolic and diastolic pressure, pulse, temperature; one reading each, no time or arm. A pressure of **140/90 mmHg or more on either value** is marked "povišan" on the tab and in the report (column `eo_bp_ge140_90`) with "meritev ponoviti". It is a prompt, not a diagnosis. Confirm the limit, and whether a second reading or a "defer treatment" limit (for example 180/110) is wanted. | open |
| EO-02 | **Face shape**: eight options from the MF form (skladen, kratek, dolg, širok, ozek, ovalen, trikoten, oglat), several can be ticked. The prosthodontic protocol's list (trikotna / vmesna / kvadratna / ovalna, for choosing tooth shape) is not offered separately. Asymmetry yes / no + text and profile raven / konveksen / konkaven as on OB 4924. | open |
| EO-03 | **Skin, eyes, nose, hair, nails** of the general protocols are one free-text field ("Druge ugotovitve"), not structured lists. | open |
| EO-04 | **Neck and glands**: lymph nodes normal / enlarged + text (no list of node groups), thyroid normal / enlarged / nodules, major salivary glands normal / enlarged + text, extraoral swelling and fistula yes / no + text. The "Fistula" tick on Ohranjenost stays as it was (it is not split into intraoral and extraoral). | open |
| EO-05 | **TMJ**: four signs per side, right / left being the patient's sides: pain or tenderness, clicking, crepitus, and "zatekanje", which I read as swelling of the joint; confirm that meaning. "Sklep brez posebnosti" records an examined joint without signs; a sign and that tick exclude each other. `eo_tmj_any` = 1 with any sign, 0 with "brez posebnosti". | open |
| EO-06 | **Opening path**: ravna / deviacija (returns to the midline) / defleksija (does not return), with the side the mandible moves to. The protocols only say "simetrična / deviacija"; deflection is our addition. Muscles: tone normal / izrazit, tender on palpation right / left, text; no list of single muscles. | open |
| EO-07 | **Retrusion** (mm) added to the jaw movements. "Odpiranje ust (mm)" of OB 4924 is the existing MIO field; "omejena gibljivost" is not a separate tick. The section is now titled "Gibi čeljusti in trizmus". | open |
| EO-08 | **Orofacial functions** as on OB 4924: lip contact at rest (the item's wording is ours: "Stik ustnic v mirovanju"), breathing (nose / mouth / mixed) with open-mouth posture as its own yes / no, swallowing, chewing, disturbed speech with six sound groups, habits (lower-lip, finger sucking, tongue posture, other), forced bite (ne / v levo / v desno). Finger sucking is also asked as a childhood habit on Stomatološka anamneza (history there, finding here). | open |

### Anamneza and Stomatološka anamneza contents, rest of plan P3 (built 2026-12-08)

Sources: UKCL health questionnaire OB 4729, orthodontic history forms OB 4900 / OB 4912, the MF student form, and the
teaching protocols (`docs/PROTOCOL_GAPS.md`, `docs/ORTHO_FORMS.md`).

| ID | What the app does now | Status |
|---|---|---|
| AN-01 | **Longer disease list** on Anamneza: 24 items of OB 4729, folded shut until opened (it opens by itself when it holds answers). Left out because they are already asked: diabetes, high blood pressure, "artritis" (covered by Revmatske bolezni) and "alergične težave" (the allergy block). The five groups (Srce, Dihala, Okužbe in jetra, Kri in novotvorbe, Drugo) are our grouping. Some labels are reworded: Srčni spodbujevalnik, Tuberkuloza, Ustna kandidoza, Spolno prenosljiva bolezen, Gastrointestinalna razjeda (ulkus). | open |
| AN-02 | **Heart note.** A "yes" for any of the form's first six items (valve defect, artificial valve, pulmonary shunt, endocarditis, congenital heart defect, pacemaker) prints "srčno stanje, pri katerem se pred posegom presoja antibiotična zaščita" on the tab and in the report, and fills the column `anam_endocarditis_group`. It is a reminder, not a rule; current guidelines limit prophylaxis to a high-risk group that does not include a pacemaker. Confirm the wording and which items should trigger it. | open |
| AN-03 | **"Any systemic disease"** (`anam_systemic_any`, Marhl's flag): a "yes" on the longer list now gives 1. Unanswered items of the longer list do not hold back the 0, so exams taken with the short list keep their value. The safety questions (infectious disease, transfusion …) do not count. | open |
| AN-04 | **Allergies**: yes / no, twelve substance boxes of our choosing (penicillin, other antibiotics, local anaesthetic, aspirin / NSAID, latex, metals, acrylates / dental materials, chlorhexidine, iodine, food, pollen-dust-animals, other) and a free text for the substance and reaction. Confirm the list. | open |
| AN-05 | **Safety questions** as on OB 4729, including "possible exposure to HIV" and "HIV antibodies". Confirm that these two belong in a research and teaching tool. Six questions have a text for the detail; transfusion and the two HIV questions have none, as on the form. "Obsevanje glave in/ali vratu: Da" shows a hint to tick the oncology flag; it does not tick it. | open |
| AN-06 | **Handedness** (right / left, as on the form; no "both") sits with oral hygiene on Stomatološka anamneza. The expected due date shows with pregnancy "yes". | open |
| AN-07 | **Pain history**: one block per patient, not per tooth, as in the endodontic and restorative protocols. Scale **0–10** (the endodontic sheet prints 1–10). Details show only for occasional or constant pain and are deleted when pain is set to "no". Relief options are the protocol's (hladno, položaj glave, dan / noč, aktivnost); there is no "analgesic" option. The derived `dh_pain_duration_days` counts a week as 7 and a month as 30 days. | open |
| AN-08 | **Previous treatment** rows: local anaesthesia, extractions, oral surgery (apicoectomy, other), periodontist, endodontic, fixed prosthetics, removable prosthetics, splint, orthodontic (appliance removable / fixed / both). "Zdravljenje pri parodontologu" is the earlier answer "Že zdravljen/-a pri parodontologu", moved here from oral hygiene (same column). Trauma to the teeth, jaws or head sits under the table. | open |
| AN-09 | **Diet**: three numbers per day (main meals, sweet snacks between meals, sweet or acidic drinks) and a free text. "Sladki vnosi" = snacks + drinks. The threshold came with caries risk (P12, 2026-12-14): more than 3 sweet intakes a day count as frequent (CR-05). Confirm these are the questions you want as its input. | open |
| AN-10 | **Habits**: bruxism "yes" opens night / day ticks; nail biting; other habits as text. Childhood habits (breastfeeding, bottle, pacifier, thumb sucking) with "until age" in months or years (the unit starts as months for feeding and years for sucking habits) or "Še traja". Lip sucking and tongue posture of OB 4924 come with the orofacial functions (P4). | open |
| AN-11 | **Family grid**: mother, father, sisters, brothers × five rows. Four rows are the forms'; **"Parodontalna bolezen ali zgodnja izguba zob" is our addition** from the periodontology protocol. Each cell is yes / no / empty. | open |
| AN-12 | **Development**: first primary tooth in months, first permanent incisor in years; colds as two counts (the form does not say whether the preschool number is per year or in total); adenoidectomy and tonsillectomy with age; childhood diseases (measles, rubella, mumps, chickenpox, other, "does not know") from the MF form; school and hobbies as one text. Asthma, allergies, chronic disease and medicines of the children's form are asked on Anamneza, not again here. | open |
| AN-13 | "Trajanje težav (let)" moved from oral hygiene to the chief complaint. "Sedanja bolezen" is marked as written by the clinician; everything else on the tab as given by the patient. | open |

### Drug picker on Anamneza, plan P3 part (built 2026-12-04, clinical-team request)

| ID | What the app does now | Status |
|---|---|---|
| DR-01 | The list is CBZ's full export (`sif22.csv`, 2026-12-04): **current** medicines only (withdrawn ones left out), authorised or galenic, with an ATC code; homeopathic pellets, skin-prick test solutions, magistral preparations, food and devices left out → 6,296 products, 1,401 substances. One entry per product name (strength + form); packs are merged. Anything else is typed freely. | open |
| DR-02 | Search matches the **brand or the active substance** (CBZ's Slovenian substance name, e.g. "varfarin"), without diacritics; names that start with the text come first, then substances, then shorter names. | open |
| DR-03 | Picking a medicine **ticks its medication class** from the ATC code (never unticks): A10 antidiabetiki; A02BC PPI; B01A antikoagulanti/antiagregacijska (includes low-dose aspirin B01AC06); C02, C03, C07, C09 antihipertenzivi; C08 and the amlodipine combinations (C07FB, C09BB, C09DB, C09BX, C09DX) also kalcijevi antagonisti; C10AA/C10BA/C10BX statini; H02 kortikosteroidi (systemic only); H03 ščitnica; L04 imunosupresivi; M01A NSAR; M05BA/M05BB/M05BX04 antiresorptivi; N02 analgetiki; N03 antiepileptiki; N06A antidepresivi. Not mapped: atorvastatin + amlodipine (C10BX03) does not tick kalcijevi antagonisti; antibiotics and other groups tick nothing. | open |
| DR-04 | Dose is one free-text field per medicine ("1 tbl zjutraj"); the old free-text box stays as "Druga zdravila". The count "Število zdravil" is still entered by hand (the list does not fill it). | open |

### Tooth charts, plan P2a (built 2026-12-04, clinical-team request)

| ID | What the app does now | Status |
|---|---|---|
| Z-01 | Quadrant labels at the ends of the midline: 1 \| 2 above, 4 \| 3 below; primary dentition 5–8; mixed dentition "1/5", "2/6", "4/8", "3/7" on the cross (each stacked half shows its own quadrant). | open |
| Z-02 | On narrow screens (phone, Excel task pane) the half charts (Ohranjenost, Endodontija, Protetika, Onkologija) stack in four rows, each headed by its quadrant, instead of one row with the cross; side by side with the cross from about 570 px. | open |
| Z-03 | Tooth numbers: 12–14 px on the 16-column charts (was 9–11 px), 13 px on Parodontalni status, 15 px on the half charts and the 3D picker; report charts 10 pt bold (was 7). On a 320 px phone the probing numbers sit close together. | open |
| Z-04 | Report: the thick midline is drawn on the chart pictures and in every table with one column per tooth; the CPITN sextant table and the furcation list have no cross (sextants do not split at the midline). | open |

### Tab regrouping, plan P2 (built 2026-12-03)

| ID | What the app does now | Status |
|---|---|---|
| Y-01 | Tab order and labels as in plan §2 (Q-1 "Agreed"). New tabs that so far only hold moved items: Stomatološka anamneza (hygiene + bruxism), Ekstraoralni pregled (trismus), Ustna sluznica (soft tissue + xerostomia), Endodontija (non-vital flag), Parodontalna diagnoza (staging + CPITN), Protetika (inadequate prosthetics), Vprašalniki (OHIP + FDI). "Globine" is now "Parodontalni status". Tab icons (💬 🙂 👅 ⚡ 🧾 👑) are the AI's choice. | open |
| Y-02 | Ohranjenost keeps fracture, wear and the per-patient items (inadequate fillings, erosion, abrasion, fistula, position anomalies, crowding, occlusal trauma). Each tooth chart (Ohranjenost, Endodontija, Protetika) shows only its own marks, so a fracture is not visible on the Endodontija chart and vice versa. | open |
| Y-03 | "Trajanje težav (let)" and "Obiski družinskega zdravnika na leto" moved with the hygiene group to Stomatološka anamneza (they were in that group on Anamneza). Check whether they belong to the medical history instead. | open |
| Y-04 | Report: CPITN is now its own section after "Stadij in stopnja parodontitisa" (before it was a block inside the periodontal summary). New section headings "Stomatološka anamneza", "Ekstraoralni pregled", "Ustna sluznica", "Endodontija" and "Protetika" are the AI's wording. | open |
| Y-05 | Onkologija now appears after Okluzija (the hint on Anamneza says so). | open |

### Tabs regrouped after the first hands-on test (2026-12-02)

| ID | What the app does now | Status |
|---|---|---|
| U-01 | The former Izvid tab is split as Jakob asked (two new tabs): "Ohranjenost/anomalije" holds the tooth chart and all per-patient findings (incl. inadequate fillings and soft tissue); "Okluzija" holds Angle class, open/deep bite, functional diagnosis and the 3D bite hints; "Kserostomija/Trizmus" keeps trismus and xerostomia. Tab icons and the report headings "Ohranjenost zob in anomalije" and "Kserostomija in trizmus" are the AI's wording. | open |
| U-02 | The Onkologija tab stays where it was (now right after Kserostomija/Trizmus); its "Da/Ne" check sits on Anamneza directly under the systemic-disease list. | open |
| U-03 | The report follows the tab order. New in the report: jaw excursions entered without an MIO now print as "Gibljivost čeljusti" (before they were dropped). | open |
| U-04 | Patient leaflets: PDF only, at most 15 MB, appended after the report pages in the order chosen (leaflet pages get no report page numbers); not included when printing with 🖨, not available in the Excel add-in. The ready-made library is empty until the team sends leaflets. | open |
| U-05 | The Xerostomia Inventory is now a button "Vprašalnik o kserostomiji (suhosti ust)"; it opens by itself once any question is answered. The report row reads "Vprašalnik o kserostomiji (XI)". | open |

### Merilo iz 3D (slice 15, 2026-11-25)

| ID | What the app does now | Status |
|---|---|---|
| H-01 | Choices for the scale: the scans' own distance measurements with both points placed (e.g. ex–ex, al–al, 13–23, 16–26), plus a free pair of any two placed points on the same scan. No tooth crown widths in the 3D lists yet, so a crown width needs its two points placed as a free pair. | open |
| H-02 | The photo follows the 3D points: moving a point on the 3D tab changes the photo's scale (in the workbook and report at once, on the tab when it is opened). If a point is removed, the last length is kept and a warning shown. | open |
| H-03 | Validity is only stated, not checked: "Merilo iz 3D velja le blizu ravnine izbranih točk, ki naj bo približno pravokotna na smer fotografiranja" (tab and report). No check of camera angle or distance. | open |
| H-04 | An unconfirmed 3D unit (mm/cm/m) only warns; the scale is still used. Workbook: `foto_<slot>_cal_ref3d` = "scan:point:point" (e.g. `head:ex_r:ex_l`), the length in `foto_<slot>_cal_mm`. | open |

### Fotografije (slice 14, 2026-11-24) — “2026-11-24 Fotografije tab with the standard photo set and free measurements”

| ID | What the app does now | Status |
|---|---|---|
| G-01 | Slot names (Q-P3 set decided; Slovenian names are the AI's): En face — mirovanje, En face — nasmeh, Profil desno/levo, 45° desno/levo; Frontalno, Bukalno desno/levo, Okluzalno zgoraj/spodaj; up to 6 extras named by their caption. | open |
| G-02 | Measurements are free and named by the clinician: distance (2 points), angle (3 points, vertex in the middle), ratio of two distances (4 points, %); at most 12 per photo. No preset photo analyses (facial thirds, smile arc, nasolabial angle …) yet. | open |
| G-03 | Face photos go into the report by default; each photo can be left out ("V poročilu: Ne"). Left-out photos still count in the report header and stay in the workbook and bundle. | open |
| G-04 | Report pictures are letterboxed to 4:3 (1000 × 750 JPEG, two per row) with the measurements drawn; the measurement table lists only photos in the report. | open |
| G-05 | Ruler calibration on a photo without perspective correction; distances in mm are valid only near the ruler's plane, roughly perpendicular to the camera (the tab says so). | open |
| G-06 | Workbook: per photo, the measurements are one text cell (`foto_<slot>_measures`: kind, name, points) and the values another (`foto_<slot>_values`: "name: value; …"), not one column per measurement — fine for reading, harder for statistics. | open |
| G-07 | One photo date per examination (not per photo). | open |

### Telerentgen: Steiner (slice 11), McNamara and Björk–Jarabak (slice 12), cleft / craniosynostosis set (slice 13), 2026-11-23/24 — “2026-11-23 Telerentgen tab with ruler calibration and the Steiner analysis”, “2026-11-23 McNamara and Björk–Jarabak analyses on the Telerentgen tab”

| ID | What the app does now | Status |
|---|---|---|
| K-01 | Steiner landmark list (20): S, N, A, B, Pog, Gn, Me, Go, U1 and L1 tip and apex, functional occlusal plane through the molar and premolar overlaps, and soft tissue Prn, Sn, the middle of the S-curve, Ls, Li, Pog'. Slovenian names and hints are the AI's. | open |
| K-02 | Measures: SNA, SNB, ANB, U1–NA and L1–NB (angle and mm), Pog–NB, interincisal angle, occlusal plane–SN, GoGn–SN, upper and lower lip to the S-line. SND and the Holdaway ratio are not included. | open |
| K-03 | U1–NA and L1–NB distances are measured from the incisal edge, not from the most labial point of the crown (Steiner's original). Usually close; could add a labial-surface point. | open |
| K-04 | Norms: Steiner's for Caucasian adults (SNA 82 ± 2, SNB 80 ± 2, ANB 2 ± 2, U1–NA 22° / 4 mm, L1–NB 25° / 4 mm, interincisal 131°, OcP–SN 14°, GoGn–SN 32°, lips 0 mm). Values outside norm ± 2 (± sd where given) are flagged. No age- or population-specific norms. | open |
| K-05 | Skeletal class from ANB: < 0° class III, 0–4° class I, > 4° class II. | open |
| K-06 | Signed distances are positive towards the face (in front of the line); the facing side is taken from S → N. | open |
| K-07 | Calibration from two taps on the pictured ruler and the typed distance in mm, with no magnification correction (assumes the ruler is in the midsagittal plane, Q-P2). Warning when the two ruler points are closer than 5 % of the image size. | open |
| K-08 | One telerentgen per examination; a second film (e.g. after treatment) would be a separate examination. | open |
| K-09 | McNamara landmarks and measures: N-perpendicular to FH (Po–Or) through N; A and Pog to it; Co–A, Co–Gn, their difference and ANS–Me shown without a norm (McNamara's size table); FH–GoMe, facial axis Ba–N / Pt–Gn, U1 to the vertical through A, L1 to A–Pog. The pharynx widths are not included. | open |
| K-10 | McNamara adult norms used: A–Nperp 1 ± 2 mm, Pog–Nperp 0 ± 3 mm, FH–MP 22 ± 4°, facial axis 90 ± 3,5°, U1–A vertical 5 ± 1 mm, L1–APog 2 ± 1 mm. Children's norms differ (e.g. Pog–Nperp −8 to −6 in mixed dentition). | open |
| K-11 | Björk–Jarabak adult norms used: saddle 123 ± 5°, articular 143 ± 6°, gonial 130 ± 7°, sum 396 ± 6°, upper gonial 53,5 ± 1,5°, lower 72,5 ± 2,5°, S–N 71 ± 3, S–Ar 32 ± 3, Ar–Go 44 ± 5, Go–Me 71 ± 5 mm, Jarabak ratio 61 ± 2 %. | open |
| K-12 | Growth pattern read as: sum > 402° vertical, < 390° horizontal; Jarabak ratio < 59 % vertical, > 63 % horizontal (each shown separately). | open |
| K-13 | One shared landmark list (Go, Me, N … entered once for all analyses); analyses switched on per film, Steiner by default; points of a switched-off analysis kept. | open |
| K-14 | Cleft / craniosynostosis set (none of the study folders has a ceph analysis; chosen from the literature, Eurocleft/Americleft type plus the cranial base): N–S–Ba, S–Ba, SN–NL, NL–ML, SN–ML, ANS–PNS, N–ANS, N–ANS / N–Me in %, U1–NL, L1–ML, with SNA, SNB, ANB, S–N, ANS–Me and N–Me repeated from the other tables. Not included: Wits, PNS–Ba / pharynx, Ar–PNS, soft-tissue profile, nasal-tip points. | open |
| K-15 | The cleft set shows no norm ("compared with age-matched controls"); the repeated SNA/SNB/ANB and S–N rows keep the adult Steiner/Björk norms and their flags, which do not suit children. | open |
| K-16 | Mandibular plane for the cleft set is Go–Me (as in Björk), not the tangent to the lower border (Me–tGo) used by some cleft studies; palatal plane is ANS–PNS. | open |
| K-17 | Incisor angles: U1–NL is the angle between the incisor axis (apex → tip) and the palatal plane towards PNS (≈ 110° typical); L1–ML is to the mandibular plane towards Go (≈ 95° typical). | open |

### Onkologija prevention and complications (slice 10c, 2026-11-23) — “2026-11-23 Onkologija prevention, complications and referrals”

| ID | What the app does now | Status |
|---|---|---|
| C-01 | Remineralisation agents (several may be ticked): fluoridni gel v nosilcih, zobna pasta 5000 ppm F, fluoridni lak, CPP-ACP, klorheksidin, drugo; plus a free-text detail. Chlorhexidine is listed although it is antibacterial, not remineralising (the plan listed it). Instruction given: da/ne. | open |
| C-02 | Oral mucositis on the WHO 0–4 scale, with the AI's short Slovenian grade wording (0 brez sprememb … 4 hranjenje skozi usta ni mogoče); emphasised when the phase is "med obsevanjem". | open |
| C-03 | Taste change graded like CTCAE v5 dysgeusia: ne / da, prehrana nespremenjena / da, spremenjena prehrana. | open |
| C-04 | Candidiasis da/ne only (no type: pseudomembranous, erythematous …). | open |
| C-05 | Osteoradionecrosis: da/ne, site as jaw quadrants (spodnja/zgornja čeljust desno/levo, several allowed), stage by Notani I–III with the AI's Slovenian wording. No per-tooth site, no MRONJ (AAOMS) staging. | open |
| C-06 | MRONJ risk is not entered on this tab: a note appears when antiresorptives are ticked on Anamneza (slice 4), and the report adds a MRONJ row. | open |
| C-07 | Radiation caries only as a hint after RT: teeth whose buccal or lingual ICDAS caries code is ≥ 1 (and ≥ 3 listed separately) on this exam. Cervical/incisal sites are not coded separately in ICDAS here, so this is approximate. | open |
| C-08 | Referral list (several may be ticked): osebni zobozdravnik, maksilofacialna / oralna kirurgija, onkolog / radioterapevt, stomatološka protetika, otorinolaringologija, fizioterapija (trizmus), klinični dietetik, drugo; plus free-text detail. | open |
| C-09 | Warnings: osteoradionecrosis marked before RT (hint that it may be MRONJ); mucositis grade ≥ 1 before RT; ORN site or stage entered without ORN = da. | open |
| C-10 | The opinion ("Mnenje in navodila") is free text up to 3000 characters, printed with its line breaks. | open |

### Onkologija plan charts (slice 10b, 2026-11-23) — “2026-11-23 Onkologija plan charts - extractions before RT, plan after treatment, high-dose field”

| ID | What the app does now | Status |
|---|---|---|
| P-01 | Extraction reasons before RT (one per tooth): neozdravljiv karies, napredovala parodontalna bolezen, periapikalni proces, delno izrasel ali impaktiran zob, fraktura zoba ali korenine, dvomljiva prognoza v polju visoke doze, drug razlog. Is one reason enough, and is the list right? | open |
| P-02 | Plan after treatment: zalivka, endodontsko zdravljenje, prevleka (these three combine), ekstrakcija, spremljanje (each alone). Missing actions, e.g. fluoride, scaling, prosthetics? | open |
| P-03 | High-dose field marked per tooth by the clinician from the RT plan, with a threshold in Gy typed in (hint "npr. 50 ali 60"); no default threshold. Whole-jaw buttons for quick marking. | open |
| P-04 | Healing warning when fewer than 14 days remain from the exam to the first RT day and extractions are planned. Is 14 days the team's rule (guidelines vary, about 10–21)? | open |
| P-05 | Warning "tveganje za osteoradionekrozo" when the after-treatment plan has an extraction on a tooth in the high-dose field. | open |
| P-06 | Extraction and after-treatment plans only on present natural teeth; the high-dose field also on implants (90/91). Marking a tooth missing clears its plan. | open |
| P-07 | Report lists the plans as text (teeth grouped by extraction reason; after plan per tooth), not as a drawn chart. | open |

### Onkologija tab (slice 10a, 2026-11-23, commit `2d7af34`) — “2026-11-23 Onkologija tab with diagnosis, treatment, dosimetry and exam phase”

| ID | What the app does now | Status |
|---|---|---|
| O-01 | Tumour site list (10): ustnica, ustna votlina, orofarinks, nazofarinks, hipofarinks, grlo, velike žleze slinavke, nosna votlina in obnosni sinusi, neznan primarni tumor, drugo. | Jakob OK |
| O-02 | Site filled in from the ICD-10 code: C01 (base of tongue), C02.4 (lingual tonsil), C05.1–C05.2 (soft palate, uvula) count as **oropharynx**; C05.0 as oral cavity; C77.0 as unknown primary; a code outside head and neck (e.g. C50, C73) is not mapped. | Jakob OK |
| O-03 | Histology list: ploščatocelični, adenoidnocistični, mukoepidermoidni, adenokarcinom, nediferencirani, limfom, melanom, sarkom, drugo (+ free text). | Jakob OK |
| O-04 | TNM values in the style of the 8th edition: TX–T4b, NX–N3b (incl. N2a–c, N3a–b), M0/M1; prefix c / p / yp only; edition 8 or 7. | Jakob OK |
| O-05 | RT technique list: IMRT, VMAT, 3D-CRT, protonska, brahiterapija, drugo. | Jakob OK |
| O-06 | Organ doses (optional): mandible mean and max, each parotid mean, oral cavity mean. Enough, or more organs (e.g. submandibular glands, pharyngeal constrictors)? | Jakob OK |
| O-07 | Phase suggestion: an exam from the first to the last RT day (inclusive) = during RT; from the day after the last = after RT; before the start = pre-treatment. Without dates, from the RT status. With no RT (surgery or chemo only) nothing is suggested. | Jakob OK |
| O-08 | Months since RT end in 30.4375-day months, one decimal. | Jakob OK |
| O-09 | Warning when dose per fraction is outside 1–8 Gy. | Jakob OK |
| O-10 | Removing the "onkološki bolnik" flag keeps the entered data and exports it, but leaves it out of the report. | Jakob OK |

### Klinični izvid, trismus, xerostomia (slice 10, 2026-11-20) — “2026-11-20 Klinični izvid tab with per-tooth findings, trismus and xerostomia”

| ID | What the app does now | Status |
|---|---|---|
| F-01 | Wear 0–3 labelled brez / blaga / zmerna / huda; the Marhl study's legend was not read. Does it define the grades differently? | open |
| F-02 | Three-finger test → band: 3 none, 2 mild, 1 moderate, < 1 severe (marked "approximate" in the tab). | open |
| F-03 | Trismus bands from the old oncology form: > 35 none, 26–35 mild, 16–25 moderate, ≤ 15 severe; trismus = MIO ≤ 35 mm. | open |
| F-04 | Slovenian wording of the Xerostomia Inventory (11 items) and the 10 CODS signs is a working translation, not validated. Does the study need a validated version? | open |
| F-05 | Per-tooth findings are stored as "marked" only; there is no per-tooth "examined, nothing found". | open |
| F-06 | Angle class once per patient (not right/left); functional diagnosis as free text. | open |
| F-07 | Inadequate fillings counts as "yes" from any ICDAS code 7 until the clinician answers. | open |
| F-08 | 3D bite hints in words (prekrivanje / odprt griz / obratna stopnica) and the 16/26 side warning; tested on made-up points only, not on a real scan. | open |

### Staging (slice 9, 2026-11-18) — “2026-11-18 Staging panel with suggested stage, extent and grade and the clinician's final choice”

| ID | What the app does now | Status |
|---|---|---|
| S-01 | Stage IV factors (mobility ≥ 2, bite collapse, drifting, < 10 opposing pairs, severe ridge defect, masticatory dysfunction) raise only a stage III case; at I–II they are a note. | open |
| S-02 | "< 10 opposing pairs" is counted from the chart (natural teeth present at the same position in both jaws), not ticked. | open |
| S-03 | Case definition (interdental CAL ≥ 1 mm at ≥ 2 non-adjacent teeth, or buccal/oral CAL ≥ 3 mm with PPD > 3 mm at ≥ 2 teeth) is checked before a stage is suggested. Written from memory of Papapanou 2018; not in the filed AAP chart. | open |
| S-04 | Extent = share of present permanent teeth whose interdental CAL reaches the stage's band; < 30 % localised. Molar–incisor pattern when every such tooth is a first molar or an incisor and at least one is a first molar. | open |
| S-05 | Radiographic bone loss is used for severity only when no CAL is entered. | open |
| S-06 | Smoking and diabetes for the grade come from the anamnesis, otherwise from FDI Q3/Q4. | open |

### Mobility and cause of tooth loss (slice 8, 2026-11-18) — “2026-11-18 Mobility per tooth and cause of tooth loss with FDI Q5 from the causes”

| ID | What the app does now | Status |
|---|---|---|
| M-01 | The cause keeps the ICDAS code pair in step (caries ↔ 91 / 93 / 97, any other known cause ↔ 90 / 92 / 98; picking 91, 93 or 97 by hand sets the cause to caries); "unknown" leaves the code as it is. | open |
| M-02 | FDI Q5 stays unanswered while any lost permanent tooth has no known cause. | open |
| M-03 | Codes 99 and 06 and primary teeth are left out of the tooth-loss counts. | open |

### Recession and CAL (slice 7) — “2026-11-16 Recession per site and CAL with negative values kept”

| ID | What the app does now | Status |
|---|---|---|
| R-01 | Interdental CAL uses the four mesial/distal sites (mesio- and disto-buccal, mesio- and disto-oral). | open |

### Anamnesis (slices 4–5) — “2026-11-05 Anamneza II - systemic diseases, pregnancy and medication”, “2026-11-10 Anamneza III - oral hygiene and care”

| ID | What the app does now | Status |
|---|---|---|
| A-01 | Pregnancy is hidden and not saved when sex is male. | open |
| A-02 | Marhl's "any systemic disease" = 1 with any disease (incl. diabetes or other text), 0 only when every listed one is answered no; pregnancy not counted. | open |
| A-03 | Combined interdental cleaning (Marhl): yes if brush or floss is yes, else sometimes if either is sometimes, no only when both are no. | open |
| A-04 | Visit bands from the number per year: < 1 → "< 1x / leto", 1 to < 2 (e.g. 1,5) → "1x / leto", ≥ 2 → "≥ 2x / leto"; "Samo ob težavah" is its own category. | open |
| A-05 | Answer kinds: fluoride toothpaste yes / no / does not know; mouthwash, interdental brush, floss yes / no / sometimes. | open |

### Demographics (slice 6) — “2026-11-12 Settlement lookup on Kraj bivanja with the SURS type computed from 2026 data”

| ID | What the app does now | Status |
|---|---|---|
| D-01 | SURS settlement type computed from 2026 population and SURS's urban list (split at 3 000). It approximates SURS's strata; check against the epidemiology study's own coding before relying on it. | open |
| D-02 | Mixed dentition starts with all 52 teeth present; absent or unerupted teeth must be marked. (“2026-10-21 One patient-level dentition drives every chart”) | open |

### 3D landmarks and periodontal wound

| ID | What the app does now | Status |
|---|---|---|
| L-01 | diffrot built as the BCLP paper defines it (0° ideal), although the paper also says "any deviation from 90° is unfavourable". (“2026-10-21 Landmark lists by dentition and cleft, with frame-based bite measures”) | open |
| L-02 | AI-added measures not from the papers: lower primary arch widths, permanent arch depths. The primary and permanent lists are drafts to agree with the team. | open |
| W-01 | Skalerič periodontal-wound lookup tables were taken from a web search; the paper is not filed. Check against the paper. (“2026-10-21 Periodontal wound by the Skalerič method”) | open |

## Technical, for Jakob

| ID | Item | Status |
|---|---|---|
| T-01 | Hands-on test on a tablet still to do for slices 1–15 (only Node tests and headless Chrome so far). **2026-12-02:** Jakob tested on the tablet and the computer — "stuff generally works"; his remarks became U-01 to U-05 and the report order. The 2026-12-02 changes are not yet tried by hand. | done for slices 1–15 |
| T-02 | Form fields are 36 px tall on every tab, below the 44 px touch target in CLAUDE.md (buttons are 44 px). **Fixed 2026-11-30:** text fields, the ICDAS and bulk-set dropdowns and the 3D role dropdown are now 44 px; 320 px screenshots of Anamneza, Onkologija and Fotografije checked. | fixed, Jakob to check on the tablet (T-01) |
| T-03 | DentalCompiler groups by `patient_checkup`; exams saved without a number have it empty — behaviour unchecked. **Fixed 2026-11-30:** the `.bas` used to put empty (and 100–999) checkups on “Pregled 1” silently. Now 1–999 are accepted; an empty or invalid number still goes to “Pregled 1” but is listed in the result box and on a new sheet “Opozorila”. Files from versions without the column go to 1 without a warning, as before. Tested in Windows Excel on synthetic files. | fixed; the new `.bas` must be re-sent to the team |
| T-04 | Readers that parse `_json` alone (`extract_dental_data.py`, both compilers) fail on platform files with the split `_json…_json_6` backup. **Fixed 2026-11-30:** both compilers skip every `_json*` column (they copied `_json_2`…`_json_6` as text columns); `extract_dental_data.py` joins the split cells before parsing. The `.bas` also now takes the union of all files' columns, so newer columns are no longer dropped when the first file is old. | fixed; the new `.bas` must be re-sent to the team |
| T-05 | The stable app's service worker wipes the platform's offline cache on each stable deploy (one-line prefix filter on stable `main`). **Fixed 2026-11-30** in the stable repo `src/pwa/static/sw.js`: it deletes only caches named `dentalexam-pwa-…`. Live: the deployed stable app (build 2026-11-30) has the filter, checked on the site 2026-12-15. | done |
| T-06 | Bundle (.dentx) save/open holds everything in memory; not tried on a tablet with a large textured head scan. The largest head scans are about 130 MB; save holds the file, the zip, the encrypted copy and the download at once (about 4×, ~500 MB peak), which may be too much for an iPad. Decide after a tablet try. | open |
| T-07 | Patient leaflets need the `pdf-lib` package (MIT, 1.17.1). Jakob installed it on 2026-12-03. The install also re-resolved about 190 indirect build-tool packages in `package-lock.json` (Office add-in tooling, Babel, Azure SDK). The build and all tests passed on them. | done |
| T-08 | Zoom (Jakob, 2026-12-07). The standalone app no longer caps page zoom, so a phone can pinch-zoom the whole app. **On iPhone / iPad the cap stays** (set by `pwa.ts`): Safari ignores it for the user's own pinch but it stops the page from zooming in by itself on every tap into a field. Not tried on a device: check that pinch-zoom works on an Android phone, in Safari on iPhone / iPad, and in the app installed to the iOS home screen (if it does not zoom there, the cap has to go and the fields need 16 px text on iOS). RTG pictures open in a full-screen view (zoom + drag); checked only in headless Chrome with synthetic touches. | open |
| T-09 | Rest of P3 (2026-12-08): the new Anamneza and Stomatološka anamneza sections are checked only in headless Chrome at 320 px. Try on a phone and a tablet: the length of Stomatološka anamneza, the family grid, and typing in the number fields. 149 new workbook columns (`anam_…` 57, `dh_…` 92); the compiler matches by name, so old tables just lack them. | open |
| T-10 | P4 (2026-12-08): the new Ekstraoralni pregled sections are checked only in headless Chrome at 320 px; try on a phone and a tablet (the D / L buttons of the joint, the chip rows). 42 new workbook columns (`eo_…` 41, `trismus_retrusion_mm`). | open |
| T-11 | P5 (2026-12-08): Okluzija is checked only in headless Chrome at 320 px. Try on a phone and a tablet: the per-tooth grids (their halves stack at phone width), the ± button with the iPad number keyboard, the auto-advance of the grids and of HB scoring. 57 new workbook columns (`oc_…`: 40 entered, 17 computed); the compiler matches by name, so old tables just lack them. | open |
| T-12 | P6 (2026-12-09): the KEP chart (ICDAS tab, both modes) and BEWE (Ohranjenost) are checked only in headless Chrome at 320 px. Try on a phone and a tablet: the auto-advance on both charts, the six buttons of the KEP tooth panel, the BEWE score rows. 28 new workbook columns (`kep_…` 17: 3 entered, 14 computed; `bewe_…` 11: 1 entered, 10 computed). | open |
| T-13 | P7 (2026-12-09): Endodontija is checked only in headless Chrome. Try on a phone and a tablet: the tooth panel (eleven rows; the EPT field with the iPad number keyboard), the suggested buttons (dashed), the chart marks at phone width. 25 new workbook columns (`endo_…`: 11 entered, 14 computed). | open |
| T-14 | P8 (2026-12-10): suppuration, bone loss per tooth and prognosis are checked only in headless Chrome at 320 px. Try on a phone and a tablet: the probing tooth panel (the Krvavitev / Supuracija tick rows are now 44 px high, so the panel is taller), the six fraction buttons and the % field with the iPad number keyboard, the prognosis buttons (2 × 2) and the folded criteria. 25 new workbook columns (`pdx_…` 22: 5 entered, 17 computed; 3 computed `staging_bone_loss_used_…` / `_source`). | open |
| T-15 | P9 (2026-12-10): Protetika is checked only in headless Chrome at 320 px. Try on a phone and a tablet: the six override and six modification buttons, the denture types in two columns (two-line labels), the age and freeway fields with the iPad number keyboard, the warning under a denture. 33 new workbook columns (`prost_…`: 23 entered, 10 computed). | open |
| T-16 | P10 (2026-12-11): Ustna sluznica is checked only in headless Chrome at 320 px. Try on a phone and a tablet: the eight site rows (two buttons beside a long site name), adding a change and removing it (two taps), the change chips in three columns, the size field with the iPad number keyboard, the dashed suggestion. 30 new workbook columns (`muc_…`: 27 entered, 3 computed); `find_soft_tissue` now carries the answer derived from the grid. | open |
| T-17 | P11 (2026-12-11): the Silness–Löe, IPMP and ISK sections are checked only in headless Chrome at 320 px. Try on a phone and a tablet: the Silness–Löe chart (the same small split squares as VPI, four score colours), the score buttons, the space buttons (two tooth numbers and the mark in 44 px), opening the folded sections. 13 new workbook columns (`ix_…`: 3 entered, 10 computed). | open |
| T-18 | P12 (2026-12-14): the caries-risk panel at the bottom of ICDAS is checked only in headless Chrome at 320 px. Try on a phone and a tablet: the number field with the iPad number keyboard, the three level buttons with the dashed suggestion, the suggestion following a code entered higher up on the same tab, the note field. 9 new workbook columns (`cr_…`: 3 entered, 6 computed). | open |
| T-19 | P13 (2026-12-14): CHASQ and RS-14 on Vprašalniki are checked only in headless Chrome at 320 px and 760 px. Try on a phone and a tablet with a person answering: the 10–0 scale in two rows on a phone (10–5 above, 4–0 below, 0 under its anchor) and in one row on a tablet; the seven RS-14 buttons on a phone (about 32 px wide and 48 px tall at 320 px: if they are too narrow, the scale can go to two rows); opening the folded parts; switching between the three forms; a parent's header with the date field and the iPad keyboard; the length of the tab with OHIP-49 above. 132 new workbook columns (`chasq_…`: 46 entered, 27 computed; `rs14_…`: 42 entered, 6 computed; `par1_…` / `par2_…`: 10 entered; `anam_craniosynostosis`). | open |
| T-20 | P14 (2026-12-15): Načrt zdravljenja is checked only in headless Chrome at 320 px. Try on a phone and a tablet: the codes in the chart cells (up to three, 10 px, in the colour of their column), the length of the panel with 31 code buttons (about two screens on a phone), choosing a quadrant and giving a code to all its teeth, the recall field with the iPad number keyboard. 23 new workbook columns (`tp_…`: 13 entered, 10 computed). | open |
| T-21 | P15 (2026-12-15): the new head list is checked only in headless Chrome, on a synthetic head. Try on a tablet with a real head scan: placing the side points (zygion, tragion, articulare, gonion) by touch, the order of the 28 points, the length of the two lists, and how crowded the measurement lines are on the model and in the report pictures. 40 new workbook columns (`s3_head_…`: 21 coordinates, 19 values). | open |
| T-22 | 2026-12-16: the congenital section on Anamneza is checked only in headless Chrome at 320 px and 800 px. Try on a phone and a tablet: the seven LAHSHAL buttons in one row (about 38 px wide on a phone, 48 px tall), the list of 19 syndromes, and CHASQ, Okluzija, 3D and Telerentgen after a cleft is entered. 20 new workbook columns on Anamneza (`anam_craniosynostosis` is kept) and `s3_head_m_eye_affected`. | open |
| T-23 | P16 (2026-12-16): profiles and joining are checked only in headless Chrome. Try on a phone and a tablet: the profile editor (tick boxes, the arrows, the Back gesture with unsaved changes), export and import of a profile on an iPad, and joining two real partial examinations, one of them from a `.dentx` with scans. In Excel: whether the task pane keeps the profiles after a restart. New workbook columns: `examiner_position`, `examiner_institution`, `profile`, `profile_ids`, `profile_hidden`, `joined_from`, `joined_count`, `joined_text`. | open |
| T-24 | P16c (2026-12-17): passwords are checked only in Node and headless Chrome. Try on a phone and a tablet: setting a password; printing or sharing the recovery code (on an iPad it goes to the share sheet as a text file); the lock after 15 minutes, also when the tablet slept meanwhile; coming back to the same examination; how long unlocking takes on an older device; a large head scan under a password (encryption holds the whole file in memory); a locked `.dentx` opened on another device with the password and with the code. Before real patients: one full try of the recovery code. | open |
| T-25 | 2026-12-17: text typed on Preiskovanec (name, code, date, examiner) and Opombe was stored only on leaving the tab, so closing the app there lost it. Fixed in the platform: it is stored as typed. **The stable app still behaves the old way** (same code); should it get the same fix? | open |
| T-26 | 2026-12-18: the order of the parts inside a tab, the popup and the SOO code are checked only in Node and headless Chrome (320 to 420 px). Try on a phone and a tablet: the second pair of arrows in the profile editor; a tab with its parts reordered (Ekstraoralni pregled, Anamneza, VPI/GBI: charts, spacing, scrolling); the popup on a small screen and with the Android Back gesture. **In Excel** try one reordered tab: the order is drawn with CSS (`order`, `display: contents`); a very old Excel on Windows (Internet Explorer engine) would show the app's own order instead. | open |

## Resolved

| ID | Decision | When, who |
|---|---|---|
| X-01 | KLASIUS-SRV → Marhl 1–6 education mapping confirmed, with the Bologna master (17003) moved to 6. | 2026-11-11, Jakob |
| X-02 | FDI Q7 and Q8 stay unanswered without probing. | 2026-11-11, Jakob |
| X-03 | A negative CAL (recession below the CEJ line) is kept, not floored at 0. | 2026-11-16, Jakob |
| X-04 | An empty recession field means "not measured", never 0. | 2026-11-18, Jakob |
| X-05 | **CHASQ licence** (from V-03): the Slovenian CHASQ was translated by Jakob's team in collaboration with the original research group, so it may be used in the platform. | 2026-12-14, Jakob |
| X-06 | **RS-14 permission** (from V-04): the Slovenian authors of the RS-14 translation, with whom the team collaborates, authorised the team's use of it. Jakob's answer names the translation's authors; whether the owners of the original scale (Wagnild & Young) also need to agree was not part of it. | 2026-12-14, Jakob |
| X-07 | **Parents on the questionnaires**: RS-14 has forms for the parents as CHASQ does, and each questionnaire offers **two parents**, each with a header of basic data. Jakob: "There should be otions for the parents also for the RS-14 and two parents with basic data headers should be available". What the header holds is the AI's choice (QU-13). | 2026-12-14, Jakob |
| X-08 | **Craniosynostosis is a condition on the Anamneza tab.** Jakob: "The craniosynostosis should probably be somewhere on the anamneza tab option of conditions". Built as a yes / no item of the extended disease list; where exactly and with what detail is the AI's choice (QU-14). | 2026-12-14, Jakob |
| X-09 | **Right and left are always the patient's; the study's midline point S is left out** while its definition is unclear. Jakob: "leave the S out if unclear. Left/right should always be the patients." | 2026-12-15, Jakob |
| X-10 | **Every variant of a face measurement is kept** (from FM-02, FM-03 and FM-04), and the user decides which to use and where to place the points. Jakob: "keep all in this point, let the user decide what to use and where to plčace the points" | 2026-12-16, Jakob |
| X-11 | **The congenital diagnosis belongs on Anamneza and the rest follows it.** Jakob: "for the anamneza tab, cleft and cleft types, craniosynostosis types, syndromes etc. should also be included in the tab. everything else that is tied to this, should then be wired into this tab and auto adujustzed for this (e.g. which CHASQ version etc.)" | 2026-12-16, Jakob |
| X-12 | **"Indeks plaka", not "plakovni indeks"**, for the Silness–Löe index. | 2026-12-16, Jakob |
| X-13 | **Customization starts, with a joiner of examinations.** Jakob: "I also want to add an item to that, namely a dataset appender/joiner. It should be able to join two or more datasets from the same person into one more complete record (if e.g. different specialists all did their own limited exam)" | 2026-12-16, Jakob |
| X-14 | **Profiles with a password are blocked in the Excel add-in, and the app locks after 15 minutes without use by default**, settable. Jakob: "yes for blocking to excel / Yes for the default locking in 15 minutes, settable in settings." | 2026-12-17, Jakob |
| X-15 | **Users' requests of 2026-12-18**, passed on by Jakob: "within each tab there is an option to reorder the components (items that are checked)"; "For the treatment plan, a supragingivalno odstranjevanje mehkih in trdih oblog should be added as an option by itself (and in combination)"; "If you click on stuff that doesnt show if the individual ID is not set, a popup warning should appear, directing the user to fill out the mandatory fields (nov pregled + name/surname or code of the participant)". Built the same day (PF-06, PF-07, TP-12). The fourth request, "make the individual items within each tab to be settable to present/absent from the tab", was settled the same day (X-16). | 2026-12-18, Jakob |
| X-16 | **What an "item" is.** Jakob: "What was meant here is anything that is an item on its own, e.g. Okluzija - sagitalni odnosi (hide or show the entire thing). So each meaningful item within a tab should eb reorderable and/or hideable without breaking the meaning of the item. … For the charts, for example, make it so that the Silness-loe can be excluded from the tab completely, but not individual teeth." So: no switches for single fields or teeth; instead every self-standing block is a part that can be hidden and moved (PF-08; what stayed whole is in PF-09). | 2026-12-18, Jakob |
