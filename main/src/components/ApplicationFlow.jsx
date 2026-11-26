"use client";
import { useEffect, useRef, useState } from 'react';
import ApplicationForm from './ApplicationForm';
import { supabase, memberRequest } from '../lib/member';
import { validateApplicationPhoto, applicationRoleLabel } from '../lib/application';

const DRAFT_KEY = 'apply_draft_data';
const DRAFT_PHOTO_KEY = 'apply_draft_photo';
const DRAFT_NAME_KEY = 'apply_draft_photo_name';
const DRAFT_TYPE_KEY = 'apply_draft_photo_type';

async function encodePhotoForSession(file) {
  try {
    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        bmp.close?.();
        return { dataUrl: canvas.toDataURL('image/jpeg', 0.85), name: file.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg' };
      }
      bmp.close?.();
    }
  } catch { /* Fall back to raw FileReader below. */ }
  const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  return { dataUrl, name: file.name, type: file.type };
}

function draftStorage() {
  return typeof window !== 'undefined' ? window.sessionStorage : null;
}

async function persistDraft(draft) {
  const store = draftStorage();
  if (!draft || !store) return;
  try { store.setItem(DRAFT_KEY, JSON.stringify(draft.data)); } catch { return; }
  if (!draft.photo) return;
  try {
    const encoded = await encodePhotoForSession(draft.photo);
    store.setItem(DRAFT_PHOTO_KEY, encoded.dataUrl);
    store.setItem(DRAFT_NAME_KEY, encoded.name);
    store.setItem(DRAFT_TYPE_KEY, encoded.type);
  } catch { /* Never block OAuth if sessionStorage quota is exceeded by a large image. */ }
}

async function popStoredDraft() {
  const store = draftStorage();
  if (!store) return null;
  const raw = store.getItem(DRAFT_KEY);
  const photoData = store.getItem(DRAFT_PHOTO_KEY);
  const photoName = store.getItem(DRAFT_NAME_KEY) || 'photo.jpg';
  const photoType = store.getItem(DRAFT_TYPE_KEY) || 'image/jpeg';
  store.removeItem(DRAFT_KEY);
  store.removeItem(DRAFT_PHOTO_KEY);
  store.removeItem(DRAFT_NAME_KEY);
  store.removeItem(DRAFT_TYPE_KEY);
  if (!raw) return null;
  let photo = null;
  if (photoData) {
    try { const blob = await (await fetch(photoData)).blob(); photo = new File([blob], photoName, { type: photoType }); } catch { photo = null; }
  }
  return { data: JSON.parse(raw), photo };
}

export default function ApplicationFlow() {
  const [stage, setStage] = useState('form');
  const stepRef = useRef(null);
  const authenticating = useRef(false);
  const signupTicket = useRef(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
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
        let saved = await memberRequest('/member/application');
        if (!alive) return;
        setEmail(session.user?.email || '');
        if (!saved) {
          const stored = await popStoredDraft();
          if (stored) {
            try {
              const body = new FormData();
              body.set('details', JSON.stringify(stored.data));
              if (stored.photo) body.set('photo', stored.photo);
              saved = await memberRequest('/member/application', { method: 'POST', body });
            } catch (err) {
              console.error('Failed to submit application draft from Google sign-in:', err);
            }
          }
        }
        if (!saved) { setLogin(true); setStage('form'); setNotice('Your account is signed in. Complete the application form to continue.'); return; }
        setApplication(saved);
        setStage(saved.status !== 'approved' && !saved.details.father_name?.trim() ? 'father' : ['awaiting_payment', 'rejected'].includes(saved.status) ? 'payment' : 'done');
        setNotice(''); setNeedsVerification(false);
      } catch (e) { if (alive) setError(e.message); }
    }
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      if (data.session) { await restore(data.session); return; }
      const stored = await popStoredDraft();
      if (!alive || !stored) return;
      setDraft(stored); setStage('signup');
      const params = new URLSearchParams(window.location.search);
      if (params.get('error')) {
        setNotice('Google sign-in did not finish. Tap the Google button below to try again.');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }).catch(e => { if (alive) setError(e.message); });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && !authenticating.current) setTimeout(() => { if (alive) void restore(session); }, 0);
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  async function loginWithGoogle() {
    setError(''); setNotice('');
    if (!supabase) { setError('Google sign-in is not available yet. Please try again later.'); return; }
    setBusy(true);
    try {
      await persistDraft(draft);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + '/apply' },
      });
      if (error) throw error;
    } catch (e) {
      setBusy(false);
      setError(e.message);
    }
  }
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
    setShowEmail(true); setBusy(true); authenticating.current = true;
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (!login && (!signupTicket.current || signupTicket.current.email !== normalizedEmail || Date.parse(signupTicket.current.expires_at) <= Date.now())) {
        const body = new FormData(); body.set('details', JSON.stringify(draft.data)); body.set('email', normalizedEmail);
        if (draft.photo) body.set('photo', draft.photo);
        const ticket = await memberRequest('/membership/signup-form', { method: 'POST', body });
        signupTicket.current = { ...ticket, email: normalizedEmail };
      }
      const { data, error } = login
        ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
        : await supabase.auth.signUp({ email: normalizedEmail, password, options: { emailRedirectTo: window.location.origin + '/apply', data: { application_token: signupTicket.current.token } } });
      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          setNeedsVerification(true);
          throw new Error('Your email is not verified yet. Open Gmail or your email inbox and tap the link — or use the Google button above.');
        }
        if (/invalid login credentials/i.test(error.message)) {
          throw new Error('Incorrect email or password. Try again, or use the Google button above.');
        }
        throw new Error(error.message === 'Error sending confirmation email' ? 'We could not send the confirmation email. Your form is still here. Use the Google button above or try again later.' : error.message);
      }
      if (!data.session) {
        setNeedsVerification(true);
        setNotice('Your application form is saved. Open Gmail / your email inbox and tap the confirmation link (check Spam if missing), or use Google above.');
        setLogin(true); setPassword(''); setConfirm(''); return;
      }
      setNeedsVerification(false);
      await loadApplication();
    } catch (e) { setError(e.message); } finally { setBusy(false); authenticating.current = false; }
  }
  async function resendVerification() {
    if (!supabase?.auth?.resend || !email.trim()) return;
    setError(''); setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resend({ type: 'signup', email: normalizedEmail, options: { emailRedirectTo: window.location.origin + '/apply' } });
      if (error) throw error;
      setNotice(`Verification link sent again to ${normalizedEmail}. Check your Inbox and Spam folder.`);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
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
  async function start(data, photo) {
    signupTicket.current = null;
    const role = options.roles.find(r => r.name === data.role);
    const newDraft = { data: { ...data, role_id: role.id, role_version: role.version }, photo };
    setDraft(newDraft);
    setError('');
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    if (session) {
      setBusy(true);
      try {
        const body = new FormData();
        body.set('details', JSON.stringify(newDraft.data));
        if (newDraft.photo) body.set('photo', newDraft.photo);
        const saved = await memberRequest('/member/application', { method: 'POST', body });
        setApplication(saved);
        setDraft(null);
        if (saved.status !== 'approved' && !saved.details.father_name?.trim()) { setStage('father'); return; }
        setStage(['awaiting_payment', 'rejected'].includes(saved.status) ? 'payment' : 'done');
      } catch (e) {
        setError(e.message);
      } finally {
        setBusy(false);
      }
      return;
    }
    setShowEmail(false);
    setStage('signup');
  }
  return <div ref={stepRef} tabIndex={-1} className="application-flow">
    <ol className="application-steps" aria-label="Application progress">{[['form', 'Details'], ['signup', 'Account'], ['payment', 'Payment'], ['done', 'Review']].map(([key, text], index) => <li key={key} aria-current={(stage === key || (stage === 'father' && key === 'form')) ? 'step' : undefined}><span aria-hidden="true">{index + 1}</span>{text}</li>)}</ol>
    {notice && <div className="application-notice" role="status"><p>{notice}</p>{needsVerification && email.trim() && supabase?.auth?.resend && <div className="application-notice-actions"><button type="button" className="application-edit" disabled={busy} onClick={resendVerification}>{busy ? 'Sending…' : 'Resend verification email'}</button></div>}</div>}
    {error && <div className="application-error-box" role="alert"><p className="application-error">{error}</p>{needsVerification && email.trim() && supabase?.auth?.resend && <button type="button" className="application-edit" disabled={busy} onClick={resendVerification}>{busy ? 'Sending…' : 'Resend verification email'}</button>}</div>}
    {stage === 'form' && <><ApplicationForm roles={options?.roles || []} onContinue={options?.roles?.length ? start : undefined} initialData={draft?.data} initialPhoto={draft?.photo} /><button className="application-edit" type="button" onClick={() => { setLogin(true); setShowEmail(false); setNeedsVerification(false); setStage('signup'); }}>Already applied? Sign in to continue</button></>}
    {stage === 'signup' && <section className="signup-step">
      <h2>{login ? 'Sign in to continue' : 'Continue with Google'}</h2>
      <p className="application-help">{login ? 'Tap the button below and choose your Gmail / Google account.' : 'Tap the button below and choose your Gmail / Google account. No password needed.'}</p>
      <div className="google-auth-section">
        <button type="button" className="google-auth-btn" onClick={loginWithGoogle} disabled={busy || !supabase}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>{busy ? 'Opening Google…' : login ? 'Sign in with Google' : 'Continue with Google'}</span>
        </button>
      </div>
      <details className="email-alt" open={showEmail} onToggle={e => setShowEmail(e.currentTarget.open)}>
        <summary>No Google account? Use email &amp; password</summary>
        <form className="application-form" onSubmit={authenticate}><div className="application-fields">
          <div className="application-field application-wide"><label htmlFor="member-email">Email address</label><input id="member-email" type="email" dir="ltr" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} required /></div>
          <div className="application-field"><label htmlFor="member-password">Password</label><input id="member-password" type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete={login ? 'current-password' : 'new-password'} minLength={8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} placeholder={login ? undefined : 'At least 8 characters'} required /></div>
          {!login && <div className="application-field"><label htmlFor="member-confirm">Confirm password</label><input id="member-confirm" type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} required /></div>}
        </div><label className="application-password-toggle"><input type="checkbox" checked={showPassword} onChange={e => setShowPassword(e.target.checked)} />Show password</label><div className="application-actions"><button className="news-button" disabled={busy || !supabase}>{busy ? 'Please wait…' : login ? 'Sign in' : 'Create account'}</button><button className="application-edit" type="button" disabled={busy} onClick={() => { if (login && !draft) { setStage('form'); return; } setLogin(!login); setError(''); }}>{login ? draft ? 'Create a new account' : 'Start an application' : 'I already have an account'}</button></div></form>
      </details>
      {!supabase && <p className="application-notice">Account signup is not available yet. Please try again later.</p>}
      {draft && <div className="signup-back"><button className="application-edit" type="button" disabled={busy} onClick={() => setStage('form')}>Back to your details</button></div>}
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
