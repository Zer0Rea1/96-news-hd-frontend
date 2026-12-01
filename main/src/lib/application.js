import locations from '../data/application-locations.json';

// City provenance and hierarchy limitations: data/application-locations.md. Position availability is not checked here.
export const applicationLocations = locations.provinces;
export const applicationPositions = ['رپورٹر', 'سٹی رپورٹر', 'کرائم رپورٹر', 'تحصیل رپورٹر', 'ڈپٹی بیورو چیف', 'بیورو چیف', 'ڈسٹرکٹ چیف رپورٹر', 'چیف رپورٹر پنجاب', 'انچارج نمائندگان پنجاب'];
export const applicationRoleProvinces = { 'چیف رپورٹر پنجاب': 'Punjab', 'انچارج نمائندگان پنجاب': 'Punjab' };
export function applicationLocationLevel(role, roles = []) {
  const configured = roles.find(item => item.name === role);
  if (configured) return configured.level === 'city' ? 'all' : configured.level;
  const name = role.trim();
  if (applicationRoleProvinces[name]) return 'province';
  if (/^(?:tehsil|tahsil|تحصیل)(?:\s|$)/iu.test(name)) return 'tehsil';
  if (/^(?:district|ڈسٹرکٹ|ضلعی|ضلع)(?:\s|$)/iu.test(name)) return 'district';
  return 'all';
}
export function applicationFixedProvince(role, roles = []) { return roles.length ? roles.find(item => item.name === role)?.fixed_province : applicationRoleProvinces[role]; }
export function applicationDesignationArea(data, roles = []) {
  const level = applicationLocationLevel(data.role, roles);
  if (level === 'province') return data.province === 'Punjab' ? 'پنجاب' : data.province;
  return (data[level === 'all' ? 'city' : level] || '').trim();
}
export const emptyApplication = { name: '', father_name: '', date_of_birth: '', qualification: '', phone: '', cnic: '', address: '', province: '', district: '', tehsil: '', city: '', role: '' };

export function changeApplication(data, name, value, roles = []) {
  const next = { ...data, [name]: value };
  if (name === 'province') Object.assign(next, { district: '', tehsil: '', city: '' });
  if (name === 'district') Object.assign(next, { tehsil: '', city: '' });
  if (name === 'role') {
    const fixedProvince = applicationFixedProvince(value, roles);
    if (fixedProvince || applicationFixedProvince(data.role, roles)) Object.assign(next, { province: fixedProvince || '', district: '', tehsil: '', city: '' });
    const level = applicationLocationLevel(value, roles);
    if (level !== 'all') next.city = '';
    if (level === 'district') next.tehsil = '';
    if (level === 'province') Object.assign(next, { district: '', tehsil: '', city: '' });
  }
  return next;
}

export const URDU_SCRIPT_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ENGLISH_TEXT_REGEX = /^[A-Za-z0-9\s.,'’"()/#&+:;-]+$/;
export function isEnglishDetail(value) {
  const trimmed = String(value || '').trim();
  return Boolean(trimmed) && !URDU_SCRIPT_REGEX.test(trimmed) && ENGLISH_TEXT_REGEX.test(trimmed) && /[A-Za-z]/.test(trimmed);
}
export function stripUrduCharacters(value) {
  return String(value || '').replace(new RegExp(URDU_SCRIPT_REGEX.source, 'g'), '');
}

export function validBirthDate(value, now = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!match) return { valid: false, adult: false };
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d || y < 1920) return { valid: false, adult: false };
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const cutoff = new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()));
  return { valid: date <= today, adult: date <= cutoff };
}

export function validateApplication(data, roles = [], language = 'en') {
  const ur = language === 'ur';
  const errors = {};
  const englishErr = ur ? 'براہ کرم صرف انگریزی حروف میں لکھیں (اردو حروف کی اجازت نہیں)۔' : 'Please enter this field in English only (Urdu characters are not allowed).';
  if (!(roles.length ? roles.map(item => item.name) : applicationPositions).includes(data.role)) errors.role = ur ? 'اپنا عہدہ منتخب کریں۔' : 'Choose your role.';
  if (!data.father_name?.trim() || data.father_name.trim().length > 100) errors.father_name = ur ? 'اپنے والد کا پورا نام انگریزی میں لکھیں۔' : 'Enter your father’s full name.';
  else if (!isEnglishDetail(data.father_name)) errors.father_name = englishErr;
  if (!data.name.trim() || data.name.trim().length > 100) errors.name = ur ? 'اپنا پورا نام انگریزی میں لکھیں۔' : 'Enter your full name.';
  else if (!isEnglishDetail(data.name)) errors.name = englishErr;
  const birth = validBirthDate(data.date_of_birth);
  if (!String(data.date_of_birth || '').trim() || !birth.valid) errors.date_of_birth = ur ? 'اپنی درست تاریخِ پیدائش منتخب کریں۔' : 'Enter a valid date of birth.';
  else if (!birth.adult) errors.date_of_birth = ur ? 'درخواست دینے کے لیے عمر کم از کم 18 سال ہونا ضروری ہے۔' : 'Applicants must be at least 18 years old.';
  if (data.qualification?.trim()) {
    if (data.qualification.trim().length > 100) errors.qualification = ur ? 'تعلیمی قابلیت 100 حروف سے کم رکھیں۔' : 'Keep qualification within 100 characters.';
    else if (!isEnglishDetail(data.qualification)) errors.qualification = englishErr;
  }
  if (!/^\+?\d{7,15}$/.test(data.phone.replace(/[\s()-]/g, ''))) errors.phone = ur ? 'درست موبائل نمبر لکھیں، مثلاً 03001234567۔' : 'Enter a valid phone number, such as 03001234567.';
  if (!/^(?:\d{13}|\d{5}-\d{7}-\d)$/.test(data.cnic.trim())) errors.cnic = ur ? '13 ہندسوں کا درست شناختی کارڈ نمبر لکھیں۔' : 'Enter a valid 13-digit CNIC number.';
  if (!data.address.trim() || data.address.trim().length > 500) errors.address = ur ? 'اپنے گھر کا پتہ انگریزی میں لکھیں۔' : 'Enter your home address.';
  else if (!isEnglishDetail(data.address)) errors.address = englishErr;
  const province = applicationLocations.find(p => p.name === data.province);
  const district = province?.districts.find(d => d.name === data.district);
  const level = applicationLocationLevel(data.role, roles);
  const fixedProvince = applicationFixedProvince(data.role, roles);
  if (fixedProvince && level === 'province') {
    if (data.province !== fixedProvince) errors.role = ur ? 'مقررہ علاقہ سیٹ کرنے کے لیے عہدہ دوبارہ منتخب کریں۔' : 'Choose the role again to set its fixed area.';
  } else {
    if (!province) errors.province = ur ? 'اپنا صوبہ یا علاقہ منتخب کریں۔' : 'Choose your province or territory.';
    if (level !== 'province' && province?.districts.length && !district) errors.district = ur ? 'اپنا ضلع منتخب کریں۔' : 'Choose your district.';
    if (level === 'tehsil' && district && !district.tehsils.includes(data.tehsil)) errors.tehsil = ur ? 'اپنی تحصیل منتخب کریں۔' : 'Choose your tehsil.';
    if (level === 'all') {
      if (data.tehsil && !district?.tehsils.includes(data.tehsil)) errors.tehsil = ur ? 'اپنے ضلع کی درست تحصیل منتخب کریں۔' : 'Choose a tehsil within your district.';
      if (!data.city.trim()) errors.city = ur ? 'اپنے شہر یا قصبے کا نام انگریزی میں لکھیں۔' : 'Enter your city or town.';
      else if (data.city.trim().length > 100) errors.city = ur ? 'شہر یا قصبے کا نام 100 حروف سے کم رکھیں۔' : 'Keep the city or town name within 100 characters.';
      else if (!isEnglishDetail(data.city)) errors.city = englishErr;
    }
  }
  return errors;
}

export function validateApplicationPhoto(file, language = 'en') {
  const ur = language === 'ur';
  if (!file) return ur ? 'اپنی پاسپورٹ سائز تصویر منتخب کریں۔' : 'Choose your portrait photo.';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return ur ? 'JPG، PNG یا WebP تصویر منتخب کریں۔' : 'Choose a JPG, PNG or WebP image.';
  if (file.size > 4 * 1024 * 1024) return ur ? 'تصویر 4 MB سے کم سائز کی منتخب کریں۔' : 'Choose an image no larger than 4 MB.';
  return '';
}

const englishRoleNames = ['Reporter', 'City reporter', 'Crime reporter', 'Tehsil reporter', 'Deputy bureau chief', 'Bureau chief', 'District chief reporter', 'Chief reporter Punjab', 'Incharge representatives Punjab'];
const defaultFees = [4000, 4500, 4500, 5000, 6000, 6500, 7000, 10000, 20000];
const roleLabels = Object.fromEntries(applicationPositions.map((name, index) => [name, englishRoleNames[index]]));
const urduRoleLabels = Object.fromEntries([
  ...applicationPositions.map(name => [name, name]),
  ...englishRoleNames.map((name, index) => [name.toLowerCase(), applicationPositions[index]]),
  ['in charge numaindgan punjab', 'انچارج نمائندگان پنجاب'],
]);
const provinceLabelsUr = {
  'Azad Kashmir': 'آزاد کشمیر',
  Balochistan: 'بلوچستان',
  'Gilgit Baltistan': 'گلگت بلتستان',
  Islamabad: 'اسلام آباد',
  'Khyber Pakhtunkhwa': 'خیبر پختونخوا',
  Punjab: 'پنجاب',
  Sindh: 'سندھ',
};
const defaultRoleFees = Object.fromEntries([...applicationPositions.map((name, index) => [name, defaultFees[index]]), ...englishRoleNames.map((name, index) => [name, defaultFees[index]]), ['In charge Numaindgan Punjab', 20000]]);
export function applicationRoleLabel(name, language = 'en') {
  if (language === 'ur') return urduRoleLabels[String(name || '').trim().toLowerCase()] || name;
  return roleLabels[name] || name;
}
export function applicationProvinceLabel(name, language = 'en') {
  return language === 'ur' ? (provinceLabelsUr[name] || name) : name;
}
export function applicationRoleFee(role, roles = []) {
  const configured = roles.find(item => item.name === role);
  if (configured && Number.isFinite(Number(configured.fee))) return Number(configured.fee);
  return defaultRoleFees[role] ?? null;
}
