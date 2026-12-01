import './setup';
import { afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import ApplicationForm from '../src/components/ApplicationForm';
import ApplyPortal from '../src/components/ApplyPortal';
import { applicationLocations, applicationPositions, applicationLocationLevel, applicationDesignationArea, applicationRoleProvinces, emptyApplication, changeApplication, validateApplication, validateApplicationPhoto } from '../src/lib/application';

const valid = { ...emptyApplication, name: 'Test Applicant', father_name: 'Test Father', date_of_birth: '1995-05-15', qualification: '', phone: '03001234567', cnic: '35202-1234567-1', address: 'House 12, Test Street, Lahore', province: 'Punjab', district: 'Lahore', role: applicationPositions[0] };
const district = applicationLocations.find(p => p.name === valid.province).districts.find(d => d.name === valid.district);
valid.tehsil = district.tehsils[0] || '';
valid.city = district.cities[0] || '';
let root;
const originalFetch = globalThis.fetch;
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
async function mount() { const container = document.createElement('div'); document.body.append(container); root = createRoot(container); await act(async () => root.render(<ApplicationForm />)); }
async function input(name, value) { const element = document.querySelector(`[name="${name}"]`); const proto = element.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype; await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value); element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }); }
async function attachPhoto(name = 'portrait.jpg') {
  if (URL.createObjectURL === originalCreate) { URL.createObjectURL = () => 'blob:photo-test'; URL.revokeObjectURL = () => {}; }
  const photo = document.querySelector('[name="photo"]');
  Object.defineProperty(photo, 'files', { value: [new window.File(['photo'], name, { type: 'image/jpeg' })], configurable: true });
  await act(async () => photo.dispatchEvent(new Event('change', { bubbles: true })));
}
async function review() { await act(async () => document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
afterEach(async () => { if (root) await act(async () => root.unmount()); root = undefined; document.body.innerHTML = ''; globalThis.fetch = originalFetch; URL.createObjectURL = originalCreate; URL.revokeObjectURL = originalRevoke; window.localStorage.clear(); window.sessionStorage.clear(); });

test('the reference location hierarchy and position names are available without an API', () => { expect(applicationLocations).toHaveLength(7); expect(applicationPositions).toHaveLength(9); expect(applicationLocations.find(p => p.name === 'Punjab').districts.length).toBeGreaterThan(30); expect(applicationPositions).toContain('سٹی رپورٹر'); });
test('application validation enforces identity, valid location membership, and a known position', () => {
  expect(validateApplication(valid)).toEqual({});
  expect(validateApplication({ ...valid, cnic: '123', phone: 'bad', role: 'invented', name: ' ' })).toMatchObject({ cnic: expect.any(String), phone: expect.any(String), role: expect.any(String), name: expect.any(String) });
  expect(validateApplication({ ...valid, cnic: '3520212345671' })).toEqual({});
  expect(validateApplication({ ...valid, district: 'not a district' })).toHaveProperty('district');
  expect(validateApplication({ ...valid, tehsil: '', city: '' })).toHaveProperty('city');
  expect(validateApplication({ ...valid, tehsil: 'not a tehsil' })).toHaveProperty('tehsil');
  expect(validateApplication({ ...valid, city: 'x'.repeat(121) })).toHaveProperty('city');
});
test('location changes reset dependent selections; personal details do not clear the chosen position', () => {
  expect(changeApplication(valid, 'province', 'Sindh')).toMatchObject({ province: 'Sindh', district: '', tehsil: '', city: '', role: valid.role });
  expect(changeApplication(valid, 'district', 'Rawalpindi')).toMatchObject({ district: 'Rawalpindi', tehsil: '', city: '', role: valid.role });
  expect(changeApplication(valid, 'name', 'New Name').role).toBe(valid.role);
});
test('photo is required and rejects unsupported or oversized files', async () => {
  expect(validateApplicationPhoto(null)).not.toBe('');
  expect(validateApplicationPhoto(null, 'ur')).toContain('تصویر');
  expect(validateApplicationPhoto({ type: 'image/webp', size: 100 })).toBe('');
  expect(validateApplicationPhoto({ type: 'image/svg+xml', size: 100 })).not.toBe('');
  expect(validateApplicationPhoto({ type: 'image/jpeg', size: 4 * 1024 * 1024 + 1 })).not.toBe('');
  await mount(); await input('role', valid.role);
  expect(document.querySelector('[name="photo"]').required).toBe(true);
  for (const [name, value] of Object.entries(valid)) if (name !== 'role') await input(name, value);
  await review();
  expect(document.querySelector('.application-review')).toBeNull();
  expect(document.getElementById('apply-photo-error')).not.toBeNull();
  expect(document.querySelector('[name="photo"]').getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement.name).toBe('photo');
  await attachPhoto(); await review();
  expect(document.querySelector('.application-review')).not.toBeNull();
});
test('review validates without sending, persisting, or claiming to submit the application', async () => {
  const calls = []; globalThis.fetch = async (...args) => { calls.push(args); throw new Error('No API should be called'); };
  await mount(); await review(); expect(document.getElementById('apply-role-error')).not.toBeNull(); expect(document.activeElement.name).toBe('role');
  await input('role', valid.role);
  for (const [name, value] of Object.entries(valid)) if (name !== 'role') await input(name, value);
  await attachPhoto();
  await review(); const section = document.querySelector('.application-review'); expect(section).not.toBeNull(); expect(section.textContent).toContain(valid.cnic); expect(section.textContent).toContain('Your application has not been submitted'); expect(section.querySelector('button:disabled')).not.toBeNull(); expect(document.activeElement.id).toBe('application-review-title'); expect(calls).toHaveLength(0); expect(window.localStorage.length).toBe(0); expect(window.sessionStorage.length).toBe(0);
  await act(async () => section.querySelector('.application-edit').click()); expect(document.querySelector('[name="name"]').value).toBe(valid.name); expect(document.querySelector('form').hidden).toBe(false);
});
test('photo preview stays local and object URLs are released on replacement and unmount', async () => {
  let count = 0; const revoked = []; URL.createObjectURL = () => 'blob:photo-' + (++count); URL.revokeObjectURL = url => revoked.push(url);
  await mount(); await input('role', valid.role); const photo = document.querySelector('[name="photo"]');
  for (const name of ['first.jpg', 'second.jpg']) { Object.defineProperty(photo, 'files', { value: [new window.File(['photo'], name, { type: 'image/jpeg' })], configurable: true }); await act(async () => photo.dispatchEvent(new Event('change', { bubbles: true }))); }
  expect(document.querySelector('.application-photo img').getAttribute('src')).toBe('blob:photo-2'); expect(revoked).toContain('blob:photo-1'); await act(async () => root.unmount()); root = undefined; expect(revoked).toContain('blob:photo-2');
});

test('designation is first, with details shown only after selecting a role', async () => {
  await mount(); expect([...document.querySelectorAll('form select, form input, form textarea')].map(el => el.name)).toEqual(['role']);
  await input('role', valid.role);
  expect(document.querySelector('[name="province"]')).not.toBeNull(); expect(document.querySelector('[name="district"]')).not.toBeNull(); expect(document.querySelector('[name="city"]')).not.toBeNull();
  await input('province', 'Punjab'); expect(document.querySelector('[name="role"]').value).toBe(valid.role);
});
test.each([
  ['تحصیل رپورٹر', ['role', 'province', 'district', 'tehsil']],
  ['ڈسٹرکٹ چیف رپورٹر', ['role', 'province', 'district']],
])('%s follows the required location hierarchy', async (role, fields) => {
  await mount(); await input('role', role);
  expect([...document.querySelectorAll('select')].map(el => el.name)).toEqual(fields);
  expect(document.querySelector('[name="district"]').disabled).toBe(true);
  if (fields.includes('tehsil')) expect(document.querySelector('[name="tehsil"]').disabled).toBe(true);
  for (const name of ['name', 'father_name', 'date_of_birth', 'phone', 'cnic', 'address']) await input(name, valid[name]);
  await input('province', valid.province);
  expect(document.querySelector('[name="district"]').disabled).toBe(false);
  expect(document.querySelector('[name="district"] option[value="Lahore"]')).not.toBeNull();
  await input('district', valid.district);
  if (fields.includes('tehsil')) {
    expect(document.querySelector('[name="tehsil"]').disabled).toBe(false);
    await review(); expect(document.querySelector('[name="tehsil"]').getAttribute('aria-invalid')).toBe('true');
    await input('tehsil', valid.tehsil);
  }
  expect(document.querySelector('[name="role"]').value).toBe(role);
  await attachPhoto();
  await review(); const summary = document.querySelector('.application-review'); expect(summary).not.toBeNull();
  expect(summary.textContent).toContain(fields.includes('tehsil') ? valid.tehsil : valid.district);
  const headings = [...summary.querySelectorAll('dt')].map(el => el.textContent);
  expect(headings).toContain('Designation area');
  for (const location of ['صوبہ / علاقہ', 'ضلع', 'تحصیل', 'شہر / قصبہ']) expect(headings).not.toContain(location);
});
test('role-specific validation requires the correct parent selections and rejects mismatched tehsils', () => {
  expect(applicationLocationLevel('District reporter')).toBe('district'); expect(applicationLocationLevel('Tahsil reporter')).toBe('tehsil'); expect(applicationLocationLevel('ڈپٹی بیورو چیف')).toBe('all');
  expect(validateApplication({ ...valid, role: 'ڈسٹرکٹ چیف رپورٹر', tehsil: '', city: '' })).toEqual({});
  expect(validateApplication({ ...valid, role: 'ڈسٹرکٹ چیف رپورٹر', province: '', district: '' })).toMatchObject({ province: expect.any(String) });
  expect(validateApplication({ ...valid, role: 'ڈسٹرکٹ چیف رپورٹر', district: '' })).toHaveProperty('district');
  expect(validateApplication({ ...valid, role: 'تحصیل رپورٹر', tehsil: '', city: valid.city })).toHaveProperty('tehsil');
  expect(validateApplication({ ...valid, role: 'تحصیل رپورٹر', tehsil: 'not in the district' })).toHaveProperty('tehsil');
});
test('role changes clear hidden location values and parent changes clear stale descendants', async () => {
  expect(changeApplication({ ...valid, city: 'old city' }, 'role', 'ڈسٹرکٹ چیف رپورٹر')).toMatchObject({ province: valid.province, district: valid.district, tehsil: '', city: '' });
  expect(changeApplication(valid, 'role', 'تحصیل رپورٹر')).toMatchObject({ province: valid.province, district: valid.district, tehsil: valid.tehsil, city: '' });
  await mount(); await input('role', 'تحصیل رپورٹر'); await input('province', valid.province); await input('district', valid.district); await input('tehsil', valid.tehsil);
  await input('province', 'Sindh');
  expect(document.querySelector('[name="district"]').value).toBe(''); expect(document.querySelector('[name="tehsil"]').value).toBe(''); expect(document.querySelector('[name="tehsil"]').disabled).toBe(true);
  await input('role', 'رپورٹر'); expect([...document.querySelectorAll('[name=province], [name=district], [name=tehsil], [name=city]')].map(el => el.name)).toEqual(['province', 'district', 'tehsil', 'city']);
});

test.each(['چیف رپورٹر پنجاب', 'انچارج نمائندگان پنجاب'])('%s has Punjab fixed and skips designation area questions', async role => {
  expect(applicationLocationLevel(role)).toBe('province');
  expect(applicationRoleProvinces[role]).toBe('Punjab');
  await mount(); await input('role', role);
  expect([...document.querySelectorAll('select')].map(el => el.name)).toEqual(['role']);
  expect([...document.querySelectorAll('legend')].map(el => el.textContent)).not.toContain('Designation area');
  for (const name of ['name', 'father_name', 'date_of_birth', 'phone', 'cnic', 'address']) await input(name, valid[name]);
  await attachPhoto();
  await review(); const summary = document.querySelector('.application-review'); expect(summary).not.toBeNull();
  expect(summary.textContent).toContain('پنجاب');
  const headings = [...summary.querySelectorAll('dt')].map(el => el.textContent);
  for (const hidden of ['ضلع', 'تحصیل', 'شہر / قصبہ']) expect(headings).not.toContain(hidden);
});
test('fixed province roles discard stale designation area data and require a fresh area when switching back', async () => {
  const fixed = changeApplication({ ...valid, province: 'Sindh' }, 'role', 'چیف رپورٹر پنجاب');
  expect(fixed).toMatchObject({ province: 'Punjab', district: '', tehsil: '', city: '' }); expect(validateApplication(fixed)).toEqual({});
  expect(validateApplication({ ...fixed, province: 'Sindh' })).toHaveProperty('role');
  expect(changeApplication(fixed, 'role', 'رپورٹر')).toMatchObject({ province: '', district: '', tehsil: '', city: '' });
  await mount(); await input('role', 'چیف رپورٹر پنجاب'); await input('role', 'رپورٹر');
  expect([...document.querySelectorAll('legend')].map(el => el.textContent)).toContain('Designation area');
  expect(document.querySelector('[name="province"]').value).toBe(''); expect(document.querySelector('[name="district"]').disabled).toBe(true);
});

test('Reporter must select a city even when a tehsil is already selected', async () => {
  await mount(); await input('role', 'رپورٹر');
  expect(document.querySelector('[name="city"]').disabled).toBe(true);
  await input('province', valid.province); await input('district', valid.district);
  const city = document.querySelector('[name="city"]'); expect(city.disabled).toBe(false); expect(city.required).toBe(true);
  for (const name of ['name', 'father_name', 'date_of_birth', 'phone', 'cnic', 'address', 'tehsil']) await input(name, valid[name]);
  await attachPhoto();
  await review(); expect(document.querySelector('.application-review')).toBeNull(); expect(city.getAttribute('aria-invalid')).toBe('true'); expect(document.activeElement.name).toBe('city');
  await input('city', valid.city); await review(); expect(document.querySelector('.application-review').textContent).toContain(valid.city);
});
test('Reporter can enter a city manually when the selected district has no city list', async () => {
  const province = applicationLocations.find(p => p.districts.some(d => !d.cities.length));
  const district = province.districts.find(d => !d.cities.length);
  const city = 'Test Qasba';
  expect(validateApplication({ ...valid, province: province.name, district: district.name, tehsil: '', city })).toEqual({});
  expect(validateApplication({ ...valid, province: province.name, district: district.name, tehsil: '', city: ' ' })).toHaveProperty('city');
  expect(validateApplication({ ...valid, province: province.name, district: district.name, tehsil: '', city: 'x'.repeat(121) })).toHaveProperty('city');
  await mount(); await input('role', 'رپورٹر'); await input('province', province.name); await input('district', district.name);
  const field = document.querySelector('[name="city"]'); expect(field.tagName).toBe('INPUT'); expect(field.disabled).toBe(false); expect(field.required).toBe(true);
  for (const name of ['name', 'father_name', 'date_of_birth', 'phone', 'cnic', 'address']) await input(name, valid[name]);
  await attachPhoto();
  await input('city', city); await review(); expect(document.querySelector('.application-review').textContent).toContain(city);
});

test('designation area is the final location required by the selected role', () => {
  expect(applicationDesignationArea(valid)).toBe(valid.city);
  expect(applicationDesignationArea({ ...valid, role: 'تحصیل رپورٹر' })).toBe(valid.tehsil);
  expect(applicationDesignationArea({ ...valid, role: 'ڈسٹرکٹ چیف رپورٹر' })).toBe(valid.district);
  for (const role of Object.keys(applicationRoleProvinces)) expect(applicationDesignationArea({ ...valid, role })).toBe('پنجاب');
});

test('city suggestions use census localities rather than the copied cross-border entries', () => {
  const punjab = applicationLocations.find(p => p.name === 'Punjab');
  expect(punjab.districts.find(d => d.name === 'Faisalabad').cities).toContain('Faisalabad');
  expect(punjab.districts.find(d => d.name === 'Faisalabad').cities).not.toContain('Taran Taran');
  expect(punjab.districts.find(d => d.name === 'Lahore').cities).toContain('Lahore');
  expect(punjab.districts.some(d => d.name === 'Taunsa')).toBe(true);
  const kp = applicationLocations.find(p => p.name === 'Khyber Pakhtunkhwa');
  expect(kp.districts.some(d => d.name === 'Taunsa')).toBe(false);
  expect(kp.districts.map(d => d.name)).toEqual(expect.arrayContaining(['Lower Chitral', 'Upper Chitral']));
  expect(applicationLocations.find(p => p.name === 'Balochistan').districts.some(d => d.name === 'Surab')).toBe(true);
});
test('city suggestions allow unlisted towns without claiming they are verified', async () => {
  await mount(); await input('role', 'رپورٹر'); await input('province', valid.province); await input('district', valid.district);
  expect(document.querySelector('[name="city"]').getAttribute('list')).toBe('apply-city-options');
  expect([...document.querySelectorAll('#apply-city-options option')].map(option => option.value)).toContain('Lahore');
  const city = 'My Town'; expect(validateApplication({ ...valid, city })).toEqual({});
  for (const name of ['name', 'father_name', 'date_of_birth', 'phone', 'cnic', 'address']) await input(name, valid[name]);
  await attachPhoto();
  await input('city', city); await review();
  expect(document.querySelector('.application-review').textContent).toContain(city);
});

test('admin-managed role levels override role names and support province roles without a fixed area', () => {
  const roles = [{ name: 'نیا عہدہ', level: 'district', fixed_province: null }];
  expect(applicationLocationLevel('نیا عہدہ', roles)).toBe('district');
  expect(validateApplication({ ...valid, role: 'نیا عہدہ', city: '', tehsil: '' }, roles)).toEqual({});
  expect(applicationDesignationArea({ ...valid, role: 'نیا عہدہ' }, roles)).toBe('Lahore');
  const provinceRoles = [{ name: 'صوبائی نمائندہ', level: 'province', fixed_province: null }];
  expect(validateApplication({ ...valid, role: 'صوبائی نمائندہ', district: '', city: '', tehsil: '' }, provinceRoles)).toEqual({});
  expect(validateApplication({ ...valid, role: 'unavailable' }, roles)).toHaveProperty('role');
});

test('role dropdown lists prices and selecting a role shows a visible registration fee notice', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const liveRoles = [
    { name: 'Reporter', level: 'city', fixed_province: null, fee: 4000, renewal_fee: 1000 },
    { name: 'Chief Reporter Punjab', level: 'province', fixed_province: 'Punjab', fee: 10000, renewal_fee: 1000 },
  ];
  await act(async () => root.render(<ApplicationForm roles={liveRoles} />));
  const options = [...document.querySelectorAll('[name="role"] option')].map(opt => opt.textContent);
  expect(options).toContain('Reporter — PKR 4,000');
  expect(options).toContain('Chief Reporter Punjab — PKR 10,000');
  expect(document.querySelector('.application-role-fee')).toBeNull();
  await input('role', 'Chief Reporter Punjab');
  expect(document.querySelector('.application-role-fee')?.textContent).toContain('Registration fee: PKR 10,000');
});

test('apply page defaults to easy Urdu primary and toggles to English while keeping terms at bottom', async () => {
  globalThis.fetch = async () => Response.json({ roles: [{ name: 'Reporter', level: 'city', fixed_province: null, fee: 4000, renewal_fee: 1000 }], paymentsEnabled: false, accounts: [] });
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<ApplyPortal />));
  const page = document.querySelector('.application-page');
  expect(page.getAttribute('lang')).toBe('ur');
  expect(page.getAttribute('dir')).toBe('rtl');
  expect(document.querySelector('h1')?.textContent).toBe('رپورٹر کارڈ اور ممبرشپ فارم');
  const overview = document.querySelector('.application-overview');
  expect(overview?.textContent).not.toContain('Registration Fees by Role');
  expect(document.querySelector('.application-flow')?.compareDocumentPosition(overview)).toBe(4);
  const toggle = document.querySelector('.apply-language-toggle');
  await act(async () => toggle.click());
  expect(page.getAttribute('lang')).toBe('en');
  expect(page.getAttribute('dir')).toBe('ltr');
  expect(document.querySelector('h1')?.textContent).toBe('Reporter Card & Membership Application');
});

test('entered applicant details must be in English and block Urdu characters on input', async () => {
  expect(validateApplication({ ...valid, name: 'اسد منظور' })).toHaveProperty('name');
  expect(validateApplication({ ...valid, father_name: 'منظور احمد' })).toHaveProperty('father_name');
  expect(validateApplication({ ...valid, address: 'لاہور پاکستان' })).toHaveProperty('address');
  expect(validateApplication({ ...valid, city: 'لاہور' })).toHaveProperty('city');
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<ApplicationForm language="ur" />));
  await input('role', valid.role);
  await input('name', 'اسد');
  expect(document.querySelector('[name="name"]').value).toBe('');
  expect(document.getElementById('apply-name-error')?.textContent).toContain('انگریزی');
  await input('name', 'Asad Manzoor');
  expect(document.querySelector('[name="name"]').value).toBe('Asad Manzoor');
});

test('date of birth is required (18+) and qualification is optional in English', async () => {
  expect(validateApplication({ ...valid, date_of_birth: '' })).toHaveProperty('date_of_birth');
  expect(validateApplication({ ...valid, date_of_birth: '2000-02-30' })).toHaveProperty('date_of_birth');
  expect(validateApplication({ ...valid, date_of_birth: '2015-01-01' })).toHaveProperty('date_of_birth');
  expect(validateApplication({ ...valid, qualification: '' })).toEqual({});
  expect(validateApplication({ ...valid, qualification: 'بی اے' })).toHaveProperty('qualification');
  expect(validateApplication({ ...valid, qualification: 'BS Journalism' })).toEqual({});
  await mount(); await input('role', valid.role);
  expect(document.querySelector('[name="date_of_birth"]').required).toBe(true);
  expect(document.querySelector('[name="qualification"]').required).toBe(false);
  for (const [name, value] of Object.entries(valid)) if (!['role', 'date_of_birth', 'qualification'].includes(name)) await input(name, value);
  await attachPhoto();
  await review();
  expect(document.querySelector('.application-review')).toBeNull();
  expect(document.getElementById('apply-date_of_birth-error')).not.toBeNull();
  await input('date_of_birth', valid.date_of_birth);
  await input('qualification', 'بی');
  expect(document.querySelector('[name="qualification"]').value).toBe('');
  expect(document.getElementById('apply-qualification-error')?.textContent).toContain('English');
  await input('qualification', 'BS Journalism');
  await review();
  expect(document.querySelector('.application-review')?.textContent).toContain('BS Journalism');
});
