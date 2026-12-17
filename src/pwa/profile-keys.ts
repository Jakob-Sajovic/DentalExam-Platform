import { OpenKeys, ProfileLock, hasKey } from "../crypto/lockbox";
import { StudyKey } from "../crypto/study-key";
import { ProfileStore } from "../storage/profile-store";

/** The unlocked password profile that examinations and files are locked with. */
export interface Locker {
  profileId: string;
  profileName: string;
  lock: ProfileLock;
  study?: StudyKey;
  keys: OpenKeys;
}

/** Something was to be read or written while the profile's password has not been entered. */
export class ProfileLockedError extends Error {
  constructor() {
    super("Profil je zaklenjen.");
  }
}

/**
 * The active profile's key. It exists only in this object's memory, from the
 * moment the password is entered until the app is locked, reloaded or closed.
 */
export class ProfileKeys {
  private open: { profileId: string; keys: OpenKeys } | null = null;

  constructor(private readonly profiles: ProfileStore) {}

  set(profileId: string, keys: OpenKeys): void {
    this.open = { profileId, keys };
  }

  forget(): void {
    this.open = null;
  }

  /** The active profile has a password that has not been entered (or that was changed in another window). */
  locked(): boolean {
    const p = this.profiles.active();
    return !!p.lock && !(this.open?.profileId === p.id && this.open.keys.keyId === p.lock.keyId);
  }

  /** What new data are locked with; null for a profile without a password. Throws while the profile is locked. */
  current(): Locker | null {
    const p = this.profiles.active();
    if (!p.lock) return null;
    if (this.locked()) throw new ProfileLockedError();
    return { profileId: p.id, profileName: p.name, lock: p.lock, study: p.study, keys: this.open!.keys };
  }

  /** The same without the exception: null also while locked. */
  available(): Locker | null {
    return this.locked() ? null : this.current();
  }

  /** The active profile's keys when they can open something locked with `keyId`. */
  forKey(keyId: string): OpenKeys | null {
    const l = this.available();
    return l && hasKey(l.keys, keyId) ? l.keys : null;
  }
}
