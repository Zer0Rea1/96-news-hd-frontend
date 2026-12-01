'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pencil, X } from 'lucide-react';
import { applicationLocations, applicationPositions, applicationLocationLevel, applicationFixedProvince, applicationDesignationArea, applicationProvinceLabel, applicationRoleFee, changeApplication, emptyApplication, applicationRoleLabel, stripUrduCharacters, URDU_SCRIPT_REGEX, validateApplication, validateApplicationPhoto } from '../lib/application';
import { applyCopy } from '../lib/apply-copy';

export default function ApplicationForm({ onContinue, initialData = emptyApplication, initialPhoto = null, roles = [], language = 'en' }) {
  const t = applyCopy[language] || applyCopy.en;
  const labels = t.labels;
  const [data, setData] = useState(() => ({ ...emptyApplication, ...initialData }));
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
  const selectedRole = roles.find(item => item.name === data.role);
  const selectedFee = data.role ? applicationRoleFee(data.role, roles) : null;
  const renewalFee = selectedRole && Number.isFinite(Number(selectedRole.renewal_fee)) ? Number(selectedRole.renewal_fee) : null;

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  useEffect(() => { if (reviewed) reviewRef.current?.focus(); }, [reviewed]);

  function change(event) {
    const { name, value } = event.target;
    if (['name', 'father_name', 'qualification', 'address', 'city'].includes(name) && URDU_SCRIPT_REGEX.test(value)) {
      const cleaned = stripUrduCharacters(value);
      event.target.value = cleaned;
      setData(previous => changeApplication(previous, name, cleaned, roles));
      setErrors(previous => ({ ...previous, [name]: t.englishOnlyError }));
      return;
    }
    setData(previous => changeApplication(previous, name, value, roles));
    setErrors({});
  }
  function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateApplicationPhoto(file, language);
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
    const nextErrors = validateApplication(data, roles, language);
    const photoError = validateApplicationPhoto(photo, language);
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
  function locationSelect(name, options, disabled, required = false, optionLabel = item => item) {
    return <div className="application-field"><label htmlFor={`apply-${name}`}>{labels[name]}{required && <span className="application-required">{t.required}</span>}</label>
      <select id={`apply-${name}`} name={name} value={data[name]} onChange={change} disabled={disabled} required={required} {...errorProps(name, name === 'tehsil' || name === 'city' ? 'apply-location-hint' : undefined)}>
        <option value="">{t.chooseOption}</option>{options.map(option => <option key={option} value={option}>{optionLabel(option)}</option>)}
      </select>{errorMessage(name)}</div>;
  }

  return <>
    <form ref={formRef} className="application-form" method="post" action="/apply" noValidate onSubmit={review} hidden={reviewed} aria-label="Membership application">
      <fieldset><legend>{t.roleLegend}</legend><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="apply-role">{labels.role}<span className="application-required">{t.required}</span></label><select id="apply-role" name="role" value={data.role} onChange={change} required {...errorProps('role')}><option value="">{t.chooseRole}</option>{(roles.length ? roles.map(item => item.name) : applicationPositions).map(role => { const fee = applicationRoleFee(role, roles); const label = applicationRoleLabel(role, language); return <option key={role} value={role}>{fee !== null ? `${label} — PKR ${fee.toLocaleString()}` : label}</option>; })}</select>{errorMessage('role')}{data.role && selectedFee !== null && <div className="application-role-fee" role="status"><strong>{t.feePrefix} <bdi dir="ltr">PKR {selectedFee.toLocaleString()}</bdi></strong> <span>({t.feeValidityNote}{renewalFee ? ` · ${t.feeRenewalNote} ` : ''}{renewalFee ? <bdi dir="ltr">PKR {renewalFee.toLocaleString()}</bdi> : ''} · {t.cardValidityNote})</span></div>}{locationLevel === 'province' && fixedProvince && <p className="application-help">{t.fixedProvinceNote(fixedProvince)}</p>}</div>
      </div></fieldset>
      {!data.role && <p className="application-help">{t.startHelp}</p>}
      {data.role && <>
      <fieldset><legend>{t.personalLegend}</legend><p className="application-english-note">{t.englishOnlyNotice}</p><div className="application-fields">
        <div className="application-field"><label htmlFor="apply-name">{labels.name}<span className="application-required">{t.required}</span></label><input id="apply-name" name="name" autoComplete="name" maxLength={100} required dir="ltr" lang="en" placeholder="Enter full name in English" value={data.name} onChange={change} {...errorProps('name')} />{errorMessage('name')}</div>
        <div className="application-field"><label htmlFor="apply-father_name">{labels.father_name}<span className="application-required">{t.required}</span></label><input id="apply-father_name" name="father_name" autoComplete="off" maxLength={100} required dir="ltr" lang="en" placeholder="Enter father’s full name in English" value={data.father_name} onChange={change} {...errorProps('father_name')} />{errorMessage('father_name')}</div>
        <div className="application-field"><label htmlFor="apply-date_of_birth">{labels.date_of_birth}<span className="application-required">{t.required}</span></label><input id="apply-date_of_birth" name="date_of_birth" type="date" autoComplete="bday" required dir="ltr" value={data.date_of_birth} onChange={change} {...errorProps('date_of_birth')} />{errorMessage('date_of_birth')}</div>
        <div className="application-field"><label htmlFor="apply-phone">{labels.phone}<span className="application-required">{t.required}</span></label><input id="apply-phone" name="phone" type="tel" autoComplete="tel" maxLength={25} required dir="ltr" placeholder="03001234567" value={data.phone} onChange={change} {...errorProps('phone')} />{errorMessage('phone')}</div>
        <div className="application-field"><label htmlFor="apply-cnic">{labels.cnic}<span className="application-required">{t.required}</span></label><input id="apply-cnic" name="cnic" inputMode="numeric" autoComplete="off" maxLength={15} required dir="ltr" placeholder="35202-1234567-1" value={data.cnic} onChange={change} {...errorProps('cnic')} />{errorMessage('cnic')}</div>
        <div className="application-field application-wide"><label htmlFor="apply-address">{labels.address}<span className="application-required">{t.required}</span></label><textarea id="apply-address" name="address" autoComplete="street-address" maxLength={500} rows={3} required dir="ltr" lang="en" placeholder="e.g. House 61, Street 1, F-8 Markaz, Islamabad" value={data.address} onChange={change} {...errorProps('address')} />{errorMessage('address')}</div>
        <div className="application-field application-wide"><label htmlFor="apply-qualification">{labels.qualification}<span className="application-optional">{t.optional}</span></label><input id="apply-qualification" name="qualification" maxLength={100} dir="ltr" lang="en" placeholder="e.g. Matric, Intermediate, BA / BS, MA" value={data.qualification} onChange={change} {...errorProps('qualification')} />{errorMessage('qualification')}</div>
      </div></fieldset>
      {(locationLevel !== 'province' || !fixedProvince) && <fieldset><legend>{t.areaLegend}</legend>
        <p className="application-help" id="apply-location-hint">{t.areaHints[locationLevel] || t.areaHints.all}</p>
        <div className="application-fields">
          {!fixedProvince && locationSelect('province', applicationLocations.map(p => p.name), false, true, p => applicationProvinceLabel(p, language))}
          {locationLevel !== 'province' && locationSelect('district', province?.districts.map(d => d.name) || [], !province, true)}
          {!['province', 'district'].includes(locationLevel) && locationSelect('tehsil', district?.tehsils || [], !district?.tehsils.length, locationLevel === 'tehsil')}
          {locationLevel === 'all' && <div className="application-field"><label htmlFor="apply-city">{labels.city}<span className="application-required">{t.required}</span></label>
            <input id="apply-city" name="city" list="apply-city-options" value={data.city} onChange={change} required disabled={!district} maxLength={100} dir="ltr" lang="en" autoComplete="address-level2" placeholder={t.cityPlaceholder} {...errorProps('city', 'apply-city-hint')} />
            <datalist id="apply-city-options">{district?.cities.map(city => <option key={city} value={city} />)}</datalist>
            <p className="application-help" id="apply-city-hint">{district?.cities.length ? t.cityHintSuggested : t.cityHintManual}</p>{errorMessage('city')}</div>}
        </div>
        {locationLevel === 'tehsil' && district && !district.tehsils.length && <p className="application-help">{t.noTehsilNote}</p>}
      </fieldset>}
      <fieldset><legend>{t.photoLegend}</legend><div className="application-fields">
        <div className="application-field application-wide"><label htmlFor="apply-photo">{t.photoLabel}<span className="application-required">{t.required}</span></label><p id="apply-photo-hint" className="application-help">{t.photoHint}</p><input ref={photoRef} id="apply-photo" name="photo" type="file" required accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} {...errorProps('photo', 'apply-photo-hint')} />{errorMessage('photo')}
          {photoPreview && <div className="application-photo"><img src={photoPreview} alt={t.photoPreviewAlt} width={96} height={120} /><div><p dir="auto">{photo?.name}</p><button type="button" onClick={removePhoto}><X size={16} />{t.removePhoto}</button></div></div>}
        </div>
      </div></fieldset>
      {Object.values(errors).some(Boolean) && <p className="application-error" role="alert">{t.fixHighlighted}</p>}
      <div className="application-actions"><button type="submit" className="news-button">{t.reviewButton}<ArrowRight size={18} /></button><p>{t.reviewHelp}</p></div>
      </>}
    </form>
    {reviewed && <section className="application-review" aria-labelledby="application-review-title"><h2 ref={reviewRef} tabIndex={-1} id="application-review-title">{t.reviewTitle}</h2><p className="application-notice" role="status">{onContinue ? t.reviewReadyNotice : t.reviewUnavailableNotice}</p><dl>{Object.entries(labels).filter(([key]) => !['province', 'district', 'tehsil', 'city'].includes(key)).map(([key, label]) => <div key={key}><dt>{label}</dt><dd><bdi dir={['phone', 'cnic', 'date_of_birth'].includes(key) ? 'ltr' : 'auto'}>{key === 'designationArea' ? applicationDesignationArea(data, roles) : (key === 'role' ? applicationRoleLabel(data[key], language) : data[key]) || t.notProvided}</bdi></dd></div>)}{selectedFee !== null && <div><dt>{t.feeRowLabel}</dt><dd><bdi dir="ltr">PKR {selectedFee.toLocaleString()}</bdi></dd></div>}<div><dt>{t.photoRowLabel}</dt><dd dir="auto">{photo?.name || t.noPhoto}</dd></div></dl><div className="application-actions"><button type="button" className="application-edit" onClick={edit}><Pencil size={17} />{t.editDetails}</button><button type="button" className="news-button" disabled={!onContinue} onClick={() => onContinue?.(data, photo)}>{t.continueAccount}</button></div></section>}
  </>;
}
