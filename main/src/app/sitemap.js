import { getFeed } from '../lib/news';
import { CEO_PHOTOS, SITE_ORIGIN } from '../lib/seo';
import { categories, matchesCategory, postPath } from '../data/categories';
import { articleText } from '../utils/article';

export const dynamic = 'force-dynamic';

const LEGAL_LAST_MODIFIED = new Date('2026-11-26T00:00:00Z');
const MIN_ARTICLE_CHARS = 600;

function validDate(value) {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp);
}

export default async function sitemap() {
  const collected = [];
  let skip = 0;
  while (true) {
    const { posts, totalCount } = await getFeed(skip, 100);
    if (totalCount + 20 > 50000) throw new Error('Split sitemap required above 50,000 URLs.');
    collected.push(...posts);
    skip += posts.length;
    if (skip >= totalCount) break;
    if (!posts.length) throw new Error('Incomplete news feed; refusing to publish a partial sitemap.');
  }

  const posts = [...new Map(collected.map(post => [post._id, post])).values()]
    .filter(post => !post.status || post.status === 'published')
    .sort((a, b) => (Date.parse(b.updated_at || b.dateandtime) || 0) - (Date.parse(a.updated_at || a.dateandtime) || 0));

  const latestModified = validDate(posts[0]?.updated_at || posts[0]?.dateandtime) || LEGAL_LAST_MODIFIED;

  const staticRoutes = [
    { url: SITE_ORIGIN + '/', lastModified: latestModified, changeFrequency: 'hourly', priority: 1.0 },
    { url: SITE_ORIGIN + '/about', lastModified: new Date('2026-12-01T00:00:00Z'), priority: 0.5, images: CEO_PHOTOS.map(photo => SITE_ORIGIN + photo.src) },
    { url: SITE_ORIGIN + '/contact', lastModified: LEGAL_LAST_MODIFIED, priority: 0.5 },
    { url: SITE_ORIGIN + '/privacy-policy', lastModified: LEGAL_LAST_MODIFIED, priority: 0.4 },
    { url: SITE_ORIGIN + '/terms', lastModified: LEGAL_LAST_MODIFIED, priority: 0.4 },
    { url: SITE_ORIGIN + '/disclaimer', lastModified: LEGAL_LAST_MODIFIED, priority: 0.4 },
  ];

  const categoryRoutes = categories.flatMap(category => {
    const newestInCategory = posts.find(post => matchesCategory(post, category.slug));
    if (!newestInCategory) return [];
    const lastModified = validDate(newestInCategory.updated_at || newestInCategory.dateandtime) || latestModified;
    return [{
      url: SITE_ORIGIN + '/page/' + category.slug,
      lastModified,
      changeFrequency: 'hourly',
      priority: 0.8,
    }];
  });

  const articleRoutes = posts
    .filter(post => articleText(post.article || '', MIN_ARTICLE_CHARS).length >= MIN_ARTICLE_CHARS)
    .map(post => {
      const lastModified = validDate(post.updated_at || post.dateandtime);
      return {
        url: SITE_ORIGIN + postPath(post),
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'weekly',
        priority: 0.7,
      };
    });

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes];
}
