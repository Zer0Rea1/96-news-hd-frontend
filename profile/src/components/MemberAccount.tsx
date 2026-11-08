import { useEffect, useState } from "react";
import { WhatsappLogo } from "@phosphor-icons/react";
import type { Session } from "@supabase/supabase-js";
import { Link, useNavigate } from "react-router-dom";
import { supabase, memberRequest } from "../member-api";
import { type Reporter } from "../domain";
import { Brand, ErrorMessage, formatDate } from "./common";
import MembershipRenewal from "./MembershipRenewal";
import ReporterCard from "./ReporterCard";
import { ProfileContent } from "./Profile";

type Application = { id: string; version: number; renewal_status?: string | null; pending_designation?: { role: string; fee: number } | null; status: "awaiting_payment" | "pending" | "approved" | "rejected"; rejection_reason: string };
type Member = { reporter: Reporter; membership: { status: string; issue_date: string; expiry_date: string; fee: number; currency: string }; profile_url: string };
export default function MemberAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [application, setApplication] = useState<Application | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [loaded, setLoaded] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState("membership");
  const navigate = useNavigate();
  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setReady(true); } });
    const { data } = supabase.auth.onAuthStateChange((_event, value) => { setSession(value); setPassword(""); setError(""); setLoaded(false); setMember(null); setApplication(null); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!session) return;
    let alive = true; setLoaded(false); setError("");
    void memberRequest<Application | null>("/application").then(async application => {
      const profile = application?.status === "approved" ? await memberRequest<Member>("/profile") : null;
      if (alive) { setApplication(application); setMember(profile); }
    }).catch(e => { if (alive) setError((e as Error).message); }).finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, [session, refresh]);
  async function login(event: React.FormEvent) {
    event.preventDefault(); if (!supabase) return;
    setBusy(true); setError("");
    try { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; navigate("/account", { replace: true }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setError("");
    try { const { error } = await supabase!.auth.signOut(); if (error) throw error; setMember(null); setApplication(null); navigate("/login", { replace: true }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  if (!ready) return <p className="loading full-loading" role="status">Opening your account…</p>;
  return <main className="member-page"><header className="member-heading"><Brand />{session && <button className="button secondary" disabled={busy} onClick={() => void logout()}>Sign out</button>}</header>
    <ErrorMessage message={error} />
    {!session ? <section className="member-login"><h1>Member sign in</h1><p>Use the email and password from your application. Your profile becomes available after payment approval.</p>
      <form onSubmit={login}><label className="field">Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label><label className="field">Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label><button className="button primary" disabled={!supabase || busy}>{busy ? "Signing in…" : "Sign in"}</button></form>
      {!supabase && <p className="notice">Member sign-in has not been configured yet.</p>}<p><a href={(import.meta.env.VITE_WEBSITE_ORIGIN || "https://www.96newshd.com") + "/apply"}>Apply for membership</a></p></section>
    : !loaded ? <p role="status">Loading membership…</p> : member ? <>
      <nav className="member-tabs" aria-label="Member account">{[["membership", "Membership"], ["profile", "E-profile"], ["card", "E-card"]].map(([value, label]) => <button className="button secondary" key={value} aria-current={tab === value ? "page" : undefined} onClick={() => setTab(value)}>{label}</button>)}</nav>
      {tab === "membership" && <section className="member-details"><h1>Your membership</h1><p>{member.reporter.name}</p><dl><div><dt>Status</dt><dd>{member.membership.status}</dd></div><div><dt>Designation</dt><dd>{member.reporter.designation}</dd></div><div><dt>Designation area</dt><dd>{member.reporter.city}</dd></div><div><dt>Membership started</dt><dd>{formatDate(member.membership.issue_date)}</dd></div><div><dt>Membership expires</dt><dd>{formatDate(member.membership.expiry_date)}</dd></div><div><dt>Card expires</dt><dd>{formatDate(member.reporter.expiry_date)}</dd></div><div><dt>Approved fee</dt><dd>PKR {member.membership.fee.toLocaleString()}</dd></div></dl><p>Membership lasts 30 days from approval. The card has a separate 1-year expiry. An approved renewal extends membership by 30 days. It does not change your card’s 1-year expiry.</p><a className="button primary" href={member.profile_url}>Open public profile</a>{application && <MembershipRenewal application={application} fee={member.membership.fee} designation={member.reporter.designation} onSubmitted={() => setRefresh(v => v + 1)} />}</section>}
      {tab === "profile" && <ProfileContent reporter={member.reporter} preview />}
      {tab === "card" && <section><h1>Your e-card</h1><ReporterCard reporter={member.reporter} language="en" /></section>}
    </> : <section className="member-details"><h1>{application?.status === "pending" ? "Payment under review" : application?.status === "rejected" ? "Payment rejected" : "Complete your application"}</h1><p>{application?.status === "pending" ? "The newsroom is checking your receipt. Your e-profile and e-card will be available after approval." : application?.rejection_reason || "Finish the application and payment steps on the main website."}</p>{application && <p>Application: {application.id}</p>}<a className="button primary" href={(import.meta.env.VITE_WEBSITE_ORIGIN || "https://www.96newshd.com") + "/apply"}>Application portal</a><button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Check again</button></section>}
    <a className="member-support" href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp support: 0313-8687435"><WhatsappLogo size={25} aria-hidden="true" /><span>WhatsApp support<small>0313-8687435</small></span></a>
    <footer className="member-footer"><Link to="/login">Member account</Link><span>96 News HD · ہر خبر باوثوق</span></footer>
  </main>;
}
