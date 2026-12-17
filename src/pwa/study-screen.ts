/* global HTMLElement, HTMLInputElement, HTMLFormElement, File */

import { MIN_PASSWORD } from "../crypto/lockbox";
import { OpenStudyKey, createStudyKey, fingerprint, openPrivateKey } from "../crypto/study-key";
import { ExaminationSession } from "../model/types";
import { downloadFile, escHtml } from "../tabs/app-layer";
import { SubScreen } from "../tabs/profile-layer";
import { whileBusy } from "./block-screen";
import { BUNDLE_EXTENSION, BundlePasswordError, readBundle } from "./bundle";
import { buildWorkbook, downloadWorkbook } from "./workbook";

const safe = (t: string) => t.replace(/[^\w\-čšžČŠŽ]+/g, "_");
const reason = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Open a study's bundles and collect their examinations, one per sessionId
 * (the latest version of an examination that was saved more than once).
 */
export async function collectStudy(files: File[], study: OpenStudyKey, progress: (done: number) => void = () => undefined): Promise<{ sessions: ExaminationSession[]; skipped: string[]; repeated: number }> {
  const byId = new Map<string, ExaminationSession>();
  const skipped: string[] = [];
  let repeated = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    try {
      const { session } = await readBundle(f, null, { study });
      const before = byId.get(session.sessionId);
      if (before) repeated++;
      if (!before || before.modifiedAt < session.modifiedAt) byId.set(session.sessionId, session);
    } catch (err) {
      skipped.push(`${f.name}: ${err instanceof BundlePasswordError ? "ni zaklenjen s tem študijskim ključem" : reason(err)}`);
    }
    progress(i + 1);
  }
  const sessions = Array.from(byId.values()).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  return { sessions, skipped, repeated };
}

/** For a study's coordinator: make the study key, and turn locked bundles into one workbook for the compiler. */
export function studyScreen(): SubScreen {
  return (host, layer) => {
    const el = <T extends HTMLElement>(sel: string) => host.querySelector(sel) as T;
    let made: { name: string; publicFile: string; privateFile: string } | null = null;

    host.innerHTML = `
      <h2 class="sub-title">Za koordinatorja študije</h2>
      <h3 class="anam-heading">Pripravi podatke za analizo</h3>
      <p class="form-hint">Odpre pakete .dentx, zaklenjene s študijskim ključem, in jih zapiše v eno datoteko .xlsx za DentalCompiler. Skenov in izvirnih slik v njej ni. <strong>Datoteka .xlsx ni zaklenjena.</strong></p>
      <form data-form="collect" class="pw-form">
        <label class="form-label">Zasebni del ključa<input type="file" class="form-input" id="st-key" accept=".json,application/json" /></label>
        <input type="password" class="form-input" id="st-pw" placeholder="Geslo ključa" aria-label="Geslo ključa" autocomplete="off" />
        <label class="form-label">Paketi izvajalcev<input type="file" class="form-input" id="st-files" accept="${BUNDLE_EXTENSION}" multiple /></label>
        <button type="submit" class="btn btn-primary">Odpri in izvozi v .xlsx</button>
      </form>
      <div id="st-result"></div>
      <h3 class="anam-heading">Nov študijski ključ</h3>
      <p class="form-hint">Ključ ima dva dela. Javnega dobijo izvajalci in ga dodajo v svoj profil z geslom; z njim je mogoče samo zakleniti. Zasebni ostane pri vas in odpre pakete vseh izvajalcev.</p>
      <form data-form="make" class="pw-form">
        <input type="text" class="form-input" id="st-name" maxlength="60" placeholder="Ime študije" aria-label="Ime študije" autocomplete="off" />
        <input type="password" class="form-input" id="st-new1" placeholder="Geslo zasebnega dela (vsaj ${MIN_PASSWORD} znakov)" aria-label="Geslo zasebnega dela" autocomplete="new-password" />
        <input type="password" class="form-input" id="st-new2" placeholder="Ponovite geslo" aria-label="Ponovite geslo" autocomplete="new-password" />
        <button type="submit" class="btn btn-primary">Ustvari ključ</button>
      </form>
      <div id="st-made"></div>`;

    const collect = async () => {
      const keyFile = el<HTMLInputElement>("#st-key").files?.[0];
      const files = Array.from(el<HTMLInputElement>("#st-files").files || []);
      if (!keyFile || !files.length) return layer.status("Izberite zasebni del ključa in vsaj en paket.", "error");
      await whileBusy(host, async () => {
        try {
          layer.status("Odpiram ključ ...");
          const study = await openPrivateKey(await keyFile.text(), el<HTMLInputElement>("#st-pw").value);
          const { sessions, skipped, repeated } = await collectStudy(files, study, (n) => layer.status(`Odpiram pakete: ${n} od ${files.length} ...`));
          if (sessions.length) downloadWorkbook(buildWorkbook(sessions), `Studija_${safe(study.name)}_${new Date().toISOString().slice(0, 10)}.xlsx`);
          layer.status(sessions.length ? `V datoteki .xlsx je pregledov: ${sessions.length}.` : "Nobenega paketa ni bilo mogoče odpreti.", sessions.length ? "ok" : "error");
          el("#st-result").innerHTML =
            (repeated ? `<p class="form-hint">Večkrat shranjenih pregledov: ${repeated}. Upoštevana je zadnja različica.</p>` : "") +
            (skipped.length ? `<div class="join-warn"><strong>Izpuščeno (${skipped.length})</strong><ul class="profile-warnings">${skipped.map((t) => `<li>${escHtml(t)}</li>`).join("")}</ul></div>` : "");
        } catch (err) {
          layer.status(reason(err), "error");
        } finally {
          el<HTMLInputElement>("#st-pw").value = "";
        }
      });
    };

    const make = async () => {
      const name = el<HTMLInputElement>("#st-name").value.trim();
      const pw = el<HTMLInputElement>("#st-new1").value;
      if (!name) return layer.status("Vpišite ime študije.", "error");
      if (pw.length < MIN_PASSWORD) return layer.status(`Geslo mora imeti vsaj ${MIN_PASSWORD} znakov.`, "error");
      if (pw !== el<HTMLInputElement>("#st-new2").value) return layer.status("Gesli se ne ujemata.", "error");
      await whileBusy(host, async () => {
        layer.status("Ustvarjam ključ ...");
        try {
          const { key, publicFile, privateFile } = await createStudyKey(name, pw);
          made = { name, publicFile, privateFile };
          el<HTMLFormElement>('[data-form="make"]').reset();
          el("#st-made").innerHTML = `
            <p>Ključ »${escHtml(name)}«, oznaka <strong>${fingerprint(key.id)}</strong></p>
            <div class="profile-save"><button type="button" class="btn btn-primary" data-do="private">Shrani zasebni del</button>
            <button type="button" class="btn btn-primary" data-do="public">Shrani javni del</button></div>
            <p class="form-hint">Shranite oba dela, preden zaprete to stran. Pozabljenega gesla zasebnega dela ni mogoče obnoviti.</p>`;
          layer.status("Ključ je ustvarjen. Shranite oba dela.", "ok");
        } catch (err) {
          layer.status(reason(err), "error");
        }
      });
    };

    host.addEventListener("submit", (e) => {
      e.preventDefault();
      void ((e.target as HTMLElement).dataset.form === "make" ? make() : collect());
    });
    host.addEventListener("click", (e) => {
      const what = ((e.target as HTMLElement).closest("button") as HTMLElement | null)?.dataset.do;
      if (!made || (what !== "private" && what !== "public")) return;
      const part = what === "private" ? "ZASEBNI" : "javni";
      downloadFile(new File([what === "private" ? made.privateFile : made.publicFile], `Studijski_kljuc_${safe(made.name)}_${part}.json`, { type: "application/json" }));
    });
  };
}
