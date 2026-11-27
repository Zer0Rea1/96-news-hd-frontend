import ApplyPortal from '../../components/ApplyPortal';
import { metadataFor } from '../../lib/seo';
const description = '96 نیوز ایچ ڈی رپورٹر کارڈ اور ممبرشپ کی درخواست دیں۔ اپنا عہدہ منتخب کر کے فیس، اہلیت اور شرائط دیکھیں۔';
const pageMetadata = metadataFor('رپورٹر کارڈ اور ممبرشپ فارم', '/apply', description, undefined, true);
export const metadata = { ...pageMetadata, openGraph: { ...pageMetadata.openGraph, locale: 'ur_PK' } };
export default function ApplyPage() {
  return <ApplyPortal />;
}
