'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pencil, X } from 'lucide-react';
import { applicationLocations, applicationPositions, applicationLocationLevel, applicationFixedProvince, applicationDesignationArea, changeApplication, emptyApplication, applicationRoleLabel, validateApplication, validateApplicationPhoto } from '../lib/application';

const labels = { role: 'Designation / role', designationArea: 'Designation area', name: 'Full name', father_name: 'Father’s name', phone: 'Phone number', cnic: 'CNIC number', address: 'Home address', province: 'Province / territory', district: 'District', tehsil: 'Tehsil', city: 'City / town' };

export default function ApplicationForm({ onContinue, initialData = emptyApplication, initialPhoto = null, roles = [] }) {
  const [data, setData] = useState(initialData);
  const [errors, setErrors] = useState({});
  const [photo, setPhoto] = useState(initialPhoto);
  const [photoPreview, setPhotoPreview] = useState(() => initialPhoto ? URL.createObjectURL(initialPhoto) : '');
  const [reviewed, setReviewed] = useState(false);
  const formRef = useRef(null);
  const photoRef = useRef(null);
  const reviewRef = useRef(null);
  const province = applicationLocations.find(p => p.name === data.province);
  const district = province?.districts.find(d => d.name === data.district);
  const locationLevel = applicationLocationLevel(data.role, roles);
  const fixedProvince = applicationFixedProvince(data.role, roles);

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  useEffect(() => { if (reviewed) reviewRef.current?.focus(); }, [reviewed]);

  function change(event) {
    const { name, value } = event.target;
    setData(previous => changeApplication(previous, name, value, roles));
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
    const nextErrors = validateApplication(data, roles);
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
    window.requestAnimationFrame(() => formRef.current?.elements.namedItem('role')?.focus());
  }
  function errorProps(name, hint) {
    return { 'aria-invalid': Boolean(errors[name]), 'aria-describedby': [hint, errors[name] ? `apply-${name}-error` : ''].filter(Boolean).join(' ') || undefined };
  }
  function errorMessage(name) {
    return errors[name] ? <p className="application-error" id={`apply-${name}-error`}>{errors[name]}</p> : null;
  }
  function locationSelect(name, options, disabled, required = false) {
    return <div className="application-field"><label htmlFor={`apply-${name}`}>{labels[name]}{required && <span className="application-required">Required</span>}</label>
      <select id={`apply-${name}`} name={name} value={data[name]} onChange={change} disabled={disabled} required={required} {...errorProps(name, name === 'tehsil' || name === 'city' ? 'apply-location-hint' : undefined)}>
        <option value="">Choose an option</option>{options.map(option => <option key={option} value={option}>{option}</option>)}
      </select>{errorMessage(name)}</div>;
  }

  return <>
    <form ref={formRef} className="application-form" method="post" action="/apply" noValidate onSubmit={review} hidden={reviewed} aria-label="Membership application">
      <fieldset><legend>Designation / role</legend><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="apply-role">{labels.role}<span className="application-required">Required</span></label><select id="apply-role" name="role" value={data.role} onChange={change} required {...errorProps('role')}><option value="">Choose your role</option>{(roles.length ? roles.map(item => item.name) : applicationPositions).map(role => <option key={role} value={role}>{applicationRoleLabel(role)}</option>)}</select>{errorMessage('role')}{locationLevel === 'province' && fixedProvince && <p className="application-help">This role covers {fixedProvince === 'Punjab' ? 'Punjab' : fixedProvince}.</p>}</div>
      </div></fieldset>
      {!data.role && <p className="application-help">Start by choosing the role you want to apply for.</p>}
      {data.role && <>
      <fieldset><legend>Personal details</legend><div className="application-fields">
        <div className="application-field"><label htmlFor="apply-name">{labels.name}<span className="application-required">Required</span></label><input id="apply-name" name="name" autoComplete="name" maxLength={100} required dir="auto" value={data.name} onChange={change} {...errorProps('name')} />{errorMessage('name')}</div>
        <div className="application-field"><label htmlFor="apply-father_name">{labels.father_name}<span className="application-required">Required</span></label><input id="apply-father_name" name="father_name" autoComplete="off" maxLength={100} required dir="auto" value={data.father_name} onChange={change} {...errorProps('father_name')} />{errorMessage('father_name')}</div>
        <div className="application-field"><label htmlFor="apply-phone">{labels.phone}<span className="application-required">Required</span></label><input id="apply-phone" name="phone" type="tel" autoComplete="tel" maxLength={25} required dir="ltr" placeholder="03001234567" value={data.phone} onChange={change} {...errorProps('phone')} />{errorMessage('phone')}</div>
        <div className="application-field"><label htmlFor="apply-cnic">{labels.cnic}<span className="application-required">Required</span></label><input id="apply-cnic" name="cnic" inputMode="numeric" autoComplete="off" maxLength={15} required dir="ltr" placeholder="35202-1234567-1" value={data.cnic} onChange={change} {...errorProps('cnic')} />{errorMessage('cnic')}</div>
        <div className="application-field application-wide"><label htmlFor="apply-address">{labels.address}<span className="application-required">Required</span></label><textarea id="apply-address" name="address" autoComplete="street-address" maxLength={500} rows={3} required dir="auto" value={data.address} onChange={change} {...errorProps('address')} />{errorMessage('address')}</div>
      </div></fieldset>
      {(locationLevel !== 'province' || !fixedProvince) && <fieldset><legend>Designation area</legend>
        <p className="application-help" id="apply-location-hint">{locationLevel === 'province' ? 'Choose your province or territory.' : locationLevel === 'district' ? 'Choose your province, then your district.' : locationLevel === 'tehsil' ? 'Choose your province, district and tehsil, in that order.' : 'Choose your province and district, then enter your city or town. Tehsil is optional.'}</p>
        <div className="application-fields">
          {!fixedProvince && locationSelect('province', applicationLocations.map(p => p.name), false, true)}
          {locationLevel !== 'province' && locationSelect('district', province?.districts.map(d => d.name) || [], !province, true)}
          {!['province', 'district'].includes(locationLevel) && locationSelect('tehsil', district?.tehsils || [], !district?.tehsils.length, locationLevel === 'tehsil')}
          {locationLevel === 'all' && <div className="application-field"><label htmlFor="apply-city">{labels.city}<span className="application-required">Required</span></label>
            <input id="apply-city" name="city" list="apply-city-options" value={data.city} onChange={change} required disabled={!district} maxLength={100} dir="auto" autoComplete="address-level2" placeholder="Enter your city or town" {...errorProps('city', 'apply-city-hint')} />
            <datalist id="apply-city-options">{district?.cities.map(city => <option key={city} value={city} />)}</datalist>
            <p className="application-help" id="apply-city-hint">{district?.cities.length ? 'Choose a suggestion, or type your town if it is not listed.' : 'Enter your city or town.'}</p>{errorMessage('city')}</div>}
        </div>
        {locationLevel === 'tehsil' && district && !district.tehsils.length && <p className="application-help">No tehsil list is available for this district.</p>}
      </fieldset>}
      <fieldset><legend>Portrait photo</legend><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="apply-photo">Portrait photo<span className="application-optional">Optional</span></label><p id="apply-photo-hint" className="application-help">JPG, PNG or WebP. Maximum 4 MB.</p><input ref={photoRef} id="apply-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} {...errorProps('photo', 'apply-photo-hint')} />{errorMessage('photo')}
          {photoPreview && <div className="application-photo"><img src={photoPreview} alt="Selected portrait preview" width={96} height={120} /><div><p dir="auto">{photo?.name}</p><button type="button" onClick={removePhoto}><X size={16} />Remove photo</button></div></div>}
        </div>
      </div></fieldset>
      {Object.values(errors).some(Boolean) && <p className="application-error" role="alert">Please correct the highlighted fields.</p>}
      <div className="application-actions"><button type="submit" className="news-button">Review your details<ArrowRight size={18} /></button><p>You can check and edit your details before creating an account.</p></div>
      </>}
    </form>
    {reviewed && <section className="application-review" aria-labelledby="application-review-title"><h2 ref={reviewRef} tabIndex={-1} id="application-review-title">Check your details</h2><p className="application-notice" role="status">{onContinue ? 'Check the spelling of your name and CNIC. Your details have not been submitted yet.' : 'Your application has not been submitted. Applications are currently unavailable.'}</p><dl>{Object.entries(labels).filter(([key]) => !['province', 'district', 'tehsil', 'city'].includes(key)).map(([key, label]) => <div key={key}><dt>{label}</dt><dd><bdi dir={key === 'phone' || key === 'cnic' ? 'ltr' : 'auto'}>{key === 'designationArea' ? applicationDesignationArea(data, roles) : (key === 'role' ? applicationRoleLabel(data[key]) : data[key]) || 'Not provided'}</bdi></dd></div>)}<div><dt>Portrait photo</dt><dd dir="auto">{photo?.name || 'No photo selected'}</dd></div></dl><div className="application-actions"><button type="button" className="application-edit" onClick={edit}><Pencil size={17} />Edit details</button><button type="button" className="news-button" disabled={!onContinue} onClick={() => onContinue?.(data, photo)}>Continue to account</button></div></section>}
  </>;
}
