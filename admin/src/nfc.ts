import { PROFILE_ORIGIN } from "./config";
export type NfcRecord = { recordType: string; data?: DataView; encoding?: string };
export interface NfcReader {
  onreading: ((event: { serialNumber?: string; message: { records: readonly NfcRecord[] } }) => void) | null;
  onreadingerror: (() => void) | null;
  scan(options: { signal: AbortSignal }): Promise<void>;
  write(message: { records: { recordType: "url" | "text"; data: string }[] }, options: { signal: AbortSignal; overwrite: boolean }): Promise<void>;
}
type NfcWindow = Window & { NDEFReader?: new () => NfcReader };
export function nfcUnavailable() {
  if (!window.isSecureContext) return "Open admin over HTTPS, or localhost for development, to use NFC.";
  if (!(window as NfcWindow).NDEFReader) return "NFC requires Chrome on an Android phone with NFC hardware. This browser does not support Web NFC.";
  return "";
}
export function createNfcReader() {
  const unavailable = nfcUnavailable();
  if (unavailable) throw new Error(unavailable);
  return new (window as NfcWindow).NDEFReader!();
}
export function reporterFromNfc(records: readonly NfcRecord[]) {
  const ids = new Set<string>();
  for (const record of records) {
    if (!["url", "absolute-url", "text"].includes(record.recordType) || !record.data || record.data.byteLength > 1024) continue;
    try {
      const text = new TextDecoder(record.recordType === "text" ? record.encoding || "utf-8" : "utf-8", { fatal: true }).decode(record.data).trim();
      const url = new URL(text);
      const match = url.pathname.match(/^\/p\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i);
      if (url.origin === PROFILE_ORIGIN && !url.username && !url.password && !url.search && !url.hash && match) ids.add(match[1].toLowerCase());
    } catch { /* Ignore unrelated or malformed records; never navigate to a scanned URL. */ }
  }
  if (ids.size !== 1) throw new Error(ids.size ? "This card contains more than one reporter link. Use a card with one reporter profile." : "No valid 96 News HD reporter profile link was found on this card.");
  return [...ids][0];
}
export function nfcError(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "NFC permission was denied. Allow NFC for this site in Chrome and try again.";
  if (name === "NotSupportedError") return "NFC is unavailable. Check that this Android phone supports NFC and uses Chrome.";
  if (name === "NotReadableError" || name === "NetworkError") return "Could not access the card. Turn on NFC, unlock your phone and hold the card against its NFC antenna.";
  if (name === "NotWritableError" || name === "NoModificationAllowedError") return "The card is locked, too small or already contains data. Use a writable card; enable replacement only when you intend to overwrite it.";
  return error instanceof Error ? error.message : "The NFC operation failed. Try again.";
}

const ADMIN_NFC_PAYLOAD_RE =
  /^96hd-nfc:v1:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_+/=-]+$/i;

export function parseAdminNfcPayload(records: readonly NfcRecord[]): string {
  const payloads = new Set<string>();
  let sawOversized = false;
  for (const record of records) {
    if (record.recordType !== "text" || !record.data) continue;
    if (record.data.byteLength > 512) {
      sawOversized = true;
      continue;
    }
    try {
      const text = new TextDecoder(record.encoding || "utf-8", { fatal: true })
        .decode(record.data)
        .trim();
      if (ADMIN_NFC_PAYLOAD_RE.test(text)) payloads.add(text);
    } catch {
      /* Ignore unreadable or malformed text records. */
    }
  }
  if (payloads.size > 1) {
    throw new Error("This card contains more than one admin security key. Use a card with one key.");
  }
  if (payloads.size === 0) {
    throw new Error(
      sawOversized
        ? "The NFC text record exceeds 512 bytes. Use a valid NTAG215 security key."
        : "No valid 96 News HD admin security key was found on this card.",
    );
  }
  return [...payloads][0];
}

export async function writeAdminNfcPayload(
  reader: NfcReader,
  payload: string,
  signal: AbortSignal,
) {
  await reader.write(
    { records: [{ recordType: "text", data: payload }] },
    { signal, overwrite: true },
  );
}
