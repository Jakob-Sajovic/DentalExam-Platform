# UKCL / MF first-visit forms vs DentalExam Platform

Survey date: 2026-12-04. Source: folder `Fw__prvi_pregled` (project root, outside git), seven **blank**
forms sent by Jakob. Only structure and wording were read; nothing here is patient data.

Related: `docs/PROTOCOL_GAPS.md` (teaching protocols), `docs/ORTHO_GAPS.md` (study folders),
`docs/PLAN_profiles_and_tabs.md` (build order; P5 waited for this orthodontic checklist).

**Decided (Jakob, 2026-12-04):** keep the platform's answer bands (visit bands, brushing count,
interdental yes / no / sometimes). The forms' bands are not added.

---

## 1. Forms

| Form | What it is | Use for the platform |
|---|---|---|
| OB 4725 Soglasje za vključitev v pedagoški proces | consent to treatment by students/trainees and to teaching use of X-rays, photos and records (de-identified) | one flag "soglasje za pedagoški proces" + date (P18 student profile) |
| OB UKCL 0411 Izjava pacienta ob sprejemu | admission statement: consent to the visit, who may be informed, students present, advance directive | students-present consent only; who may be informed is contact data, not stored |
| OB 4729 Vprašalnik o zdravju | general health questionnaire | P3 safety items, longer disease list (section 2) |
| OB 4900 Anamnestični vprašalnik za otroke – ortodontija | child orthodontic history | P3 family grid, habits, development (section 3) |
| OB 4912 Anamnestični vprašalnik za odrasle – ortodontija | adult orthodontic history | P3 (section 3) |
| OB 4924 Prvi specialistični ortodontski pregled | first specialist orthodontic exam | P4 / P5 / P10 (section 4) |
| Ortodontija_MF_checklist.pdf (MF "Anamneza" + "Klinični pregled") | student first-exam form | P3 / P4 / P5 / P10 (sections 3–4) |

Not stored from any form: phone numbers, the patient's or doctor's name and contact, signatures.

## 2. Health questionnaire (OB 4729) → Anamneza (P3)

**Built 2026-12-08** (allergies, safety questions, handedness, due date, longer disease list; the treating
doctor's name and phone are contact data and are not stored). The list below is what was missing before.

Missing before P3:
- **allergies** + to what (already in P3);
- **complications with general / local anaesthesia**;
- **bleeding disorders**;
- **infectious disease** (hepatitis, TBC, HIV …); blood transfusion; possible HIV exposure / antibodies;
- **hospital treatment in the last 2 years**; treated by a doctor in the last 2 years (+ for what);
- **head / neck radiotherapy** (Onkologija covers the oncology patient; a plain yes/no belongs on Anamneza);
- **handedness** (right / left);
- pregnancy: expected due date;
- **disease checklist** (29 items; the platform has 7). Endocarditis-risk group first, because it decides
  antibiotic prophylaxis: heart valve defect, artificial valve, pulmonary shunt, previous endocarditis,
  congenital heart defect, pacemaker. Then: allergic problems, chronic cough, bronchiectasis, psychiatric
  treatment, viral hepatitis, TBC, thyroid disease, epilepsy, asthma, arthritis, diabetes (exists),
  enlarged lymph nodes, leukaemia, anaemia, sinusitis, gastrointestinal ulcer, jaundice, glaucoma,
  malignancy, high blood pressure (exists), oral candidiasis, sexually transmitted disease; + free text.

## 3. Orthodontic history (OB 4900, OB 4912, MF Anamneza) → Stomatološka anamneza (P3)

**Built 2026-12-08** (`src/model/dental-history.ts`). Asthma, allergies, chronic disease and medication of the
children's form are asked on Anamneza, not repeated; a fifth family row (periodontal disease) was added from the
periodontology protocol (checklist AN-11).

- **Reason for the visit** = chief complaint (P3).
- **Family history grid**: mother, father, sisters (n), brothers (n) × congenital anomalies (clefts,
  syndromes); malpositioned teeth; unerupted / supernumerary / missing teeth; orthodontic treatment.
  Number of children in the family.
- **Childhood habits with "until age"** (months / years): breastfeeding, bottle feeding, pacifier,
  thumb sucking, other habits.
- **Development**: age at eruption of the first primary tooth and of the first permanent incisor;
  colds in the preschool period and in the last year.
- **Medical events with age**: trauma to teeth / jaws / head (when, where); adenoidectomy;
  tonsillectomy; asthma; allergies; chronic disease; medication.
- **Childhood diseases** (MF): measles, rubella, mumps, chickenpox, other, does not know.
- **Social** (MF): school success, hobbies.
- **Previous treatment table** (MF): yes / no + which, for anaesthesia, extractions, oral surgery,
  periodontal, endodontic, fixed / removable prosthetics. Previous orthodontic treatment: yes / no,
  appliance removable / fixed, duration.
- Bands: the forms' visit / brushing / interdental bands are **not** used (decided above).

## 4. Orthodontic exam (OB 4924, MF Klinični pregled)

### 4.1 Extraoral and functions → Ekstraoralni pregled (P4)
**Built 2026-12-08** (`src/model/extraoral.ts`). Mouth opening is the existing MIO field; "limited mandibular mobility"
is not a separate tick.
- **Face shape**: harmonious, short, triangular, wide, long, oval, narrow, angular.
- **Facial symmetry** yes / no + description; **profile** straight / convex / concave.
- **Orofacial functions** (not in the plan yet): lip closure at rest; breathing nose / mouth / mixed
  (+ open-mouth posture); swallowing normal / abnormal; chewing difficulty; **speech** disorder by sound
  group (s z c, t d, f v, č š, l r, m n); **habits**: lower-lip sucking, finger sucking, abnormal tongue
  position, other.
- TMJ: pain, clicking, crepitus; mouth opening mm; limited mandibular mobility (in P4 already).
- **Forced bite** (functional shift) to the left / right.

### 4.2 Soft tissues → Ustna sluznica (P10)
- Normal / changed for: lips, buccal mucosa, hard palate, soft palate, pharynx / isthmus, tongue, floor
  of mouth.
- Frenulum attachment (adequate / inadequate); **palatine tonsils** (adequate / enlarged / inflamed /
  absent); incisive papilla; tongue size; lingual frenulum (adequate / short).
- Gingiva: biotype thin / thick; surface firm / soft inflamed; deposits yes / no; recessions at teeth.
- OB 4924 free-text rows: oral hygiene, periodontal state, need for restorative treatment.

### 4.3 Occlusion and space → Okluzija (P5)
**Built 2026-12-08** (`src/model/occlusion.ts`): everything below except the MF extras (open bite IKS / TKS yes / no and the buccal
occlusion descriptors), which the per-tooth grids already record; Huddart–Bodenham and dental age were added from `ORTHO_GAPS.md`.
The meanings of S / K / BN / ON and of "EF" are still open (checklist OC-05, OC-11).

Already in P5: Angle class per side, overjet, overbite, midline, crossbite per tooth.

New:
- **Primary dentition terminal plane** per side: flush (postmolarna ravnina), mesial step, distal step.
- **Sagittal step** mm with increased / edge-to-edge / reverse (mm); **overbite** mm increased / decreased.
- **Midline**: upper shift L / R mm, lower shift L / R mm, discrepancy mm.
- **Course of tooth exchange** adequate / inadequate.
- **Space**: crowding upper / lower by segment (IKS incisor-canine, TKS lateral) mild / moderate / severe;
  spacing upper / lower by IKS / TKS; **collapsed support zone** per quadrant; MF: space surplus / crowding.
- **Arch form**: upper semicircular / pointed / wide / omega; lower elliptical / pointed / wide / omega.
- **Per-tooth grids** (OB 4924):
  - crossbite IKS: 3 2 1 | 1 2 3, both jaws;
  - sagittal 7–3 per side: D / S / M (distal / neutral / mesial);
  - transverse 7–4 per side: S / K / BN / ON (abbreviations not explained on the form; to confirm —
    probably normal, crossbite, buccal non-occlusion, oral non-occlusion);
  - vertical open bite mm per tooth 7–7, both jaws.
- MF: open bite IKS / TKS yes / no; buccal occlusion: singular antagonism in the transverse plane,
  crossbite, non-occlusion.
- **Panoramic X-ray**: other anomalies (free text).
- **Summary diagnosis** (free text).
- **Further management (triage)**: mild anomaly (EF = …) / observation group / waiting list / priority
  treatment. Meaning of "EF" to confirm with the orthodontists.

Not on either form: Huddart–Bodenham, dental age, IOTN. HB stays a study item (`ORTHO_GAPS.md` 3).

## 5. Suggested preset

"Ortodontija – prvi pregled": Preiskovanec, Anamneza, Stomatološka anamneza, Ekstraoralni pregled,
Ustna sluznica, Okluzija, RTG, Fotografije, Opombe, in the forms' order.
