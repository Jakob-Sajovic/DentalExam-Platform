import { hasKey } from "../crypto/lockbox";
import { ProfileStore } from "../storage/profile-store";
import { BundleLock } from "./bundle";
import { ProfileKeys } from "./profile-keys";

/** The profile in use has the key of this bundle, so no password has to be typed. */
export const openWithoutAsking = (lock: BundleLock, keys: ProfileKeys): boolean =>
  !!lock && lock.version === 2 && hasKey(keys.available()?.keys || null, lock.header.slots.keyId);

/** Which password opens a bundle: the profile, since when, and the hint. */
export function bundleLockText(lock: BundleLock, profiles: ProfileStore): string {
  if (!lock || lock.version === 1) return "";
  const { profile, slots } = lock.header;
  const now = profiles.find(profile.id)?.lock;
  const earlier = !!now && now.keyId !== slots.keyId;
  const day = slots.setAt ? new Date(slots.setAt).toLocaleDateString("sl-SI") : "";
  return `Zaklenjen je ${earlier ? "s prejšnjim geslom" : "z geslom"} profila »${profile.name}«${day ? `, nastavljenim ${day}` : ""}.${slots.hint ? ` Namig: ${slots.hint}` : ""}`;
}
