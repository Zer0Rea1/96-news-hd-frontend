import { PROFILE_ORIGIN } from "./config";
export type NfcRecord = { recordType: string; data?: DataView; encoding?: string };
export interface NfcReader {
  onreading: ((event: { message: { records: readonly NfcRecord[] } }) => void) | null;
  onreadingerror: (() => void) | null;
  scan(options: { signal: AbortSignal }): Promise<void>;
  write(message: { records: { recordType: "url"; data: string }[] }, options: { signal: AbortSignal; overwrite: boolean }): Promise<void>;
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
