import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { getArticle, getFeed, routeSlug } from '../../../../lib/news';
import { articleAuthor, articleMetadata, articleSchema, jsonLd, SITE_ORIGIN } from '../../../../lib/seo';
import { categories, matchesCategory, mergePosts, postLabel, publishedDate, postPath } from '../../../../data/categories';
import { sanitizeArticle } from '../../../../utils/article';
import NewsCard from '../../../../components/NewsCard';
import NewsImage from '../../../../components/NewsImage';
import LatestNewsSidebar from '../../../../components/LatestNewsSidebar';
import ShareArticle from '../../../../components/ShareArticle';
const LEGACY_OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;
async function articleOr404(slug) { try { return await getArticle(slug); } catch (e) { if (e.status === 404) notFound(); throw e; } }
async function resolveArticle(rawSlug) {
  const slug = routeSlug(rawSlug);
  const lookup = LEGACY_OBJECT_ID_REGEX.test(slug) ? slug.toLowerCase() : slug;
  const post = await articleOr404(lookup);
  if (post.slug && slug !== post.slug) permanentRedirect(postPath(post));
  if (LEGACY_OBJECT_ID_REGEX.test(slug) && !post.slug) notFound();
  return post;
}
export async function generateMetadata({ params }) { const { slug: rawSlug } = await params; return articleMetadata(await resolveArticle(rawSlug)); }
export default async function ArticlePage({ params }) {
  const { slug: rawSlug } = await params;
  const post = await resolveArticle(rawSlug);
  const primaryCategory = categories.find(item => item.slug !== 'latest-news' && matchesCategory(post, item.slug));
  const categorySlug = primaryCategory?.slug || post.tags?.[0]?.slug || '';
  const categoryHref = '/page/' + (primaryCategory?.slug || 'latest-news');
  // Related-feed failure must never prevent a published article from being read.
  const [latest, categoryFeed] = await Promise.all([
    getFeed(0, 8).catch(() => ({ posts: [] })),
    categorySlug ? getFeed(0, 8, categorySlug).catch(() => ({ posts: [] })) : Promise.resolve({ posts: [] }),
  ]);
  const related = mergePosts(
    categoryFeed.posts.filter(item => item._id !== post._id),
    latest.posts.filter(item => item._id !== post._id),
  ).slice(0, 6);
  return <div className="news-container article-page"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleSchema(post)) }} /><div className="breadcrumbs"><Link href="/">صفحہ اول</Link><span>/</span><Link href={categoryHref}>{postLabel(post)}</Link></div><div className="article-grid"><article className="full-article"><span className="article-category">{postLabel(post)}</span><h1>{post.title.trim()}</h1><div className="article-byline"><div><span className="article-author" dir="auto">{articleAuthor(post)}</span><time dateTime={post.dateandtime || undefined}>{publishedDate(post.dateandtime)}</time></div><ShareArticle url={SITE_ORIGIN + postPath(post)} /></div><NewsImage post={post} priority /><div className="article-body" dangerouslySetInnerHTML={{ __html: sanitizeArticle(post.article) }} />{post.tags?.length > 0 && <nav className="article-tags" aria-label="خبر کے موضوعات">{post.tags.map(tag => <Link key={tag.id} href={'/tag/' + encodeURIComponent(tag.slug)}>{tag.name}</Link>)}</nav>}<div className="article-end"><span>96 نیوز ایچ ڈی</span><Link href={categoryHref}>مزید خبریں</Link></div></article><LatestNewsSidebar latestNews={latest.posts.filter(item => item._id !== post._id)} loading={false} /></div>{related.length > 0 && <section className="related-news" aria-labelledby="related-news-title"><div className="section-heading"><h2 id="related-news-title">متعلقہ خبریں</h2><Link className="text-link" href={categoryHref}>مزید {postLabel(post)}</Link></div><div className="related-news-grid">{related.map(item => <NewsCard key={item._id} post={item} />)}</div></section>}</div>;
}
