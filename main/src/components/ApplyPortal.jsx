'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import ApplicationFlow from './ApplicationFlow';
import { applyCopy } from '../lib/apply-copy';

export default function ApplyPortal() {
  const [language, setLanguage] = useState('ur');
  const t = applyCopy[language];
  const dir = language === 'ur' ? 'rtl' : 'ltr';
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  return (
    <div className="application-page" lang={language} dir={dir}>
      <header className="application-brand">
        <Link href="/" aria-label="96 News HD home">
          <img src="/96news.jpg" width="56" height="56" alt="" />
          <div>
            <strong dir="ltr">96 News HD</strong>
            <span className="application-tagline">{t.brandTagline}</span>
          </div>
        </Link>
        <div className="application-header-actions">
          <button
            type="button"
            className="apply-language-toggle"
            aria-label={t.toggleAria}
            lang={language === 'ur' ? 'en' : 'ur'}
            dir={language === 'ur' ? 'ltr' : 'rtl'}
            onClick={() => setLanguage(language === 'ur' ? 'en' : 'ur')}
          >
            {t.toggleLabel}
          </button>
        </div>
      </header>
      <main id="application-main" tabIndex={-1}>
        <header className="application-heading">
          <h1>{t.heading}</h1>
          <p>
            {language === 'ur' ? (
              <><strong>{t.companyName}</strong> {t.lead}</>
            ) : (
              <>Official press accreditation portal for <strong>{t.companyName}</strong> {t.lead}</>
            )}
          </p>
        </header>
        <ApplicationFlow language={language} />
        <section className="application-overview" aria-labelledby="apply-overview-title">
          <h2 id="apply-overview-title">{t.overviewTitle}</h2>
          <dl className="application-overview-grid">
            <div>
              <dt>{t.overview[0].title}</dt>
              <dd>{t.overview[0].body}</dd>
            </div>
            <div>
              <dt>{t.overview[1].title}</dt>
              <dd>{t.overview[1].body}</dd>
            </div>
            <div>
              <dt>{t.overview[2].title}</dt>
              <dd>
                {t.overview[2].bodyBefore}
                <a href="https://profile.96newshd.com" dir="ltr">{t.overview[2].portalLink}</a>
                {t.overview[2].bodyMid}
                <Link href="/terms">{t.overview[2].terms}</Link>,{' '}
                <Link href="/privacy-policy">{t.overview[2].privacy}</Link>,{' '}
                <Link href="/disclaimer">{t.overview[2].editorial}</Link>
                {t.overview[2].bodyAfter}
              </dd>
            </div>
          </dl>
        </section>
      </main>
      <p className="application-privacy">
        {t.privacyText} <Link href="/privacy-policy">{t.privacyLink}</Link> · <Link href="/terms">{t.termsLink}</Link> · <Link href="/contact">{t.contactLink}</Link>
      </p>
      <a className="application-support" href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer" aria-label={t.whatsappAria}>
        <MessageCircle size={24} aria-hidden="true" />
        <span>{t.whatsappTitle}<small dir="ltr">0313-8687435</small></span>
      </a>
    </div>
  );
}
