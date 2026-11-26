import PrivacyPolicy from '../../../components/PrivacyPolicy';
import { metadataFor } from '../../../lib/seo';

export const metadata = metadataFor(
  'Privacy Policy',
  '/privacy-policy',
  'Privacy Policy for 96newshd.com and the 96 News HD Android app covering data collection, Google Analytics, Google AdSense, DoubleClick DART cookies, and opt-out choices.'
);

export default function PrivacyPage() {
  return <PrivacyPolicy />;
}
