import Link from 'next/link';
import ApplicationFlow from '../../components/ApplicationFlow';
import { metadataFor } from '../../lib/seo';
const description = 'Apply for an official 96 News HD reporter card and press membership. Review upfront role fees, eligibility criteria, 30-day membership terms, and 1-year card validity.';
const pageMetadata = metadataFor('Reporter Card & Membership Application', '/apply', description);
export const metadata = { ...pageMetadata, openGraph: { ...pageMetadata.openGraph, locale: 'en_PK' } };
export default function ApplyPage() {
  return <div className="application-page">
    <header className="application-brand"><a href="/" aria-label="96 News HD home"><img src="/96news.jpg" width="56" height="56" alt="" /><strong>96 News HD</strong></a><span>Official Press Card &amp; Membership</span></header>
    <main id="application-main" tabIndex={-1}>
      <header className="application-heading">
        <h1>Reporter Card &amp; Membership Application</h1>
        <p>Official press accreditation portal for <strong>96 News HD Pakistan LIMITED</strong>. Review the fees, eligibility, and terms below before applying.</p>
      </header>
      <section className="application-overview" aria-labelledby="apply-overview-title">
        <h2 id="apply-overview-title">Upfront Fees, Eligibility &amp; Terms</h2>
        <dl className="application-overview-grid">
          <div>
            <dt>Registration Fees by Role</dt>
            <dd>
              <strong>PKR 4,000 – 20,000</strong> depending on designation (Reporter PKR 4,000 · City/Crime Reporter PKR 4,500 · Tehsil Reporter PKR 5,000 · Deputy Bureau Chief PKR 6,000 · Bureau Chief PKR 6,500 · District Chief Reporter PKR 7,000 · Chief Reporter Punjab PKR 10,000 · Incharge Numaindgan Punjab PKR 20,000).
            </dd>
          </div>
          <div>
            <dt>Validity &amp; Renewal Fees</dt>
            <dd>
              Active membership lasts <strong>30 days</strong> from approval (renewal <strong>PKR 1,000 / 30 days</strong>). Physical NFC/QR press cards have a separate <strong>1-year expiry</strong> (card renewal <strong>PKR 400 / year</strong>).
            </dd>
          </div>
          <div>
            <dt>Eligibility Requirements</dt>
            <dd>
              Applicants must be <strong>18+ years old</strong>, provide a valid <strong>13-digit Pakistani CNIC</strong> and active phone number, and select a verifiable reporting jurisdiction in Pakistan. All applications and payment receipts are manually reviewed by newsroom administration before card issuance.
            </dd>
          </div>
          <div>
            <dt>Transparency &amp; Policies</dt>
            <dd>
              Do not send payment until instructions appear after Step 2. Public verification is hosted at <a href="https://profile.96newshd.com">profile.96newshd.com</a>. Read our{' '}
              <Link href="/terms">Terms &amp; Conditions</Link>, <Link href="/privacy-policy">Privacy Policy</Link>, and <Link href="/disclaimer">Editorial Policy</Link>.
            </dd>
          </div>
        </dl>
      </section>
      <ApplicationFlow />
    </main>
    <p className="application-privacy">Your information is used solely to verify your identity, review your reporter application, and issue your press credentials. <Link href="/privacy-policy">Privacy Policy</Link> · <Link href="/terms">Terms</Link> · <Link href="/contact">Contact Us</Link></p>
  </div>;
}
