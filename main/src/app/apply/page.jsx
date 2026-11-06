import Link from 'next/link';
import ApplicationForm from '../../components/ApplicationForm';
import { metadataFor } from '../../lib/seo';
import './apply.css';

export const metadata = metadataFor('درخواست دیں', '/apply', '96 نیوز ایچ ڈی میں نمائندگی کے لیے اپنی ذاتی معلومات، علاقہ اور مطلوبہ عہدہ درج کریں۔ درخواستوں کی وصولی فی الحال دستیاب نہیں ہے۔');

export default function ApplyPage() {
  return <div className="news-container application-page"><div className="breadcrumbs"><Link href="/">صفحہ اول</Link><span>/</span><span>درخواست دیں</span></div>
    <header className="application-heading"><h1>نمائندگی کے لیے درخواست</h1><p>اپنی معلومات، علاقہ اور مطلوبہ عہدہ درج کریں۔</p></header>
    <div className="application-notice"><strong>درخواستیں فی الحال وصول نہیں کی جا رہیں۔</strong><p>آپ فارم پُر کر کے معلومات کا جائزہ لے سکتے ہیں۔ معلومات اور تصویر ارسال یا مستقل طور پر محفوظ نہیں کی جائیں گی۔</p></div>
    <div className="application-layout"><div><ApplicationForm /></div><aside className="application-guide" aria-labelledby="application-guide-title"><h2 id="application-guide-title">فارم پُر کرنے سے پہلے</h2><ul><li>نام اور شناختی کارڈ نمبر درست درج کریں۔</li><li>ایسا فون نمبر درج کریں جس پر آپ سے رابطہ ہو سکے۔</li><li>صوبہ تبدیل کرنے پر ضلع، تحصیل اور شہر دوبارہ منتخب کریں۔</li><li>تصویر اختیاری ہے۔</li></ul><p>معلومات صرف اس کھلے صفحے میں رہیں گی۔ صفحہ ری لوڈ یا بند کرنے پر ختم ہو جائیں گی۔</p><Link href="/privacy-policy">رازداری کی پالیسی</Link></aside></div>
  </div>;
}
