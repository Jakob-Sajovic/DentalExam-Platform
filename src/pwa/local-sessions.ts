import { ExaminationSession } from "../model/types";
import { examText } from "../model/exam";
import { LocalSessionApi, LocalSessionInfo } from "../storage/session-store";
import { ProfileLock, Sealed, fromUtf8, rewrap, seal, unseal, utf8 } from "../crypto/lockbox";
import { STORE_SESSIONS, idbPut, idbGet, idbGetAll, idbDelete } from "./idb";
import { Locker, ProfileKeys } from "./profile-keys";
import { PwaScanFiles, sessionFiles } from "./pwa-scan-files";
import { buildWorkbook, downloadWorkbook } from "./workbook";

/** What actually sits in IndexedDB: the session, open or locked, plus local bookkeeping. */
interface StoredSession {
  sessionId: string;
  session?: ExaminationSession;
  /** Instead of `session` under a profile with a password */
  locked?: LockedSession;
  /** When this row was last written — drives the sort order in the list. */
  modifiedAt: string;
  /** The session's own modifiedAt; rows from before passwords carry it only inside the session */
  sessionModifiedAt?: string;
  /** The session's own modifiedAt at export time, to detect edits since. */
  exportedSessionModifiedAt: string | null;
  exportedAt: string | null;
}

interface LockedSession {
  profileId: string;
  profileName: string;
  /** A copy of the profile's lock, so the examination can be opened even when the profile is lost */
  lock: ProfileLock;
  /** The line in the list (SessionHead), so the list does not decrypt whole examinations */
  head: Sealed;
  body: Sealed;
}

interface SessionHead {
  title: string;
  subtitle: string;
  files: string[];
}

/** Examinations locked with a profile that is not open now. */
export interface LockedGroup {
  profileId: string;
  profileName: string;
  count: number;
  lock: ProfileLock;
}

const USE_HEAD = "session-head:";
const USE_BODY = "session:";

function describe(s: ExaminationSession): { title: string; subtitle: string } {
  const p = s.patient;
  const name = p.firstName || p.lastName ? `${p.firstName} ${p.lastName}`.trim() : "";
  const title = p.code || name || "Neimenovan pregled";
  const parts = [examText(p)];
  if (p.date) parts.push(p.date);
  if (p.code && name) parts.push(name);
  if (s.joined) parts.push(`združen iz ${s.joined.sources.length}`);
  else if (s.profile) parts.push(s.profile.names.join(" + "));
  return { title, subtitle: parts.join(" · ") };
}

const editedAt = (r: StoredSession): string | undefined => r.sessionModifiedAt ?? r.session?.modifiedAt;
const allRows = async (): Promise<StoredSession[]> => (await idbGetAll<StoredSession>(STORE_SESSIONS)).filter((r) => r && (r.session || r.locked));

export class PwaLocalSessions implements LocalSessionApi {
  /** Writes one after another: locking takes time, and a slow earlier save must not land on a later one. */
  private last: Promise<unknown> = Promise.resolve();

  constructor(private readonly scanFiles: PwaScanFiles, private readonly keys: ProfileKeys) {}

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.last.then(work, work);
    this.last = run.catch(() => undefined);
    return run;
  }

  /** The open examinations, and the locked ones of the profile in use. */
  async list(): Promise<LocalSessionInfo[]> {
    const l = this.keys.available();
    const out: LocalSessionInfo[] = [];
    for (const r of await allRows()) {
      if (r.locked && r.locked.profileId !== l?.profileId) continue;
      const head = r.session ? describe(r.session) : await this.head(l!, r).catch(() => ({ title: "Poškodovan zapis", subtitle: "pregleda ni mogoče prebrati" }));
      out.push({
        sessionId: r.sessionId,
        title: head.title,
        subtitle: head.subtitle,
        modifiedAt: r.modifiedAt || editedAt(r) || "",
        exported: !!r.exportedAt,
        locked: !!r.locked,
      });
    }
    return out.sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : -1));
  }

  async open(sessionId: string): Promise<ExaminationSession | null> {
    const row = await idbGet<StoredSession>(STORE_SESSIONS, sessionId);
    if (!row?.locked) return row?.session || null;
    const l = this.keys.current();
    return l && l.profileId === row.locked.profileId ? this.body(l, row) : null;
  }

  remove(sessionId: string): Promise<void> {
    return this.inTurn(async () => {
      await idbDelete(STORE_SESSIONS, sessionId);
      await this.prune();
    });
  }

  /** Scan files are shared between sessions; drop only the ones now unused. */
  private async prune(): Promise<void> {
    try {
      const l = this.keys.available();
      const open = new Set<string>();
      const used = new Set<string>();
      for (const r of await allRows()) {
        if (r.session) sessionFiles(r.session).forEach((f) => open.add(f));
        else if (l && r.locked!.profileId === l.profileId) (await this.head(l, r)).files.forEach((f) => used.add(f));
      }
      await this.scanFiles.prune(open, l ? { profileId: l.profileId, used } : null);
    } catch {
      /* leftover files only cost space; never block what was asked for */
    }
  }

  /**
   * Save what is being worked on. Under a profile with a password it is saved
   * locked; an open examination that is only looked at stays open until it is
   * changed. One locked with another profile is never overwritten.
   */
  autosave(session: ExaminationSession): Promise<void> {
    return this.inTurn(async () => {
      const existing = await idbGet<StoredSession>(STORE_SESSIONS, session.sessionId);
      const l = this.keys.current();
      if (existing?.locked && existing.locked.profileId !== l?.profileId) {
        throw new Error(`Ta pregled je v tej napravi že shranjen in zaklenjen s profilom »${existing.locked.profileName}«.`);
      }
      const unchanged = !!existing && editedAt(existing) === session.modifiedAt;
      // The exported file is stale the moment the session changes after it, but
      // an autosave that carries no change must not clear the flag.
      const stillExported = !!existing?.exportedAt && existing.exportedSessionModifiedAt === session.modifiedAt;
      const base = {
        sessionId: session.sessionId,
        modifiedAt: new Date().toISOString(),
        sessionModifiedAt: session.modifiedAt,
        exportedSessionModifiedAt: stillExported ? existing.exportedSessionModifiedAt : null,
        exportedAt: stillExported ? existing.exportedAt : null,
      };
      if (!l || (existing?.session && unchanged)) {
        await idbPut<StoredSession>(STORE_SESSIONS, { ...base, session });
        return;
      }
      // Files that came with an open examination (edited here, or joined from one) are locked first
      const locked = await this.sealed(l, session);
      if (!existing?.locked) await this.lockFiles(l, session);
      await idbPut<StoredSession>(STORE_SESSIONS, { ...base, locked });
      if (existing?.session) await this.prune();
    });
  }

  private async lockFiles(l: Locker, session: ExaminationSession): Promise<void> {
    try {
      await this.scanFiles.lock(l, sessionFiles(session));
    } catch (err) {
      throw new Error(`Datotek pregleda ni bilo mogoče zakleniti (morda je zmanjkalo prostora): ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private async sealed(l: Locker, session: ExaminationSession): Promise<LockedSession> {
    // Both texts are made before the first await: the session goes on changing
    const body = utf8(JSON.stringify(session));
    const head = utf8(JSON.stringify({ ...describe(session), files: sessionFiles(session) } satisfies SessionHead));
    return {
      profileId: l.profileId,
      profileName: l.profileName,
      lock: l.lock,
      head: await seal(l.keys, head, USE_HEAD + session.sessionId),
      body: await seal(l.keys, body, USE_BODY + session.sessionId),
    };
  }

  private async head(l: Locker, r: StoredSession): Promise<SessionHead> {
    return JSON.parse(fromUtf8(await unseal(l.keys, r.locked!.head, USE_HEAD + r.sessionId))) as SessionHead;
  }

  private async body(l: Locker, r: StoredSession): Promise<ExaminationSession> {
    return JSON.parse(fromUtf8(await unseal(l.keys, r.locked!.body, USE_BODY + r.sessionId))) as ExaminationSession;
  }

  markExported(sessionId: string): Promise<void> {
    return this.inTurn(async () => {
      const row = await idbGet<StoredSession>(STORE_SESSIONS, sessionId);
      if (!row) return;
      await idbPut<StoredSession>(STORE_SESSIONS, {
        ...row,
        exportedAt: new Date().toISOString(),
        exportedSessionModifiedAt: editedAt(row) ?? null,
      });
    });
  }

  async exportAll(): Promise<string> {
    if (this.keys.current()) throw new Error("Profil z geslom ne izvaža v .xlsx.");
    const rows = await allRows();
    const sessions = rows.filter((r) => r.session).map((r) => r.session!);
    if (sessions.length === 0) throw new Error("Ni shranjenih pregledov za izvoz.");

    // Newest last, so appended rows read chronologically like the add-in's output
    sessions.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    downloadWorkbook(buildWorkbook(sessions), `DentalExam_vsi_pregledi_${new Date().toISOString().slice(0, 10)}.xlsx`);

    for (const s of sessions) await this.markExported(s.sessionId);
    const left = rows.length - sessions.length;
    return `Izvoženih ${sessions.length} pregledov v eno datoteko.${left ? ` Zaklenjenih pregledov (${left}) ni v njej.` : ""}`;
  }

  // ── Locked examinations ──────────────────────────────────────────

  /** Locked examinations that the profile in use does not open, by profile. */
  async lockedElsewhere(): Promise<LockedGroup[]> {
    const mine = this.keys.available()?.profileId;
    const groups = new Map<string, LockedGroup>();
    for (const { locked } of await allRows()) {
      if (!locked || locked.profileId === mine) continue;
      const g = groups.get(locked.profileId);
      if (!g) groups.set(locked.profileId, { profileId: locked.profileId, profileName: locked.profileName, count: 1, lock: locked.lock });
      else {
        g.count++;
        if (locked.lock.setAt > g.lock.setAt) Object.assign(g, { lock: locked.lock, profileName: locked.profileName });
      }
    }
    return Array.from(groups.values());
  }

  async countLocked(profileId: string): Promise<number> {
    return (await allRows()).filter((r) => r.locked?.profileId === profileId).length;
  }

  /** Open examinations made with this profile alone. */
  private async openOf(profileId: string): Promise<StoredSession[]> {
    return (await allRows()).filter((r) => {
      const ids = r.session?.profile?.ids;
      return !!ids && ids.length === 1 && ids[0] === profileId;
    });
  }

  async countOpen(profileId: string): Promise<number> {
    return (await this.openOf(profileId)).length;
  }

  /** A profile just got a password: lock the examinations already made with it. */
  lockOpen(l: Locker): Promise<number> {
    return this.inTurn(async () => {
      const rows = await this.openOf(l.profileId);
      for (const { session, ...rest } of rows) {
        await this.lockFiles(l, session!);
        await idbPut<StoredSession>(STORE_SESSIONS, { ...rest, sessionModifiedAt: session!.modifiedAt, locked: await this.sealed(l, session!) });
      }
      if (rows.length) await this.prune();
      return rows.length;
    });
  }

  /** The password is being removed: everything locked with it becomes open. */
  unlockAll(l: Locker): Promise<number> {
    return this.inTurn(async () => {
      const rows = (await allRows()).filter((r) => r.locked?.profileId === l.profileId);
      for (const r of rows) {
        const session = await this.body(l, r);
        const { locked: _locked, ...rest } = r;
        await this.scanFiles.unlock(l, sessionFiles(session));
        await idbPut<StoredSession>(STORE_SESSIONS, { ...rest, session });
      }
      await this.scanFiles.removeLocked(l.profileId);
      return rows.length;
    });
  }

  /** The password or code was changed: move everything of the profile to its new key. Can be repeated after an interruption. */
  rekey(l: Locker): Promise<void> {
    return this.inTurn(async () => {
      for (const r of await allRows()) {
        if (r.locked?.profileId !== l.profileId || (r.locked.body.keyId === l.keys.keyId && r.locked.head.keyId === l.keys.keyId)) continue;
        await idbPut<StoredSession>(STORE_SESSIONS, {
          ...r,
          locked: { ...r.locked, profileName: l.profileName, lock: l.lock, head: await rewrap(l.keys, r.locked.head), body: await rewrap(l.keys, r.locked.body) },
        });
      }
      await this.scanFiles.rekey(l);
    });
  }

  /** The profile is being deleted together with what only it can open. */
  removeLocked(profileId: string): Promise<void> {
    return this.inTurn(async () => {
      for (const r of await allRows()) if (r.locked?.profileId === profileId) await idbDelete(STORE_SESSIONS, r.sessionId);
      await this.scanFiles.removeLocked(profileId);
    });
  }
}
