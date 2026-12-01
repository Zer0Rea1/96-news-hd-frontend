import ContactForm from '../../../components/ContactForm';
import { CONTACT_EMAIL, metadataFor } from '../../../lib/seo';

export const metadata = metadataFor(
  'Contact Us',
  '/contact',
  'Contact 96 News HD editorial desk, newsroom bureau in Lahore, email addresses, WhatsApp support (0313-8687435), and inquiry form.'
);

export default function ContactPage() {
  return (
    <div className="legal-page news-container" dir="ltr" lang="en">
      <article className="legal-card">
        <p className="legal-kicker">96 News HD · Newsroom Desk</p>
        <h1>Contact Us</h1>
        <p className="legal-updated">Reach our editorial team for news tips, corrections, press inquiries, or reader support.</p>

        <div className="contact-grid">
          <div className="contact-box">
            <h2>Official Contact Details</h2>
            <div className="contact-item">
              <strong>Founder &amp; Chief Executive Officer (CEO)</strong>
              <span>Rana Manzoor Ahmad Farooqi (Rana Manzoor Ahmad)</span>
            </div>
            <div className="contact-item">
              <strong>Official Email</strong>
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </div>
            <div className="contact-item">
              <strong>Phone Number</strong>
              <a href="tel:+923008687435">0300-8687435 (+92 300 8687435)</a>
            </div>
            <div className="contact-item">
              <strong>WhatsApp Support</strong>
              <a href="https://wa.me/923138687435" target="_blank" rel="noopener noreferrer">0313-8687435 (+92 313 8687435)</a>
            </div>
            <div className="contact-item">
              <strong>Official Social Media</strong>
              <div className="contact-links">
                <a href="https://web.facebook.com/p/96-News-HD-100068920425494/" target="_blank" rel="noopener noreferrer">Facebook</a>
                <a href="https://x.com/96NewsHD" target="_blank" rel="noopener noreferrer">X (@96NewsHD)</a>
                <a href="https://www.youtube.com/@96NewsHDofficial" target="_blank" rel="noopener noreferrer">YouTube (@96NewsHDofficial)</a>
              </div>
            </div>
            <div className="contact-item">
              <strong>Head Office / Newsroom Bureau</strong>
              <span>96 News HD Pakistan LIMITED, Central Newsroom Bureau, Lahore, Punjab, Pakistan</span>
            </div>
          </div>

          <div>
            <ContactForm />
          </div>
        </div>
      </article>
    </div>
  );
}
