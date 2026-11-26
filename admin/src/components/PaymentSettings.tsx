import { useEffect, useState } from "react";
import { request } from "../api";
import { ErrorMessage } from "./common";
type Account = { name: string; number: string; title: string };
type Settings = { enabled: boolean; accounts: Account[]; instructions: string; card_renewal_fee?: number; version: number };
export default function PaymentSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let alive = true; setLoading(true); setError("");
    void request<Settings>("/admin/membership/payment-settings").then(data => { if (alive) setSettings(data); }).catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [refresh]);
  function account(index: number, key: keyof Account, value: string) { setSettings(previous => previous && ({ ...previous, accounts: previous.accounts.map((item, position) => position === index ? { ...item, [key]: value } : item) })); setNotice(""); }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!settings) return; setBusy(true); setError(""); setNotice("");
    try { const result = await request<Settings>("/admin/membership/payment-settings", { method: "PUT", body: JSON.stringify(settings) }); setSettings(result); setNotice("Payment information saved."); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <><div className="page-heading"><div><h1>Payment information</h1><p>Manage the receiving accounts, instructions and card renewal fee.</p></div><button className="button secondary" disabled={busy || loading} onClick={() => setRefresh(value => value + 1)}>Reload saved details</button></div>
    <ErrorMessage message={error} />{notice && <p className="notice" role="status">{notice}</p>}
    {loading ? <p role="status" className="loading">Loading payment information…</p> : settings && <form onSubmit={save} className="payment-settings-form">
      <label className="application-check"><input type="checkbox" checked={settings.enabled} disabled={busy} onChange={e => { setSettings({ ...settings, enabled: e.target.checked }); setNotice(""); }} />Accept payment receipts</label>
      <p>When switched off, applicants can save their applications but cannot submit receipts. Check receiving account details before enabling collection.</p>
      <label className="field">Card renewal fee (PKR)<input type="number" min={1} max={1000000} step={1} value={settings.card_renewal_fee ?? 400} required disabled={busy} onChange={e => { setSettings({ ...settings, card_renewal_fee: Number(e.target.value) }); setNotice(""); }} /></label>
      <p>Annual fee charged to members when renewing their reporter card.</p>
      <h2>Receiving accounts</h2>{settings.accounts.map((item, index) => <fieldset key={index} className="payment-account-fields"><legend>Account {index + 1}</legend>
        <label className="field">Bank or wallet name<input value={item.name} required maxLength={100} dir="auto" disabled={busy} onChange={e => account(index, "name", e.target.value)} /></label>
        <label className="field">Account number / IBAN<input value={item.number} required maxLength={100} dir="ltr" disabled={busy} onChange={e => account(index, "number", e.target.value)} /></label>
        <label className="field">Account title<input value={item.title} required maxLength={200} dir="auto" disabled={busy} onChange={e => account(index, "title", e.target.value)} /></label>
        <button type="button" className="button secondary" disabled={busy} onClick={() => { setSettings({ ...settings, accounts: settings.accounts.filter((_, position) => position !== index) }); setNotice(""); }}>Remove account {index + 1}</button>
      </fieldset>)}
      <button type="button" className="button secondary" disabled={busy || settings.accounts.length >= 10} onClick={() => { setSettings({ ...settings, accounts: [...settings.accounts, { name: "", number: "", title: "" }] }); setNotice(""); }}>Add receiving account</button>
      <label className="field">Payment instructions<textarea value={settings.instructions} maxLength={2000} rows={5} dir="auto" disabled={busy} onChange={e => { setSettings({ ...settings, instructions: e.target.value }); setNotice(""); }} /></label>
      <button className="button primary" disabled={busy || (settings.enabled && !settings.accounts.length)}>{busy ? "Saving…" : "Save payment information"}</button>
    </form>}
  </>;
}
