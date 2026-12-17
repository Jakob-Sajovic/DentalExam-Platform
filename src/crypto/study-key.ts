/* global crypto */

/**
 * The study key (plan §4.5): a second way to open the locked .dentx files of
 * a study, for its coordinator.
 *
 * A key pair, so that nobody in the study can open anyone else's files: the
 * **public** part goes into the examiners' profiles and can only lock; the
 * **private** part stays with the coordinator, in a file under its own
 * password, and opens every .dentx that was saved with the public one.
 */

import { Bytes, Slot, fromB64, hex, openWithPassword, sealWithPassword, toB64 } from "./lockbox";

const ALGORITHM = { name: "RSA-OAEP", hash: "SHA-256" };
const FORMAT = "dentalexam-study-key";
const USE_PRIVATE = "study-private-key";

/** What a profile keeps. */
export interface StudyKey {
  /** First 16 hex digits of the public key's SHA-256: the same on every device */
  id: string;
  name: string;
  publicKey: string;
}

/** The file key of one .dentx, for the holder of the private part. */
export interface StudySlot {
  id: string;
  name: string;
  data: string;
}

export interface OpenStudyKey {
  id: string;
  name: string;
  key: CryptoKey;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const str = (v: unknown): v is string => typeof v === "string" && !!v;

/** "3F2A 91C0 …", to compare over the phone. */
export const fingerprint = (id: string): string => (id.toUpperCase().match(/.{1,4}/g) || []).join(" ");

async function idOf(spki: Bytes): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", spki))).slice(0, 16);
}

/** A new pair as the contents of its two files. */
export async function createStudyKey(name: string, password: string): Promise<{ key: StudyKey; publicFile: string; privateFile: string }> {
  const pair = await crypto.subtle.generateKey({ ...ALGORITHM, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const key: StudyKey = { id: await idOf(spki), name: name.trim(), publicKey: toB64(spki) };
  const file = (kind: string, more: object) => JSON.stringify({ format: FORMAT, version: 1, kind, ...key, ...more }, null, 2);
  return { key, publicFile: file("public", {}), privateFile: file("private", { privateKey: await sealWithPassword(password, pkcs8, USE_PRIVATE) }) };
}

function parse(content: string): Record<string, unknown> {
  let x: Record<string, unknown>;
  try {
    x = obj(JSON.parse(content));
  } catch {
    throw new Error("Datoteka ni študijski ključ.");
  }
  if (x.format !== FORMAT) throw new Error("Datoteka ni študijski ključ.");
  return x;
}

/** The public part from its file, or from a profile's file; its id is always computed again. */
export async function readPublicKey(v: unknown): Promise<StudyKey> {
  const x = typeof v === "string" ? parse(v) : obj(v);
  if (x.kind === "private") throw new Error("To je zasebni del ključa, ki ostane pri koordinatorju. V profil dodajte javni del.");
  if (!str(x.publicKey) || !str(x.name)) throw new Error("Datoteka ni študijski ključ.");
  try {
    const spki = fromB64(x.publicKey);
    await crypto.subtle.importKey("spki", spki, ALGORITHM, false, ["encrypt"]);
    return { id: await idOf(spki), name: x.name.slice(0, 60), publicKey: x.publicKey };
  } catch {
    throw new Error("Študijski ključ je poškodovan.");
  }
}

/** The private part, opened with its password; throws WrongSecretError. */
export async function openPrivateKey(content: string, password: string): Promise<OpenStudyKey> {
  const x = parse(content);
  if (x.kind !== "private" || !x.privateKey) throw new Error("To je javni del ključa. Za odpiranje paketov potrebujete zasebni del.");
  const pkcs8 = await openWithPassword(password, x.privateKey as Slot, USE_PRIVATE);
  return { id: String(x.id), name: String(x.name), key: await crypto.subtle.importKey("pkcs8", pkcs8, ALGORITHM, false, ["decrypt"]) };
}

export async function lockForStudy(study: StudyKey, fileKey: Bytes): Promise<StudySlot> {
  const key = await crypto.subtle.importKey("spki", fromB64(study.publicKey), ALGORITHM, false, ["encrypt"]);
  return { id: study.id, name: study.name, data: toB64(new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, fileKey))) };
}

export async function openForStudy(study: OpenStudyKey, slot: StudySlot): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, study.key, fromB64(slot.data)));
}

/** Read back from a stored profile. */
export function normalizeStudyKey(v: unknown): StudyKey | undefined {
  const x = obj(v);
  return str(x.id) && str(x.name) && str(x.publicKey) ? { id: x.id, name: x.name.slice(0, 60), publicKey: x.publicKey } : undefined;
}
