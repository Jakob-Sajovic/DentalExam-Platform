/* global HTMLElement, HTMLInputElement, HTMLSelectElement, HTMLFormElement */

import { AUTO_LOCK_CHOICES, AUTO_LOCK_DEFAULT, MIN_PASSWORD, hintProblem, passwordProblem } from "../crypto/lockbox";
import { fingerprint, readPublicKey } from "../crypto/study-key";
import { ProfileStore } from "../storage/profile-store";
import { escHtml } from "../tabs/app-layer";
import { SubScreen } from "../tabs/profile-layer";
import type { AppLock } from "./app-lock";
import { whileBusy } from "./block-screen";

const autoLockSelect = (value: number) =>
  `<select class="form-input" id="pw-autolock" aria-label="Samodejno zaklepanje">${AUTO_LOCK_CHOICES.map((m) => `<option value="${m}"${m === value ? " selected" : ""}>${m ? `po ${m} minutah brez uporabe` : "samo ob zaprtju aplikacije"}</option>`).join("")}</select>`;

const pwInput = (id: string, hint: string) =>
  `<input type="password" class="form-input" id="${id}" placeholder="${hint}" aria-label="${hint}" autocomplete="off" />`;

const dateText = (iso: string) => (iso ? new Date(iso).toLocaleDateString("sl-SI") : "");
const reason = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** A profile's password, automatic locking and study key, as a page of the profile screen. */
export function passwordScreen(lock: AppLock, profiles: ProfileStore, id: string): SubScreen {
  return (host, layer) => {
    const val = (sel: string) => (host.querySelector(sel) as HTMLInputElement | null)?.value || "";
    const profile = () => profiles.find(id)!;

    /** One form's work: reports what went wrong, and repaints with the result. */
    const run = async (busy: string, work: () => Promise<string>) => {
      layer.status(busy);
      await whileBusy(host, async () => {
        try {
          const text = await work();
          await render();
          layer.status(text, "ok");
        } catch (err) {
          host.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach((x) => { x.value = ""; });
          layer.status(reason(err), "error");
        }
      });
    };

    const render = async () => {
      const p = profile();
      const study = `
        <h3 class="anam-heading">Študijski ključ <span class="form-hint">(neobvezno)</span></h3>
        ${p.study
          ? `<p>»${escHtml(p.study.name)}«, oznaka <strong>${fingerprint(p.study.id)}</strong></p>
             <p class="form-hint">Koordinator te študije lahko odpre vse pakete, ki jih shranite s tem profilom. Oznaka se mora ujemati s koordinatorjevo.</p>
             <button type="button" class="btn btn-secondary" data-do="study-off">Odstrani študijski ključ</button>`
          : `<p class="form-hint">S ključem, ki ga dobite od koordinatorja študije, lahko koordinator odpre vaše pakete in jih pripravi za analizo. Brez njega jih odprete samo vi.</p>
             <label class="btn btn-secondary profile-import">📁 Dodaj študijski ključ<input type="file" id="pw-study" accept=".json,application/json" /></label>`}`;
      if (!p.lock) {
        const n = await lock.countOpen(id);
        host.innerHTML = `
          <h2 class="sub-title">Geslo profila »${escHtml(p.name)}«</h2>
          <ul class="profile-warnings">
            <li>Pregledi s slikami in skeni so v tej napravi <strong>šifrirani</strong> in vidni šele po vpisu gesla.</li>
            <li>Profil shranjuje samo <strong>zaklenjene pakete .dentx</strong>; izvoza v .xlsx nima.</li>
            <li>Poročilo PDF ni zaklenjeno.</li>
            <li>V dodatku za Excel tak profil ni na voljo.</li>
            <li>Geslo se nikjer ne shrani. Če ga pozabite, ga nadomesti samo obnovitvena koda, ki jo dobite v naslednjem koraku.</li>
            <li>Če brskalnik ponudi, da si geslo zapomni, na skupni napravi to zavrnite.</li>
          </ul>
          <form data-form="set" class="pw-form">
            ${pwInput("pw-new1", `Geslo (vsaj ${MIN_PASSWORD} znakov)`)}
            ${pwInput("pw-new2", "Ponovite geslo")}
            <input type="text" class="form-input" id="pw-hint" maxlength="120" autocomplete="off" placeholder="Namig (neobvezno)" aria-label="Namig" />
            <p class="form-hint">Namig vidi vsak, ki ima napravo ali paket.</p>
            <label class="form-label">Aplikacija naj se zaklene ${autoLockSelect(AUTO_LOCK_DEFAULT)}</label>
            ${n ? `<label class="profile-check"><input type="checkbox" id="pw-existing" checked /><span>Zakleni tudi že shranjene preglede, narejene s tem profilom (${n})</span></label>` : ""}
            <button type="submit" class="btn btn-primary">Nastavi geslo</button>
          </form>
          ${study}`;
        return;
      }
      host.innerHTML = `
        <h2 class="sub-title">Geslo profila »${escHtml(p.name)}«</h2>
        <p class="form-hint">Geslo je nastavljeno ${dateText(p.lock.setAt)}.${p.lock.hint ? ` Namig: ${escHtml(p.lock.hint)}` : ""}</p>
        <label class="form-label">Aplikacija naj se zaklene ${autoLockSelect(p.lock.autoLock)}</label>
        ${study}
        <h3 class="anam-heading">Spremembe</h3>
        <details class="anam-details"><summary>Spremeni geslo</summary><form data-form="change" class="pw-form">
          ${pwInput("ch-old", "Dosedanje geslo ali obnovitvena koda")}
          ${pwInput("ch-new1", `Novo geslo (vsaj ${MIN_PASSWORD} znakov)`)}
          ${pwInput("ch-new2", "Ponovite novo geslo")}
          <input type="text" class="form-input" id="ch-hint" maxlength="120" autocomplete="off" placeholder="Namig (neobvezno)" aria-label="Namig" />
          <p class="form-hint">Paketi, ki ste jih že shranili, se še naprej odpirajo z dosedanjim geslom. Obnovitvena koda ostane ista.</p>
          <button type="submit" class="btn btn-primary">Spremeni geslo</button></form></details>
        <details class="anam-details"><summary>Nova obnovitvena koda</summary><form data-form="code" class="pw-form">
          <p class="form-hint">Če ste kodo izgubili ali jo je videl kdo drug.</p>
          ${pwInput("rc-pw", "Geslo")}
          <button type="submit" class="btn btn-primary">Ustvari novo kodo</button></form></details>
        <details class="anam-details"><summary>Odstrani geslo</summary><form data-form="off" class="pw-form">
          <p class="form-hint">Vsi pregledi tega profila v napravi bodo spet odprti vsakomur, ki jo uporablja. Že shranjeni paketi ostanejo zaklenjeni.</p>
          ${pwInput("off-pw", "Geslo ali obnovitvena koda")}
          <button type="submit" class="btn btn-danger-outline">Odstrani geslo</button></form></details>`;
    };

    host.addEventListener("submit", (e) => {
      e.preventDefault();
      const form = (e.target as HTMLFormElement).dataset.form;
      if (form === "set") {
        const [pw, hint] = [val("#pw-new1"), val("#pw-hint").trim()];
        const problem = passwordProblem(pw, val("#pw-new2")) || hintProblem(hint, pw);
        if (problem) return layer.status(problem, "error");
        const autoLock = Number(val("#pw-autolock"));
        const lockExisting = !!(host.querySelector("#pw-existing") as HTMLInputElement | null)?.checked;
        void run("Nastavljam geslo ...", async () => {
          const n = await lock.setPassword(id, pw, { hint, autoLock, lockExisting });
          return `Geslo je nastavljeno.${n ? ` Zaklenjenih pregledov: ${n}.` : ""}`;
        });
      } else if (form === "change") {
        const [pw, hint] = [val("#ch-new1"), val("#ch-hint").trim()];
        const problem = !val("#ch-old") ? "Vpišite dosedanje geslo." : passwordProblem(pw, val("#ch-new2")) || hintProblem(hint, pw);
        if (problem) return layer.status(problem, "error");
        void run("Spreminjam geslo ...", async () => {
          await lock.changePassword(id, val("#ch-old"), pw, hint);
          return "Geslo je spremenjeno.";
        });
      } else if (form === "code") {
        if (!val("#rc-pw")) return layer.status("Vpišite geslo.", "error");
        void run("Pripravljam novo kodo ...", async () => {
          await lock.newCode(id, val("#rc-pw"));
          return "Nova obnovitvena koda velja.";
        });
      } else if (form === "off") {
        if (!val("#off-pw")) return layer.status("Vpišite geslo.", "error");
        void run("Odklepam preglede ...", async () => {
          const n = await lock.removePassword(id, val("#off-pw"));
          return `Geslo je odstranjeno.${n ? ` Odklenjenih pregledov: ${n}.` : ""}`;
        });
      }
    });

    host.addEventListener("change", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.id === "pw-autolock" && profile().lock) {
        const ok = lock.setAutoLock(id, Number((e.target as unknown as HTMLSelectElement).value));
        layer.status(ok ? "Samodejno zaklepanje je shranjeno." : "Spremembe ni bilo mogoče shraniti.", ok ? "ok" : "error");
      } else if (el.id === "pw-study") {
        const file = el.files?.[0];
        el.value = "";
        if (!file) return;
        void run("Berem ključ ...", async () => {
          const key = await readPublicKey(await file.text());
          if (!profiles.setStudy(id, key)) throw new Error("Ključa ni bilo mogoče shraniti.");
          return `Dodan je študijski ključ »${key.name}«. Preverite oznako pri koordinatorju.`;
        });
      }
    });

    host.addEventListener("click", (e) => {
      if (((e.target as HTMLElement).closest("button") as HTMLElement | null)?.dataset.do !== "study-off") return;
      void run("", async () => {
        profiles.setStudy(id, undefined);
        return "Študijski ključ je odstranjen. Že shranjene pakete koordinator še vedno lahko odpre.";
      });
    });

    void render();
  };
}
