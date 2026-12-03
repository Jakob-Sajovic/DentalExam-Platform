# 6th-year protocols vs DentalExam Platform: gap analysis

Date: 2026-12-02. Read-only review. Sources:
- Protocols: `6. letnik e-protokoli-20261202T085502Z-1-001/6. letnik e-protokoli/` (15 files). The .docx files were read with python-docx, including tables and checkbox glyphs (☒/☐). The PDFs were read with pypdf: page text plus AcroForm fields (names, types, dropdown and radio options), mapped to pages through the widget annotations. pdftotext was not installed.
- Platform: `DentalExam-Platform/src` (model/*.ts, tabs/tab-*.ts, excel/session-codec.ts). Each concept was grepped (Slovenian and English) before it was marked missing.

**Privacy note.** All four interactive PDFs are blank (no field has a value). The paediatric .docx is a blank template. Several .docx files are filled-in **teaching examples**: the periodontology "Vzorec za vaje" and all five Snemna patient protocols contain clinical narrative, dates and procedures. In all of them the patient name, birth date/year and address fields are **empty**. No patient name, birth date or ID appears in any file, so no file was flagged. Clinical specifics from the examples are not reproduced here. The two Fiksna files and the Snemna work log contain a student's service counts and faculty staff names, but no patient data.

---

## 1. Protocol files: what each one is

| # | File | Purpose / sections |
|---|---|---|
| 1 | Fiksna/FP seznam storitev.docx | Fixed prosthodontics **work log**. A table of 42 clinical services (Pregledi, Funkcionalna analiza griza, Načrt protetične oskrbe, crown types, posts, bridges, bite registration IKP/CR, facebow, articulator, Higienska navodila, Kontrolni pregledi, …) × semesters 9–12 + total. "*" marks the mandatory services. Holds one student's counts. |
| 2 | Fiksna/primer naslovnice FP.docx | Cover page for the FP work-log folder: faculty, department, study years, student, course leaders, tutors per year. Administrative only. |
| 3 | Otroške/Protokol - otroško in preventivno zobozdravstvo….docx | Paediatric/preventive **patient presentation** (blank). Cover; ZAČETNO STANJE (photos); EVIDENČNI PROTOKOL (patient, birth date, parents/guardians, address); motive of visit; family/social, medical (pregnancy → allergies), dental (special) anamnesis; general and oral clinical exam headings; tooth chart (first and last exam) with per-tooth rows: Poškodbe, Anomalija oblike, Hipoplazije/motnjave, Test vitalitete, Obraba A1234, Majavost M123, Izraščanje, Globina sondiranja, GBI, VPI (Ainamo & Bay) + chart symbols; KEP/kep (DMFT/dmft) and VPI/GBI totals; ICDAS tables (restoration 0–8, caries 0–6, 97/98/99); MIH index table (B/O/Pa or Li for 17–27, 47–37); text sections (trauma, shape anomalies, hypoplasia, vitality EPT 0–9 and cold ±, RTG, saliva diagnostics, additional tests, diagnoses); planned sessions table; work log (date/service); oral-hygiene VPI/GBI over 6 exams (sites with plaque/bleeding, sites examined, %); patient–therapist relationship (previous experience, well-being, cooperation 1–5 per session for 6 sessions); KONČNO STANJE; tutor signature. |
| 4 | Parodonto/ANAMNEZA-IN-POPIS-PARODONTALNEGA-STANJA_NP_Vzorec-za-vaje.docx | Periodontology **case record**, a filled teaching example. POPIS BOLEZNI (date, name, DOB, sex, diagnosis as stage/grade/extent; chief complaint; present illness; dental, medical, family, personal/social history); KLINIČNI PREGLED (general: age, weight, height, BP; head/skin/hair/eyes/ears/nose/TMJ/neck/hands); oral exam (lips, mucosa, palate, pharynx, tongue, floor); OBZOBNA TKIVA (gingival colour, shape/phenotype, surface, keratinised-gingiva width, PD, recession, CAL, mobility by grade, furcation, suppuration, BOP %, ISK %, IPMP %); tooth formula; GRIZ (Angle L/R, overbite, overjet, lateropulsion R/L, protrusion, retrusion, max opening, midline, transverse/crossbite, rotations, guidance, occlusal stability); edentulous ridge; additional tests; IPMP/ISK charts + per-session table; RTG analysis (maxilla/mandible narrative + per-tooth table: resorption M/D, furcation, RTG diagnosis PL/PG/PLC/PGC); KLINIČNE DIAGNOZE per tooth (G/PS/PP/PI); PROGNOZA (general and local factors, per-tooth prognosis 1–4); NAČRT ZDRAVLJENJA per tooth (columns + legend codes); POTEK ZDRAVLJENJA (systemic phase incl. antibiotic prophylaxis, oral phase, session log); TVEGANJE ZA PONOVITEV IN NAPREDOVANJE (risk group, maintenance interval). |
| 5 | Snemna/SNEMNA PROTETIKA _ pregled opravljenih del.docx | Removable prosthodontics **work log**: TP classic, TP (PpTP, IGpTP), DP z UKB, akrilatna DP, indirect relining, repair, tooth replacement, other × semesters 8–12; SKUPAJ DEL; OCENA VAJ. |
| 6 | Snemna/ime priimek pacienta-TOTALNA IN DELNA.docx | Removable prosthodontics **patient protocol** (filled example: upper complete + lower cast-metal RPD). Header (patient, birth year, address, occupation; student, semester, first-exam date); Vrsta protez; GLAVNA TEŽAVA; SPLOŠNA ANAMNEZA = FDI health questionnaire (date filled); SPECIALNA ANAMNEZA (motive, cause of tooth loss, age of existing prostheses, cleaning of teeth/prostheses, muscle/joint pain, parafunctions, special notes); checkbox general exam (face, skin, hair, eyes, nose, TMJ, masticatory muscles, neck, thyroid, salivary glands, lymph nodes); checkbox oral exam (lips, labial/buccal mucosa, gland ducts, frenula, hard/soft palate, oropharynx, tongue, floor of mouth, saliva); Medčeljustni odnosi (Angle L/R, overbite, overjet, laterotrusion R/L, protrusion, retrusion, max opening, guidance, freeway space, opening path); Brezzobi del (Kennedy upper/lower, mucosa, ridge form, maxillary tuber, resorption, mandibular tubercle); imaging (OPG + mandibular body height mm, local RTG); Silness–Löe plaque; PDI partial/complete edentulism class; POTEK DELA (cooperation, try-in occlusion, number of controls, impressions, border corrections, articulator mounting, tooth shade/shape, retention); work log (date / procedure / tutor signature); RPD design colour legend; ZOBNI STATUS / PROTETIČNI NAČRT / force-analysis drawing boxes. |
| 7 | Snemna/ime priimek pacienta_DELNA.docx | Same template (filled example: upper RPD). Adds "Parodontalni in zobni status" box under the drawing. |
| 8 | Snemna/ime priimek pacienta_PODLOŽITEV SPODNJE DP.docx | Same template (filled example: indirect relining of a lower RPD). No unique fields. |
| 9 | Snemna/ime priimek pacienta_TOTALNA IN IMPLANTAT.docx | Same template (filled example: upper CD + lower implant-retained overdenture). Implant type, positions and attachment system/abutment height appear only as free text ("posebnosti", work log). |
| 10 | Snemna/ime priimek pacienta_TOTALNA.docx | Same template (filled example: upper + lower CD). Cause of tooth loss gets an extra option, "obsevanje" (radiation). |
| 11 | Zobne/Endodontski Protokol 2021 Interaktivni_TG v1.5.pdf | Interactive **endodontic sheet** (5 pages, ~400 fields). Pain anamnesis (radio/checkbox); first aid; previous endo; extraoral; intraoral chart; mucosa at the tooth; crown/filling/marginal gingiva; per-tooth tests (×4 teeth: PD, percussion, mobility, apical palpation, EPT, cold); RTG status per root (×4: PDL, lesion, diameter, PAI, bone loss %, broken instrument, fracture, perforation, resorption, immature root); dropdown RTG descriptions; etiology; diagnoses; prognosis; difficulty; therapy (build-up, incision, analgesic, antibiotic); per-canal table (×5: working length "DD", apical instrument "AI", reference point, irrigant ml per session); local anaesthetic and irrigant concentration; session log ×8; post-obturation RTG dropdowns; follow-up 6 m/1 y/2 y (symptoms, percussion, RTG, PD, PAI, coronal seal); letter to dentist; patient receipt of control RTG (signature); 3 RTG image fields with dates. |
| 12 | Zobne/Navodila za uporabo interaktivnih protokolov.txt | How to use the PDFs: Adobe Reader; download; rename with the patient's initials; fill (type or tick); save. |
| 13 | Zobne/Plombe Protokol 2021 Interaktivni_TG v2.0.pdf | Interactive **restorative sheet** (4 pages). Diagnosis tick (karies/erozije/abrazije); first-exam date; pain anamnesis (same as endo; intensity 0–10); previous therapy; extraoral bp; **per tooth × 5 surfaces (M, D, B, P/L, O)**: Plomba/prevleka, ICDAS caries code, caries activity (+/−), plaque 0–3 (Silness–Löe), BEWE 0–3, abrasion; per tooth vitality H (cold) / E (electric); missing-tooth tick; mucosa; marginal gingiva; RTG (OPG date, bitewing date, local RTG date, bp/description); etiology; diagnoses (caries, erosion, abrasion, periodontium); diet analysis; risk assessment; planned treatment (date / tooth / service / signature ×19); instructions; recall 3 months / 6 months / 1 year; control visits ×12. |
| 14 | Zobne/Predstavitev kliničnega pacienta.pdf | **Case presentation** (narrative, 33 text fields): date, patient, age, sex, occupation; anamnesis highlights incl. medication (why, oral impact); clinical/RTG findings; diagnosis + justification; cause/risk factors; treatment options, chosen plan + reasons, expected duration, 5-year prognosis, consequences of no treatment at 6 months/5 years; outcome evaluation; reflection; literature; student; tutor. |
| 15 | Zobne/SKUPNI ZOBNE PROTOKOL 2021 Interaktivni_TG v1.7.pdf | Interactive **common restorative/general protocol** (14 pages, 4588 fields). POPIS BOLEZNI (date, name, DOB, disease diagnosis, chief complaint, present illness, dental history, medical history, family, personal/social); general exam (temperature, pulse, BP, head, eyes, nose, skin, nails, neck); oral exam (lips, mucosa, palate, oropharynx, tongue, floor, periodontium, teeth, edentulous area, jaws, TMJ, occlusion); additional tests (bacteriology, blood, urine, biopsy); IPMP/ISK sheet (patient name, DOB, address, occupation; interdental +/- grid; 7 sessions with date, IPMP %, ISK %); **perio chart** (per tooth B and P/L × 3 sites × GS/RD-SCM/NEP = PD/recession/attachment level, BOP dots, mobility per tooth, legend symbols); **dental status first + control exam** (per tooth × 5 surfaces ticks: Plomba, Plomba+, Karies, Začetna kar. lezija, Napredovana kar. lezija, Aktivnost, Erozija, Prevleka; plaque 0–3 per surface/tooth); diagnosis, new carious lesions in the last year, caries risk, treatment plan; RTG analysis (OPG description + per tooth: resorption M, resorption D, furcation, RTG diagnosis); per-tooth treatment-plan grid (Higienska faza, Ekstrakcija, Preventivni posegi, Plomba, Endodontija, Parodont., Fiksna, Snemna, Opombe + legend codes); work log (date, tooth, service, grade, student/assistant); remarks; controls; grade (zelo dobro/dobro/zadovoljivo) + student/assistant on several pages. |

---

## 2. Gap table by area

Platform status: **missing** = no field; **partial** = something exists (says what); **covered** = listed only where it helps contrast. Priority: **H** = in several protocols or core clinical data; **M**; **L** = teaching/administrative or narrow.

Protocol abbreviations: SK = SKUPNI, PL = Plombe, EN = Endo, PA = Parodonto, OT = Otroške, SN = Snemna (all 5), PR = Predstavitev.

### 2.1 General / medical anamnesis

| Variable (protocol term – gloss) | Type / options as given | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Glavna težava – chief complaint | free text | SK, PA, SN, PR | **missing** (only `complaintYears`, a number) | **H** |
| Sedanja bolezen – history of present illness | free text | SK, PA, PR | **missing** | **H** |
| Motiv prihoda – reason for visit | OT: text; SN: tick list "motnje v funkciji, estetiki, fonaciji, parodontopatije, travma, zamenjava obstoječih protetičnih izdelkov" | OT, SN | **missing** (`examType` is the exam kind, not the patient's reason) | M |
| Stomatološka anamneza – dental history | text; SK prompts: obiski, čiščenje, anestezija, ekstrakcije, parodontalna zdravljenja, ortodontska zdravljenja, opornice, FP izdelki, endodontija, apikotomija, ostali kirurški posegi | SK, PA, OT, PR | **partial**: anamnesis has visits/year, cleanings, periodontist before, hygiene aids. No previous treatments (ortho, endo, surgery, splints, prostheses) | M |
| Medicinska anamneza – medical history | text; SK: otroške bolezni, resne bolezni, poškodbe, operacije, obsevanje, alergije | SK, PA, OT, PR | **partial**: 7 systemic conditions + diabetes + pregnancy + `otherDiseases` text; oncology tab for RT. No operations, injuries, hospitalisations | M |
| Alergije – allergies | text (inside medical history) | SK, OT | **missing** (no "alerg" anywhere in src) | **H** |
| Zdravila – medication, with reason and oral impact | text | PR (also inside PA narrative) | **covered/partial**: yes/no, count, 15 classes, names; no "indication" per drug | L |
| Družinska anamneza – family history | text (PA: parents' perio disease, tooth retention) | SK, PA, OT, PR | **missing** | M |
| Osebna in socialna anamneza – personal/social | text | SK, PA, OT, PR | **partial**: education, occupation, marital status, smoking. No alcohol, diet text, living situation | L |
| Splošna anamneza = FDI health questionnaire, date filled | date + attached form | SN | **missing** (the platform's "FDI" tab is the perio-risk profile, not the FDI medical questionnaire) | M |
| Paediatric medical anamnesis: nosečnost, porod, neonatalna doba, dojenje, somatski/psihomotorni razvoj, cepljenja, otroške bolezni | text | OT | **missing** | M (only if paediatric is a target) |
| Paediatric social: poklic staršev, število sorojencev, šolanje, genetske bolezni | text | OT | **missing** | L |
| Priimek in ime staršev/skrbnikov – guardian | text | OT | **missing** | L (identifying; avoid storing) |
| Naslov, Poklic – address, occupation | text | SK, SN, OT, PR | occupation **covered**; address **missing**, deliberately (no contact data) | L |
| Prehrambene navade / Analiza prehrambene anamneze – diet (sugar) history | text | OT, PL | **missing** | **H** (caries risk input) |
| Razvade / parafunkcije – habits/parafunctions | SN: "škripanje z zobmi (nočno, dnevno), grizenje nohtov, drugo"; OT: razvade; PA: parafunkcije | SN, OT, PA, SK (nohti) | **partial**: `bruxism` yes/no flag. No night/day split, nail biting, other habits (thumb sucking etc.) | M |
| Aplikacija fluoridov – fluoride history | text | OT | **partial**: `fluorideToothpaste` only | L |
| Prejšnje izkušnje z zobozdravniki / sodelovanje – dental anxiety/cooperation | OT: text + cooperation 1–5 per session; SN: "sodeluje / ne sodeluje / problematičen pacient" | OT, SN | **missing** | M |
| Kajenje (as prognostic factor) | text | PA | **covered** (anamnesis smoking + pack info) | – |

### 2.2 General clinical exam / extraoral

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Temperatura, Pulz, Krvni pritisk – vital signs | number fields "___ºC", "___/min", "___/___" | SK (fields), PA (BP in text) | **missing** | **H** (cheap, core, pre-treatment safety) |
| Telesna višina/teža (+ ITM) | number | PA, OT | **covered** (height, weight, BMI) | – |
| Glava/lobanja/obraz – head, face shape, symmetry | SK: text; SN: "trikotna / vmesna / kvadratna / ovalna", "simetrična / nesimetrična" | SK, PA, SN, OT | **missing** (face photos exist, but no findings field) | M |
| Koža (barva, pigmentacije, brazgotine) – skin | SN: Barva "normalna / bleda / cianotična / rumena"; Prožnost "normalna / zmanjšana"; Pigmentacije "jih ni / pigmentne makule / petehije / ulceracije / brazgotine / drugo" | SK, PA, SN, OT | **missing** | L |
| Lasje, nohti – hair, nails | SN: "gosti / redki / plešavost"; colour list; SK: nohti (grizenje, bolezni) | SK, SN, OT | **missing** | L |
| Oči – eyes | SN: normal, ptoza, eksoftalmus, keratokonjunktivitis sicca, modre/rumene beločnice, konjunktivitis, nistagmus; bipupilarna linija vzporedna/nagnjena | SK, PA, SN | **missing** | L |
| Nos – nose (shape, patency) | SN: širina nosnih kril (mm); Prehodnost "dobra / omejena (dev. pretina, polipi, vnetno-alergični proces)" | SK, PA, SN | **missing** | L |
| Vrat: bezgavke – cervical lymph nodes | SN: "normalne / povečane" + text; PA lists node groups | SK, PA, SN | **missing** (oncology tab has tumour data, not node palpation) | **H** (standard screening item) |
| Ščitnica – thyroid | SN: "normalna / povečana / vozlički" | SN, PA | **missing** (only thyroid medication class) | L |
| Žleze slinavke – major salivary glands | SN: "normalne / povečane" | SN, PA | **missing** | M |
| Ekstraoralni pregled: oteklina, fistula (bp / text) | EN: bp / oteklina / fistula; PL: bp + text | EN, PL | **partial**: patient-level `fistula` flag; no extraoral swelling, no location | M |
| Žvečne mišice – masticatory muscles | SN: "normalne / izrazit tonus" | SN | **missing** | M (with TMJ) |
| Additional tests: bakteriološke, krvne, urin, biopsija, diagnostika sline | text | SK, PA, OT | **partial**: saliva flow (xerostomia) only | L |

### 2.3 Oral soft tissues

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Ustnice – lips (contact, rima oris vs bipupillary line, mucosa) | SN: Stik "normalen / ga ni"; line "vzporedna / divergentni"; "normalna / zatrdline / pigmentacije / razjede / drugo" | SK, PA, SN, OT | **partial**: one generic `softTissue` flag + free text | M |
| Labialna/bukalna sluznica – colour + lesion type | SN Barva: "normalna / Fordycoeva zrnca / levkedem / linea alba / spremenjena"; Površina: "brez posebnosti / vezikula / bula / papula / nodul / plak / hipertrofija / ulceracija / fisura / brazgotina / atrofija / drugo" | SK, PA, SN, OT | **partial** (same flag + text). A structured lesion list is missing | **H** (structured mucosa status by site in 4 protocol families) |
| Izvodila žlez – gland ducts | "brez posebnosti / zatrdlina / vnetje / drugo" | SN, SK | **missing** | L |
| Prirastišče frenulumov – frenum attachment | "nizko / visoko" | SN, SK, PA | **missing** | M (perio/prosth relevance) |
| Trdo/mehko nebo – palate | SN: "normalna barva / torus palatinus / vnetne spremembe"; mehko nebo "izrazito podajno / slabo podajno / vidne foveole / izrazit refleks draženja" | SN, SK, PA | **missing** (torus, gag reflex) | M |
| Oropharynx – tonsils/pharynx | "normalni / povečani / vneti / ju ni"; posterior wall "jih ni / vnetje / drugo" | SN, SK, PA | **missing** | L |
| Jezik – tongue | Oblika "normalna / povečan / drugo"; Barva "normalna / rdeč / belkaste obloge / lingua geographica"; Papile "normalne / velike" | SN, SK, PA | **partial**: CODS has tongue signs (xerostomia only) | M |
| Ustno dno – floor of mouth (+ palpation) | "brez posebnosti / zatrdline / vnetje / ostalo"; palpation "brez posebnosti / bolečina / zatrdlina / oteklina" | SN, SK, PA | **missing** | M |
| Slina – saliva character/amount | "serozna / mukozna"; "mnogo / primerno / malo" | SN | **partial**: xerostomia block (CODS, flow ml/min) | L |
| Sluznica ob zobu – mucosa at tooth (redness/ulcer/swelling/fistula, vestibular/oral) | ticks + vestibulni/oralni | EN, PL | **partial**: patient-level fistula flag, no site or tooth | M |
| Marginalna dlesen (tooth-level) | "bp / recesija / gingivitis / plak / zobni kamen" | EN, PL | **covered** by charts (VPI/GBI/BOP/recession/calculus per sextant) | – |
| Funkcije: dihanje, požiranje, govor | text | OT | **missing** | L |

### 2.4 TMJ / occlusion / jaw movement

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Čeljustni sklep – TMJ findings | SN: "brez posebnosti / pokanje / zatekanje / občutljivost/bolečina" + text; SK: škrtanje, pokanje, zatekanje, občutljivost; PA: clicks, crepitus | SK, PA, SN, OT | **missing** (only `painOnOpening` in trismus) | **H** |
| Pot odpiranja/zapiranja – opening path | "simetrična / deviacija" (+ side) | SN, PA | **missing** | **H** (goes with TMJ) |
| Maksimalna odprtost ust – max opening | mm | SN, PA | **covered**: trismus MIO mm | – |
| Desna/leva lateropulzija, Protruzija | mm | SN, PA | **covered**: trismus lateral R/L, protrusion | – |
| Retruzija – retrusion | mm | SN, PA | **missing** | L |
| Angle razred – molar class, **left and right** | "AI / AII/1 / AII/2 / AIII" per side | SN, PA | **partial**: one value per patient (I, II/1, II/2, III, kolaps griza) | **H** (see section 4) |
| Incizalni previs – overbite (mm) | mm | SN, PA | **partial**: `deepBiteMm` / `openBiteMm` (two fields); 3D hint only | M |
| Incizalna stopnica – overjet (mm) | mm | SN, PA | **partial**: 3D-scan hint only, no manual field | M |
| Središčnica – midline shift | mm + direction | PA | **partial**: 3D-scan measure only | L |
| Nepravilnosti v transverzali – crossbite (teeth) | text / tooth list | PA | **missing** | M |
| Rotacije zob – rotated teeth | tooth + direction (e.g. "15D") | PA | **partial**: `positionAnomalies` flag | L |
| Vodenje – guidance | "po podočniku / skupinsko / drugo" | SN, PA | **missing** | M |
| Ocena interokluzalnega prostora v FML – freeway space | mm | SN | **missing** | M (prosth-specific) |
| Okluzija stabilna/ponovljiva; okluzijska travma; bruksizem | text | PA, SK | **partial**: `occlusalTrauma`, `bruxism` flags | – |
| Medčeljustni odnos / položaj zob (paediatric) | text | OT | **partial** (flags) | L |

### 2.5 Dental status (tooth level)

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Caries per surface: ICDAS 0–6 + restoration 0–8 | PL: 2 codes per surface; OT: ICDAS tables | PL, OT | **covered** (ICDAS tab, 5 surfaces) | – |
| **Aktivnost kariozne lezije – caries activity** | "+ / −" per surface | PL, SK | **missing** | **H** |
| Caries (simplified, SK scheme) per surface | ticks: Plomba, Plomba+, Karies, Začetna kar. lezija, Napredovana kar. lezija, Aktivnost, Erozija, Prevleka | SK | **partial**: derivable from ICDAS except activity, "Plomba+" and erosion (see section 4) | (mapping) |
| **BEWE erosion per surface** | 0–3 ("0 ni izgubljene sklenine … 3 izguba več kot 50 %") | PL (+ "Erozija" tick in SK) | **partial**: patient-level `erosion` flag; per-tooth `wear` 0–3 lumps all wear types together | **H** |
| Abrazija per tooth/surface | value (no scale given) | PL, SK (zobje: abrazije) | **partial**: patient `abrasion` flag + generic wear 0–3 | M |
| Obraba A1234 (paediatric wear) | grades A1–A4 | OT | **partial**: wear 0–3 (different scale) | M |
| **Vitaliteta – vitality test per tooth** | PL: H (cold) / E (EPT) per tooth; OT: "elektrometrični test 0–9, test na hladno + ali −"; EN: EPT value + cold ± | PL, OT, EN, SK (zobje: vitaliteta) | **partial**: `nonVital` yes flag only; no test type or values | **H** |
| Poškodbe zob – dental trauma (per tooth, description, diagnosis) | text per tooth | OT | **partial**: `fracture` flag | M |
| Anomalija oblike – shape anomaly | text per tooth | OT, SK (velikost, oblika, število) | **missing** | L |
| Hipoplazije, motnjave – enamel defects/opacities | text per tooth (shape, size, position) | OT, SK (legend H) | **missing** | M |
| **MIH indeks** | per surface B / O / Pa (Li), FDI 17–27, 47–37 (+ primary 55–65, 85–75); values not given in template | OT | **missing** | M (paediatric) |
| Izraščanje – eruption stage | per tooth (no scale given) | OT | **partial**: ICDAS 99 "ni izrasel"; dentition type | L |
| Dekalcifikacija (* in legend) | symbol | SK | **partial** (ICDAS 1–2) | – |
| Ekstrudiran zob, premikanje zoba (P→), diastema, nepravilna lega | chart symbols | SK, OT | **partial**: patient flags `positionAnomalies`, `crowding`; staging `drifting` | L |
| Previs (L) – overhanging restoration | chart symbol | SK | **partial**: `inadequateFillings` flag / ICDAS 7 (not specific) | M |
| Zastoj hrane / Ni kontakta – food impaction / open contact | chart symbol | SK | **missing** | M |
| Zob za ekstrakcijo (X) | chart symbol | SK, PA plan | **partial**: oncology plan only | (see treatment plan) |
| Periapikalni proces, polnitev kanala (endo-treated) | chart symbols | SK, EN chart | **missing** as tooth status (no "root-filled" status) | **H** (root-filled tooth is core status, also needed for FDI/DMF and endo) |
| Zatiček (post), zaostala korenina (rr) | symbols | EN, PL, OT | rr **covered** (ICDAS 06); post **missing** | M |
| Prevleka / člen / zob v protezi | symbols | SK, OT, PL | crown **covered** (60, codes 5/6), pontic **covered** (92/93); "zob v protezi" (tooth replaced by removable denture) **missing** | M |
| KEP / kep (DMFT / dmft) with K, E, P components | numbers | OT | **missing** (derivable from ICDAS + special codes) | **H** (standard epidemiological index, cheap to derive) |
| Število novih karioznih lezij v zadnjem letu | number | SK | **missing** | M (caries risk) |
| Plak (0–3) per tooth/surface | Silness–Löe 0–3 | SK, PL, SN | **missing** (platform: VPI yes/no) | **H** (see section 4) |

### 2.6 Periodontal

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| GS / RD-SCM / NEP – PD, gingival margin to CEJ, attachment level (6 sites) | mm per site | SK, PA | **covered**: probing + recession; CAL derived | – |
| BOP (● on chart, % of sites) | per site | SK, PA | **covered** | – |
| Majavost M1–3 | per tooth | SK, PA, OT, EN | **covered** (Miller 0–3) | – |
| Prizadetost razcepišč V1–3 (site, e.g. "DPa") | per tooth/site | SK, PA | **covered** (furcation per site 0–3) | – |
| **IPMP – Indeks plaka v medzobnih prostorih** (interdental plaque index) | +/− per interdental site; % = PTPMP / SŠMT × 100; per session (SK 7, PA 3) | SK, PA | **missing** (VPI covers all 4 surfaces; mesial/distal could be subset) | **H** |
| **ISK – Indeks sulkusne krvavitve** (sulcus bleeding index) | +/− per interdental site; % = PTSK / SŠMT × 100; per session | SK, PA | **missing** (GBI exists; definition differs) | **H** |
| **Supuracija – suppuration** | teeth/sites | PA, SK ("iztisk gnoja") | **missing** | **H** |
| Širina poroženevajoče dlesni – keratinised gingiva width | mm (by region) | PA | **missing** | M |
| Fenotip dlesni – gingival phenotype (thin/thick) | text | PA | **missing** | M |
| Barva/oblika/površina dlesni – gingival colour, contour, surface | text | PA, SK | **missing** | L |
| Zobni kamen – calculus | tick (EN/PL), per sextant elsewhere | EN, PL | **covered** (per sextant) | – |
| RTG: Resorpcija mezialno/distalno per tooth | fraction of root + H/V, e.g. "½ H, ¼ H, ⅔ V" | SK, PA | **partial**: radiograph free-text opinion; staging stores max `boneLossPct` + tooth only | **H** (in 2 protocols, needed for staging, structured) |
| RTG: prizadetost razcepišča (radiographic) | per tooth | SK, PA | **missing** (clinical furcation only) | L |
| RTG diagnoza per tooth | "PL / PG / PLC / PGC" (definitions in legend) | SK, PA | **missing** (old classification, see section 4) | M |
| Klinična diagnoza per tooth | G / PS / PP / PI (definitions in legend) | PA | **missing**; platform uses 2017 stage/grade/extent per patient | M (see section 4) |
| Diagnoza: stadij, stopnja, razširjenost | "Parodontitis (stadij III, stopnja C), generaliziran" | PA, SK (Diagnoza bolezni) | **covered** (staging panel) | – |
| **Prognoza per tooth** | "1 dober / 2 ugodna / 3 slaba / 4 brezupna" with written criteria | PA | **missing** | **H** (core to the perio plan and to fixed/removable planning) |
| Splošni/lokalni prognostični dejavniki | text list (starost, vodljivost, sistemske bolezni, ovire za higieno, družinska anamneza, kajenje, parafunkcije; PD, CAL, mobility, furcation, bone loss, malposition, caries, periapical) | PA | **partial**: most inputs exist as data; no prognosis output | M |
| **Tveganje za ponovitev in napredovanje (PRA)** – risk group + recall interval | risk group (nizko/srednje/visoko), uses missing-teeth count etc.; interval | PA | **missing** (FDI periodontal profile is related but not the same) | M |
| Odnos/vodljivost pacienta (compliance) | text | PA | **missing** | L |

### 2.7 Removable prosthodontics (edentulous assessment)

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| **Kennedy razred** (upper, lower, with modification) | text, e.g. "KIII/4", "KI"; plan legend "KI, KII, KIII, KIV" | SN (×5), SK/PA plan legend | **missing** | **H** (derivable from the missing-tooth map; modification count too) |
| Sluznica brezzobega dela – ridge mucosa | "podajna / nepodajna / normalna / vneta" | SN | **missing** | M |
| Oblika brezzobega dela – ridge form | "adhezijska / retencijska / vmesna / prisotnost podvisov, kje" | SN | **missing** | M |
| Resorpcijske spremembe – ridge resorption | "minimalne / zmerne / močne" | SN | **missing** | M |
| Maksilarni tuber / mandibularni tuberkel | "normalen / preveč izražen / premalo izražen / trden / pomičen" | SN | **missing** | L |
| Višina korpusa mandibule na najtanjšem delu (OPG) | mm | SN | **missing** (ceph has its own landmarks; no OPG measure) | M (feeds PDI) |
| **PDI delne / popolne brezzobosti** (ACP Prosthodontic Diagnostic Index) | "I. / II. / III. / IV. razred" | SN | **missing** | M |
| Vrsta proteze – denture type(s) | text: ZTP/STP/ZPP/SPP, DP z UKB, akrilatna DP, implantatno podprta TP, podložitev | SN, plan legends | **missing**: no record of existing/planned removable prostheses (no "proteza/denture" anywhere) | **H** (existing denture status is core for older patients and for OHIP-49 interpretation) |
| Starost obstoječih protetičnih izdelkov – age of existing prostheses | years | SN | **missing** | M |
| Čiščenje protez – denture hygiene | text | SN | **missing** (tooth-brushing only) | M |
| Vzrok izgube zob – cause of tooth loss | "karies, parodontalna bolezen, travma, kongenitalna anomalija, (obsevanje)" | SN | **covered/partial**: per-tooth cause (perio, caries, trauma, ortho, agenesis, unknown); no "radiation" option | L |
| Retencija proteze – retention | "dobra / zadovoljiva / slaba" | SN | **missing** | M |
| Okluzija pri probi postavitve | "enaka kot v artikulatorju / odstopa – ponovna registracija" | SN | missing (work-step) | L |
| Implantati pod protezo: type, position, attachment (e.g. Novaloc, GH) | free text | SN (implantat) | **partial**: ICDAS 90/91 marks implant position; no system/attachment | M |
| RPD design (naslonke, mali/veliki vezni elementi, sedla, zapone, vrtiščna linija, sile) | drawing + colour legend | SN | **missing** (drawing; not a variable) | L |

### 2.8 Fixed prosthodontics

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Existing fixed work by type (AP akrilatna, FP fasetirana, PP polna, DP delna, KK kovinsko-keramična prevleka, KS koreninsko sidro; most) | plan legend codes | SK, PA plan | **partial**: crown = ICDAS 60 or codes 5/6; pontic 92/93; `inadequateProsthetic` per tooth. No material or post | M |
| Funkcionalna analiza griza, analiza modelov, načrt protetične oskrbe | service items (counts) | FP list | work log only (see section 3) | L |

### 2.9 Endodontics

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| **Pain anamnesis set** | Status "asimptomatski / simptomatski"; Bolečina "ne / občasna / stalna"; Jakost 1–10 (EN) / 0–10 (PL); Kvaliteta "ostra / topa / nedoločena"; Omejenost "lokalizirana / difuzna / nedoločena"; Opis "spontana / izzvana / pulzirajoča / sevajoča"; Trajanje mesecev/tednov/dni; Izzvana z "vroče / hladno / ugriz / sladko/kislo / ščetkanje"; Ublažena z "hladno / položaj glave / dan/noč / aktivnost" | EN, PL | **missing** (only trismus pain on opening, xerostomia severity) | **H** (identical block in 2 interactive protocols) |
| Drugi znaki – other signs | "oteklina / fistula / majavost" | EN | **partial** (fistula flag, mobility) | – |
| Prva pomoč – emergency treatment | "ne / datum / VE / VA / trepanacija / Ca(OH)2 / začasna zapora / karbol odprt / incizija / ATB" | EN | **missing** | L |
| Status po PP | "neboleče / boljše / enako / slabše" | EN | **missing** | L |
| Prejšnje endodontsko zdravljenje | let / mesecev | EN | **missing** | M |
| Perkusija (per tooth, ×4 teeth) | radio 2 states (+/−) | EN | **missing** | **H** (with vitality, the core pulp/periapical test) |
| Apikalna palpacija | radio 2 states | EN | **missing** | M |
| Električni test / test na hladno (per tooth) | EPT value text; cold radio 2 states | EN (+ PL, OT) | **partial**: `nonVital` flag | **H** (see 2.5) |
| Zobna krona status | dropdown: "Zobna krona je intaktna / kariozno destruirana, na … ploskvi / trepanirana / Pod plombo je sekundarni karies" | EN | **partial** (ICDAS) | L |
| Plomba material | "amalgam / kompozit / GIC / Cavit" + ploskve | EN | **partial**: ICDAS codes 3/4/8 (no GIC vs composite split) | L |
| RTG per root: periapikalna špranja "bp / razširjena"; kostna sprememba "omej / difuzna", "razred / zgostitev", premer mm; medkoreninska sprememba | radios + mm | EN | **missing** | M |
| **PAI – Periapical Index** | 1–5 (largest); dropdown " PAI je 1 … 5" | EN | **missing** | **H** (standard, also used at follow-up) |
| Največja izguba alveolne kosti (%) | % | EN | **partial**: staging max bone loss % | – |
| Zalomljen inštrument / zlom korenine / predrtje | "ne / ? / da" per root | EN | **missing** | L |
| Koreninska resorpcija | "notranja / zunanja" | EN | **missing** | L |
| Nedorasla korenina | "ne / da" | EN | **missing** | L |
| RTG text dropdowns: korenine (1/2/3), potek, vidnost kanala, alveolarni greben resorbiran (1/3, 1/2, 2/3 × M/D/obojestransko, vertikalno), periapikalna radiolucenca (mm; by root D/M/MB/DB/P), radioopačna sprememba | dropdown option lists (see file) | EN | **missing** (radiograph annotations are free text) | M |
| Etiologija | "karies / plomba / neuspela endo / zlom / poškodba zoba / parodonto / protetika / razvojna napaka" | EN | **missing** | M |
| **Endo diagnoza** | "reverzibilni / ireverzibilni pulpitis / nekroza pulpe / akutni / kronični apikalni parodontitis (KAP) / apikalni parodontitis z abscesom / s fistulo / osteoskleroza / razvojna napaka zoba" | EN | **missing** | **H** (core diagnosis, per tooth) |
| Prognoza (endo) | "dobra / relativno dobra / slaba" | EN | **missing** | M |
| Zahtevnost endodontskega zdravljenja | "majhna / srednja / velika" | EN | **missing** | L |
| Therapy: dograditev (ne/kompozit/GIC), incizija, analgetik, antibiotik (+ datum, trajanje dni, diagnoza) | text/ticks | EN | **missing** | L |
| Per canal (×5): naziv, DD (working length), AI (apical instrument), referenčna točka, irigant ml per session | text | EN | **missing** | L (treatment record, not exam) |
| Lokalni anestetik + koncentracija; irigant + koncentracija | text | EN | **missing** | L |
| RTG po polnitvi: polnitev tesna/homogena, sega do / ne dosega / preko fiziološkega foramna; sledi poteku kanala | dropdown (6 + 2 options) | EN | **missing** | M (outcome) |
| Kontrolni pregled 6 m / 1 y / 2 y: simptomatika, perkusija, RTG, GS, PAI, kronska zapora; "uspešno" | ticks/text | EN | **missing** (session `examType` = kontrolni exists, but no endo outcome fields) | M |
| RTG images: začetni / po polnitvi / kontrolni + dates | image + date | EN | **partial**: radiographs tab (films with tooth range + annotation; no "stage" label) | M |

### 2.10 Restorative / caries management

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| Diagnoza: karies / erozije / abrazije (ticks) + text diagnoses (karies, erozija, abrazija, parodoncij) | ticks + text | PL, SK, PR | **partial**: notes free text; erosion/abrasion flags | M |
| **Ocena tveganja za karies – caries risk** | text (no scheme specified) | SK, PL, (OT) | **missing** | **H** (in both restorative protocols; could be structured as CAMBRA/Cariogram-like low/medium/high) |
| RTG: ortopan datum, bitewing datum, lokalni RTG datum | dates | PL | **partial**: radiograph images, no type/date per film | M |
| Kontrola čez "tri mesece / pol leta / 1 leto" – recall interval | radio | PL, PA (vzdrževalne faze), EN (6 m/1 y/2 y) | **missing** | M |
| Navodilo za nadaljevanje zdravljenja | text | PL | partial (notes) | L |

### 2.11 Paediatric / preventive (beyond 2.5)

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| VPI/GBI (Ainamo & Bay) longitudinal: sites with plaque, sites examined, % for 1st–6th exam | numbers per exam | OT | **covered** per session (one exam per session, `checkup` number); a cross-session trend view is missing | M |
| Pacientovo počutje / sodelovanje per session 1–5 | 1–5 scale per session | OT | **missing** | M |
| Zalitje fisur (∼), polnitev | chart symbols | OT | **covered** (ICDAS restoration codes 1/2) | – |
| Diagnostika sline | text | OT | **partial** (flow rates) | L |
| Photos: začetno / končno stanje | images with date | OT | **partial**: photos tab per session (before/after = two sessions) | L |

### 2.12 Orthodontic

Only the occlusion items in 2.4 appear (Angle per side, overjet, overbite, crossbite, rotations, midline). The platform's ceph and 3D tabs exceed what the protocols ask for. No further gaps.

### 2.13 Treatment plan / diagnosis summary

| Variable | Type / options | Protocols | Platform status | Prio |
|---|---|---|---|---|
| **Per-tooth treatment plan grid** | columns: Higienska faza, Ekstrakcija, Preventivni posegi, Plomba, Endodontija, Parodont. zdravljenje, Fiksna protetika, Snemna protetika, Opombe; legend codes: LGK, P (odstranitev previsov), ● ekstrakcija, POL, ZF, ODO, IMP, F (fluoridi, CHX), OTO, A/I/K/ZP/PP, EZ/PEZ/AP/DE, G/GP/MKG/RO/SB/VTR/I, AP/FP/PP/DP/KK/KS, ZTP/STP/ZPP/SPP, KI–KIV | SK, PA (OT and PL as dated session lists) | **partial**: only the oncology plan (extract + reason, after-RT actions, high-dose field). No general treatment plan | **H** (core output of every protocol) |
| Diagnoza (summary text) | text | SK, PL, OT, PR, PA | **partial**: notes "diagnostic notes" free text | M |
| Predvideni časovni potek / predvidene seje | session no. + planned services | OT, PR | **missing** | L |
| Prognoza 5 let; posledice nezdravljenja 6 m / 5 let; možni načini zdravljenja; izbrani načrt + utemeljitev | text | PR | **missing** | L (teaching narrative) |
| Ocena uspešnosti zdravljenja | text | PR | **missing** | L |
| Sistemska faza (antibiotic prophylaxis, consult) | text | PA | **missing** | M (safety; links to cardiovascular condition) |

---

## 3. Student workflow / administrative items (for a later "student profile" feature)

None of these are clinical study variables. A student who picks a protocol would need them. Common to almost all: **student name, study year/semester, date, tutor (vodja vaj) name/signature**.

| Protocol | Protocol-specific administrative / workflow fields |
|---|---|
| Fiksna – FP seznam storitev | Service catalogue of 42 items with a mandatory "*" flag; count per semester 9–12; total; date. A pure work log, no patient. |
| Fiksna – naslovnica | Study years, student, course leaders, tutors per year (5th, 6th). Cover page. |
| Otroške | Study year (202_/2_), letnik, student, head of chair, tutor per year (4th–6th); exam date; planned sessions table (session ↔ services); work log (date, service); tutor signature after plan; "Pregledal vodja vaj"; initial/final photos with dates; per-session cooperation/well-being (clinical-ish). |
| Parodonto | Session log (first exam, Seja 1, Seja 2, control) with listed procedures; Rp (prescriptions); per-session IPMP/ISK table (clinical, longitudinal). No grade field in this example. |
| Snemna – patient protocols (×5) | Student, semester, first-exam date; Vrsta protez; POTEK DELA work steps (impressions: "odtisi za študijske modele / anatomski odtis z alginatom / funkcijski odtis s polietrom / ventilni rob s termoplastom / funkcijski odtis z Ex-3N / kombinirani funkcijski odtis / alginatni odtis zg zob"; corrections "ventilni rob / velarni rob / RMH krila / odtisna površina"; mounting "grizna šablona / grizni robnik / kombinacija / obrazni lok"; tooth shade/shape; number of controls "1 / 2 / 3 ali več"); work log rows Datum / Delovni postopki / Podpis vodje vaj; RPD design drawing. |
| Snemna – pregled opravljenih del | Work types (TP klasična, TP PpTP/IGpTP, DP z UKB, akrilatna DP, indirektna podložitev, reparatura, menjava zob, ostalo) × semesters 8–12; SKUPAJ DEL; OCENA VAJ (grade); course leader and tutors. |
| Endo | Session log ×8 (date, service); per-canal treatment data; "Dodatek za terapevte"; letter to referring dentist (OBVESTILO ZOBOZDRAVNIKU); stamp + signature of assistant; patient's signed receipt of control RTG; dates of the last two visits. |
| Plombe | Planned treatment ×19 rows (date, tooth/treatment, service, signature); control visits ×12 (date, tooth, service, signature); stamp + signature; recall choice. |
| SKUPNI | Grade "zelo dobro / dobro / zadovoljivo" + student/assistant signature on status pages (first exam, control, diagnosis page, work log); work log (date, tooth/treatment, service, notes, student, assistant, grade ×19); Pripombe; Kontrole. |
| Predstavitev | Date, student, tutor, submission date, literature, reflection questions (6–7). |
| Navodila .txt | Workflow rule: one file per patient, named with the patient's initials. Platform equivalent: session per patient + code. |

Notes for the feature:
- A **work log** (date, tooth, service code, notes, student, supervisor, grade) is common to SK, PL, EN, OT, PA and SN. It fits as one generic component with a per-protocol service catalogue. FP and SN supply catalogues; SK/PA supply treatment codes via the plan legend.
- A **grade** appears in three forms: three levels (SK), free "OCENA VAJ" (SN log) and none (others).
- **Signatures** cannot be captured with a typed name in a legally meaningful way. A "confirmed by supervisor X on date" flag is the realistic equivalent.

---

## 4. Conflicts with how the platform codes things today

1. **Plaque index type.** Platform: VPI (Ainamo & Bay) yes/no on 4 surfaces, and the paediatric protocol uses exactly that. SK, PL and SN use the **Silness–Löe Plaque Index 0–3**, per surface in PL ("Indeks plaka (Plaque Index, Silness in Löe, 1964): 0, 1, 2, 3"), per tooth in SK and SN. SK and PA also use **IPMP**, the interdental plaque index (+/− at interdental sites only, % of sites). These three are not interconvertible. VPI could produce an IPMP-like % from the mesial/distal surfaces, but "interdental site" counting differs (one site per interproximal space vs per tooth surface).
2. **Bleeding index.** Platform: GBI (Ainamo & Bay) + BOP at 6 sites. SK and PA use **ISK** (sulcus bleeding index, +/− interdentally). The paediatric protocol uses GBI. ISK ≠ GBI ≠ BOP.
3. **Wear / erosion.** Platform: one per-tooth "obraba" 0–3 (brez/blaga/zmerna/huda) plus patient-level erosion and abrasion flags. PL uses **BEWE 0–3 per surface** for erosion and a separate abrasion row. OT uses **"Obraba A1234"** (4 grades, likely A1–A4 abrasion). The platform's wear grade cannot be mapped to either without losing the erosion/abrasion split.
4. **Angle class.** Platform: one value per patient (I, II/1, II/2, III, "kolaps griza"). SN and PA record **left and right separately** ("levo: AI/AII/1/AII/2/AIII; desno: …"); PA writes "RIII", determined from the first molars.
5. **Mobility.** Protocols use grades 1–3 (M1, M2, M3; PA "1./2./3. stopnja"); the endo radio has 4 states (presumably 0–3). This matches the platform's Miller 0–3, no conflict. Only the label: the protocols never write "Miller".
6. **Kennedy class.** Not coded in the platform at all. Protocols use "KI–KIV" with modification number ("KIII/4"). If added, derive it from the missing-tooth map and let the clinician override. Implants (90/91) and pontics (92/93) need a rule for whether they count as abutments or gaps.
7. **Periodontal diagnosis system.** The platform uses the **2017 AAP/EFP stage/grade/extent**, and PA's header diagnosis also uses it. But PA's per-tooth clinical diagnosis uses the older **G / PS / PP / PI** (gingivitis, parodontitis superficialis, profunda, interradicularis). The RTG diagnosis in SK and PA uses **PL / PG / PLC / PGC** (levis/gravis/complicata). These are legacy categories. Store them as separate per-tooth fields if needed; do not map them onto staging.
8. **Radiographic bone loss.** Protocols give a per-tooth M and D fraction of root length + type (H/V), e.g. "½ H", "⅔ V". The platform stores only the worst bone-loss % and its tooth (staging) plus free-text radiograph notes.
9. **Caries recording in SKUPNI.** SK does not use ICDAS. It ticks per surface: "Plomba, Plomba+, Karies, Začetna kar. lezija, Napredovana kar. lezija, Aktivnost, Erozija, Prevleka". Mapping to ICDAS: začetna ≈ 1–2 (maybe 3), napredovana ≈ 4–6, plomba ≈ restoration 3/4, prevleka ≈ 6/60. "Plomba+" (probably a filling with secondary caries or a defect) has no clean ICDAS equivalent; it is a restoration code plus a caries code ≥ 1 on the same surface. Activity and erosion are not in the platform. PL uses ICDAS like the platform, plus activity.
10. **Pain intensity scale.** EN uses 1–10, PL uses 0–10. If a shared pain block is added, use 0–10.
11. **Vitality.** The platform's "Avitalen zob" is a conclusion. The protocols record the **tests** (cold ±, EPT value; OT gives EPT 0–9). A tooth can be EPT-negative and cold-positive. Store test results and derive the flag, not the other way round.
12. **Cause of tooth loss.** SN's list adds **"obsevanje"** (radiation). The platform's causes are perio, caries, trauma, ortho, agenesis, unknown. A radiation-related extraction currently has to be "unknown" or follow the oncology plan.
13. **ICDAS restoration code 5 label.** OT: "Polna kovinska krona (SSC)"; PL legend: "prevleka iz nerjavečega jekla"; platform brush: "Kovinska prevleka". Same code, so this is only a wording difference. ICDAS missing-tooth codes 97/98/99 in OT match the platform.
14. **"FDI" naming clash.** In SN, "vprašalnik o zdravju po priporočilih FDI" is a **medical-history questionnaire**. The platform's "FDI" tab is the **FDI periodontal risk profile**. Keep the names distinct if the health questionnaire is ever added.

---

## 5. Top high-priority candidates (summary)

1. Glavna težava + sedanja bolezen (chief complaint, present illness): free text (SK, PA, SN, PR).
2. Alergije (allergies): yes/no + text (SK, OT); nothing in the platform today.
3. Vital signs: temperature, pulse, blood pressure (SK; BP in PA).
4. TMJ status ("brez posebnosti / pokanje / zatekanje / občutljivost/bolečina") + opening path ("simetrična / deviacija") (SK, PA, SN, OT).
5. Angle class split into left/right (SN, PA); conflicts with the current single value.
6. Cervical lymph nodes ("normalne / povečane") and a structured mucosa lesion list (SN checkbox vocabulary) (SK, PA, SN).
7. Caries activity (+/−) per surface beside ICDAS (PL, SK).
8. BEWE erosion 0–3 per surface, separate from abrasion/wear (PL, SK).
9. Vitality tests per tooth: cold ±, EPT value (PL, OT, EN, SK); derive "avitalen".
10. Percussion + PAI 1–5 + endo diagnosis list (pulpitis rev/irrev, necrosis, AP forms) per tooth (EN).
11. Pain anamnesis block (status, frequency, intensity 0–10, quality, localisation, character, duration, triggers, relief) (EN, PL).
12. Silness–Löe PI 0–3 and/or IPMP + ISK interdental indices with per-session % (SK, PA, PL, SN); conflicts with VPI/GBI.
13. Suppuration per site/tooth (PA, SK).
14. Per-tooth radiographic bone resorption M/D (fraction + H/V) (SK, PA), and a root-filled / periapical-lesion tooth status (SK, EN).
15. Per-tooth prognosis 1–4 "dober / ugodna / slaba / brezupna" (PA).
16. Kennedy class (upper/lower + modification) and existing/planned removable denture type (SN ×5, plan legends); Kennedy is derivable.
17. Caries risk assessment + diet (sugar) history (SK, PL, OT).
18. DMFT/dmft (KEP/kep), derived from ICDAS (OT).
19. General per-tooth treatment-plan grid (hygiene, extraction, preventive, filling, endo, perio, fixed, removable + legend codes) (SK, PA); today only the oncology plan exists.
