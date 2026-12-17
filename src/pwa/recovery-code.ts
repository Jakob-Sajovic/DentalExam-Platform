/* global document, window, navigator, File, HTMLElement */

import { downloadFile, escHtml } from "../tabs/app-layer";
import { isIOS } from "../report/report-layer";
import { openBlockScreen } from "./block-screen";

const QUESTION = "Ste kodo shranili? Brez nje in brez gesla datotek ni mogoče odpreti.";

/**
 * The recovery code, shown once. The window blocks the app and closes in two
 * steps (Jakob, 2026-12-03: "you have to click and then confirm to close").
 */
export function showRecoveryCode(code: string, profileName: string, note = ""): Promise<void> {
  return new Promise((resolve) => {
    const day = new Date().toLocaleDateString("sl-SI");
    const screen = openBlockScreen("recovery-code", "Obnovitvena koda", `
      <h2>Obnovitvena koda</h2>
      <p>Profil <strong>${escHtml(profileName)}</strong>, ${day}</p>
      <p class="recovery-code">${code}</p>
      <p>Če geslo pozabite, ga lahko nadomesti <strong>samo ta koda</strong>. Natisnite jo ali prepišite in shranite ločeno od te naprave. Pozneje je ni mogoče več prikazati.</p>
      ${note ? `<p>${escHtml(note)}</p>` : ""}
      <div class="block-actions" data-step="1">
        <button type="button" class="btn btn-secondary" data-act="print">${isIOS() ? "Shrani ali natisni" : "Natisni"}</button>
        <button type="button" class="btn btn-secondary" data-act="copy">Kopiraj</button>
        <button type="button" class="btn btn-primary" data-act="close">Zapri</button>
      </div>
      <div class="block-actions" data-step="2" hidden>
        <p class="block-question"><strong>${QUESTION}</strong></p>
        <button type="button" class="btn btn-primary" data-act="saved">Da, shranil(a) sem</button>
        <button type="button" class="btn btn-secondary" data-act="back">Nazaj</button>
      </div>
      <p class="form-hint" role="status"></p>`);
    const step = (n: number) => screen.el.querySelectorAll<HTMLElement>("[data-step]").forEach((x) => { x.hidden = x.dataset.step !== String(n); });
    const say = (t: string) => { (screen.el.querySelector("[role=status]") as HTMLElement).textContent = t; };

    screen.el.addEventListener("click", (e) => {
      const act = ((e.target as HTMLElement).closest("button") as HTMLElement | null)?.dataset.act;
      if (act === "print") void print();
      else if (act === "copy") void copy().then((ok) => say(ok ? "Koda je kopirana. Prilepite jo na varno mesto, ne v to napravo." : "Kopiranje ni uspelo; kodo prepišite."));
      else if (act === "close") step(2);
      else if (act === "back") step(1);
      else if (act === "saved") {
        screen.close();
        resolve();
      }
    });

    async function copy(): Promise<boolean> {
      try {
        await navigator.clipboard.writeText(code);
        return true;
      } catch {
        return false;
      }
    }

    /** An installed iOS app cannot print a page: there the code goes out as a text file, which the share sheet prints. */
    async function print(): Promise<void> {
      if (!isIOS()) {
        document.body.classList.add("printing-code");
        window.print();
        document.body.classList.remove("printing-code");
        return;
      }
      const text = `Obnovitvena koda profila ${profileName} (${day})\r\n\r\n${code}\r\n\r\nNadomesti pozabljeno geslo. Shranite jo ločeno od naprave.\r\n`;
      const file = new File([text], "Obnovitvena_koda.txt", { type: "text/plain" });
      if (!navigator.canShare?.({ files: [file] })) return downloadFile(file);
      await navigator.share({ files: [file] }).catch(() => undefined); // closing the share sheet is not an error
    }
  });
}
