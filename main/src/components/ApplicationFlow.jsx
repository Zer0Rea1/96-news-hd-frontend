"use client";
import { useEffect, useState } from 'react';
import ApplicationForm from './ApplicationForm';
import { supabase, memberRequest } from '../lib/member';
import { validateApplicationPhoto } from '../lib/application';

export default function ApplicationFlow() {
  const [stage, setStage] = useState('form');
  const [draft, setDraft] = useState(null);
  const [application, setApplication] = useState(null);
  const [options, setOptions] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [login, setLogin] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let alive = true;
    memberRequest('/membership/options').then(data => { if (alive) setOptions(data); }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);
  async function loadApplication() {
    let saved = await memberRequest('/member/application');
    if (!saved && draft) {
      const body = new FormData(); body.set('details', JSON.stringify(draft.data));
      if (draft.photo) body.set('photo', draft.photo);
      saved = await memberRequest('/member/application', { method: 'POST', body });
    }
    if (!saved) throw new Error('پہلے درخواست کا فارم پُر کریں۔');
    setApplication(saved); setDraft(null); setPassword(''); setConfirm('');
    setStage(['awaiting_payment', 'rejected'].includes(saved.status) ? 'payment' : 'done');
  }
  async function authenticate(event) {
    event.preventDefault(); setError(''); setNotice('');
    if (!supabase) { setError('سائن اپ کی سہولت ابھی ترتیب نہیں دی گئی۔'); return; }
    if (!login && password !== confirm) { setError('دونوں پاس ورڈ ایک جیسے درج کریں۔'); return; }
    setBusy(true);
    try {
      const { data, error } = login
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + '/apply' } });
      if (error) throw error;
      if (!data.session) {
        setNotice('اپنی ای میل میں تصدیقی لنک کھولیں، پھر اسی صفحے پر سائن ان کریں۔ معلومات محفوظ رکھنے کے لیے یہ ٹیب کھلا رکھیں۔');
        setLogin(true); setPassword(''); setConfirm(''); return;
      }
      await loadApplication();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function resume() {
    setError(''); setNotice(''); setBusy(true);
    try { await loadApplication(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function pay(event) {
    event.preventDefault(); setError('');
    const validation = validateApplicationPhoto(receipt);
    if (!receipt || validation) { setError(validation || 'ادائیگی کی رسید منتخب کریں۔'); return; }
    setBusy(true);
    try {
      const body = new FormData(); body.set('proof', receipt); body.set('version', String(application.version));
      setApplication(await memberRequest('/member/payment', { method: 'POST', body }));
      setReceipt(null); setStage('done');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function start(data, photo) { const role = options.roles.find(role => role.name === data.role); setDraft({ data: { ...data, role_id: role.id, role_version: role.version }, photo }); setStage('signup'); setError(''); }
  return <div>
    <ol className="application-steps" aria-label="درخواست کے مراحل">{[['form', 'درخواست'], ['signup', 'اکاؤنٹ'], ['payment', 'ادائیگی'], ['done', 'درخواست کی صورتِ حال']].map(([key, text]) => <li key={key} aria-current={stage === key ? 'step' : undefined}>{text}</li>)}</ol>
    {stage === 'form' && <><ApplicationForm roles={options?.roles || []} onContinue={options?.roles?.length ? start : undefined} initialData={draft?.data} initialPhoto={draft?.photo} /><button className="application-edit" type="button" onClick={() => { setLogin(true); setStage('signup'); }}>پہلے سے اکاؤنٹ ہے؟ سائن ان کریں</button></>}
    {stage === 'signup' && <section><h2>{login ? 'سائن ان کریں' : 'اپنا اکاؤنٹ بنائیں'}</h2><p className="application-help">منظوری کے بعد یہی ای میل اور پاس ورڈ آپ کی ای پروفائل کے لیے استعمال ہوں گے۔</p>
      <form className="application-form" onSubmit={authenticate}><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="member-email">ای میل</label><input id="member-email" type="email" dir="ltr" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} required /></div>
        <div className="application-field"><label htmlFor="member-password">پاس ورڈ</label><input id="member-password" type="password" dir="ltr" autoComplete={login ? 'current-password' : 'new-password'} minLength={8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} required /></div>
        {!login && <div className="application-field"><label htmlFor="member-confirm">پاس ورڈ دوبارہ درج کریں</label><input id="member-confirm" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} required /></div>}
      </div><div className="application-actions"><button className="news-button" disabled={busy || !supabase}>{busy ? 'انتظار کریں…' : login ? 'سائن ان کریں' : 'اکاؤنٹ بنائیں'}</button><button className="application-edit" type="button" disabled={busy} onClick={() => { setLogin(!login); setError(''); }}>{login ? 'نیا اکاؤنٹ بنائیں' : 'پہلے سے اکاؤنٹ ہے'}</button></div></form>
      {!supabase && <p className="application-notice">سائن اپ کی سہولت ابھی ترتیب نہیں دی گئی۔</p>}
      {draft && <button className="application-edit" type="button" disabled={busy} onClick={() => setStage('form')}>فارم پر واپس جائیں</button>}
      <p className="application-help">ای میل کی تصدیق کے بعد معلومات بھیجنے میں مسئلہ ہو تو دوبارہ سائن ان کریں۔</p>
    </section>}
    {stage === 'payment' && <section><h2>ادائیگی</h2><p>{application.details.role} — {application.details.designation_area}</p>
      {application.status === 'rejected' && <p className="application-notice">رسید مسترد کر دی گئی: {application.rejection_reason}۔ درست رسید دوبارہ جمع کرا سکتے ہیں۔</p>}
      {!options ? <p role="status">ادائیگی کی معلومات لوڈ ہو رہی ہیں…</p> : !options.paymentsEnabled ? <p className="application-notice">درخواست محفوظ ہے۔ ادائیگی کی وصولی ابھی شروع نہیں ہوئی۔ فی الحال کوئی رقم نہ بھیجیں۔</p> : <>
        <p>قابلِ ادائیگی فیس: <bdi dir="ltr">PKR {application.fee.toLocaleString()}</bdi></p><p className="application-help">منظوری کے دن سے رکنیت کی مدت ۳۰ دن ہو گی۔</p>
        {options.instructions && <p className="application-payment-instructions">{options.instructions}</p>}<dl className="application-accounts">{options.accounts.map(account => <div key={account.number}><dt>{account.name}</dt><dd><bdi dir="ltr">{account.number}</bdi><br />{account.title}</dd></div>)}</dl>
        <form className="application-form" onSubmit={pay}><div className="application-field"><label htmlFor="payment-proof">ادائیگی کی رسید</label><input id="payment-proof" type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setReceipt(e.target.files?.[0] || null)} /><p className="application-help">JPG، PNG یا WebP، زیادہ سے زیادہ ۴ ایم بی۔ رسید صرف انتظامیہ کو نظر آئے گی۔</p></div><div className="application-actions"><button className="news-button" disabled={busy}>{busy ? 'رسید بھیجی جا رہی ہے…' : 'رسید جمع کرائیں'}</button></div></form>
      </>}
    </section>}
    {stage === 'done' && <section><h2>{application.status === 'approved' ? 'درخواست منظور ہو گئی' : 'درخواست موصول ہو گئی'}</h2><p className="application-notice" role="status">{application.status === 'approved' ? 'اپنی ای پروفائل، ای کارڈ اور رکنیت کی تفصیلات کے لیے پروفائل پورٹل پر سائن ان کریں۔' : 'آپ کی ادائیگی کی تصدیق انتظامیہ کرے گی۔ منظوری کے بعد پروفائل پورٹل پر رسائی ملے گی۔'}</p><p>درخواست نمبر: <bdi dir="ltr">{application.id}</bdi></p><div className="application-actions"><a className="news-button" href={(process.env.NEXT_PUBLIC_PROFILE_ORIGIN || 'https://profile.96newshd.com') + '/login'}>پروفائل پورٹل</a><button className="application-edit" disabled={busy} onClick={resume}>صورتِ حال دوبارہ دیکھیں</button></div></section>}
    {notice && <p className="application-notice" role="status">{notice}</p>}
    {error && <p className="application-error" role="alert">{error}</p>}
  </div>;
}
