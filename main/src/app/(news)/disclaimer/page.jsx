import Link from 'next/link';
import { CONTACT_EMAIL, metadataFor } from '../../../lib/seo';

export const metadata = metadataFor(
  'Disclaimer & Editorial Policy',
  '/disclaimer',
  '96 News HD Editorial Policy and Disclaimer covering news reporting accuracy, third-party attributions, and how to request corrections.'
);

export default function DisclaimerPage() {
  return (
    <div className="legal-page news-container" dir="ltr" lang="en">
      <article className="legal-card">
        <p className="legal-kicker">96 News HD · Standards &amp; Corrections</p>
        <h1>Disclaimer &amp; Editorial Policy</h1>
        <p className="legal-updated">Last updated: November 26, 2026 · www.96newshd.com &amp; 96 News HD App</p>

        <div className="legal-body">
          <section>
            <h2>1. News Reporting Accuracy</h2>
            <p>
              <strong>96 News HD</strong> strives to ensure that all news reports, breaking updates, and informational features on{' '}
              <a href="https://www.96newshd.com">www.96newshd.com</a> and in the official <strong>96 News HD</strong> mobile app
              are accurate and verified at the time of publication.
              Because breaking news evolves rapidly, details in developing reports are updated as official confirmation or
              additional evidence becomes available. Content published here is for general news and informational purposes and
              does not constitute legal, financial, or medical advice.
            </p>
          </section>

          <section>
            <h2>2. Wire &amp; Third-Party Attributions</h2>
            <ul>
              <li>
                <strong>Attributed Sources:</strong> Reports incorporating official press releases, government notifications,
                accredited news agency dispatches, or public statements explicitly attribute the originating source.
              </li>
              <li>
                <strong>Opinions &amp; Interviews:</strong> Opinions expressed in quoted interviews, guest columns, or external
                statements represent the views of the respective speaker or author and do not necessarily reflect the official
                position of 96 News HD.
              </li>
              <li>
                <strong>Advertising Separation:</strong> Advertisements served by third-party networks (including Google AdSense)
                are distinct from editorial coverage and do not imply endorsement by 96 News HD.
              </li>
            </ul>
          </section>

          <section>
            <h2>3. How Readers Can Submit Corrections</h2>
            <p>
              If you spot a factual inaccuracy, misattribution, typographical error, or outdated detail in any article on
              96newshd.com, please notify our editorial desk right away:
            </p>
            <ul>
              <li>
                <strong>Email:</strong> Send the article URL, the specific statement in question, and supporting verification
                to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              </li>
              <li>
                <strong>Online Form / Phone / WhatsApp:</strong> Submit a correction request via our{' '}
                <Link href="/contact">Contact Us</Link> page, call <a href="tel:+923008687435">0300-8687435</a>, or message us
                on WhatsApp at <a href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer">0313-8687435</a>.
              </li>
            </ul>
            <p>
              Our senior editors review every correction request promptly and update verified errors with clear editorial notes.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
