/* global crypto, TextEncoder, TextDecoder, btoa, atob */

/**
 * Password protection of a profile (plan P16c, docs/PLAN_profiles_and_tabs.md
 * §4.5), as envelope encryption:
 *
 *   password ──PBKDF2──┐
 *                      ├─► profile key ──► key of one file ──► the file
 *   recovery code ─────┘
 *
 * - The profile key is random. It is kept only wrapped, once by the password
 *   and once by the recovery code; neither of them is stored anywhere.
 * - Every examination, picture, scan and .dentx has a key of its own, wrapped
 *   by the profile key. A new password makes a new profile key, and only the
 *   small wrapped keys on the device are written again.
 * - Everything is AES-256-GCM, which also proves that the secret was right.
 *
 * Pure module: Web Crypto only, no DOM, no storage.
 */

export type Bytes = Uint8Array<ArrayBuffer>;

export interface Wrapped {
  iv: string;
  data: string;
}

/** The profile key under a key derived from something a person types. */
export interface Slot extends Wrapped {
  salt: string;
  iterations: number;
}

/** What is needed to open with a password or a recovery code; safe to write into a file. */
export interface LockSlots {
  /** Names the profile key: a new one with every new password or code */
  keyId: string;
  /** Day the password or code was last changed, ISO */
  setAt: string;
  /** Readable by anyone who has the file */
  hint: string;
  password: Slot;
  recovery: Slot;
}

/** The lock as the profile keeps it on the device. */
export interface ProfileLock extends LockSlots {
  /** Minutes without use before the app locks; 0 = only when it is closed */
  autoLock: number;
  /** The recovery code's key under the profile key, so a new password keeps the same code */
  recoveryKey: Wrapped;
  /** Earlier profile keys under this one, until everything on the device has moved to this one */
  old?: { keyId: string; key: Wrapped }[];
}

/** An opened profile key, in memory only. */
export interface OpenKeys {
  keyId: string;
  key: CryptoKey;
  old: { keyId: string; key: CryptoKey }[];
}

/** Encrypted content with its own key. */
export interface Sealed {
  keyId: string;
  key: Wrapped;
  iv: string;
  data: Bytes;
}

export class WrongSecretError extends Error {
  constructor(message = "Geslo ali obnovitvena koda ni prava.") {
    super(message);
  }
}

export const AUTO_LOCK_DEFAULT = 15;
export const AUTO_LOCK_CHOICES = [5, 10, 15, 30, 60, 0];
export const MIN_PASSWORD = 8;
const PBKDF2_ITERATIONS = 600000;
/** A damaged or hostile file must not be able to keep the device busy for hours. */
const MAX_ITERATIONS = 10000000;

// ── Bytes ─────────────────────────────────────────────────────────

export function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

export function fromB64(text: string): Bytes {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export const utf8 = (t: string): Bytes => new TextEncoder().encode(t) as Bytes;
export const fromUtf8 = (b: Uint8Array): string => new TextDecoder().decode(b);
export const randomBytes = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

export function hex(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  return s;
}

function subtle(): SubtleCrypto {
  if (typeof crypto === "undefined" || !crypto.subtle) throw new Error("Brskalnik ne omogoča šifriranja (potrebna je varna povezava https).");
  return crypto.subtle;
}

// ── AES-256-GCM ───────────────────────────────────────────────────
// `use` is bound to the encrypted data: a wrapped key cannot be passed off as another one.

export const aesKey = (raw: Bytes): Promise<CryptoKey> => subtle().importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);

export async function encryptBytes(key: CryptoKey, data: Bytes, use: string): Promise<{ iv: string; data: Bytes }> {
  const iv = randomBytes(12);
  const out = await subtle().encrypt({ name: "AES-GCM", iv, additionalData: utf8(use) }, key, data);
  return { iv: toB64(iv), data: new Uint8Array(out) };
}

export async function decryptBytes(key: CryptoKey, iv: string, data: Bytes, use: string): Promise<Bytes> {
  return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: fromB64(iv), additionalData: utf8(use) }, key, data));
}

async function wrap(key: CryptoKey, raw: Bytes, use: string): Promise<Wrapped> {
  const { iv, data } = await encryptBytes(key, raw, use);
  return { iv, data: toB64(data) };
}

const unwrap = (key: CryptoKey, w: Wrapped, use: string): Promise<Bytes> => decryptBytes(key, w.iv, fromB64(w.data), use);

// ── What a person types ───────────────────────────────────────────

/** Without I, L, O and U, which are mistaken for other characters or make words. */
const CODE_LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_LENGTH = 24;

/** 24 characters, 120 random bits: "7K3M-…". */
export function newRecoveryCode(): string {
  const b = randomBytes(CODE_LENGTH);
  let s = "";
  for (let i = 0; i < CODE_LENGTH; i++) s += (i && i % 4 === 0 ? "-" : "") + CODE_LETTERS[b[i] & 31];
  return s;
}

/** The code's bare characters, with O read as 0 and I or L as 1; null when the text is not a code. */
export function readRecoveryCode(text: string): string | null {
  const t = text.toUpperCase().replace(/[\s\-–]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return t.length === CODE_LENGTH && t.split("").every((c) => CODE_LETTERS.includes(c)) ? t : null;
}

/** What two typed passwords have wrong; "" when they are fine. */
export const passwordProblem = (a: string, b: string): string =>
  a.length < MIN_PASSWORD ? `Geslo mora imeti vsaj ${MIN_PASSWORD} znakov.` : a !== b ? "Gesli se ne ujemata." : "";

/** A hint is readable by anyone, so it must not give the password away. */
export const hintProblem = (hint: string, password: string): string =>
  password && hint.toLowerCase().includes(password.toLowerCase()) ? "Namig ne sme vsebovati gesla: vidi ga vsak, ki ima datoteko." : "";

async function derive(secret: string, salt: Bytes, iterations: number): Promise<Bytes> {
  // One spelling of č, š and ž: keyboards send them as one character or as two
  const base = await subtle().importKey("raw", utf8(secret.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, 256));
}

async function makeSlot(secret: string, profileKey: Bytes, use: string): Promise<{ slot: Slot; kek: Bytes }> {
  const salt = randomBytes(16);
  const kek = await derive(secret, salt, PBKDF2_ITERATIONS);
  return { slot: { salt: toB64(salt), iterations: PBKDF2_ITERATIONS, ...(await wrap(await aesKey(kek), profileKey, use)) }, kek };
}

async function openSlot(secret: string, slot: Slot, use: string): Promise<Bytes | null> {
  if (!(slot.iterations > 0 && slot.iterations <= MAX_ITERATIONS)) throw new Error("Zapis o zaklepanju je poškodovan.");
  const key = await aesKey(await derive(secret, fromB64(slot.salt), slot.iterations));
  try {
    return await unwrap(key, slot, use);
  } catch {
    return null; // not this secret
  }
}

/** Salted encryption of one blob with a password alone (the study key file). */
export async function sealWithPassword(password: string, data: Bytes, use: string): Promise<Slot> {
  return (await makeSlot(password, data, use)).slot;
}
export async function openWithPassword(password: string, slot: Slot, use: string): Promise<Bytes> {
  const out = await openSlot(password, slot, use);
  if (!out) throw new WrongSecretError("Napačno geslo.");
  return out;
}

// ── The lock ──────────────────────────────────────────────────────

const USE_PASSWORD = "password";
const USE_RECOVERY = "recovery";
const USE_RECOVERY_KEY = "recovery-key";
const USE_OLD = "old-key:";
const USE_FILE = "file-key:";

export interface LockSettings {
  hint: string;
  autoLock: number;
}

/** A first lock for a profile. The code has to be shown: it is not kept. */
export async function createLock(password: string, code: string, o: LockSettings): Promise<{ lock: ProfileLock; keys: OpenKeys }> {
  return build(password, { code }, o, []);
}

async function build(
  password: string,
  recovery: { code: string } | { slotOf: ProfileLock; kek: Bytes },
  o: LockSettings,
  earlier: { keyId: string; raw: Bytes }[]
): Promise<{ lock: ProfileLock; keys: OpenKeys }> {
  const raw = randomBytes(32);
  const key = await aesKey(raw);
  const keyId = hex(randomBytes(8));
  const pw = await makeSlot(password, raw, USE_PASSWORD);
  let slot: Slot;
  let kek: Bytes;
  if ("code" in recovery) {
    const code = readRecoveryCode(recovery.code);
    if (!code) throw new Error("Obnovitvena koda ni veljavna.");
    ({ slot, kek } = await makeSlot(code, raw, USE_RECOVERY));
  } else {
    // The same code as before: its key is known, the new profile key is wrapped by it
    kek = recovery.kek;
    const { salt, iterations } = recovery.slotOf.recovery;
    slot = { salt, iterations, ...(await wrap(await aesKey(kek), raw, USE_RECOVERY)) };
  }
  const old: { keyId: string; key: Wrapped }[] = [];
  for (const e of earlier) old.push({ keyId: e.keyId, key: await wrap(key, e.raw, USE_OLD + e.keyId) });
  const lock: ProfileLock = {
    keyId,
    setAt: new Date().toISOString(),
    hint: o.hint,
    password: pw.slot,
    recovery: slot,
    autoLock: o.autoLock,
    recoveryKey: await wrap(key, kek, USE_RECOVERY_KEY),
    ...(old.length ? { old } : {}),
  };
  return { lock, keys: await openRing(lock, raw) };
}

/** Try what was typed as the recovery code (when it looks like one) and as the password. */
async function openRaw(lock: LockSlots, secret: string): Promise<{ raw: Bytes; via: "password" | "recovery" }> {
  const code = readRecoveryCode(secret);
  if (code) {
    const raw = await openSlot(code, lock.recovery, USE_RECOVERY);
    if (raw) return { raw, via: "recovery" };
  }
  const raw = await openSlot(secret, lock.password, USE_PASSWORD);
  if (raw) return { raw, via: "password" };
  throw new WrongSecretError();
}

async function openRing(lock: LockSlots & { old?: ProfileLock["old"] }, raw: Bytes): Promise<OpenKeys> {
  const key = await aesKey(raw);
  const old: OpenKeys["old"] = [];
  for (const o of lock.old || []) old.push({ keyId: o.keyId, key: await aesKey(await unwrap(key, o.key, USE_OLD + o.keyId)) });
  return { keyId: lock.keyId, key, old };
}

/** Open with the password or the recovery code; throws WrongSecretError. */
export async function openLock(lock: LockSlots & { old?: ProfileLock["old"] }, secret: string): Promise<{ keys: OpenKeys; via: "password" | "recovery" }> {
  const { raw, via } = await openRaw(lock, secret);
  return { keys: await openRing(lock, raw), via };
}

/**
 * A new password, a new code, or both. `secret` is the present password or
 * code. Files already handed out keep what they were locked with; the old
 * profile key stays in the ring until the device has moved to the new one.
 */
export async function changeLock(
  lock: ProfileLock,
  secret: string,
  change: { password: string; code?: string; hint?: string }
): Promise<{ lock: ProfileLock; keys: OpenKeys }> {
  const { raw } = await openRaw(lock, secret);
  const key = await aesKey(raw);
  const earlier = [{ keyId: lock.keyId, raw }];
  for (const o of lock.old || []) earlier.push({ keyId: o.keyId, raw: await unwrap(key, o.key, USE_OLD + o.keyId) });
  const recovery = change.code ? { code: change.code } : { slotOf: lock, kek: await unwrap(key, lock.recoveryKey, USE_RECOVERY_KEY) };
  return build(change.password, recovery, { hint: change.hint ?? lock.hint, autoLock: lock.autoLock }, earlier);
}

/** The part of a lock that goes into a .dentx. */
export const slotsOf = (l: LockSlots): LockSlots => ({ keyId: l.keyId, setAt: l.setAt, hint: l.hint, password: l.password, recovery: l.recovery });

// ── Content ───────────────────────────────────────────────────────

/** A new key for one file, and the same key wrapped by the profile key. */
export async function newFileKey(keys: OpenKeys): Promise<{ raw: Bytes; key: CryptoKey; wrapped: Wrapped }> {
  const raw = randomBytes(32);
  return { raw, key: await aesKey(raw), wrapped: await wrap(keys.key, raw, USE_FILE + keys.keyId) };
}

function ringKey(keys: OpenKeys, keyId: string): CryptoKey {
  const k = keys.keyId === keyId ? keys.key : keys.old.find((o) => o.keyId === keyId)?.key;
  if (!k) throw new WrongSecretError("Vsebina je zaklenjena z drugim geslom.");
  return k;
}

export const hasKey = (keys: OpenKeys | null, keyId: string): boolean => !!keys && (keys.keyId === keyId || keys.old.some((o) => o.keyId === keyId));

export async function openFileKey(keys: OpenKeys, keyId: string, w: Wrapped): Promise<CryptoKey> {
  return aesKey(await unwrap(ringKey(keys, keyId), w, USE_FILE + keyId));
}

export async function seal(keys: OpenKeys, data: Bytes, use: string): Promise<Sealed> {
  const { key, wrapped } = await newFileKey(keys);
  return { keyId: keys.keyId, key: wrapped, ...(await encryptBytes(key, data, use)) };
}

export async function unseal(keys: OpenKeys, s: Sealed, use: string): Promise<Bytes> {
  return decryptBytes(await openFileKey(keys, s.keyId, s.key), s.iv, s.data, use);
}

/** The same content under the present profile key: only its small key is wrapped again. */
export async function rewrap<T extends { keyId: string; key: Wrapped }>(keys: OpenKeys, s: T): Promise<T> {
  if (s.keyId === keys.keyId) return s;
  const raw = await unwrap(ringKey(keys, s.keyId), s.key, USE_FILE + s.keyId);
  return { ...s, keyId: keys.keyId, key: await wrap(keys.key, raw, USE_FILE + keys.keyId) };
}

// ── Reading a stored lock ─────────────────────────────────────────

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const str = (v: unknown): v is string => typeof v === "string" && !!v;
const wrapped = (v: unknown): Wrapped | null => {
  const x = obj(v);
  return str(x.iv) && str(x.data) ? { iv: x.iv, data: x.data } : null;
};
const slot = (v: unknown): Slot | null => {
  const x = obj(v);
  const w = wrapped(v);
  return w && str(x.salt) && typeof x.iterations === "number" ? { ...w, salt: x.salt, iterations: x.iterations } : null;
};

export function normalizeSlots(v: unknown): LockSlots | null {
  const x = obj(v);
  const password = slot(x.password);
  const recovery = slot(x.recovery);
  if (!str(x.keyId) || !password || !recovery) return null;
  return { keyId: x.keyId, setAt: str(x.setAt) ? x.setAt : "", hint: str(x.hint) ? x.hint.slice(0, 120) : "", password, recovery };
}

/**
 * A lock read from storage. Undefined for something that is not a lock; a lock
 * that is there but damaged must not read as "no password", so it throws.
 */
export function normalizeLock(v: unknown): ProfileLock | undefined {
  if (v === undefined || v === null) return undefined;
  const x = obj(v);
  const slots = normalizeSlots(v);
  const recoveryKey = wrapped(x.recoveryKey);
  if (!slots || !recoveryKey) throw new Error("Zapis o geslu profila je poškodovan.");
  const old = (Array.isArray(x.old) ? x.old : [])
    .map((o) => ({ keyId: obj(o).keyId, key: wrapped(obj(o).key) }))
    .filter((o): o is { keyId: string; key: Wrapped } => str(o.keyId) && !!o.key);
  return { ...slots, recoveryKey, autoLock: cleanAutoLock(x.autoLock), ...(old.length ? { old } : {}) };
}

export const cleanAutoLock = (v: unknown): number => (AUTO_LOCK_CHOICES.includes(v as number) ? (v as number) : AUTO_LOCK_DEFAULT);
