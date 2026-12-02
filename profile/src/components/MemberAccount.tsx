import { useEffect, useState } from "react";
import { WhatsappLogo } from "@phosphor-icons/react";
import type { Session } from "@supabase/supabase-js";
import { Link, useNavigate } from "react-router-dom";
import { supabase, memberRequest } from "../member-api";
import { type Reporter } from "../domain";
import { Brand, ErrorMessage, formatDate } from "./common";
import MembershipRenewal from "./MembershipRenewal";
import CardRenewal from "./CardRenewal";
import ReporterCard from "./ReporterCard";
import AuthorityLetter from "./AuthorityLetter";
import { ProfileContent } from "./Profile";

type Application = { id: string; version: number; renewal_status?: string | null; card_renewal_status?: "pending" | "rejected" | null; card_rejection_reason?: string; pending_designation?: { role: string; fee: number } | null; status: "awaiting_payment" | "pending" | "approved" | "rejected"; rejection_reason: string };
type Member = { reporter: Reporter; membership: { status: string; issue_date: string; expiry_date: string; fee: number; renewal_fee?: number; card_renewal_fee?: number; currency: string }; profile_url: string };
export default function MemberAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [application, setApplication] = useState<Application | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [loaded, setLoaded] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [refresh, setRefresh] = useState(0);
  const [showPassword, setShowPassword] = useState(false); const [showEmail, setShowEmail] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [tab, setTab] = useState("membership");
  const navigate = useNavigate();
  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setReady(true); } });
    const { data } = supabase.auth.onAuthStateChange((_event, value) => { setSession(value); setPassword(""); setError(""); setNotice(""); setNeedsVerification(false); setLoaded(false); setMember(null); setApplication(null); });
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
    setShowEmail(true); setBusy(true); setError(""); setNotice("");
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          setNeedsVerification(true);
          throw new Error("Your email is not verified yet. Open Gmail or your email inbox and tap the link — or use Continue with Google above.");
        }
        if (/invalid login credentials/i.test(error.message)) {
          throw new Error("Incorrect email or password. Try again, or use Continue with Google above.");
        }
        throw error;
      }
      setNeedsVerification(false);
      navigate("/account", { replace: true });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function resendVerification() {
    if (!supabase?.auth?.resend || !email.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo: (import.meta.env.VITE_WEBSITE_ORIGIN || "https://www.96newshd.com") + "/apply" }
      });
      if (error) throw error;
      setNotice(`Verification link sent again to ${normalizedEmail}. Check your Inbox and Spam folder.`);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function loginWithGoogle() {
    if (!supabase) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/account" }
      });
      if (error) throw error;
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  async function logout() {
    setBusy(true); setError("");
    try { const { error } = await supabase!.auth.signOut(); if (error) throw error; setMember(null); setApplication(null); navigate("/login", { replace: true }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  if (!ready) return <p className="loading full-loading" role="status">Opening your account…</p>;
  return <main className="member-page"><header className="member-heading"><Brand />{session && <button className="button secondary" disabled={busy} onClick={() => void logout()}>Sign out</button>}</header>
    {!session ? <section className="member-login">
      <h1>Sign in to your profile</h1>
      <p className="member-login-help">Tap the button below and choose your Gmail / Google account.</p>
      <ErrorMessage message={error} />
      {notice && <p className="notice" role="status">{notice}</p>}
      {needsVerification && email.trim() && supabase?.auth?.resend && (
        <div className="member-login-recovery">
          <button type="button" className="button secondary" disabled={busy} onClick={() => void resendVerification()}>
            {busy ? "Sending…" : "Resend verification email"}
          </button>
        </div>
      )}
      <button type="button" className="google-auth-btn" disabled={!supabase || busy} onClick={() => void loginWithGoogle()}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
        </svg>
        <span>{busy ? "Opening Google…" : "Continue with Google"}</span>
      </button>
      <details className="email-alt" open={showEmail} onToggle={e => setShowEmail(e.currentTarget.open)}>
        <summary>No Google account? Use email &amp; password</summary>
        <form onSubmit={login}>
          <label className="field">Email address<input type="email" dir="ltr" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label className="field">Password<input type={showPassword ? "text" : "password"} dir="ltr" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
          <label className="checkbox-field member-password-toggle"><input type="checkbox" checked={showPassword} onChange={e => setShowPassword(e.target.checked)} /><span>Show password</span></label>
          <button className="button primary member-signin-btn" disabled={!supabase || busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </details>
      {!supabase && <p className="notice">Member sign-in has not been configured yet.</p>}
      <p className="member-apply-link">New here? <a href={(import.meta.env.VITE_WEBSITE_ORIGIN || "https://www.96newshd.com") + "/apply"}>Apply for membership</a></p>
    </section>
    : <><ErrorMessage message={error} />{!loaded ? <p role="status">Loading membership…</p> : member ? <>
      <nav className="member-tabs" aria-label="Member account">{[["membership", "Membership"], ["profile", "E-profile"], ["card", "E-card"], ["authority-letter", "E-authority letter"]].map(([value, label]) => <button className="button secondary" key={value} aria-current={tab === value ? "page" : undefined} onClick={() => setTab(value)}>{label}</button>)}</nav>
      {tab === "membership" && <section className="member-details"><h1>Your membership</h1><p>{member.reporter.name}</p><dl><div><dt>Status</dt><dd>{member.membership.status}</dd></div><div><dt>Designation</dt><dd>{member.reporter.designation}</dd></div><div><dt>Designation area</dt><dd>{member.reporter.city}</dd></div><div><dt>Membership started</dt><dd>{formatDate(member.membership.issue_date)}</dd></div><div><dt>Membership expires</dt><dd>{formatDate(member.membership.expiry_date)}</dd></div><div><dt>Card expires</dt><dd>{formatDate(member.reporter.expiry_date)}</dd></div><div><dt>Approved fee</dt><dd>PKR {member.membership.fee.toLocaleString()}</dd></div><div><dt>Renewal fee</dt><dd>PKR {(member.membership.renewal_fee ?? 1000).toLocaleString()}</dd></div><div><dt>Card renewal fee</dt><dd>PKR {(member.membership.card_renewal_fee ?? 400).toLocaleString()}</dd></div></dl><p>Membership lasts 30 days from approval. The card has a separate 1-year expiry. An approved renewal extends membership by 30 days. It does not change your card’s 1-year expiry.</p><a className="button primary" href={member.profile_url}>Open public profile</a>{application && <MembershipRenewal application={application} fee={member.membership.renewal_fee ?? 1000} designation={member.reporter.designation} onSubmitted={() => setRefresh(v => v + 1)} />}{application && <CardRenewal application={application} expiryDate={member.reporter.expiry_date} fee={member.membership.card_renewal_fee ?? 400} onSubmitted={() => setRefresh(v => v + 1)} />}</section>}
      {tab === "profile" && <ProfileContent reporter={member.reporter} preview />}
      {tab === "card" && <section><h1>Your e-card</h1><ReporterCard reporter={member.reporter} language="en" />{application && <CardRenewal application={application} expiryDate={member.reporter.expiry_date} fee={member.membership.card_renewal_fee ?? 400} onSubmitted={() => setRefresh(v => v + 1)} />}</section>}
      {tab === "authority-letter" && <AuthorityLetter reporter={member.reporter} membershipStatus={member.membership.status}>{application && <MembershipRenewal application={application} fee={member.membership.renewal_fee ?? 1000} designation={member.reporter.designation} onSubmitted={() => setRefresh(v => v + 1)} />}{application && <CardRenewal application={application} expiryDate={member.reporter.expiry_date} fee={member.membership.card_renewal_fee ?? 400} onSubmitted={() => setRefresh(v => v + 1)} />}</AuthorityLetter>}
    </> : <section className="member-details"><h1>{application?.status === "pending" ? "Payment under review" : application?.status === "rejected" ? "Payment rejected" : "Complete your application"}</h1><p>{application?.status === "pending" ? "The newsroom is checking your receipt. Your e-profile and e-card will be available after approval." : application?.rejection_reason || "Finish the application and payment steps on the main website."}</p>{application && <p>Application: {application.id}</p>}<a className="button primary" href={(import.meta.env.VITE_WEBSITE_ORIGIN || "https://www.96newshd.com") + "/apply"}>Application portal</a><button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Check again</button></section>}</>}
    <a className="member-support" href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp support: 0313-8687435"><WhatsappLogo size={25} aria-hidden="true" /><span>WhatsApp support<small>0313-8687435</small></span></a>
    <footer className="member-footer"><Link to="/login">Member account</Link><span>96 News HD · ہر خبر باوثوق</span></footer>
  </main>;
}
