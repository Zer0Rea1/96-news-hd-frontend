import './setup';
import { afterEach, expect, mock, test } from 'bun:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
const role = { id: '44444444-4444-4444-8444-444444444444', name: 'رپورٹر', level: 'city', fixed_province: null, fee: 4000, version: 1 };
let signups = [], requests = [], saved = null, pendingDetails = null, initialSession = null, oauthCalls = [], resendCalls = [], signInError = null;
mock.module('../src/lib/member', () => ({ supabase: { auth: {
  getSession: async () => ({ data: { session: initialSession } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  signInWithOAuth: async input => { oauthCalls.push(input); return { error: null }; },
  resend: async input => { resendCalls.push(input); return { error: null }; },
  signUp: async input => { signups.push(input); saved = { id: 'test-application', status: 'awaiting_payment', fee: 4000, version: 1, details: pendingDetails }; return { data: { session: null }, error: null }; },
  signInWithPassword: async () => signInError ? { data: { session: null }, error: { message: signInError } } : { data: { session: { access_token: 'local-test' } }, error: null },
} }, memberRequest: async (path, options = {}) => {
  requests.push({ path, options });
  if (path === '/membership/options') return { roles: [role], paymentsEnabled: false, accounts: [] };
  if (path === '/membership/signup-form') { pendingDetails = JSON.parse(options.body.get('details')); return { token: 'form-ticket', expires_at: '2099-01-01T00:00:00Z' }; }
  if (options.method === 'POST') { saved = { id: 'test-application', status: 'awaiting_payment', fee: 4000, version: 1, details: JSON.parse(options.body.get('details')) }; return saved; }
  return saved;
} }));
const { default: ApplicationFlow } = await import('../src/components/ApplicationFlow');
let root;
const originalCreate = URL.createObjectURL, originalRevoke = URL.revokeObjectURL;
async function input(name, value) {
  const element = document.querySelector(`[name="${name}"]`) || document.getElementById(name);
  const proto = element.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value); element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); });
}
async function attachPhoto(name = 'portrait.jpg') {
  URL.createObjectURL = () => 'blob:photo-test'; URL.revokeObjectURL = () => {};
  const photo = document.querySelector('[name="photo"]');
  Object.defineProperty(photo, 'files', { value: [new window.File(['photo'], name, { type: 'image/jpeg' })], configurable: true });
  await act(async () => photo.dispatchEvent(new Event('change', { bubbles: true })));
}
async function submit() { await act(async () => document.querySelector('form:not([hidden])').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
async function click(text) { const button = [...document.querySelectorAll('button')].find(b => b.textContent === text); expect(button).toBeTruthy(); await act(async () => button.click()); }
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ''; URL.createObjectURL = originalCreate; URL.revokeObjectURL = originalRevoke; window.sessionStorage.clear(); signups = []; requests = []; saved = null; pendingDetails = null; initialSession = null; oauthCalls = []; resendCalls = []; signInError = null; });
test('signup persists the form before Auth, keeps passwords out of the form API and resumes after verification', async () => {
  const div = document.createElement('div'); document.body.append(div); root = createRoot(div); await act(async () => root.render(<ApplicationFlow />));
  await input('role', role.name);
  for (const [name, value] of Object.entries({ name: 'Test applicant', father_name: 'Test Father', date_of_birth: '1995-05-15', phone: '03001234567', cnic: '35202-1234567-1', address: 'Private address', qualification: 'BS Journalism', province: 'Punjab', district: 'Lahore', city: 'Lahore' })) await input(name, value);
  await attachPhoto();
  await submit(); await click('Continue to account');
  await input('member-email', 'applicant@example.test'); await input('member-password', 'password-test-only'); await input('member-confirm', 'different-password'); await submit();
  expect(signups).toHaveLength(0); expect(document.body.textContent).toContain('The passwords do not match');
  await input('member-confirm', 'password-test-only'); await submit();
  expect(signups).toHaveLength(1); expect(signups[0]).toEqual({ email: 'applicant@example.test', password: 'password-test-only', options: { emailRedirectTo: 'http://localhost:5173/apply', data: { application_token: 'form-ticket' } } });
  expect(requests.some(request => request.path === '/membership/signup-form' && request.options.method === 'POST')).toBe(true);
  expect(document.body.textContent).toContain('application form is saved'); expect(document.getElementById('member-password').value).toBe('');
  await input('member-password', 'password-test-only'); await submit();
  const sent = requests.find(request => request.options.method === 'POST');
  expect(JSON.parse(sent.options.body.get('details'))).toMatchObject({ role_id: role.id, role_version: 1, name: 'Test applicant' });
  expect(sent.options.body.get('details')).not.toMatch(/password|applicant@example/);
  expect(sent.options.body.get('photo')).toBeTruthy();
  expect(document.body.textContent).toContain('Your application is saved'); expect(document.body.textContent).toContain('Do not send any money'); expect(document.body.textContent).toContain('What’s included'); expect(document.body.textContent).toContain('PKR 4,000');
});

test('sign-in entry cannot be switched into signup without completing a form', async () => {
 const div=document.createElement('div');document.body.append(div);root=createRoot(div);await act(async()=>root.render(<ApplicationFlow/>));
 await click('Already applied? Sign in to continue');
 expect([...document.querySelectorAll('button')].some(b=>b.textContent==='Create a new account')).toBe(false);
 await click('Start an application');expect(document.querySelector('[name="role"]')).not.toBeNull();expect(signups).toHaveLength(0);expect(requests.some(r=>r.options.method==='POST')).toBe(false);
});
test('verified user returns in a new tab and resumes the server-saved form without a browser draft', async () => {
 saved={id:'saved-before-verification',status:'awaiting_payment',fee:4000,version:1,details:{name:'Saved applicant',father_name:'Father',role:role.name,designation_area:'Lahore'}};
 initialSession={user:{email:'applicant@example.test'}};
 const div=document.createElement('div');document.body.append(div);root=createRoot(div);await act(async()=>root.render(<ApplicationFlow/>));
 expect(document.body.textContent).toContain('Your application is saved');expect(document.body.textContent).toContain('Do not send any money');expect(signups).toHaveLength(0);expect(requests.some(r=>r.options.method==='POST')).toBe(false);
});
test('Google sign-in saves draft and restores step 2 if user returns without signing in', async () => {
 const div = document.createElement('div'); document.body.append(div); root = createRoot(div); await act(async () => root.render(<ApplicationFlow />));
 await input('role', role.name);
 for (const [name, value] of Object.entries({ name: 'Google Applicant', father_name: 'Father', date_of_birth: '1995-05-15', phone: '03001234567', cnic: '35202-1234567-1', address: 'Private address', province: 'Punjab', district: 'Lahore', city: 'Lahore' })) await input(name, value);
 await attachPhoto();
 await submit(); await click('Continue to account');
 await click('Continue with Google');
 expect(oauthCalls).toHaveLength(1);
 expect(JSON.parse(window.sessionStorage.getItem('apply_draft_data')).name).toBe('Google Applicant');
 await act(async () => root.unmount());
 document.body.innerHTML = '';
 const div2 = document.createElement('div'); document.body.append(div2); root = createRoot(div2); await act(async () => root.render(<ApplicationFlow />));
 expect(document.body.textContent).toContain('Continue with Google');
});
test('unverified email sign-in shows plain recovery guidance and resends verification email', async () => {
 signInError = 'Email not confirmed';
 const div = document.createElement('div'); document.body.append(div); root = createRoot(div); await act(async () => root.render(<ApplicationFlow />));
 await click('Already applied? Sign in to continue');
 await input('member-email', 'older@example.test'); await input('member-password', 'password-test-only'); await submit();
 expect(document.body.textContent).toContain('not verified yet');
 await click('Resend verification email');
 expect(resendCalls).toHaveLength(1);
 expect(resendCalls[0].email).toBe('older@example.test');
});
