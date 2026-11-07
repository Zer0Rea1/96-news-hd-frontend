'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';

export default function GoogleAnalytics() {
  const pathname = usePathname();
  const enabled = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== 'false' && (pathname === '/' || pathname === '/privacy-policy' || /^\/(?:news|page|tag)\/[^/]+\/?$/.test(pathname || ''));
  useEffect(() => { window['ga-disable-G-SNHV9NGGTB'] = !enabled; }, [enabled]);
  // Application and account flows must enter with a full document navigation.
  if (!enabled) return null;
  return <>
    <Script id="google-analytics" strategy="afterInteractive">{`
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      let pageReferrer = '';
      try {
        const referrer = new URL(document.referrer);
        pageReferrer = referrer.origin + referrer.pathname;
      } catch {}
      // Keep query strings and fragments out of the initial page view.
      gtag('config', 'G-SNHV9NGGTB', {
        page_location: window.location.origin + window.location.pathname,
        page_referrer: pageReferrer
      });
    `}</Script>
    <Script async src="https://www.googletagmanager.com/gtag/js?id=G-SNHV9NGGTB" strategy="afterInteractive" />
  </>;
}
