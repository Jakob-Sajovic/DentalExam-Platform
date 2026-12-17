import { ExaminationSession } from "../model/types";
import { materialFileRefs } from "../model/materials";
import { SCAN_KINDS } from "../model/scans3d";
import { cephFileRef } from "../model/ceph";
import { photoFileRefs } from "../model/photos";
import { ScanFileStore } from "../storage/scan-file-store";
import { Wrapped, decryptBytes, encryptBytes, newFileKey, openFileKey, rewrap } from "../crypto/lockbox";
import { STORE_SCAN_FILES, idbPut, idbGet, idbGetAllKeys, idbDelete } from "./idb";
import { Locker, ProfileKeys } from "./profile-keys";

interface StoredScanFile {
  /** The hash; a locked file has its profile's id before it: "p-…/ab12…" */
  sha256: string;
  /** Empty for a locked file: names often carry the patient's */
  name: string;
  size: number;
  blob: Blob;
  storedAt: string;
  locked?: { keyId: string; key: Wrapped; iv: string; type: string };
}

const lockedKey = (profileId: string, sha256: string) => `${profileId}/${sha256}`;
const USE = "file";

/** The hashes of every file an examination refers to. */
export function sessionFiles(s: ExaminationSession): string[] {
  const used = new Set<string>();
  const ceph = cephFileRef(s.ceph);
  if (ceph) used.add(ceph.sha256);
  for (const ref of photoFileRefs(s.photos)) used.add(ref.sha256);
  for (const ref of materialFileRefs(s.notes?.materials)) used.add(ref.sha256);
  for (const kind of SCAN_KINDS) {
    for (const part of s.scans3d?.[kind]?.parts || []) {
      used.add(part.mesh.sha256);
      for (const x of part.extras) used.add(x.sha256);
    }
  }
  return Array.from(used);
}

/**
 * Scan files, pictures and leaflets in IndexedDB, one copy per distinct file
 * however many sessions use it. Under a profile with a password each file is
 * encrypted and belongs to that profile.
 */
export class PwaScanFiles implements ScanFileStore {
  constructor(private readonly keys: ProfileKeys) {}

  async put(sha256: string, file: Blob, name: string): Promise<boolean> {
    try {
      const locker = this.keys.current();
      if (locker) {
        await this.putLocked(locker, sha256, file);
        return true;
      }
      await this.putPlain(sha256, file, name);
      return true;
    } catch {
      // Usually the storage quota; the scan still works for this visit.
      return false;
    }
  }

  private async putPlain(sha256: string, file: Blob, name: string): Promise<void> {
    if (await idbGet<StoredScanFile>(STORE_SCAN_FILES, sha256)) return;
    await idbPut<StoredScanFile>(STORE_SCAN_FILES, { sha256, name, size: file.size, blob: file, storedAt: new Date().toISOString() });
  }

  private async putLocked(l: Locker, sha256: string, file: Blob): Promise<void> {
    const id = lockedKey(l.profileId, sha256);
    if (await idbGet<StoredScanFile>(STORE_SCAN_FILES, id)) return;
    const { key, wrapped } = await newFileKey(l.keys);
    const { iv, data } = await encryptBytes(key, new Uint8Array(await file.arrayBuffer()), USE);
    await idbPut<StoredScanFile>(STORE_SCAN_FILES, {
      sha256: id, name: "", size: file.size, blob: new Blob([data]), storedAt: new Date().toISOString(),
      locked: { keyId: l.keys.keyId, key: wrapped, iv, type: file.type },
    });
  }

  private async readLocked(l: Locker, sha256: string): Promise<Blob | null> {
    const row = await idbGet<StoredScanFile>(STORE_SCAN_FILES, lockedKey(l.profileId, sha256));
    if (!row?.locked) return null;
    const { keyId, key, iv, type } = row.locked;
    const data = await decryptBytes(await openFileKey(l.keys, keyId, key), iv, new Uint8Array(await row.blob.arrayBuffer()), USE);
    return new Blob([data], { type });
  }

  async get(sha256: string): Promise<Blob | null> {
    try {
      const row = await idbGet<StoredScanFile>(STORE_SCAN_FILES, sha256);
      if (row) return row.blob;
      const l = this.keys.available();
      return l ? await this.readLocked(l, sha256) : null;
    } catch {
      return null;
    }
  }

  // ── Moving between open and locked ───────────────────────────────

  /** Locked copies of the files that are on the device only openly. The open ones go with prune(). */
  async lock(l: Locker, hashes: string[]): Promise<void> {
    for (const h of hashes) {
      const row = await idbGet<StoredScanFile>(STORE_SCAN_FILES, h);
      if (row) await this.putLocked(l, h, row.blob);
    }
  }

  /** Open copies of the profile's files (its password is being removed). */
  async unlock(l: Locker, hashes: string[]): Promise<void> {
    for (const h of hashes) {
      const blob = await this.readLocked(l, h);
      if (blob) await this.putPlain(h, blob, "");
    }
  }

  private async lockedKeys(profileId: string): Promise<string[]> {
    return (await idbGetAllKeys(STORE_SCAN_FILES)).filter((k) => k.startsWith(`${profileId}/`));
  }

  /** After a new password: every file of the profile under its new key. */
  async rekey(l: Locker): Promise<void> {
    for (const k of await this.lockedKeys(l.profileId)) {
      const row = await idbGet<StoredScanFile>(STORE_SCAN_FILES, k);
      if (!row?.locked || row.locked.keyId === l.keys.keyId) continue;
      await idbPut<StoredScanFile>(STORE_SCAN_FILES, { ...row, locked: await rewrap(l.keys, row.locked) });
    }
  }

  async removeLocked(profileId: string): Promise<void> {
    for (const k of await this.lockedKeys(profileId)) await idbDelete(STORE_SCAN_FILES, k);
  }

  /**
   * Delete every stored file no remaining session refers to. Locked files of a
   * profile that is not open now are left alone: what needs them is unknown.
   */
  async prune(open: Set<string>, locked: { profileId: string; used: Set<string> } | null): Promise<void> {
    for (const key of await idbGetAllKeys(STORE_SCAN_FILES)) {
      const slash = key.indexOf("/");
      const gone = slash < 0 ? !open.has(key) : !!locked && key.slice(0, slash) === locked.profileId && !locked.used.has(key.slice(slash + 1));
      if (gone) await idbDelete(STORE_SCAN_FILES, key);
    }
  }
}
