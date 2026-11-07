import Link from 'next/link';
import ApplicationFlow from '../../components/ApplicationFlow';
import { metadataFor } from '../../lib/seo';
import './apply.css';

export const metadata = metadataFor('درخواست دیں', '/apply', '96 نیوز ایچ ڈی میں نمائندگی کے لیے اپنی ذاتی معلومات، علاقہ اور مطلوبہ عہدہ درج کریں۔ اکاؤنٹ بنائیں اور ادائیگی کی تصدیق کے لیے درخواست جمع کرائیں۔');

export default function ApplyPage() {
  return <div className="news-container application-page"><div className="breadcrumbs"><Link href="/">صفحہ اول</Link><span>/</span><span>درخواست دیں</span></div>
    <header className="application-heading"><h1>نمائندگی کے لیے درخواست</h1><p>پہلے مطلوبہ عہدہ منتخب کریں، پھر اپنی معلومات اور عہدے کا علاقہ درج کریں۔</p></header>
    <div className="application-notice"><strong>یہ سہولت فی الحال بیٹا مرحلے میں ہے۔</strong><p>درخواست کے بعد اکاؤنٹ بنائیں، پھر ادائیگی کی رسید جمع کرائیں۔ پروفائل انتظامیہ کی منظوری کے بعد فعال ہو گی۔ ادائیگی کا مرحلہ کھلنے سے پہلے کوئی رقم نہ بھیجیں۔</p></div>
    <div className="application-layout"><div><ApplicationFlow /></div><aside className="application-guide" aria-labelledby="application-guide-title"><h2 id="application-guide-title">فارم پُر کرنے سے پہلے</h2><ul><li>نام اور شناختی کارڈ نمبر درست درج کریں۔</li><li>ایسا فون نمبر درج کریں جس پر آپ سے رابطہ ہو سکے۔</li><li>پنجاب کے مخصوص عہدوں کے لیے علاقہ پہلے سے مقرر ہے۔</li><li>تحصیل کے عہدے کے لیے صوبہ، ضلع اور تحصیل منتخب کریں۔</li><li>ڈسٹرکٹ کے عہدے کے لیے صوبہ اور ضلع منتخب کریں۔</li><li>دیگر عہدوں کے لیے صوبہ، ضلع اور شہر درج کریں۔ تحصیل اختیاری ہے۔</li><li>تصویر اختیاری ہے۔</li></ul><p>اکاؤنٹ کی تصدیق کے بعد معلومات محفوظ ہوں گی۔ اس سے پہلے صفحہ ری لوڈ یا بند کرنے پر فارم کی معلومات ختم ہو جائیں گی۔</p><Link href="/privacy-policy">رازداری کی پالیسی</Link></aside></div>
  </div>;
}
