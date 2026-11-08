"use client";
import { useEffect, useRef, useState } from 'react';
import ApplicationForm from './ApplicationForm';
import { supabase, memberRequest } from '../lib/member';
import { validateApplicationPhoto, applicationRoleLabel } from '../lib/application';

export default function ApplicationFlow() {
  const [stage, setStage] = useState('form');
  const stepRef = useRef(null);
  const authenticating = useRef(false);
  const signupTicket = useRef(null);
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => { if (stage !== 'form') stepRef.current?.focus(); }, [stage]);
  const [draft, setDraft] = useState(null);
  const [application, setApplication] = useState(null);
  const [options, setOptions] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [login, setLogin] = useState(false);
  const [father, setFather] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let alive = true;
    memberRequest('/membership/options').then(data => { if (alive) setOptions(data); }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    async function restore(session) {
      if (!session || authenticating.current) return;
      try {
        const saved = await memberRequest('/member/application');
        if (!alive) return;
        setEmail(session.user?.email || '');
        if (!saved) { setLogin(true); setStage('form'); setNotice('Your account is signed in. Complete the application form to continue.'); return; }
        setApplication(saved);
        setStage(saved.status !== 'approved' && !saved.details.father_name?.trim() ? 'father' : ['awaiting_payment', 'rejected'].includes(saved.status) ? 'payment' : 'done');
        setNotice('');
      } catch (e) { if (alive) setError(e.message); }
    }
    void supabase.auth.getSession().then(({ data }) => { if (alive) void restore(data.session); }).catch(e => { if (alive) setError(e.message); });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && !authenticating.current) setTimeout(() => { if (alive) void restore(session); }, 0);
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  async function loadApplication() {
    let saved = await memberRequest('/member/application');
    if (!saved && draft) {
      const body = new FormData(); body.set('details', JSON.stringify(draft.data));
      if (draft.photo) body.set('photo', draft.photo);
      saved = await memberRequest('/member/application', { method: 'POST', body });
    }
    if (!saved) throw new Error('No saved application was found. Go back and complete the application form first.');
    setApplication(saved); setDraft(null); setPassword(''); setConfirm('');
    if (saved.status !== 'approved' && !saved.details.father_name?.trim()) { setStage('father'); return; }
    setStage(['awaiting_payment', 'rejected'].includes(saved.status) ? 'payment' : 'done');
  }
  async function authenticate(event) {
    event.preventDefault(); setError(''); setNotice('');
    if (!supabase) { setError('Account signup is not available yet. Please try again later.'); return; }
    if (!login && password !== confirm) { setError('The passwords do not match. Enter the same password in both fields.'); return; }
    if (!login && !draft) { setError('Complete and review the application form before creating an account.'); setStage('form'); return; }
    setBusy(true); authenticating.current = true;
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (!login && (!signupTicket.current || signupTicket.current.email !== normalizedEmail || Date.parse(signupTicket.current.expires_at) <= Date.now())) {
        const body = new FormData(); body.set('details', JSON.stringify(draft.data)); body.set('email', normalizedEmail);
        if (draft.photo) body.set('photo', draft.photo);
        const ticket = await memberRequest('/membership/signup-form', { method: 'POST', body });
        signupTicket.current = { ...ticket, email: normalizedEmail };
      }
      const { data, error } = login
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email: normalizedEmail, password, options: { emailRedirectTo: window.location.origin + '/apply', data: { application_token: signupTicket.current.token } } });
      if (error) throw new Error(error.message === 'Error sending confirmation email' ? 'We could not send the confirmation email. Your form is still here. Please try again later or contact 96 News HD.' : error.message);
      if (!data.session) {
        setNotice('Your application form is saved. Open the confirmation link in your email, then continue here or sign in to finish payment. You can safely close this tab.');
        setLogin(true); setPassword(''); setConfirm(''); return;
      }
      await loadApplication();
    } catch (e) { setError(e.message); } finally { setBusy(false); authenticating.current = false; }
  }
  async function resume() {
    setError(''); setNotice(''); setBusy(true);
    try { await loadApplication(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function completeFather(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const saved = await memberRequest('/member/application/father', { method: 'PATCH', body: JSON.stringify({ father_name: father.trim(), version: application.version }) });
      setApplication(saved); setStage(['awaiting_payment', 'rejected'].includes(saved.status) ? 'payment' : 'done');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function pay(event) {
    event.preventDefault(); setError('');
    const validation = validateApplicationPhoto(receipt);
    if (!receipt || validation) { setError(validation || 'Choose your payment receipt.'); return; }
    setBusy(true);
    try {
      const body = new FormData(); body.set('proof', receipt); body.set('version', String(application.version));
      setApplication(await memberRequest('/member/payment', { method: 'POST', body }));
      setReceipt(null); setStage('done');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function start(data, photo) { signupTicket.current = null; const role = options.roles.find(role => role.name === data.role); setDraft({ data: { ...data, role_id: role.id, role_version: role.version }, photo }); setStage('signup'); setError(''); }
  return <div ref={stepRef} tabIndex={-1} className="application-flow">
    <ol className="application-steps" aria-label="Application progress">{[['form', 'Details'], ['signup', 'Account'], ['payment', 'Payment'], ['done', 'Review']].map(([key, text], index) => <li key={key} aria-current={(stage === key || (stage === 'father' && key === 'form')) ? 'step' : undefined}><span aria-hidden="true">{index + 1}</span>{text}</li>)}</ol>
    {notice && <p className="application-notice" role="status">{notice}</p>}
    {error && <p className="application-error" role="alert">{error}</p>}
    {stage === 'form' && <><ApplicationForm roles={options?.roles || []} onContinue={options?.roles?.length ? start : undefined} initialData={draft?.data} initialPhoto={draft?.photo} /><button className="application-edit" type="button" onClick={() => { setLogin(true); setStage('signup'); }}>Already applied? Sign in to continue</button></>}
    {stage === 'signup' && <section><h2>{login ? 'Sign in' : 'Create your account'}</h2><p className="application-help">Use an email you can open now. After approval, use this same account to access your e-profile and e-card.</p>
      <form className="application-form" onSubmit={authenticate}><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="member-email">Email address</label><input id="member-email" type="email" dir="ltr" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} required /></div>
        <div className="application-field"><label htmlFor="member-password">Password</label><input id="member-password" type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete={login ? 'current-password' : 'new-password'} minLength={8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} required /></div>
        {!login && <div className="application-field"><label htmlFor="member-confirm">Confirm password</label><input id="member-confirm" type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} required /></div>}
      </div><label className="application-password-toggle"><input type="checkbox" checked={showPassword} onChange={e => setShowPassword(e.target.checked)} />Show password</label><div className="application-actions"><button className="news-button" disabled={busy || !supabase}>{busy ? 'Please wait…' : login ? 'Sign in' : 'Create account'}</button><button className="application-edit" type="button" disabled={busy} onClick={() => { if (login && !draft) { setStage('form'); return; } setLogin(!login); setError(''); }}>{login ? draft ? 'Create a new account' : 'Start an application' : 'I already have an account'}</button></div></form>
      {!supabase && <p className="application-notice">Account signup is not available yet. Please try again later.</p>}
      {draft && <button className="application-edit" type="button" disabled={busy} onClick={() => setStage('form')}>Back to your details</button>}
      <p className="application-help">Use at least 8 characters for your password. Your application is saved before account creation and can be resumed after email verification.</p>
    </section>}
    {stage === 'father' && <section><h2>Complete your details</h2><p>Your earlier application is missing your father’s name. Add it here so we can issue your card correctly.</p><form className="application-form" onSubmit={completeFather}><div className="application-field"><label htmlFor="member-father">Father’s name</label><input id="member-father" required maxLength={100} value={father} onChange={e => setFather(e.target.value)} dir="auto" /></div><div className="application-actions"><button className="news-button" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button></div></form></section>}
    {stage === 'payment'  && <section><h2>Payment</h2><p>{applicationRoleLabel(application.details.role)} — {application.details.designation_area}</p>
      {application.status === 'rejected' && <p className="application-notice">Receipt rejected: {application.rejection_reason}. You can upload a corrected receipt.</p>}
      <p>Amount to pay: <bdi dir="ltr">PKR {application.fee.toLocaleString()}</bdi></p>
      <p className="application-help">Membership lasts 30 days from approval. Your card has a separate 1-year expiry.</p>
      <section className="application-benefits" aria-labelledby="application-benefits-title"><h3 id="application-benefits-title">What’s included</h3><ul>
        <li>Prompt support and backup for your news reports.</li>
        <li>An NFC-enabled media card with QR-code scanning and online verification.</li>
        <li>The 96 News HD logo.</li>
        <li>An authority letter.</li>
        <li>A jacket, printed ribbon/strap and cap.</li>
      </ul></section>
      {!options ? <p role="status">Loading payment information…</p> : !options.paymentsEnabled ? <p className="application-notice">Your application is saved. Payment collection is not open yet. Do not send any money until payment instructions appear here.</p> : <>
        {options.instructions && <p className="application-payment-instructions">{options.instructions}</p>}<dl className="application-accounts">{options.accounts.map(account => <div key={account.number}><dt>{account.name}</dt><dd><bdi dir="ltr">{account.number}</bdi><br />{account.title}</dd></div>)}</dl>
        <form className="application-form" onSubmit={pay}><div className="application-field"><label htmlFor="payment-proof">Payment receipt</label><input id="payment-proof" type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setReceipt(e.target.files?.[0] || null)} /><p className="application-help">JPG, PNG or WebP. Maximum 4 MB. Only the administration can view your receipt.</p></div><div className="application-actions"><button className="news-button" disabled={busy}>{busy ? 'Uploading receipt…' : 'Submit receipt'}</button></div></form>
      </>}
    </section>}
    {stage === 'done' && <section><h2>{application.status === 'approved' ? 'Application approved' : 'Payment submitted'}</h2><p className="application-notice" role="status">{application.status === 'approved' ? 'Your e-profile, e-card and membership details are ready in the profile portal.' : 'The administration will check your payment. Your profile will become available after approval.'}</p><p>Application number: <bdi dir="ltr">{application.id}</bdi></p><div className="application-actions"><a className="news-button" href={(process.env.NEXT_PUBLIC_PROFILE_ORIGIN || 'https://profile.96newshd.com') + '/login'}>Open profile portal</a><button className="application-edit" disabled={busy} onClick={resume}>Check status again</button></div></section>}
  </div>;
}
