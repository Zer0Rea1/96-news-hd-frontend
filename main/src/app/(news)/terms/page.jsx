import Link from 'next/link';
import { CONTACT_EMAIL, metadataFor } from '../../../lib/seo';

export const metadata = metadataFor(
  'Terms & Conditions',
  '/terms',
  'Terms and Conditions for using www.96newshd.com and the 96 News HD mobile app including intellectual property, acceptable use, and user responsibilities.'
);

export default function TermsPage() {
  return (
    <div className="legal-page news-container" dir="ltr" lang="en">
      <article className="legal-card">
        <p className="legal-kicker">96 News HD · Legal</p>
        <h1>Terms &amp; Conditions</h1>
        <p className="legal-updated">Effective: November 26, 2026 · Website: https://www.96newshd.com · App: 96 News HD</p>

        <div className="legal-body">
          <section>
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing or using <a href="https://www.96newshd.com">www.96newshd.com</a> or the official{' '}
              <strong>96 News HD</strong> mobile application (<code>com.ranareal.x96newshdapp</code>), you agree to comply with these
              Terms &amp; Conditions, our <Link href="/privacy-policy">Privacy Policy</Link>, and our{' '}
              <Link href="/disclaimer">Disclaimer &amp; Editorial Policy</Link>. If you do not agree, please discontinue use of the
              website and application.
            </p>
          </section>

          <section>
            <h2>2. Intellectual Property &amp; Copyright</h2>
            <p>
              All articles, Urdu editorial copy, headlines, broadcasts, photographs, logos, software, and design assets published on
              <strong> 96newshd.com</strong> and the <strong>96 News HD</strong> app are the property of{' '}
              <strong>96 News HD Pakistan LIMITED</strong> or licensed to us by respective rights holders.
            </p>
            <ul>
              <li>You may read, share links to, and print excerpts strictly for personal, non-commercial use.</li>
              <li>
                Republishing, syndicating, mirroring, or scraping full articles or branding without prior written consent is
                prohibited.
              </li>
            </ul>
          </section>

          <section>
            <h2>3. Acceptable Use &amp; User Responsibilities</h2>
            <ul>
              <li>Use the website only for lawful purposes and in a manner that does not disrupt site availability or security.</li>
              <li>Do not attempt unauthorized access to admin portals, APIs, user accounts, or automated bulk extraction.</li>
              <li>
                When submitting press applications or newsroom messages, you confirm all details and documents provided are
                accurate and truthful.
              </li>
            </ul>
          </section>

          <section>
            <h2>4. Third-Party Links &amp; Advertising</h2>
            <p>
              Our website includes advertisements served through Google AdSense and links to external websites (such as our
              Google Play app). We are not responsible for the content, offers, or practices of external sites.
            </p>
          </section>

          <section>
            <h2>5. Limitation of Liability &amp; Governing Law</h2>
            <p>
              Website content is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. To the fullest extent permitted by law,
              96 News HD shall not be liable for indirect or consequential damages arising from site downtime or reliance on
              published material. These Terms are governed by the laws of the Islamic Republic of Pakistan.
            </p>
          </section>

          <section>
            <h2>6. Contact</h2>
            <p>
              Questions regarding these Terms may be sent via our <Link href="/contact">Contact Us</Link> page or emailed to{' '}
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
