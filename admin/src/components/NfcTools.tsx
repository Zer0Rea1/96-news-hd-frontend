import { useEffect, useRef, useState } from "react";
import { ContactlessPayment } from "@phosphor-icons/react";
import { profileUrl, type Reporter } from "../domain";
import { Avatar, ErrorMessage, Status } from "./common";
import { createNfcReader, nfcUnavailable, nfcError, reporterFromNfc, type NfcReader } from "../nfc";

type Operation = { controller: AbortController; reader: NfcReader };
export default function NfcTools({ reporters, onRead, onScanStart }: {
  reporters: Reporter[];
  onRead: (id: string, signal: AbortSignal) => Promise<Reporter>;
  onScanStart: () => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const operation = useRef<Operation | null>(null);
  const selected = reporters.find(reporter => reporter.id === selectedId);
  const unavailable = nfcUnavailable();
  function abort() {
    const current = operation.current;
    operation.current = null;
    if (current) { current.reader.onreading = null; current.reader.onreadingerror = null; current.controller.abort(); }
  }
  useEffect(() => {
    function hidden() {
      if (document.hidden && operation.current) { abort(); setBusy(false); setMessage("NFC stopped because the page is no longer visible. Start again when you return."); }
    }
    document.addEventListener("visibilitychange", hidden);
    return () => { document.removeEventListener("visibilitychange", hidden); abort(); };
  }, []);
  function cancel() { abort(); setBusy(false); setMessage("NFC cancelled. If a write was in progress, scan the card to check its contents before retrying."); }
  function start(): Operation {
    abort(); setError(""); setMessage("");
    const current = { controller: new AbortController(), reader: createNfcReader() };
    operation.current = current; setBusy(true); return current;
  }
  async function scan() {
    let current: Operation | undefined;
    try {
      current = start(); onScanStart();
      const active = current;
      let reading = false;
      active.reader.onreadingerror = () => { if (operation.current === active) setError("The card could not be read. Keep scanning and try a compatible NDEF card."); };
      active.reader.onreading = async event => {
        if (operation.current !== active || reading) return;
        reading = true; setError(""); setMessage("Looking up the reporter…");
        try {
          const reporter = await onRead(reporterFromNfc(event.message.records), active.controller.signal);
          if (operation.current === active) { setSelectedId(reporter.id); setOverwrite(false); setMessage(`Reporter found: ${reporter.name}. Their row is highlighted in the directory.`); }
        } catch (e) { if (operation.current === active) { setError(nfcError(e)); setMessage(""); } }
        finally { if (operation.current === active) { abort(); setBusy(false); } }
      };
      setMessage("Hold the reporter card against your unlocked Android phone.");
      await active.reader.scan({ signal: active.controller.signal });
    } catch (e) {
      if (!current || operation.current === current) { abort(); setBusy(false); setMessage(""); setError(nfcError(e)); }
    }
  }
  async function write() {
    if (!selected) return;
    let current: Operation | undefined;
    try {
      current = start(); setMessage(`Ready to write ${selected.name}’s profile link. Hold the intended card against your phone.`);
      await current.reader.write({ records: [{ recordType: "url", data: profileUrl(selected.id) }] }, { signal: current.controller.signal, overwrite });
      if (operation.current === current) { setMessage(`Profile link written for ${selected.name}. Scan the card to check it.`); setOverwrite(false); }
    } catch (e) { if (!current || operation.current === current) { setMessage(""); setError(nfcError(e)); } }
    finally { if (current && operation.current === current) { abort(); setBusy(false); } }
  }
  return <section className="nfc-tools" aria-labelledby="nfc-tools-title">
    <div className="nfc-heading"><div><h2 id="nfc-tools-title">NFC cards</h2><p>Scan a card to find its reporter, or select a reporter to write their permanent profile link.</p></div><button className="button secondary" disabled={busy || Boolean(unavailable)} onClick={() => void scan()}><ContactlessPayment size={18} />Scan NFC card</button></div>
    {unavailable && <p className="nfc-help">{unavailable}</p>}
    <div className="nfc-write-controls"><label className="field">Reporter to write<select aria-label="Reporter to write to NFC" disabled={busy || !reporters.length} value={selectedId} onChange={e => { setSelectedId(e.target.value); setOverwrite(false); setMessage(""); setError(""); }}><option value="">Select a reporter</option>{reporters.map(reporter => <option key={reporter.id} value={reporter.id}>{reporter.name} — {reporter.city} — {reporter.serial_number || reporter.card_number}</option>)}</select></label><button className="button secondary" disabled={busy || !selected || Boolean(unavailable)} onClick={() => void write()}>Write profile to NFC</button></div>
    {selected && <div className="nfc-target"><Avatar reporter={selected} /><div><strong dir="auto">{selected.name}</strong><Status reporter={selected} /><p className="nfc-profile-url">{profileUrl(selected.id)}</p></div></div>}
    <label className="application-check"><input type="checkbox" checked={overwrite} disabled={busy || !selected || Boolean(unavailable)} onChange={e => setOverwrite(e.target.checked)} />Replace existing contents on the card</label>
    <p className="nfc-help">Only the public profile URL is written. A matching link identifies a record; check the reporter’s photo and status to identify the person.</p>
    {message && <p className="nfc-message" role="status">{message}</p>}<ErrorMessage message={error} />
    {busy && <button className="button secondary" onClick={cancel}>Cancel NFC</button>}
  </section>;
}
