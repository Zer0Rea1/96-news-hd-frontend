import Link from 'next/link';
import { Noto_Nastaliq_Urdu } from 'next/font/google';
import Header from '../../components/Header';
import GoogleAnalytics from '../../components/GoogleAnalytics';
import { categories } from '../../data/categories';
import { SITE_ORIGIN, metadataFor } from '../../lib/seo';
import '../../index.css';
import '../../App.css';
const urdu = Noto_Nastaliq_Urdu({ subsets: ['arabic'], variable: '--font-urdu', display: 'swap' });
const { alternates: _rootCanonical, ...baseMetadata } = metadataFor('', '/');
export const metadata = { metadataBase: new URL(SITE_ORIGIN), ...baseMetadata };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#bc1924' };
export default function RootLayout({ children }) {
  const date = new Intl.DateTimeFormat('ur-PK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' }).format(new Date());
  return <html lang="ur" dir="rtl" className={urdu.variable}><body><div className="news-site"><a className="skip-link" href="#main-content">مواد پر جائیں</a><Header date={date} /><main id="main-content" className="public-main" tabIndex={-1}>{children}</main>
    <footer className="site-footer"><div className="news-container"><div className="footer-main"><Link href="/" className="footer-brand"><img src="/96news.jpg" width="62" height="62" alt="96 News HD" /><span>96 نیوز ایچ ڈی<small>ہر خبر باوثوق</small></span></Link><nav aria-label="فوٹر مینو"><a href="/apply">درخواست دیں</a><a href="https://play.google.com/store/apps/details?id=com.ranareal.x96newshdapp&hl=ur" target="_blank" rel="noopener noreferrer">اینڈرائیڈ ایپ</a>{categories.map(item => <Link key={item.slug} href={'/page/' + item.slug}>{item.label}</Link>)}</nav></div><div className="footer-bottom"><span lang="en" dir="ltr">© {new Date().getFullYear()} 96 News HD. All rights reserved.</span><div className="footer-links" dir="ltr" lang="en"><a href="https://play.google.com/store/apps/details?id=com.ranareal.x96newshdapp&hl=ur" target="_blank" rel="noopener noreferrer">Android App</a><a href="https://web.facebook.com/p/96-News-HD-100068920425494/" target="_blank" rel="noopener noreferrer">Facebook</a><a href="https://x.com/96NewsHD" target="_blank" rel="noopener noreferrer">X</a><a href="https://www.youtube.com/@96NewsHDofficial" target="_blank" rel="noopener noreferrer">YouTube</a><Link href="/about">About Us</Link><Link href="/contact">Contact Us</Link><Link href="/privacy-policy">Privacy Policy</Link><Link href="/terms">Terms &amp; Conditions</Link><Link href="/disclaimer">Disclaimer &amp; Editorial Policy</Link></div></div></div></footer>
  </div><GoogleAnalytics /></body></html>;
}
