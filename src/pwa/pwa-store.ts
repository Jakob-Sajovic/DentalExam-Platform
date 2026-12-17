import { ExaminationSession } from "../model/types";
import { SessionStore, ActionLabel } from "../storage/session-store";
import { ProfileStore } from "../storage/profile-store";
import { PwaLocalSessions } from "./local-sessions";
import { ProfileKeys } from "./profile-keys";
import { PwaScanFiles } from "./pwa-scan-files";
import { buildWorkbook, readWorkbook, readWorkbookAll, workbookFileName, downloadWorkbook } from "./workbook";
import { BUNDLE_EXTENSION, buildBundle, readBundle } from "./bundle";

declare const __PWA_BUILD_ID__: string;

/** Storage for the standalone PWA: IndexedDB for working state, .xlsx for handover. */
export class PwaStore implements SessionStore {
  readonly saveAction: ActionLabel = { label: "Shrani in izvozi (.xlsx)", icon: "💾" };
  readonly saveHelp =
    "Pregled se samodejno shranjuje v napravo med vnašanjem. S tem gumbom prenesete " +
    "datoteko .xlsx v enakem formatu kot Excel dodatek — primerno za oddajo in za DentalCompiler.";
  readonly hostLoadAction: ActionLabel | null = null;

  readonly keys: ProfileKeys;
  readonly scanFiles: PwaScanFiles;
  readonly local: PwaLocalSessions;
  readonly bundle = { save: (s: ExaminationSession, password: string | null) => this.saveBundle(s, password) };

  constructor(private readonly profiles: ProfileStore) {
    this.keys = new ProfileKeys(profiles);
    this.scanFiles = new PwaScanFiles(this.keys);
    this.local = new PwaLocalSessions(this.scanFiles, this.keys);
  }

  /** The profile whose password locks every file it saves; null = files are saved as chosen. */
  lockedBy(): string | null {
    const p = this.profiles.active();
    return p.lock ? p.name : null;
  }

  async save(session: ExaminationSession): Promise<string> {
    if (this.lockedBy()) throw new Error("Profil z geslom shranjuje samo pakete (.dentx).");
    await this.local.autosave(session);
    downloadWorkbook(buildWorkbook([session]), workbookFileName(session));
    await this.local.markExported(session.sessionId);
    return "Pregled shranjen v napravo in izvožen v .xlsx.";
  }

  /**
   * Save the examination with its scan files as one .dentx bundle, optionally
   * encrypted with a password. A profile with a password always locks it.
   */
  async saveBundle(session: ExaminationSession, password: string | null): Promise<string> {
    await this.local.autosave(session);
    const locker = this.keys.current();
    const { bytes, missing, fileCount } = await buildBundle(session, this.scanFiles, __PWA_BUILD_ID__, locker || password);
    const name = workbookFileName(session, !!locker).replace(/\.xlsx$/, BUNDLE_EXTENSION);
    downloadWorkbook(bytes, name, "application/octet-stream");
    await this.local.markExported(session.sessionId);
    const size = `${(bytes.length / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
    const parts = [`Paket ${name} (${size}) s ${fileCount} datotekami skenov${locker ? `, zaklenjen z geslom profila »${locker.profileName}«${locker.study ? ` in s študijskim ključem »${locker.study.name}«` : ""}` : password ? ", zaščiten z geslom" : ""}.`];
    if (missing.length) {
      parts.push(`Niso vključene, ker jih ni v tej napravi: ${missing.map((f) => f.name).join(", ")}.`);
    }
    return parts.join(" ");
  }

  private readonly unlock = (secret: string | null) => ({ secret, keys: this.keys.available()?.keys });

  /** Open a .dentx bundle: the examination, and its scan files into this device's storage. */
  async loadBundle(file: File, password: string | null): Promise<{ session: ExaminationSession; restored: number }> {
    const result = await readBundle(file, this.scanFiles, this.unlock(password));
    await this.local.autosave(result.session);
    return result;
  }

  /** The examinations in a file, for joining: nothing is added to the list, only scan files are stored. */
  async readForJoin(file: File, password: string | null): Promise<ExaminationSession[]> {
    if (file.name.toLowerCase().endsWith(BUNDLE_EXTENSION)) return [(await readBundle(file, this.scanFiles, this.unlock(password))).session];
    return readWorkbookAll(file);
  }

  async loadFromHost(): Promise<ExaminationSession | null> {
    return null; // No host document in the standalone app.
  }

  async loadFromFile(file: File): Promise<ExaminationSession | null> {
    const session = await readWorkbook(file);
    if (session) await this.local.autosave(session);
    return session;
  }
}
