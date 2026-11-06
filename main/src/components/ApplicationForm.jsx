'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, X } from 'lucide-react';
import { applicationLocations, applicationPositions, changeApplication, emptyApplication, validateApplication, validateApplicationPhoto } from '../lib/application';

const labels = { name: 'مکمل نام', phone: 'فون نمبر', cnic: 'شناختی کارڈ نمبر', address: 'مکمل پتہ', province: 'صوبہ / علاقہ', district: 'ضلع', tehsil: 'تحصیل', city: 'شہر / قصبہ', role: 'مطلوبہ عہدہ' };

export default function ApplicationForm() {
  const [data, setData] = useState(emptyApplication);
  const [errors, setErrors] = useState({});
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const formRef = useRef(null);
  const photoRef = useRef(null);
  const reviewRef = useRef(null);
  const province = applicationLocations.find(p => p.name === data.province);
  const district = province?.districts.find(d => d.name === data.district);

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  useEffect(() => { if (reviewed) reviewRef.current?.focus(); }, [reviewed]);

  function change(event) {
    const { name, value } = event.target;
    setData(previous => changeApplication(previous, name, value));
    setErrors({});
  }
  function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateApplicationPhoto(file);
    if (error) { setErrors(previous => ({ ...previous, photo: error })); event.target.value = ''; return; }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setErrors(previous => ({ ...previous, photo: undefined }));
  }
  function removePhoto() {
    setPhoto(null); setPhotoPreview('');
    if (photoRef.current) photoRef.current.value = '';
    setErrors(previous => ({ ...previous, photo: undefined }));
  }
  function review(event) {
    event.preventDefault();
    const nextErrors = validateApplication(data);
    const photoError = validateApplicationPhoto(photo);
    if (photoError) nextErrors.photo = photoError;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      formRef.current?.elements.namedItem(Object.keys(nextErrors)[0])?.focus();
      return;
    }
    setReviewed(true);
  }
  function edit() {
    setReviewed(false);
    window.requestAnimationFrame(() => formRef.current?.elements.namedItem('name')?.focus());
  }
  function errorProps(name, hint) {
    return { 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint, errors[name] ? `apply-${name}-error` : ''].filter(Boolean).join(' ') || undefined };
  }
  function errorMessage(name) {
    return errors[name] ? <p className="application-error" id={`apply-${name}-error`}>{errors[name]}</p> : null;
  }
  function locationSelect(name, options, disabled, required = false) {
    return <div className="application-field"><label htmlFor={`apply-${name}`}>{labels[name]}{required && <span className="application-required">ضروری</span>}</label>
      <select id={`apply-${name}`} name={name} value={data[name]} onChange={change} disabled={disabled} required={required} {...errorProps(name, name === 'tehsil' || name === 'city' ? 'apply-location-hint' : undefined)}>
        <option value="">منتخب کریں</option>{options.map(option => <option key={option} value={option}>{option}</option>)}
      </select>{errorMessage(name)}</div>;
  }

  return <>
    <form ref={formRef} className="application-form" method="post" action="/apply" noValidate onSubmit={review} hidden={reviewed} aria-label="نمائندگی کی درخواست">
      <fieldset><legend>ذاتی معلومات</legend><div className="application-fields">
        <div className="application-field"><label htmlFor="apply-name">{labels.name}<span className="application-required">ضروری</span></label><input id="apply-name" name="name" autoComplete="name" maxLength={120} required dir="auto" value={data.name} onChange={change} {...errorProps('name')} />{errorMessage('name')}</div>
        <div className="application-field"><label htmlFor="apply-phone">{labels.phone}<span className="application-required">ضروری</span></label><input id="apply-phone" name="phone" type="tel" autoComplete="tel" maxLength={25} required dir="ltr" placeholder="03001234567" value={data.phone} onChange={change} {...errorProps('phone')} />{errorMessage('phone')}</div>
        <div className="application-field"><label htmlFor="apply-cnic">{labels.cnic}<span className="application-required">ضروری</span></label><input id="apply-cnic" name="cnic" inputMode="numeric" autoComplete="off" maxLength={15} required dir="ltr" placeholder="35202-1234567-1" value={data.cnic} onChange={change} {...errorProps('cnic')} />{errorMessage('cnic')}</div>
        <div className="application-field application-wide"><label htmlFor="apply-address">{labels.address}<span className="application-required">ضروری</span></label><textarea id="apply-address" name="address" autoComplete="street-address" maxLength={500} rows={3} required dir="auto" value={data.address} onChange={change} {...errorProps('address')} />{errorMessage('address')}</div>
      </div></fieldset>
      <fieldset><legend>علاقے کی تفصیلات</legend><p className="application-help" id="apply-location-hint">پہلے صوبہ اور ضلع منتخب کریں، پھر تحصیل یا شہر میں سے کم از کم ایک منتخب کریں۔</p><div className="application-fields">
        {locationSelect('province', applicationLocations.map(p => p.name), false, true)}
        {locationSelect('district', province?.districts.map(d => d.name) || [], !province, true)}
        {locationSelect('tehsil', district?.tehsils || [], !district?.tehsils.length)}
        {locationSelect('city', district?.cities || [], !district?.cities.length)}
      </div></fieldset>
      <fieldset><legend>عہدہ اور تصویر</legend><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="apply-role">{labels.role}<span className="application-required">ضروری</span></label><select id="apply-role" name="role" value={data.role} onChange={change} required {...errorProps('role')}><option value="">عہدہ منتخب کریں</option>{applicationPositions.map(role => <option key={role} value={role}>{role}</option>)}</select>{errorMessage('role')}</div>
        <div className="application-field application-wide"><label htmlFor="apply-photo">تصویر<span className="application-optional">اختیاری</span></label><p id="apply-photo-hint" className="application-help">JPG، PNG یا WebP تصویر، زیادہ سے زیادہ ۴ ایم بی۔</p><input ref={photoRef} id="apply-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} {...errorProps('photo', 'apply-photo-hint')} />{errorMessage('photo')}
          {photoPreview && <div className="application-photo"><img src={photoPreview} alt="منتخب تصویر کا پیش منظر" width={96} height={120} /><div><p dir="auto">{photo?.name}</p><button type="button" onClick={removePhoto}><X size={16} />تصویر ہٹائیں</button></div></div>}
        </div>
      </div></fieldset>
      {Object.values(errors).some(Boolean) && <p className="application-error" role="alert">براہ کرم درج کردہ معلومات میں نشان زدہ غلطیاں درست کریں۔</p>}
      <div className="application-actions"><button type="submit" className="news-button">معلومات کا جائزہ لیں<ArrowLeft size={18} /></button><p>یہ قدم درخواست جمع نہیں کرے گا۔</p></div>
    </form>
    {reviewed && <section className="application-review" aria-labelledby="application-review-title"><h2 ref={reviewRef} tabIndex={-1} id="application-review-title">آپ کی معلومات کا جائزہ</h2><p className="application-notice" role="status">یہ درخواست جمع نہیں ہوئی۔ درخواست جمع کرانے کی سہولت فی الحال دستیاب نہیں ہے۔</p><dl>{Object.entries(labels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd><bdi dir={key === 'phone' || key === 'cnic' ? 'ltr' : 'auto'}>{data[key] || 'درج نہیں کیا گیا'}</bdi></dd></div>)}<div><dt>تصویر</dt><dd dir="auto">{photo?.name || 'منتخب نہیں کی گئی'}</dd></div></dl><div className="application-actions"><button type="button" className="application-edit" onClick={edit}><Pencil size={17} />معلومات میں ترمیم کریں</button><button type="button" className="news-button" disabled>درخواست جمع کرائیں</button></div></section>}
  </>;
}
