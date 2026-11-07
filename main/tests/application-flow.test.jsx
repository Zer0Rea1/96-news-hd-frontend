import './setup';
import { afterEach, expect, mock, test } from 'bun:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
const role = { id: '44444444-4444-4444-8444-444444444444', name: 'رپورٹر', level: 'city', fixed_province: null, fee: 4000, version: 1 };
let signups = [], requests = [], saved = null;
mock.module('../src/lib/member', () => ({ supabase: { auth: {
  signUp: async input => { signups.push(input); return { data: { session: null }, error: null }; },
  signInWithPassword: async () => ({ data: { session: { access_token: 'local-test' } }, error: null }),
} }, memberRequest: async (path, options = {}) => {
  requests.push({ path, options });
  if (path === '/membership/options') return { roles: [role], paymentsEnabled: false, accounts: [] };
  if (options.method === 'POST') { saved = { id: 'test-application', status: 'awaiting_payment', fee: 4000, version: 1, details: JSON.parse(options.body.get('details')) }; return saved; }
  return saved;
} }));
const { default: ApplicationFlow } = await import('../src/components/ApplicationFlow');
let root;
async function input(name, value) {
  const element = document.querySelector(`[name="${name}"]`) || document.getElementById(name);
  const proto = element.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value); element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); });
}
async function submit() { await act(async () => document.querySelector('form:not([hidden])').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
async function click(text) { const button = [...document.querySelectorAll('button')].find(b => b.textContent === text); expect(button).toBeTruthy(); await act(async () => button.click()); }
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = ''; signups = []; requests = []; saved = null; });
test('signup verifies email before saving application details, keeps passwords out of the application API and supports resuming', async () => {
  const div = document.createElement('div'); document.body.append(div); root = createRoot(div); await act(async () => root.render(<ApplicationFlow />));
  await input('role', role.name);
  for (const [name, value] of Object.entries({ name: 'Test applicant', father_name: 'Test Father', phone: '03001234567', cnic: '35202-1234567-1', address: 'Private address', province: 'Punjab', district: 'Lahore', city: 'Lahore' })) await input(name, value);
  await submit(); await click('Continue to account');
  await input('member-email', 'applicant@example.test'); await input('member-password', 'password-test-only'); await input('member-confirm', 'different-password'); await submit();
  expect(signups).toHaveLength(0); expect(document.body.textContent).toContain('The passwords do not match');
  await input('member-confirm', 'password-test-only'); await submit();
  expect(signups).toHaveLength(1); expect(signups[0]).toEqual({ email: 'applicant@example.test', password: 'password-test-only', options: { emailRedirectTo: 'http://localhost:5173/apply' } });
  expect(requests.some(request => request.options.method === 'POST')).toBe(false);
  expect(document.body.textContent).toContain('confirmation link'); expect(document.getElementById('member-password').value).toBe('');
  await input('member-password', 'password-test-only'); await submit();
  const sent = requests.find(request => request.options.method === 'POST');
  expect(JSON.parse(sent.options.body.get('details'))).toMatchObject({ role_id: role.id, role_version: 1, name: 'Test applicant' });
  expect(sent.options.body.get('details')).not.toMatch(/password|applicant@example/);
  expect(document.body.textContent).toContain('Your application is saved'); expect(document.body.textContent).toContain('Do not send any money');
});
