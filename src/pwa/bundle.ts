/* global crypto, TextEncoder, TextDecoder, Blob, File, CryptoKey */

/**
 * The examination bundle (.dentx): one file that carries an examination
 * together with its 3D scan files, so a scan can move between devices and be
 * archived with its data.
 *
 * A .dentx is a zip:
 *   manifest.json   format, version, who/when, and every scan file's SHA-256
 *   pregled.xlsx    the examination exactly as the .xlsx export writes it
 *                   (data sheet with the _json backup, image sheet with the
 *                   X-rays and the report pictures)
 *   skeni/…         the scan files, byte for byte
 *   slike/…         the original pictures (telerentgen), byte for byte
 *
 * The whole zip can be encrypted with AES-256-GCM, in one of two ways:
 * - with a password of its own (format 1): the key is derived from it
 *   (PBKDF2-SHA-256), and without it the file cannot be opened;
 * - under a profile with a password (format 2, plan P16c): always, with a key
 *   of its own that the profile's password, its recovery code and the study
 *   key each open (crypto/lockbox.ts, crypto/study-key.ts).
 */

import { zip, unzip, strToU8, strFromU8, Zippable, Unzipped } from "fflate";
import { ExaminationSession } from "../model/types";
import { SCAN_KINDS, ScanFileRef, fileExtension } from "../model/scans3d";
import { ScanFileStore } from "../storage/scan-file-store";
import { cephFileRef } from "../model/ceph";
import { photoFileRefs } from "../model/photos";
import { materialFileRefs } from "../model/materials";
import {
  LockSlots, OpenKeys, Wrapped, WrongSecretError,
  aesKey, decryptBytes, encryptBytes, fromB64, hasKey, newFileKey, normalizeSlots, openFileKey, openLock, slotsOf, toB64, utf8,
} from "../crypto/lockbox";
import { OpenStudyKey, StudySlot, lockForStudy, openForStudy } from "../crypto/study-key";
import { Locker } from "./profile-keys";
import { buildWorkbook, readWorkbook } from "./workbook";

export const BUNDLE_EXTENSION = ".dentx";
const FORMAT = "dentalexam-bundle";
const VERSION = 1;
const WORKBOOK_PATH = "pregled.xlsx";
// Encrypted files start with this line, then one line of JSON parameters
const MAGIC = "DENTX-AES256GCM-1\n";
const MAGIC_PROFILE = "DENTX-AES256GCM-2\n";
const PBKDF2_ITERATIONS = 600000;
// Already compressed: storing them again would only cost time
const STORED_AS_IS = ["jpg", "jpeg", "png", "3oxz", "zip"];

interface ManifestFile {
  path: string;
  name: string;
  size: number;
  sha256: string;
  kind: string;
}

interface Manifest {
  format: string;
  version: number;
  createdAt: string;
  app: string;
  sessionId: string;
  patient: { code: string; date: string };
  files: ManifestFile[];
}

export interface BundleSaveResult {
  bytes: Uint8Array;
  /** Scan files the session refers to that were not on this device. */
  missing: ScanFileRef[];
  fileCount: number;
}

export interface BundleLoadResult {
  session: ExaminationSession;
  restored: number;
}

/** What may open a locked bundle: whatever of these is at hand. */
export interface Unlock {
  /** A typed password or recovery code */
  secret?: string | null;
  /** The profile in use */
  keys?: OpenKeys | null;
  study?: OpenStudyKey | null;
}

/** The password was wrong, or a password is needed and none was given. */
export class BundlePasswordError extends Error {
  constructor(readonly needed: boolean) {
    super(needed ? "Paket je zaščiten z geslom." : "Napačno geslo ali koda; paketa ni mogoče odpreti.");
  }
}

// ── Saving ─────────────────────────────────────────────────────────

export async function buildBundle(
  session: ExaminationSession,
  files: ScanFileStore,
  appBuild: string,
  lock: string | Locker | null
): Promise<BundleSaveResult> {
  const entries: Zippable = {};
  const manifestFiles: ManifestFile[] = [];
  const missing: ScanFileRef[] = [];
  const seen = new Set<string>();

  for (const kind of SCAN_KINDS) {
    for (const part of session.scans3d?.[kind]?.parts || []) {
      for (const ref of [part.mesh, ...part.extras]) {
        if (seen.has(ref.sha256)) continue;
        seen.add(ref.sha256);
        const blob = await files.get(ref.sha256);
        if (!blob) {
          missing.push(ref);
          continue;
        }
        // The hash prefix keeps two different files with one name apart
        const path = `skeni/${kind}/${ref.sha256.slice(0, 12)}_${safeName(ref.name)}`;
        const data = new Uint8Array(await blob.arrayBuffer());
        entries[path] = [data, { level: STORED_AS_IS.includes(fileExtension(ref.name)) ? 0 : 6 }];
        manifestFiles.push({ path, name: ref.name, size: ref.size, sha256: ref.sha256, kind });
      }
    }
  }

  // Telerentgen original, kept like a scan file
  const ceph = cephFileRef(session.ceph);
  if (ceph && !seen.has(ceph.sha256)) {
    seen.add(ceph.sha256);
    const blob = await files.get(ceph.sha256);
    if (!blob) missing.push(ceph);
    else {
      const path = `slike/ceph/${ceph.sha256.slice(0, 12)}_${safeName(ceph.name)}`;
      entries[path] = [new Uint8Array(await blob.arrayBuffer()), { level: STORED_AS_IS.includes(fileExtension(ceph.name)) ? 0 : 6 }];
      manifestFiles.push({ path, name: ceph.name, size: ceph.size, sha256: ceph.sha256, kind: "ceph" });
    }
  }

  // Photo originals, kept the same way
  for (const ref of photoFileRefs(session.photos)) {
    if (seen.has(ref.sha256)) continue;
    seen.add(ref.sha256);
    const blob = await files.get(ref.sha256);
    if (!blob) missing.push(ref);
    else {
      const path = `slike/foto/${ref.sha256.slice(0, 12)}_${safeName(ref.name)}`;
      entries[path] = [new Uint8Array(await blob.arrayBuffer()), { level: STORED_AS_IS.includes(fileExtension(ref.name)) ? 0 : 6 }];
      manifestFiles.push({ path, name: ref.name, size: ref.size, sha256: ref.sha256, kind: "photo" });
    }
  }

  // Uploaded patient leaflets (PDF), already compressed: stored as they are
  for (const ref of materialFileRefs(session.notes?.materials)) {
    if (seen.has(ref.sha256)) continue;
    seen.add(ref.sha256);
    const blob = await files.get(ref.sha256);
    if (!blob) missing.push(ref);
    else {
      const path = `gradiva/${ref.sha256.slice(0, 12)}_${safeName(ref.name)}`;
      entries[path] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
      manifestFiles.push({ path, name: ref.name, size: ref.size, sha256: ref.sha256, kind: "material" });
    }
  }

  const manifest: Manifest = {
    format: FORMAT,
    version: VERSION,
    createdAt: new Date().toISOString(),
    app: appBuild,
    sessionId: session.sessionId,
    patient: { code: session.patient.code || "", date: session.patient.date || "" },
    files: manifestFiles,
  };
  entries["manifest.json"] = [strToU8(JSON.stringify(manifest, null, 2)), { level: 6 }];
  // Already a zip inside: store it as is
  entries[WORKBOOK_PATH] = [buildWorkbook([session]), { level: 0 }];

  const zipped = await zipAsync(entries);
  const bytes = !lock ? zipped : typeof lock === "string" ? await encrypt(zipped, lock) : await encryptWithProfile(zipped, lock);
  return { bytes, missing, fileCount: manifestFiles.length };
}

// ── Opening ────────────────────────────────────────────────────────

export const isEncryptedBundle = async (file: Blob): Promise<boolean> => !!(await bundleLock(file));

/**
 * Open a bundle: the examination, and its scan files back into the device's
 * storage. Every scan file is checked against its SHA-256 before it is kept.
 * Without a place for the files only the examination is read.
 */
export async function readBundle(file: Blob, files: ScanFileStore | null, unlock: string | Unlock | null): Promise<BundleLoadResult> {
  const u: Unlock = typeof unlock === "string" ? { secret: unlock } : unlock || {};
  const lock = await bundleLock(file);
  let bytes: Uint8Array;
  if (!lock) bytes = new Uint8Array(await file.arrayBuffer());
  else if (lock.version === 2) bytes = await decryptWithProfile(file, u);
  else if (u.secret) bytes = await decrypt(file, u.secret);
  else throw new BundlePasswordError(true);

  let entries: Unzipped;
  try {
    entries = await unzipAsync(bytes);
  } catch {
    throw new Error("Datoteka ni veljaven paket pregleda (.dentx).");
  }
  const manifestRaw = entries["manifest.json"];
  if (!manifestRaw) throw new Error("V paketu ni datoteke manifest.json.");
  const manifest = JSON.parse(strFromU8(manifestRaw)) as Manifest;
  if (manifest.format !== FORMAT) throw new Error("Datoteka ni paket pregleda (.dentx).");
  if (manifest.version > VERSION) {
    throw new Error("Paket je ustvarila novejša različica aplikacije — posodobite aplikacijo.");
  }

  const workbook = entries[WORKBOOK_PATH];
  if (!workbook) throw new Error("V paketu ni podatkov pregleda.");
  const session = await readWorkbook(new File([workbook], WORKBOOK_PATH));
  if (!session) throw new Error("V paketu ni podatkov pregleda.");

  let restored = 0;
  for (const f of files ? manifest.files : []) {
    const data = entries[f.path];
    if (!data) throw new Error(`V paketu manjka datoteka ${f.name}.`);
    if ((await sha256Hex(data)) !== f.sha256) throw new Error(`Datoteka ${f.name} v paketu je poškodovana.`);
    if (!(await files!.put(f.sha256, new Blob([data as Uint8Array<ArrayBuffer>]), f.name))) {
      throw new Error("V napravi ni dovolj prostora za datoteke skenov.");
    }
    restored++;
  }
  return { session, restored };
}

// ── Encryption ─────────────────────────────────────────────────────

interface CipherHeader {
  kdf: "PBKDF2-SHA-256";
  iterations: number;
  salt: string;
  iv: string;
}

/** The plain line before the encrypted content: everything needed to open it except the secret. */
export interface LockedHeader {
  profile: { id: string; name: string };
  slots: LockSlots;
  /** The file's key under the profile key */
  key: Wrapped;
  /** The same key for the study's coordinator */
  study?: StudySlot;
}

/** How a bundle is locked: 1 = with a password of its own, 2 = with a profile; null = open. */
export type BundleLock = { version: 1 } | { version: 2; header: LockedHeader } | null;

/** The header line of a locked file; the content starts after it. */
async function headerLine(file: Blob, magic: string): Promise<{ text: string; end: number }> {
  const bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const end = bytes.indexOf(10, magic.length); // the header line ends with "\n"
  if (end < 0) throw new Error("Poškodovan šifriran paket.");
  return { text: new TextDecoder().decode(bytes.subarray(magic.length, end)), end: end + 1 };
}

function parseHeader(text: string): LockedHeader {
  let x: Partial<LockedHeader> = {};
  try {
    x = JSON.parse(text) as Partial<LockedHeader>;
  } catch {
    /* reported below */
  }
  const slots = normalizeSlots(x.slots);
  if (!slots || !x.key || !x.profile) throw new Error("Poškodovan šifriran paket.");
  return { profile: { id: String(x.profile.id), name: String(x.profile.name) }, slots, key: x.key, study: x.study };
}

export async function bundleLock(file: Blob): Promise<BundleLock> {
  const head = new TextDecoder().decode(new Uint8Array(await file.slice(0, MAGIC.length).arrayBuffer()));
  if (head === MAGIC) return { version: 1 };
  return head === MAGIC_PROFILE ? { version: 2, header: parseHeader((await headerLine(file, MAGIC_PROFILE)).text) } : null;
}

async function encryptWithProfile(plain: Uint8Array, l: Locker): Promise<Uint8Array> {
  const { raw, key, wrapped } = await newFileKey(l.keys);
  const header: LockedHeader = {
    profile: { id: l.profileId, name: l.profileName },
    slots: slotsOf(l.lock),
    key: wrapped,
    ...(l.study ? { study: await lockForStudy(l.study, raw) } : {}),
  };
  const head = JSON.stringify(header);
  // The header is bound to the content: a changed one does not open
  const { iv, data } = await encryptBytes(key, plain as Uint8Array<ArrayBuffer>, MAGIC_PROFILE + head);
  return concat(utf8(MAGIC_PROFILE + head + "\n"), fromB64(iv), data);
}

async function decryptWithProfile(file: Blob, unlock: Unlock): Promise<Uint8Array> {
  const { text, end } = await headerLine(file, MAGIC_PROFILE);
  const header = parseHeader(text);
  let key: CryptoKey;
  if (unlock.study && header.study?.id === unlock.study.id) key = await aesKey(await openForStudy(unlock.study, header.study));
  else if (unlock.keys && hasKey(unlock.keys, header.slots.keyId)) key = await openFileKey(unlock.keys, header.slots.keyId, header.key);
  else if (unlock.secret) {
    try {
      key = await openFileKey((await openLock(header.slots, unlock.secret)).keys, header.slots.keyId, header.key);
    } catch (err) {
      if (err instanceof WrongSecretError) throw new BundlePasswordError(false);
      throw err;
    }
  } else throw new BundlePasswordError(true);
  const iv = toB64(new Uint8Array(await file.slice(end, end + 12).arrayBuffer()));
  try {
    return await decryptBytes(key, iv, new Uint8Array(await file.slice(end + 12).arrayBuffer()), MAGIC_PROFILE + text);
  } catch {
    throw new Error("Paket je poškodovan ali spremenjen in ga ni mogoče odpreti.");
  }
}

/** A password of its own, without a profile (format 1). */
async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  if (!crypto?.subtle) throw new Error("Brskalnik ne omogoča šifriranja (potrebna je varna povezava https).");
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encrypt(plain: Uint8Array, password: string): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain as Uint8Array<ArrayBuffer>));
  const header: CipherHeader = { kdf: "PBKDF2-SHA-256", iterations: PBKDF2_ITERATIONS, salt: toB64(salt), iv: toB64(iv) };
  return concat(utf8(MAGIC + JSON.stringify(header) + "\n"), cipher);
}

async function decrypt(file: Blob, password: string): Promise<Uint8Array> {
  const { text, end } = await headerLine(file, MAGIC);
  const header = JSON.parse(text) as CipherHeader;
  const key = await deriveKey(password, fromB64(header.salt), header.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(header.iv) }, key, await file.slice(end).arrayBuffer());
    return new Uint8Array(plain);
  } catch {
    // GCM authentication fails for a wrong password (or a damaged file)
    throw new BundlePasswordError(false);
  }
}

// ── Helpers ────────────────────────────────────────────────────────

function zipAsync(entries: Zippable): Promise<Uint8Array> {
  return new Promise((resolve, reject) => zip(entries, (err, data) => (err ? reject(err) : resolve(data))));
}

function unzipAsync(bytes: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => unzip(bytes, (err, data) => (err ? reject(err) : resolve(data))));
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function safeName(name: string): string {
  return name.replace(/[^\w\-.]+/g, "_");
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
