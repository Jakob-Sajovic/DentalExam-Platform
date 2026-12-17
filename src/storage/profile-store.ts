/* global localStorage, window */

/**
 * Where profiles live: this device's localStorage, in the standalone app and
 * in the Excel add-in alike. The key carries the platform's name, because the
 * stable app is served from the same origin. When the host gives no storage
 * the profiles work until the app is closed (`persistent` is false).
 *
 * A profile with a password works only where the app keeps the examinations
 * itself: Excel saves the workbook unlocked (Jakob, 2026-12-17), so the add-in
 * makes this store with `passwords: false` and cannot use or change such a
 * profile.
 */

import { DEFAULT_PROFILE_ID, PRESETS, Profile, normalizeProfile, profileFromFile } from "../model/profiles";
import { ProfileLock } from "../crypto/lockbox";
import { StudyKey, readPublicKey } from "../crypto/study-key";

const KEY = "dentalexam-platform.profiles";

interface Stored {
  active: string;
  own: Profile[];
}

/** The part of Storage used here; tests pass their own. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

function hostStorage(): KeyValueStore | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // blocked in the frame
  }
}

export class ProfileStore {
  private own: Profile[] = [];
  private activeId = DEFAULT_PROFILE_ID;
  private listeners: (() => void)[] = [];
  persistent = true;
  /** Profiles with a password can be used here */
  readonly passwords: boolean;

  constructor(private readonly storage: KeyValueStore | null = hostStorage(), o: { passwords?: boolean } = {}) {
    this.passwords = o.passwords ?? true;
    const active = this.read();
    if (active && this.find(active)) this.activeId = active;
    if (!this.storage) this.persistent = false;
    // Another window of the app changed the profiles (a password above all): take them over
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("storage", (e) => {
        if (e.key !== KEY) return;
        this.read();
        this.listeners.forEach((f) => f());
      });
    }
  }

  /** Reads the user's profiles; returns the stored active one, which each window keeps for itself afterwards. */
  private read(): string | null {
    try {
      const x = JSON.parse(this.storage?.getItem(KEY) || "{}") as Partial<Stored>;
      this.own = (Array.isArray(x.own) ? x.own : []).map(normalizeProfile).filter((p): p is Profile => !!p);
      return typeof x.active === "string" ? x.active : null;
    } catch {
      return null; // unreadable: the presets
    }
  }

  list(): Profile[] {
    return [...PRESETS, ...this.own];
  }

  find(id: string): Profile | undefined {
    return this.list().find((p) => p.id === id);
  }

  usable(p: Profile): boolean {
    return !p.lock || this.passwords;
  }

  active(): Profile {
    const p = this.find(this.activeId);
    return p && this.usable(p) ? p : PRESETS[0];
  }

  use(id: string): void {
    const p = this.find(id);
    if (!p || !this.usable(p)) return;
    this.activeId = id;
    this.write();
  }

  /** Add or replace one of the user's own profiles. The password and the study key are changed only by their own calls. */
  save(p: Profile): void {
    const clean = normalizeProfile(p);
    if (!clean || PRESETS.some((x) => x.id === clean.id)) return;
    const i = this.own.findIndex((x) => x.id === clean.id);
    const { lock, study } = i < 0 ? { lock: undefined, study: clean.study } : this.own[i];
    this.put({ ...clean, lock, study }, i);
  }

  /** Set, change or (undefined) remove the password. False when the device did not keep it. */
  setLock(id: string, lock: ProfileLock | undefined): boolean {
    return this.change(id, { lock });
  }

  setStudy(id: string, study: StudyKey | undefined): boolean {
    return this.change(id, { study });
  }

  /** Bring back a profile that only its locked examinations still know. */
  restore(id: string, name: string, lock: ProfileLock): void {
    if (this.find(id)) return;
    const p = normalizeProfile({ id, name, lock });
    if (p) this.put(p, -1);
  }

  private change(id: string, part: Partial<Profile>): boolean {
    const i = this.own.findIndex((x) => x.id === id);
    if (i < 0) return false;
    const before = this.own[i];
    this.own[i] = { ...before, ...part };
    if (this.write(false)) {
      this.listeners.forEach((f) => f());
      return true;
    }
    this.own[i] = before;
    return false;
  }

  private put(p: Profile, i: number): void {
    if (i < 0) this.own.push(p);
    else this.own[i] = p;
    this.write();
  }

  remove(id: string): void {
    this.own = this.own.filter((p) => p.id !== id);
    if (this.activeId === id) this.activeId = DEFAULT_PROFILE_ID;
    this.write();
  }

  /** Throws with a reason when the file is not a profile. */
  async importFile(content: string): Promise<Profile> {
    const p = profileFromFile(content, this.list());
    // The study key's id is what people compare, so it is computed here and not believed
    if (p.study) p.study = await readPublicKey(p.study);
    this.save(p);
    return p;
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private write(tell = true): boolean {
    try {
      this.storage?.setItem(KEY, JSON.stringify({ active: this.activeId, own: this.own } satisfies Stored));
      this.persistent = !!this.storage;
    } catch {
      this.persistent = false;
    }
    if (tell) this.listeners.forEach((f) => f());
    return this.persistent;
  }
}
