import { SITE_ORIGIN } from '../../lib/seo';
import './apply.css';
export const metadata = { metadataBase: new URL(SITE_ORIGIN) };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };
export default function ApplyLayout({ children }) {
  return <html lang="en" dir="ltr"><body className="apply-body"><a className="apply-skip" href="#application-main">Skip to application</a>{children}</body></html>;
}
