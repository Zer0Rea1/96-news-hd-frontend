import { useEffect, useState } from "react";
import { request } from "../api";
import { ErrorMessage } from "./common";
type Role = { id: string; name: string; level: "province" | "district" | "tehsil" | "city"; fixed_province: string | null; fee: number; renewal_fee?: number; active: boolean; version: number };
const empty = { name: "", level: "city" as Role["level"], fixed_province: null as string | null, fee: 4000, renewal_fee: 1000, active: true };
const provinces = ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Azad Kashmir", "Gilgit Baltistan", "Islamabad"];
export default function MembershipRoles() {
  const [roles, setRoles] = useState<Role[]>([]); const [editing, setEditing] = useState<Role | null>(null);
  const [form, setForm] = useState(empty); const [open, setOpen] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let alive = true; setLoading(true);
    void request<{ roles: Role[] }>("/admin/membership/roles").then(data => { if (alive) setRoles(data.roles); }).catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [refresh]);
  function edit(role: Role | null) { setEditing(role); setForm(role ? { name: role.name, level: role.level, fixed_province: role.fixed_province, fee: role.fee, renewal_fee: role.renewal_fee ?? 1000, active: role.active } : empty); setOpen(true); setError(""); }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { await request(`/admin/membership/roles${editing ? `/${editing.id}` : ""}`, { method: editing ? "PUT" : "POST", body: JSON.stringify({ ...form, ...(editing ? { version: editing.version } : {}) }) }); setOpen(false); setRefresh(value => value + 1); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <><div className="page-heading"><div><h1>Membership roles</h1><p>Choose the designation area, initial fee and renewal fee for each role. Existing applications keep their submitted role and price.</p></div><button className="button primary" disabled={busy} onClick={() => edit(null)}>Add role</button></div><ErrorMessage message={error} />
    {open && <section className="application-inspector"><h2>{editing ? "Edit role" : "New role"}</h2><form className="application-decision" onSubmit={save}>
      <label className="field">Role name<input autoFocus value={form.name} required maxLength={100} dir="auto" disabled={busy} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
      <label className="field">Designation area level<select value={form.level} disabled={busy} onChange={e => setForm({ ...form, level: e.target.value as Role["level"] })}><option value="province">Province — province only</option><option value="district">District — province then district</option><option value="tehsil">Tehsil — province, district then tehsil</option><option value="city">City — province, district then city</option></select></label>
      <label className="field">Fixed province<select value={form.fixed_province || ""} disabled={busy} onChange={e => setForm({ ...form, fixed_province: e.target.value || null })}><option value="">Applicant chooses</option>{provinces.map(province => <option key={province}>{province}</option>)}</select></label>
      <p>A province-level role with a fixed province skips area questions. Other levels still ask for the district, tehsil or city.</p>
      <label className="field">Initial Fee (PKR)<input type="number" min={1} max={1000000} step={1} value={form.fee} required disabled={busy} onChange={e => setForm({ ...form, fee: Number(e.target.value) })} /></label>
      <label className="field">Renewal Fee (PKR)<input type="number" min={1} max={1000000} step={1} value={form.renewal_fee} required disabled={busy} onChange={e => setForm({ ...form, renewal_fee: Number(e.target.value) })} /></label>
      <label className="application-check"><input type="checkbox" checked={form.active} disabled={busy} onChange={e => setForm({ ...form, active: e.target.checked })} />Available for new applications</label>
      <div className="application-review-actions"><button className="button primary" disabled={busy}>{busy ? "Saving…" : "Save role"}</button><button className="button secondary" type="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button></div>
    </form></section>}
    <section className="directory-panel" aria-label="Membership role catalog">{loading ? <p className="loading" role="status">Loading roles…</p> : !roles.length ? <div className="empty-state"><h2>No roles yet</h2><p>Add the first designation and fee.</p></div> : <div className="table-scroll"><table><thead><tr><th>Role</th><th>Area level</th><th>Fixed province</th><th>Initial Price</th><th>Renewal Fee</th><th>Availability</th><th>Action</th></tr></thead><tbody>{roles.map(role => <tr key={role.id}><td dir="auto">{role.name}</td><td>{role.level}</td><td>{role.fixed_province || "Applicant chooses"}</td><td>PKR {role.fee.toLocaleString()}</td><td>PKR {(role.renewal_fee ?? 1000).toLocaleString()}</td><td>{role.active ? "Available" : "Hidden"}</td><td><button className="button secondary" disabled={busy} onClick={() => edit(role)}>Edit</button></td></tr>)}</tbody></table></div>}</section>
  </>;
}
