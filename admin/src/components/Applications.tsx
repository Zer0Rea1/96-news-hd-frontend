import { useEffect, useState } from "react";
import { request } from "../api";
import { ErrorMessage } from "./common";
import { profileUrl } from "../domain";

type Application = {
  id: string; email: string; fee: number; status: "awaiting_payment" | "pending" | "approved" | "rejected";
  details: { name: string; phone: string; cnic: string; address: string; role: string; designation_area: string; province: string; district: string; tehsil: string; city: string };
  version: number; rejection_reason: string; reporter_id: string | null; created_at: string;
};
const statusLabels = { awaiting_payment: "Awaiting payment", pending: "Needs review", approved: "Approved", rejected: "Rejected" };
export default function Applications() {
  const [rows, setRows] = useState<Application[]>([]); const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1); const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Application | null>(null);
  const [receipt, setReceipt] = useState(""); const [photo, setPhoto] = useState("");
  const [father, setFather] = useState(""); const [reason, setReason] = useState("");
  const [decision, setDecision] = useState("approve");
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  useEffect(() => {
    let alive = true; setLoading(true); setError("");
    void request<{ applications: Application[]; total: number }>(`/admin/applications?page=${page}`).then(data => {
      if (alive) { setRows(data.applications); setTotal(data.total); }
    }).catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, refresh]);
  function select(application: Application) { setSelected(application); setReceipt(""); setPhoto(""); setFather(""); setReason(""); setError(""); setDecision("approve"); }
  async function showImage(kind: "proof" | "photo") {
    setBusy(true); setError("");
    try { const { url } = await request<{ url: string }>(`/admin/applications/${selected!.id}/proof?kind=${kind}`); if (kind === "proof") setReceipt(url); else setPhoto(url); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function review(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await request<Application>(`/admin/applications/${selected!.id}/decision`, { method: "POST", body: JSON.stringify(decision === "approve" ? { decision, version: selected!.version, father_name: father.trim() } : { decision, version: selected!.version, reason: reason.trim() }) });
      setSelected(result); setReceipt(""); setPhoto(""); setRefresh(value => value + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <>
    <div className="page-heading"><div><h1>Applications</h1><p>Check the receipt and confirm payment before issuing a 30-day membership.</p></div><button className="button secondary" disabled={loading || busy} onClick={() => { setSelected(null); setRefresh(value => value + 1); }}>Refresh</button></div>
    <ErrorMessage message={error} />
    {selected && <section className="application-inspector" aria-labelledby="application-title"><div className="page-heading"><h2 id="application-title">{selected.details.name}</h2><button className="button secondary" disabled={busy} onClick={() => setSelected(null)}>Close review</button></div>
      <p>{statusLabels[selected.status]}</p><dl>{[["Email", selected.email], ["Phone", selected.details.phone], ["CNIC", selected.details.cnic], ["Address", selected.details.address], ["Designation", selected.details.role], ["Designation area", selected.details.designation_area], ["Location", [selected.details.province, selected.details.district, selected.details.tehsil, selected.details.city].filter(Boolean).join(" / ")], ["Expected fee", `PKR ${selected.fee.toLocaleString()}`]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}</dl>
      <div className="application-review-actions"><button className="button secondary" disabled={busy || selected.status === "awaiting_payment"} onClick={() => void showImage("proof")}>View receipt</button><button className="button secondary" disabled={busy} onClick={() => void showImage("photo")}>View portrait</button></div>
      {receipt && <img className="application-receipt" src={receipt} referrerPolicy="no-referrer" alt="Private payment receipt. Reload receipt if this link expires." />}
      {photo && <img className="application-portrait" src={photo} referrerPolicy="no-referrer" alt="Applicant portrait" />}
      {selected.status === "pending" && <form className="application-decision" onSubmit={review}><label className="field">Decision<select value={decision} onChange={e => setDecision(e.target.value)} disabled={busy}><option value="approve">Approve payment and create profile</option><option value="reject">Reject payment</option></select></label>
        {decision === "approve" ? <><label className="field">Father’s name for the reporter card<input value={father} onChange={e => setFather(e.target.value)} required maxLength={100} dir="auto" disabled={busy} /></label><p>Verify the actual bank or wallet transaction. Approval activates the profile and starts a 30-day membership today. Existing reporter records are never overwritten.</p></> : <label className="field">Reason shown to applicant<textarea value={reason} onChange={e => setReason(e.target.value)} required maxLength={1000} rows={3} disabled={busy} /></label>}
        <label className="application-check"><input key={`${selected.id}-${decision}`} type="checkbox" required disabled={busy} />{decision === "approve" ? "I verified the payment against the receiving account." : "I checked the receipt and provided a reason."}</label>
        <button className="button primary" disabled={busy}>{busy ? "Saving…" : decision === "approve" ? "Approve and issue membership" : "Reject payment"}</button>
      </form>}
      {selected.rejection_reason && <p>Rejection reason: {selected.rejection_reason}</p>}
      {selected.reporter_id && <a className="button secondary" href={profileUrl(selected.reporter_id)} target="_blank" rel="noreferrer">Open permanent profile</a>}
    </section>}
    <section className="directory-panel" aria-label="Membership applications">
      {loading ? <p className="loading" role="status">Loading applications…</p> : !rows.length ? <div className="empty-state"><h2>No applications yet</h2><p>Applications will appear after verified signup.</p></div> : <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Designation</th><th>Area</th><th>Fee</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><strong dir="auto">{row.details.name}</strong><br />{row.email}</td><td dir="auto">{row.details.role}</td><td dir="auto">{row.details.designation_area}</td><td>PKR {row.fee.toLocaleString()}</td><td>{statusLabels[row.status]}</td><td><button className="button secondary" disabled={busy} onClick={() => select(row)}>Review</button></td></tr>)}</tbody></table></div>}
      <div className="application-review-actions"><button className="button secondary" disabled={loading || busy || page === 1} onClick={() => { setSelected(null); setPage(page - 1); }}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / 50))}</span><button className="button secondary" disabled={loading || busy || page * 50 >= total} onClick={() => { setSelected(null); setPage(page + 1); }}>Next</button></div>
    </section>
  </>;
}
