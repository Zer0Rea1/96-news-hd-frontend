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
export const emptyApplication = { name: '', father_name: '', phone: '', cnic: '', address: '', province: '', district: '', tehsil: '', city: '', role: '' };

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
  if (!(roles.length ? roles.map(item => item.name) : applicationPositions).includes(data.role)) errors.role = 'Choose your role.';
  if (!data.father_name?.trim() || data.father_name.trim().length > 100) errors.father_name = 'Enter your father’s full name.';
  if (!data.name.trim() || data.name.trim().length > 100) errors.name = 'Enter your full name.';
  if (!/^\+?\d{7,15}$/.test(data.phone.replace(/[\s()-]/g, ''))) errors.phone = 'Enter a valid phone number, such as 03001234567.';
  if (!/^(?:\d{13}|\d{5}-\d{7}-\d)$/.test(data.cnic.trim())) errors.cnic = 'Enter a valid 13-digit CNIC number.';
  if (!data.address.trim() || data.address.trim().length > 500) errors.address = 'Enter your home address.';
  const province = applicationLocations.find(p => p.name === data.province);
  const district = province?.districts.find(d => d.name === data.district);
  const level = applicationLocationLevel(data.role, roles);
  const fixedProvince = applicationFixedProvince(data.role, roles);
  if (fixedProvince && level === 'province') {
    if (data.province !== fixedProvince) errors.role = 'Choose the role again to set its fixed area.';
  } else {
    if (!province) errors.province = 'Choose your province or territory.';
    if (level !== 'province' && province?.districts.length && !district) errors.district = 'Choose your district.';
    if (level === 'tehsil' && district && !district.tehsils.includes(data.tehsil)) errors.tehsil = 'Choose your tehsil.';
    if (level === 'all') {
      if (data.tehsil && !district?.tehsils.includes(data.tehsil)) errors.tehsil = 'Choose a tehsil within your district.';
      if (!data.city.trim()) errors.city = 'Enter your city or town.';
      else if (data.city.trim().length > 100) errors.city = 'Keep the city or town name within 100 characters.';
    }
  }
  return errors;
}

export function validateApplicationPhoto(file) {
  if (!file) return '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPG, PNG or WebP image.';
  if (file.size > 4 * 1024 * 1024) return 'Choose an image no larger than 4 MB.';
  return '';
}

const roleLabels = Object.fromEntries(applicationPositions.map((name, index) => [name, ['Reporter', 'City reporter', 'Crime reporter', 'Tehsil reporter', 'Deputy bureau chief', 'Bureau chief', 'District chief reporter', 'Chief reporter Punjab', 'Incharge representatives Punjab'][index]]));
export function applicationRoleLabel(name) { return roleLabels[name] || name; }
