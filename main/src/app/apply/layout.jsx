import { MessageCircle } from 'lucide-react';
import { SITE_ORIGIN } from '../../lib/seo';
import './apply.css';
export const metadata = { metadataBase: new URL(SITE_ORIGIN) };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };
export default function ApplyLayout({ children }) {
  return <html lang="en" dir="ltr"><body className="apply-body"><a className="apply-skip" href="#application-main">Skip to application</a>{children}<a className="application-support" href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp support: 0313-8687435"><MessageCircle size={24} aria-hidden="true" /><span>WhatsApp support<small>0313-8687435</small></span></a></body></html>;
}
