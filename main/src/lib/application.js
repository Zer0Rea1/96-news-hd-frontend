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
export const emptyApplication = { name: '', phone: '', cnic: '', address: '', province: '', district: '', tehsil: '', city: '', role: '' };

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

export function validateApplication(data, roles = []) {
  const errors = {};
  if (!(roles.length ? roles.map(item => item.name) : applicationPositions).includes(data.role)) errors.role = 'مطلوبہ عہدہ منتخب کریں۔';
  if (!data.name.trim() || data.name.trim().length > 100) errors.name = 'اپنا مکمل نام درج کریں۔';
  if (!/^\+?\d{7,15}$/.test(data.phone.replace(/[\s()-]/g, ''))) errors.phone = 'درست فون نمبر درج کریں۔';
  if (!/^(?:\d{13}|\d{5}-\d{7}-\d)$/.test(data.cnic.trim())) errors.cnic = '۱۳ ہندسوں کا درست شناختی کارڈ نمبر درج کریں۔';
  if (!data.address.trim() || data.address.trim().length > 500) errors.address = 'اپنا مکمل پتہ درج کریں۔';
  const province = applicationLocations.find(p => p.name === data.province);
  const district = province?.districts.find(d => d.name === data.district);
  const level = applicationLocationLevel(data.role, roles);
  const fixedProvince = applicationFixedProvince(data.role, roles);
  if (fixedProvince && level === 'province') {
    if (data.province !== fixedProvince) errors.role = 'عہدہ دوبارہ منتخب کریں تاکہ اس کا مقررہ علاقہ شامل ہو سکے۔';
  } else {
    if (!province) errors.province = 'صوبہ یا علاقہ منتخب کریں۔';
    if (level !== 'province' && province?.districts.length && !district) errors.district = 'ضلع منتخب کریں۔';
    if (level === 'tehsil' && district && !district.tehsils.includes(data.tehsil)) errors.tehsil = 'اپنی تحصیل منتخب کریں۔';
    if (level === 'all') {
      if (data.tehsil && !district?.tehsils.includes(data.tehsil)) errors.tehsil = 'منتخب ضلع کی تحصیل منتخب کریں۔';
      if (!data.city.trim()) errors.city = 'اپنا شہر یا قصبہ درج کریں۔';
      else if (data.city.trim().length > 100) errors.city = 'شہر یا قصبے کا نام ۱۰۰ حروف تک رکھیں۔';
    }
  }
  return errors;
}

export function validateApplicationPhoto(file) {
  if (!file) return '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'تصویر JPG، PNG یا WebP فارمیٹ میں منتخب کریں۔';
  if (file.size > 4 * 1024 * 1024) return 'تصویر کا حجم ۴ ایم بی سے کم رکھیں۔';
  return '';
}
