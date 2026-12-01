import Link from 'next/link';
import { CEO_PHOTOS, ceoPersonSchema, CONTACT_EMAIL, jsonLd, metadataFor, organizationSchema, SITE_ORIGIN } from '../../../lib/seo';

export const metadata = metadataFor(
  'About 96 News HD — Founder & CEO Rana Manzoor Ahmad Farooqi',
  '/about',
  'Founded in January 2019 by Rana Manzoor Ahmad Farooqi (Rana Manzoor Ahmad), 96 News HD is an independent Pakistani digital news publication covering Urdu and regional journalism.',
  SITE_ORIGIN + CEO_PHOTOS[0].src
);

export default function AboutPage() {
  return (
    <div className="legal-page news-container" dir="ltr" lang="en">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ceoPersonSchema()) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationSchema()) }} />
      <article className="legal-card">
        <p className="legal-kicker">96 News HD · ہر خبر باوثوق</p>
        <h1>About 96 News HD</h1>
        <p className="legal-updated">Founded January 2019 · Independent Urdu &amp; Regional Journalism · www.96newshd.com</p>

        <div className="legal-body">
          <section>
            <h2>Our Mission</h2>
            <p>
              Launched in <strong>January 2019</strong> by Founder and CEO <strong>Rana Manzoor Ahmad</strong> (<strong>Rana Manzoor Ahmad Farooqi</strong>),{' '}
              <strong>96 News HD</strong> (<strong>96 News HD Pakistan LIMITED</strong>) is an independent Pakistani digital news
              publication and broadcast platform committed to accurate, timely, and public-interest journalism under our motto{' '}
              <em>&ldquo;ہر خبر باوثوق&rdquo;</em> (Every News Credible). Through <a href="https://www.96newshd.com">www.96newshd.com</a> and
              our official{' '}
              <a href="https://play.google.com/store/apps/details?id=com.ranareal.x96newshdapp&hl=ur" target="_blank" rel="noopener noreferrer">
                96 News HD Android app
              </a>,
              we cover national affairs, international developments, sports, business, health, and science for readers across
              Pakistan and the global diaspora.
            </p>
          </section>

          <section>
            <h2>Editorial Standards</h2>
            <ul>
              <li>
                <strong>Accuracy &amp; Fairness:</strong> Stories are reported with context, balance, and verified attribution
                without sensationalism or fabricated headlines.
              </li>
              <li>
                <strong>Editorial Independence:</strong> Newsroom decisions are strictly independent of advertisers, sponsors,
                or commercial partners. Sponsored content, if any, is clearly labeled.
              </li>
              <li>
                <strong>Accountability:</strong> When errors occur, we investigate promptly and issue transparent corrections
                under our <Link href="/disclaimer">Disclaimer &amp; Editorial Policy</Link>.
              </li>
            </ul>
          </section>

          <section>
            <h2>Fact-Checking Process</h2>
            <ul>
              <li>
                <strong>Primary Source Verification:</strong> District, tehsil, and bureau reporters verify breaking claims against
                official records, eyewitness corroboration, or directly involved spokespersons prior to filing.
              </li>
              <li>
                <strong>Editorial Desk Review:</strong> Submissions undergo copy-desk review before publication to confirm dates,
                names, locations, and media authenticity.
              </li>
              <li>
                <strong>Ongoing Updates:</strong> Developing stories are timestamped and updated clearly as new verified facts emerge.
              </li>
            </ul>
          </section>

          <section>
            <h2>Leadership &amp; Editorial Team</h2>
            <p>
              Founded in <strong>January 2019</strong> and led by Founder &amp; Chief Executive Officer (CEO){' '}
              <strong>Rana Manzoor Ahmad</strong> (<strong>Rana Manzoor Ahmad Farooqi</strong>), our newsroom operates through
              a central Editorial Desk backed by accredited Bureau Chiefs, District Chief Reporters, Crime &amp; City
              Reporters, and Tehsil Correspondents across Punjab, Sindh, Khyber Pakhtunkhwa, Balochistan, Islamabad, Azad
              Kashmir, and Gilgit-Baltistan. Official press credentials are verified online via{' '}
              <a href="https://profile.96newshd.com">profile.96newshd.com</a>.
            </p>
            <div id="ceo" className="contact-box">
              <h3>Founder &amp; Chief Executive Officer (CEO)</h3>
              <div className="contact-item">
                <strong>Name</strong>
                <span>Rana Manzoor Ahmad Farooqi (Rana Manzoor Ahmad)</span>
              </div>
              <div className="contact-item">
                <strong>Designation &amp; Organization</strong>
                <span>Founder &amp; Chief Executive Officer (CEO), 96 News HD Pakistan LIMITED</span>
              </div>
              <div className="contact-item">
                <strong>Founded</strong>
                <span>January 2019</span>
              </div>
              <div className="contact-item">
                <strong>Responsibilities</strong>
                <span>
                  Founded 96 News HD in January 2019 and oversees executive leadership, editorial independence, multi-source
                  verification policy, and national bureau coordination across Pakistan.
                </span>
              </div>
              <div className="contact-item">
                <strong>Head Office</strong>
                <span>Central Newsroom Bureau, Lahore, Punjab, Pakistan</span>
              </div>
              <div className="contact-item">
                <strong>Official Contact</strong>
                <div className="contact-links">
                  <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                  <a href="tel:+923008687435">0300-8687435</a>
                </div>
              </div>
            </div>
            <div className="ceo-gallery" aria-label="Founder and CEO photo gallery">
              {CEO_PHOTOS.map((photo, index) => (
                <figure key={photo.src} className="ceo-photo-card">
                  <img
                    src={photo.src}
                    width={photo.width}
                    height={photo.height}
                    alt={photo.alt}
                    loading={index === 0 ? 'eager' : 'lazy'}
                  />
                  <figcaption>{photo.caption}</figcaption>
                </figure>
              ))}
            </div>
            <p>
              Want to reach our newsroom or submit a story tip? Visit our <Link href="/contact">Contact Us</Link> page or apply to join
              our reporting network at <a href="/apply">/apply</a>.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
