import './setup';
import { afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import ApplicationForm from '../src/components/ApplicationForm';
import { applicationLocations, applicationPositions, emptyApplication, changeApplication, validateApplication, validateApplicationPhoto } from '../src/lib/application';

const valid = { ...emptyApplication, name: 'ٹیسٹ درخواست گزار', phone: '03001234567', cnic: '35202-1234567-1', address: 'ٹیسٹ پتہ', province: 'Punjab', district: 'Lahore', role: applicationPositions[0] };
const district = applicationLocations.find(p => p.name === valid.province).districts.find(d => d.name === valid.district);
valid.tehsil = district.tehsils[0] || '';
valid.city = district.cities[0] || '';
let root;
const originalFetch = globalThis.fetch;
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
async function mount() { const container = document.createElement('div'); document.body.append(container); root = createRoot(container); await act(async () => root.render(<ApplicationForm />)); }
async function input(name, value) { const element = document.querySelector(`[name="${name}"]`); const proto = element.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype; await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value); element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }); }
async function review() { await act(async () => document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
afterEach(async () => { if (root) await act(async () => root.unmount()); root = undefined; document.body.innerHTML = ''; globalThis.fetch = originalFetch; URL.createObjectURL = originalCreate; URL.revokeObjectURL = originalRevoke; window.localStorage.clear(); window.sessionStorage.clear(); });

test('the reference location hierarchy and position names are available without an API', () => { expect(applicationLocations).toHaveLength(7); expect(applicationPositions).toHaveLength(9); expect(applicationLocations.find(p => p.name === 'Punjab').districts.length).toBeGreaterThan(30); expect(applicationPositions).toContain('سٹی رپورٹر'); });
test('application validation enforces identity, valid location membership, and a known position', () => {
  expect(validateApplication(valid)).toEqual({});
  expect(validateApplication({ ...valid, cnic: '123', phone: 'bad', role: 'invented', name: ' ' })).toMatchObject({ cnic: expect.any(String), phone: expect.any(String), role: expect.any(String), name: expect.any(String) });
  expect(validateApplication({ ...valid, cnic: '3520212345671' })).toEqual({});
  expect(validateApplication({ ...valid, district: 'not a district' })).toHaveProperty('district');
  expect(validateApplication({ ...valid, tehsil: '', city: '' })).toHaveProperty('tehsil');
  expect(validateApplication({ ...valid, tehsil: 'not a tehsil' })).toHaveProperty('tehsil');
  expect(validateApplication({ ...valid, city: 'not a city' })).toHaveProperty('city');
});
test('location changes reset dependent selections; personal details do not clear the chosen position', () => {
  expect(changeApplication(valid, 'province', 'Sindh')).toMatchObject({ province: 'Sindh', district: '', tehsil: '', city: '', role: '' });
  expect(changeApplication(valid, 'district', 'Rawalpindi')).toMatchObject({ district: 'Rawalpindi', tehsil: '', city: '', role: '' });
  expect(changeApplication(valid, 'name', 'نیا نام').role).toBe(valid.role);
});
test('photo is optional and rejects unsupported or oversized files', () => {
  expect(validateApplicationPhoto(null)).toBe('');
  expect(validateApplicationPhoto({ type: 'image/webp', size: 100 })).toBe('');
  expect(validateApplicationPhoto({ type: 'image/svg+xml', size: 100 })).not.toBe('');
  expect(validateApplicationPhoto({ type: 'image/jpeg', size: 4 * 1024 * 1024 + 1 })).not.toBe('');
});
test('review validates without sending, persisting, or claiming to submit the application', async () => {
  const calls = []; globalThis.fetch = async (...args) => { calls.push(args); throw new Error('No API should be called'); };
  await mount(); await review(); expect(document.querySelector('[role="alert"]')).not.toBeNull(); expect(document.activeElement.name).toBe('name');
  for (const [name, value] of Object.entries(valid)) await input(name, value);
  await review(); const section = document.querySelector('.application-review'); expect(section).not.toBeNull(); expect(section.textContent).toContain(valid.cnic); expect(section.textContent).toContain('یہ درخواست جمع نہیں ہوئی'); expect(section.querySelector('button:disabled')).not.toBeNull(); expect(document.activeElement.id).toBe('application-review-title'); expect(calls).toHaveLength(0); expect(window.localStorage.length).toBe(0); expect(window.sessionStorage.length).toBe(0);
  await act(async () => section.querySelector('.application-edit').click()); expect(document.querySelector('[name="name"]').value).toBe(valid.name); expect(document.querySelector('form').hidden).toBe(false);
});
test('photo preview stays local and object URLs are released on replacement and unmount', async () => {
  let count = 0; const revoked = []; URL.createObjectURL = () => 'blob:photo-' + (++count); URL.revokeObjectURL = url => revoked.push(url);
  await mount(); const photo = document.querySelector('[name="photo"]');
  for (const name of ['first.jpg', 'second.jpg']) { Object.defineProperty(photo, 'files', { value: [new window.File(['photo'], name, { type: 'image/jpeg' })], configurable: true }); await act(async () => photo.dispatchEvent(new Event('change', { bubbles: true }))); }
  expect(document.querySelector('.application-photo img').getAttribute('src')).toBe('blob:photo-2'); expect(revoked).toContain('blob:photo-1'); await act(async () => root.unmount()); root = undefined; expect(revoked).toContain('blob:photo-2');
});
