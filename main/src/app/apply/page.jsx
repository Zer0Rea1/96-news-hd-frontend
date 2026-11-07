import ApplicationFlow from '../../components/ApplicationFlow';
import { metadataFor } from '../../lib/seo';
const description = 'Apply to join 96 News HD. Choose your role, enter your details, create an account and submit payment for review.';
const pageMetadata = metadataFor('Apply for membership', '/apply', description);
export const metadata = { ...pageMetadata, openGraph: { ...pageMetadata.openGraph, locale: 'en_PK' } };
export default function ApplyPage() {
  return <div className="application-page">
    <header className="application-brand"><a href="/" aria-label="96 News HD home"><img src="/96news.jpg" width="56" height="56" alt="" /><strong>96 News HD</strong></a><span>Membership application · Beta</span></header>
    <main id="application-main" tabIndex={-1}>
      <header className="application-heading"><h1>Apply for membership</h1><p>Choose your role first. We’ll guide you through your details, account and payment.</p></header>
      <ApplicationFlow />
    </main>
    <p className="application-privacy">Your information is used to review your application and issue your reporter card. <a href="/privacy-policy">Privacy policy</a></p>
  </div>;
}
