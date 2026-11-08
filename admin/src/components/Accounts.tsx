import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api";
import { profileUrl } from "../domain";
import { ErrorMessage } from "./common";
type Account = {
  id: string; email: string | null; phone: string | null; email_verified: boolean; owner: boolean;
  created_at: string; last_sign_in_at: string | null; application_status: string | null; renewal_status: string | null;
  reporter_id: string | null; name: string | null; membership_status: string | null;
  membership_expires_at: string | null; card_status: string | null; card_expiry_date: string | null;
};
const labels: Record<string, string> = { awaiting_payment: "Awaiting payment", pending: "Needs review", approved: "Approved", rejected: "Rejected" };
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("en-GB") : "—";
export default function Accounts() {
  const [deleting, setDeleting] = useState(false); const [selected, setSelected] = useState<Account | null>(null); const [confirm, setConfirm] = useState("");
  const [page, setPage] = useState(1); const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState<Account[]>([]); const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => {
    let alive = true; setLoading(true); setError("");
    void request<{ accounts: Account[]; total: number }>(`/admin/accounts?page=${page}`).then(data => {
      if (alive) { setRows(data.accounts); setTotal(data.total); }
    }).catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, refresh]);
  async function remove(event: React.FormEvent) {
    event.preventDefault(); if (!selected || confirm !== (selected.email || selected.id)) return;
    setDeleting(true); setError("");
    try { await request(`/admin/accounts/${selected.id}`, { method: "DELETE" }); setSelected(null); setConfirm(""); setRefresh(v => v + 1); }
    catch (e) { setError((e as Error).message); } finally { setDeleting(false); }
  }
  return <>
    <div className="page-heading"><div><h1>Accounts</h1><p>Every signup, including unverified emails and unfinished applications.</p></div><button className="button secondary" disabled={loading} onClick={() => setRefresh(v => v + 1)}>Refresh</button></div>
    <ErrorMessage message={error} />
    {selected && <section className="application-inspector"><h2>Delete account?</h2><p>This permanently deletes the login for <strong>{selected.email || selected.id}</strong>. Reporter profiles, printed links and application/payment history are retained. This cannot be undone.</p><form onSubmit={remove}><label className="field">Type {selected.email || selected.id} to confirm<input value={confirm} onChange={e => setConfirm(e.target.value)} disabled={deleting} autoComplete="off" /></label><div className="application-review-actions"><button className="button secondary" type="button" disabled={deleting} onClick={() => { setSelected(null); setConfirm(""); }}>Cancel</button><button className="button danger" disabled={deleting || confirm !== (selected.email || selected.id)}>{deleting ? "Deleting…" : "Delete account permanently"}</button></div></form></section>}

    <section className="directory-panel" aria-label="All accounts">
      {loading ? <p className="loading" role="status">Loading accounts…</p> : error ? <p className="empty-state">Accounts could not be loaded. Use Refresh to try again.</p> : !rows.length ? <p className="empty-state">No accounts on this page.</p> : <div className="table-scroll"><table><thead><tr><th>Account</th><th>Email</th><th>Phone</th><th>Application</th><th>Membership</th><th>E-card</th><th>Joined / last sign-in</th><th>Actions</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}>
        <td>{row.name && <strong dir="auto">{row.name}<br /></strong>}{row.email || row.phone || row.id}{row.owner && <small> · Owner</small>}</td>
        <td>{row.email_verified ? "Verified" : "Unverified"}</td><td>{row.phone ? <a href={`tel:${row.phone.replace(/[^0-9+]/g, "")}`}>{row.phone}</a> : "Not provided"}</td>
        <td>{row.owner ? "—" : row.renewal_status ? `Renewal: ${labels[row.renewal_status]}` : row.application_status ? labels[row.application_status] : "Not started"}{row.application_status && <><br /><Link to="/admin/applications">View applications</Link></>}</td>
        <td>{row.membership_status || "—"}{row.membership_expires_at && <><br />Ends {date(row.membership_expires_at)}</>}</td>
        <td>{row.card_status || "Not issued"}{row.card_expiry_date && <><br />Expires {date(row.card_expiry_date)}</>}{row.reporter_id && <><br /><a href={profileUrl(row.reporter_id)} target="_blank" rel="noreferrer">Public profile</a></>}</td>
        <td>{date(row.created_at)}<br />{row.last_sign_in_at ? date(row.last_sign_in_at) : "Never signed in"}</td><td>{row.owner ? "Protected owner" : <button className="button secondary danger-text" disabled={deleting} onClick={() => { setSelected(row); setConfirm(""); setError(""); }}>Delete account</button>}</td>
      </tr>)}</tbody></table></div>}
      <div className="application-review-actions"><button className="button secondary" disabled={loading || page === 1} onClick={() => setPage(v => v - 1)}>Previous</button><span>{total} accounts · Page {page} of {Math.max(1, Math.ceil(total / 50))}</span><button className="button secondary" disabled={loading || !!error || page * 50 >= total} onClick={() => setPage(v => v + 1)}>Next</button></div>
    </section>
  </>;
}
