import HomeContent from '../../components/HomeContent';
import { getFeed } from '../../lib/news';
import { metadataFor, organizationSchema, jsonLd } from '../../lib/seo';
export const metadata = metadataFor('', '/');
export const dynamic = 'force-dynamic';
export default async function HomePage() {
  const data = await getFeed(0, 40);
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationSchema()) }} /><HomeContent news={data.posts} /></>;
}
