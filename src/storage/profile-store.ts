/* global localStorage */

/**
 * Where profiles live: this device's localStorage, in the standalone app and
 * in the Excel add-in alike. The key carries the platform's name, because the
 * stable app is served from the same origin. When the host gives no storage
 * the profiles work until the app is closed (`persistent` is false).
 */

import { DEFAULT_PROFILE_ID, PRESETS, Profile, normalizeProfile, profileFromFile } from "../model/profiles";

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

  constructor(private readonly storage: KeyValueStore | null = hostStorage()) {
    try {
      const x = JSON.parse(this.storage?.getItem(KEY) || "{}") as Partial<Stored>;
      this.own = (Array.isArray(x.own) ? x.own : []).map(normalizeProfile).filter((p): p is Profile => !!p);
      if (typeof x.active === "string" && this.find(x.active)) this.activeId = x.active;
    } catch {
      /* unreadable: start with the presets */
    }
    if (!this.storage) this.persistent = false;
  }

  list(): Profile[] {
    return [...PRESETS, ...this.own];
  }

  find(id: string): Profile | undefined {
    return this.list().find((p) => p.id === id);
  }

  active(): Profile {
    return this.find(this.activeId) || PRESETS[0];
  }

  use(id: string): void {
    if (!this.find(id)) return;
    this.activeId = id;
    this.write();
  }

  /** Add or replace one of the user's own profiles. */
  save(p: Profile): void {
    const clean = normalizeProfile(p);
    if (!clean || PRESETS.some((x) => x.id === clean.id)) return;
    const i = this.own.findIndex((x) => x.id === clean.id);
    if (i < 0) this.own.push(clean);
    else this.own[i] = clean;
    this.write();
  }

  remove(id: string): void {
    this.own = this.own.filter((p) => p.id !== id);
    if (this.activeId === id) this.activeId = DEFAULT_PROFILE_ID;
    this.write();
  }

  /** Throws with a reason when the file is not a profile. */
  importFile(content: string): Profile {
    const p = profileFromFile(content, this.list());
    this.save(p);
    return p;
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private write(): void {
    try {
      this.storage?.setItem(KEY, JSON.stringify({ active: this.activeId, own: this.own } satisfies Stored));
      this.persistent = !!this.storage;
    } catch {
      this.persistent = false;
    }
    this.listeners.forEach((f) => f());
  }
}
