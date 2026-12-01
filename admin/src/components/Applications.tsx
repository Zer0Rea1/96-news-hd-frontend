import { useEffect, useState } from "react";
import { request } from "../api";
import { ErrorMessage } from "./common";
import { profileUrl } from "../domain";

type Application = {
  id: string; email: string; fee: number; renewal_fee?: number; card_renewal_fee?: number; status: "awaiting_payment" | "pending" | "approved" | "rejected";
  details: { name: string; father_name?: string; date_of_birth?: string; qualification?: string; phone: string; cnic: string; address: string; role: string; designation_area: string; province: string; district: string; tehsil: string; city: string };
  pending_designation?: { role: string; fee: number } | null;
  renewal_status?: "pending" | "rejected" | null;
  card_renewal_status?: "pending" | "rejected" | null;
  card_rejection_reason?: string;
  version: number; rejection_reason: string; reporter_id: string | null; created_at: string;
};
const statusLabels = { awaiting_payment: "Awaiting payment", pending: "Needs review", approved: "Approved", rejected: "Rejected" };
export default function Applications() {
  const [rows, setRows] = useState<Application[]>([]); const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1); const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Application | null>(null);
  const [receipt, setReceipt] = useState(""); const [cardReceipt, setCardReceipt] = useState(""); const [photo, setPhoto] = useState("");
  const [reason, setReason] = useState(""); const [cardReason, setCardReason] = useState("");
  const [waiver, setWaiver] = useState(false); const [waiverReason, setWaiverReason] = useState("");
  const [decision, setDecision] = useState("approve"); const [cardDecision, setCardDecision] = useState("approve");
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  useEffect(() => {
    let alive = true; setLoading(true); setError("");
    void request<{ applications: Application[]; total: number }>(`/admin/applications?page=${page}`).then(data => {
      if (alive) { setRows(data.applications); setTotal(data.total); }
    }).catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, refresh]);
  function select(application: Application) { setSelected(application); setReceipt(""); setCardReceipt(""); setPhoto(""); setReason(""); setCardReason(""); setError(""); setDecision("approve"); setCardDecision("approve"); setWaiver(false); setWaiverReason(""); }
  async function showImage(kind: "proof" | "photo" | "card_proof") {
    setBusy(true); setError("");
    try {
      const { url } = await request<{ url: string }>(`/admin/applications/${selected!.id}/proof?kind=${kind}`);
      if (kind === "proof") setReceipt(url);
      else if (kind === "card_proof") setCardReceipt(url);
      else setPhoto(url);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function review(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await request<Application>(`/admin/applications/${selected!.id}/decision`, { method: "POST", body: JSON.stringify(decision === "approve" ? { decision, version: selected!.version } : { decision, version: selected!.version, reason: reason.trim() }) });
      setSelected(result); setReceipt(""); setPhoto(""); setRefresh(value => value + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function reviewCard(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await request<Application>(`/admin/applications/${selected!.id}/card-decision`, {
        method: "POST",
        body: JSON.stringify(cardDecision === "approve" ? { decision: cardDecision, version: selected!.version } : { decision: cardDecision, version: selected!.version, reason: cardReason.trim() })
      });
      setSelected(result); setCardReceipt(""); setRefresh(value => value + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function renewWithoutPayment(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await request<Application>(`/admin/applications/${selected!.id}/renew`, { method: "POST", body: JSON.stringify({ version: selected!.version, reason: waiverReason.trim() }) });
      setSelected(result); setWaiver(false); setWaiverReason(""); setRefresh(value => value + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <>
    <div className="page-heading"><div><h1>Applications</h1><p>Check the receipt and confirm payment before issuing a 30-day membership or card renewal.</p></div><button className="button secondary" disabled={loading || busy} onClick={() => { setSelected(null); setRefresh(value => value + 1); }}>Refresh</button></div>
    <ErrorMessage message={error} />
    {selected && <section className="application-inspector" aria-labelledby="application-title"><div className="page-heading"><h2 id="application-title">{selected.details.name}</h2><button className="button secondary" disabled={busy} onClick={() => setSelected(null)}>Close review</button></div>
      {selected.pending_designation && <div className="notice"><h3>Paid role-change request</h3><p>Current role: <bdi>{selected.details.role}</bdi><br />Requested role: <bdi>{selected.pending_designation.role}</bdi><br />Required payment: PKR {selected.pending_designation.fee.toLocaleString()}</p><p>Approval changes only the role and adds 30 days. Designation area, printed card expiry and profile URL stay unchanged.</p></div>}
      {selected.card_renewal_status === "pending" && <div className="notice"><h3>Card renewal request</h3><p>The applicant requested 1-year card extension (PKR {(selected.card_renewal_fee ?? 400).toLocaleString()}). Approval extends card expiry by 1 year.</p></div>}
      <p>{selected.card_renewal_status === "pending" ? "Card renewal: Needs review" : selected.renewal_status ? `Renewal: ${statusLabels[selected.renewal_status]}` : statusLabels[selected.status]}</p><dl>{[["Father’s name", selected.details.father_name || "Not provided — applicant must complete this field"], ["Date of birth", selected.details.date_of_birth || "Not provided"], ["Qualification", selected.details.qualification || "Not provided"], ["Email", selected.email], ["Phone", selected.details.phone], ["CNIC", selected.details.cnic], ["Address", selected.details.address], ["Designation", selected.details.role], ["Designation area", selected.details.designation_area], ["Location", [selected.details.province, selected.details.district, selected.details.tehsil, selected.details.city].filter(Boolean).join(" / ")], ["Expected fee", `PKR ${(selected.pending_designation?.fee ?? (selected.card_renewal_status === "pending" ? (selected.card_renewal_fee ?? 400) : (selected.status === "approved" || selected.renewal_status ? (selected.renewal_fee ?? 1000) : selected.fee))).toLocaleString()}`]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}</dl>
      <div className="application-review-actions">
        <button className="button secondary" disabled={busy || selected.status === "awaiting_payment"} onClick={() => void showImage("proof")}>View receipt</button>
        {selected.card_renewal_status && <button className="button secondary" disabled={busy} onClick={() => void showImage("card_proof")}>View card receipt</button>}
        <button className="button secondary" disabled={busy} onClick={() => void showImage("photo")}>View portrait</button>
      </div>
      {receipt && <img className="application-receipt" src={receipt} referrerPolicy="no-referrer" alt="Private payment receipt. Reload receipt if this link expires." />}
      {cardReceipt && <img className="application-receipt" src={cardReceipt} referrerPolicy="no-referrer" alt="Private card renewal payment receipt." />}
      {photo && <img className="application-portrait" src={photo} referrerPolicy="no-referrer" alt="Applicant portrait" />}
      {(selected.status === "pending" || selected.renewal_status === "pending") && <form className="application-decision" onSubmit={review}><label className="field">Decision<select value={decision} onChange={e => setDecision(e.target.value)} disabled={busy}><option value="approve">Approve payment</option><option value="reject">Reject payment</option></select></label>
        {decision === "approve" ? <p>{selected.status === "approved" ? "Approval renews membership for 30 days and restores an e-card revoked for unpaid membership. The card’s printed expiry and profile URL stay the same." : "Approval uses the applicant’s saved father’s name, issues a card valid for 1 year and starts a separate 30-day membership."} Verify the bank or wallet transaction before approving.</p> : <label className="field">Reason shown to applicant<textarea value={reason} onChange={e => setReason(e.target.value)} required maxLength={1000} rows={3} disabled={busy} /></label>}
        <label className="application-check"><input key={`${selected.id}-${decision}`} type="checkbox" required disabled={busy} />{decision === "approve" ? "I verified the payment against the receiving account." : "I checked the receipt and provided a reason."}</label>
        <button className="button primary" disabled={busy || (decision === "approve" && (selected.status !== "approved" && !selected.details.father_name?.trim()))}>{busy ? "Saving…" : decision === "approve" ? "Approve and issue membership" : "Reject payment"}</button>
      </form>}
      {selected.card_renewal_status === "pending" && <form className="application-decision" onSubmit={reviewCard}>
        <h3>Review card renewal payment</h3>
        <label className="field">Decision<select value={cardDecision} onChange={e => setCardDecision(e.target.value)} disabled={busy}><option value="approve">Approve card renewal</option><option value="reject">Reject card renewal</option></select></label>
        {cardDecision === "approve" ? <p>Approval extends the member’s card expiry date by 1 year. Verify the card renewal payment (PKR {(selected.card_renewal_fee ?? 400).toLocaleString()}) before approving.</p> : <label className="field">Reason shown to applicant<textarea value={cardReason} onChange={e => setCardReason(e.target.value)} required maxLength={1000} rows={3} disabled={busy} /></label>}
        <label className="application-check"><input key={`${selected.id}-card-${cardDecision}`} type="checkbox" required disabled={busy} />{cardDecision === "approve" ? "I verified the card renewal payment against the receiving account." : "I checked the receipt and provided a reason."}</label>
        <button className="button primary" disabled={busy}>{busy ? "Saving…" : cardDecision === "approve" ? "Approve card renewal (+1 year)" : "Reject card renewal"}</button>
      </form>}
      {selected.rejection_reason && <p>Rejection reason: {selected.rejection_reason}</p>}
      {selected.card_rejection_reason && <p>Card renewal rejection reason: {selected.card_rejection_reason}</p>}
      {selected.status === "approved" && <div className="application-decision">
        {!waiver ? <><button className="button secondary" disabled={busy || selected.renewal_status === "pending" || !!selected.pending_designation} onClick={() => setWaiver(true)}>Renew membership without payment</button>{(selected.renewal_status === "pending" || selected.pending_designation) && <p>Resolve the pending payment or change request before granting a free renewal.</p>}</> : <form onSubmit={renewWithoutPayment}><h3>Grant 30 days without payment</h3><p>This adds 30 days to the current membership end date, or starts today if expired. The printed card expiry stays unchanged. This action is recorded as a payment waiver.</p><label className="field">Reason for free renewal<textarea required maxLength={1000} rows={2} value={waiverReason} disabled={busy} onChange={e => setWaiverReason(e.target.value)} /></label><label className="application-check"><input type="checkbox" required disabled={busy} />I authorize this renewal without collecting payment.</label><div className="application-review-actions"><button className="button primary" disabled={busy}>{busy ? "Renewing…" : "Confirm free renewal"}</button><button className="button secondary" type="button" disabled={busy} onClick={() => setWaiver(false)}>Cancel</button></div></form>}
      </div>}
      {selected.reporter_id && <a className="button secondary" href={profileUrl(selected.reporter_id)} target="_blank" rel="noreferrer">Open permanent profile</a>}
    </section>}
    <section className="directory-panel" aria-label="Membership applications">
      {loading ? <p className="loading" role="status">Loading applications…</p> : !rows.length ? <div className="empty-state"><h2>No applications yet</h2><p>Applications will appear after verified signup.</p></div> : <div className="table-scroll"><table><thead><tr><th>Applicant</th><th>Designation</th><th>Area</th><th>Fee</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><strong dir="auto">{row.details.name}</strong><br />{row.email}</td><td dir="auto">{row.details.role}</td><td dir="auto">{row.details.designation_area}</td><td>PKR {(row.pending_designation?.fee ?? (row.card_renewal_status === "pending" ? (row.card_renewal_fee ?? 400) : (row.status === "approved" || row.renewal_status ? (row.renewal_fee ?? 1000) : row.fee))).toLocaleString()}</td><td>{row.card_renewal_status === "pending" ? "Card renewal: Needs review" : row.card_renewal_status === "rejected" ? "Card renewal: Rejected" : row.renewal_status ? `Renewal: ${statusLabels[row.renewal_status]}` : statusLabels[row.status]}</td><td><button className="button secondary" disabled={busy} onClick={() => select(row)}>Review</button></td></tr>)}</tbody></table></div>}
      <div className="application-review-actions"><button className="button secondary" disabled={loading || busy || page === 1} onClick={() => { setSelected(null); setPage(page - 1); }}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / 50))}</span><button className="button secondary" disabled={loading || busy || page * 50 >= total} onClick={() => { setSelected(null); setPage(page + 1); }}>Next</button></div>
    </section>
  </>;
}

