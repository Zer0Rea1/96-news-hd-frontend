import locations from '../data/application-locations.json';

// Source: the existing application system's location data and position names; availability is not checked here.
export const applicationLocations = locations.provinces;
export const applicationPositions = ['رپورٹر', 'سٹی رپورٹر', 'کرائم رپورٹر', 'تحصیل رپورٹر', 'ڈپٹی بیورو چیف', 'بیورو چیف', 'ڈسٹرکٹ چیف رپورٹر', 'چیف رپورٹر پنجاب', 'انچارج نمائندگان پنجاب'];
export const emptyApplication = { name: '', phone: '', cnic: '', address: '', province: '', district: '', tehsil: '', city: '', role: '' };

export function changeApplication(data, name, value) {
  const next = { ...data, [name]: value };
  if (name === 'province') Object.assign(next, { district: '', tehsil: '', city: '' });
  if (name === 'district') Object.assign(next, { tehsil: '', city: '' });
  if (['province', 'district', 'tehsil', 'city'].includes(name)) next.role = '';
  return next;
}

export function validateApplication(data) {
  const errors = {};
  if (!data.name.trim() || data.name.trim().length > 120) errors.name = 'اپنا مکمل نام درج کریں۔';
  if (!/^\+?\d{7,15}$/.test(data.phone.replace(/[\s()-]/g, ''))) errors.phone = 'درست فون نمبر درج کریں۔';
  if (!/^(?:\d{13}|\d{5}-\d{7}-\d)$/.test(data.cnic.trim())) errors.cnic = '۱۳ ہندسوں کا درست شناختی کارڈ نمبر درج کریں۔';
  if (!data.address.trim() || data.address.trim().length > 500) errors.address = 'اپنا مکمل پتہ درج کریں۔';
  const province = applicationLocations.find(p => p.name === data.province);
  const district = province?.districts.find(d => d.name === data.district);
  if (!province) errors.province = 'صوبہ یا علاقہ منتخب کریں۔';
  if (province?.districts.length && !district) errors.district = 'ضلع منتخب کریں۔';
  if (data.tehsil && !district?.tehsils.includes(data.tehsil)) errors.tehsil = 'منتخب ضلع کی تحصیل منتخب کریں۔';
  if (data.city && !district?.cities.includes(data.city)) errors.city = 'منتخب ضلع کا شہر منتخب کریں۔';
  if (district && (district.tehsils.length || district.cities.length) && !data.tehsil && !data.city) errors.tehsil = 'تحصیل یا شہر میں سے کم از کم ایک منتخب کریں۔';
  if (!applicationPositions.includes(data.role)) errors.role = 'مطلوبہ عہدہ منتخب کریں۔';
  return errors;
}

export function validateApplicationPhoto(file) {
  if (!file) return '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'تصویر JPG، PNG یا WebP فارمیٹ میں منتخب کریں۔';
  if (file.size > 4 * 1024 * 1024) return 'تصویر کا حجم ۴ ایم بی سے کم رکھیں۔';
  return '';
}
