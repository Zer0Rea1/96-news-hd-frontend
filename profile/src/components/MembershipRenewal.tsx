import { useEffect, useState } from "react";
import { memberRequest } from "../member-api";
import { ErrorMessage } from "./common";
type Role = { id: string; name: string; fee: number; version: number };
type Options = { roles: Role[]; paymentsEnabled: boolean; instructions: string; accounts: { name: string; number: string; title: string }[] };
export default function MembershipRenewal({ application, fee = 1000, designation, onSubmitted }: {
  application: { version: number; renewal_status?: string | null; rejection_reason: string; pending_designation?: { role: string; fee: number } | null }; fee?: number; designation: string; onSubmitted: () => void;
}) {
  const [open, setOpen] = useState(application.renewal_status === "rejected" || !!application.pending_designation);
  const [changing, setChanging] = useState(false); const [roleId, setRoleId] = useState("");
  const [options, setOptions] = useState<Options | null>(null); const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let alive = true; setError("");
    void fetch("/api/membership/options").then(async response => {
      const body = await response.json(); if (!response.ok) throw new Error(body.error || "Payment information is unavailable."); return body as Options;
    }).then(value => { if (alive) setOptions(value); }).catch(e => { if (alive) setError((e as Error).message); });
    return () => { alive = false; };
  }, [refresh]);
  async function requestChange(event: React.FormEvent) {
    event.preventDefault(); const role = options?.roles.find(role => role.id === roleId); if (!role) return;
    setBusy(true); setError("");
    try { await memberRequest("/designation-change", { method: "POST", body: JSON.stringify({ version: application.version, role_id: role.id, role_version: role.version }) }); onSubmitted(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function cancelChange() {
    setBusy(true); setError("");
    try { await memberRequest("/designation-change", { method: "DELETE", body: JSON.stringify({ version: application.version }) }); onSubmitted(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (!receipt || !["image/jpeg", "image/png", "image/webp"].includes(receipt.type) || receipt.size > 4 * 1024 * 1024) { setError("Choose a JPG, PNG or WebP receipt up to 4 MB."); return; }
    setBusy(true);
    try { const body = new FormData(); body.set("proof", receipt); body.set("version", String(application.version)); await memberRequest("/payment", { method: "POST", body }); onSubmitted(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <section className="member-renewal"><h2>Renew membership</h2>
    <p>Membership is valid for 30 days. Without an approved renewal, your e-card is revoked until renewal is approved. Your printed card expiry and profile URL stay the same.</p>
    {application.renewal_status === "pending" ? <p role="status">Your payment is under review. Membership is extended after approval. Any requested role change also takes effect after approval.</p> : !open ? <div className="application-review-actions"><button className="button primary" onClick={() => { setChanging(false); setOpen(true); }}>{application.pending_designation ? "Continue role-change payment" : "Renew membership"}</button>{!application.pending_designation && <button className="button secondary" onClick={() => { setChanging(true); setOpen(true); }}>Change designation</button>}</div> : <>
      {application.renewal_status === "rejected" && <p role="alert">Renewal rejected: {application.rejection_reason}. Upload a corrected receipt below.</p>}
      {application.pending_designation && <div className="notice"><p>Requested role: <strong dir="auto">{application.pending_designation.role}</strong></p><p>Your designation area stays unchanged. Your current role stays active until payment approval.</p><button className="button secondary" disabled={busy} onClick={() => void cancelChange()}>Cancel role change</button></div>}
      <p>Renewal requires another payment and admin approval. It adds 30 days to your current end date, or starts on approval if membership has expired.</p>
      <button className="button secondary" disabled={busy} onClick={() => { setOpen(false); setChanging(false); }}>Close payment</button>
      {changing && !application.pending_designation ? <form onSubmit={requestChange}><label className="field">New designation<select required value={roleId} disabled={busy || !options} onChange={e => setRoleId(e.target.value)}><option value="">Choose a role</option>{options?.roles.filter(role => role.name !== designation).map(role => <option key={role.id} value={role.id}>{role.name} — PKR {role.fee.toLocaleString()}</option>)}</select></label><p>Pay the selected role’s full fee. Approval changes your role and adds 30 days of membership. Your designation area, printed card expiry and profile URL stay unchanged.</p><button className="button primary" disabled={busy || !roleId}>{busy ? "Saving…" : "Continue to payment"}</button></form> : <>
      {!options ? !error && <p role="status">Loading payment information…</p> : !options.paymentsEnabled ? <p>Payment collection is currently closed. Do not send money. Contact the newsroom about your renewal.</p> : <>
        <p><strong>PKR {(application.pending_designation?.fee ?? fee).toLocaleString()} for 30 days</strong></p><p className="renewal-instructions" dir="auto">{options.instructions}</p>
        <dl>{options.accounts.map(account => <div key={account.number}><dt>{account.name}</dt><dd><bdi>{account.number}</bdi> · {account.title}</dd></div>)}</dl>
        <form onSubmit={submit}><label className="field">Payment receipt<input type="file" required accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => setReceipt(e.target.files?.[0] || null)} /></label><p>JPG, PNG or WebP, up to 4 MB. Only the administration can view your receipt.</p><button className="button primary" disabled={busy}>{busy ? "Uploading…" : application.pending_designation ? "Submit role-change receipt" : "Submit renewal receipt"}</button></form>
      </>}
    </>}
    </>}
    <ErrorMessage message={error} />{error && !options && <button className="button secondary" onClick={() => setRefresh(v => v + 1)}>Retry payment information</button>}
  </section>;
}
