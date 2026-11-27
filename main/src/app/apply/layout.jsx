import { Noto_Nastaliq_Urdu } from 'next/font/google';
import { SITE_ORIGIN } from '../../lib/seo';
import './apply.css';
const urdu = Noto_Nastaliq_Urdu({ subsets: ['arabic'], variable: '--font-urdu', display: 'swap' });
export const metadata = { metadataBase: new URL(SITE_ORIGIN) };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };
export default function ApplyLayout({ children }) {
  return <html lang="ur" dir="rtl" className={urdu.variable}><body className="apply-body"><a className="apply-skip" href="#application-main">درخواست پر جائیں</a>{children}</body></html>;
}
