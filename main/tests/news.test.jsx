import { afterEach, expect, test } from 'bun:test';
import { sanitizeArticle, articleText } from '../src/utils/article';
import { matchesCategory, postPath, publishedDate } from '../src/data/categories';
import { articleAuthor, articleMetadata, articleSchema, jsonLd, metadataFor, SITE_ORIGIN } from '../src/lib/seo';
import { getFeed, getArticle, pageNumber, routeSlug } from '../src/lib/news';
import sitemap from '../src/app/sitemap';
import robots from '../src/app/robots';
import { metadata as applyMetadata } from '../src/app/apply/page';
import { generateMetadata as tagMetadata } from '../src/app/(news)/tag/[slug]/page';
const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const post = { _id: 'a1', slug: 'پاکستان-کی-خبر-a1', title: 'پاکستان کی خبر', article: '<p>تفصیل &amp; مزید خبر</p>', thumbnailImage: 'https://res.cloudinary.com/example/image.webp', dateandtime: '2026-11-06T08:00:00Z', tags: [{ id: 't1', slug: 'pakistan', name: 'پاکستان', legacy_category: 'pakistan-news' }] };
test('server sanitizer removes executable markup and preserves editorial formatting', () => {
  const cleaned = sanitizeArticle('<p onclick="bad()">خبر<strong>اہم</strong></p><script>alert(1)</script><a href="javascript:bad()">link</a><img src="http://evil.test/a" onerror="bad()">');
  expect(cleaned).toContain('<strong>اہم</strong>'); expect(cleaned).not.toMatch(/onclick|onerror|javascript:|<script|http:\/\/evil/);
});
test('excerpts decode entities, preserve paragraphs, and keep complete Unicode code points', () => { expect(articleText('<p>A &amp; B</p><p>C</p>')).toBe('A & B C'); expect(articleText('🙂🙂🙂', 2)).toBe('🙂🙂…'); });
test('native Urdu slugs and legacy labels keep stable navigation', () => { expect(postPath(post)).toBe('/news/' + encodeURIComponent(post.slug)); expect(matchesCategory(post, 'pakistan-news')).toBe(true); expect(matchesCategory(post, 'pak')).toBe(false); expect(publishedDate('bad')).toBe(''); });
test('article metadata contains canonical, social image, Urdu title and publication timestamp', () => { const result = articleMetadata(post); expect(result.title.absolute).toBe('پاکستان کی خبر | 96 News HD | ہر خبر باوثوق'); expect(result.alternates.canonical).toBe(SITE_ORIGIN + postPath(post)); expect(result.description).toBe('تفصیل & مزید خبر'); expect(result.openGraph.type).toBe('article'); expect(result.twitter.images).toEqual([post.thumbnailImage]); expect(result.robots.index).toBe(true); });
test('search metadata is excluded from indexing', () => { expect(metadataFor('تلاش', '/search', undefined, undefined, true).robots.index).toBe(false); });
test('structured data cannot terminate its script tag', () => { const result = jsonLd(articleSchema({ ...post, title: '</script><script>bad()</script>' })); expect(result).not.toContain('</script>'); expect(JSON.parse(result).headline).toContain('</script>'); });
test('pagination rejects malformed or unsafe offsets', () => { for (const value of [undefined, '0', '-1', 'Infinity', '1.5', '999999', ['2']]) expect(pageNumber(value)).toBe(1); expect(pageNumber('12')).toBe(12); });
test('feed forwards encoded Urdu search, tag and page offset to the shared API', async () => { let seen; globalThis.fetch = async url => { seen = new URL(url); return Response.json({ posts: [post], totalCount: 13 }); }; expect((await getFeed(12, 12, 'pakistan', 'پاکستان & دنیا')).posts).toHaveLength(1); expect(seen.searchParams.get('skip')).toBe('12'); expect(seen.searchParams.get('query')).toBe('پاکستان & دنیا'); expect(seen.searchParams.get('tag')).toBe('pakistan'); });
test('API failures retain status so missing articles become real 404 responses', async () => { globalThis.fetch = async () => new Response('', { status: 404 }); await expect(getArticle('missing')).rejects.toMatchObject({ status: 404 }); });
test('malformed feed is rejected at the API boundary', async () => { globalThis.fetch = async () => Response.json({ posts: [{ title: 'missing id' }], totalCount: 1 }); await expect(getFeed()).rejects.toThrow('Invalid news response'); });
test('sitemap filters short posts, omits tags and apply, includes lastModified, and sorts newest first', async () => {
  const longArticle = `<p>${'پاکستان میں اہم معاشی و تعلیمی پیشرفت اور سرکاری اعلامیہ تفصیلات کے ساتھ جاری کیا گیا ہے۔ '.repeat(12)}</p>`;
  const seen = [];
  globalThis.fetch = async url => {
    const parsed = new URL(url);
    const offset = Number(parsed.searchParams.get('skip'));
    seen.push(offset);
    if (offset === 0) {
      const posts = Array.from({ length: 100 }, (_, index) => ({
        ...post,
        _id: String(index),
        slug: 'خبر-' + index,
        dateandtime: new Date(Date.UTC(2026, 10, 27) - index * 3600_000).toISOString(),
        article: longArticle,
      }));
      return Response.json({ posts, totalCount: 102 });
    }
    return Response.json({
      posts: [
        { ...post, _id: '100', slug: 'خبر-100', dateandtime: '2026-11-28T10:00:00Z', article: longArticle },
        { ...post, _id: '101', slug: 'short-101', dateandtime: '2026-11-29T10:00:00Z', article: '<p>مختصر خبر</p>' },
      ],
      totalCount: 102,
    });
  };
  const result = await sitemap();
  expect(seen).toEqual([0, 100]);
  const newsRows = result.filter(row => row.url.includes('/news/'));
  expect(newsRows).toHaveLength(101);
  expect(newsRows[0].url).toContain(encodeURIComponent('خبر-100'));
  expect(result.some(row => row.url.includes('short-101'))).toBe(false);
  expect(result.some(row => /\/admin|\/search|\/live|\/apply|\/tag\//.test(row.url))).toBe(false);
  expect(result.every(row => row.lastModified instanceof Date && !Number.isNaN(row.lastModified.getTime()))).toBe(true);
});
test('tag and apply routes set noindex follow robots metadata', async () => {
  expect(applyMetadata.robots).toMatchObject({ index: false, follow: true });
  globalThis.fetch = async url => new URL(url).pathname.startsWith('/api/tags/')
    ? Response.json({ tag: post.tags[0] })
    : Response.json({ posts: [post], totalCount: 1 });
  const meta = await tagMetadata({ params: Promise.resolve({ slug: 'pakistan' }), searchParams: Promise.resolve({}) });
  expect(meta.robots).toMatchObject({ index: false, follow: true });
});
test('sitemap failure never publishes a misleading partial article list', async () => { globalThis.fetch = async url => new URL(url).pathname === '/api/tags' ? Response.json({ tags: [] }) : Response.json({ posts: [], totalCount: 10 }); await expect(sitemap()).rejects.toThrow('partial sitemap'); });
test('robots advertises canonical sitemap and excludes private and duplicate search URLs', () => {
  const result = robots();
  const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
  const wildcard = rules.find(rule => rule.userAgent === '*');
  const googlebot = rules.find(rule => rule.userAgent === 'Googlebot');
  const adsense = rules.find(rule => rule.userAgent === 'Mediapartners-Google');
  expect(result.sitemap).toBe(SITE_ORIGIN + '/sitemap.xml');
  expect(result.host).toBeUndefined();
  expect(googlebot).toBeUndefined();
  expect(wildcard.allow).toEqual(['/', '/news/']);
  expect(wildcard.disallow).toContain('/admin');
  expect(wildcard.disallow).toContain('/search');
  expect(adsense.allow).toBe('/');
});

test('route values are decoded once for both encoded page params and decoded metadata params', () => { expect(routeSlug(encodeURIComponent(post.slug))).toBe(post.slug); expect(routeSlug(post.slug)).toBe(post.slug); expect(routeSlug('%bad')).toBe('%bad'); });

test('articleAuthor normalizes blank or legacy desk names and updates schema author type', () => {
  expect(articleAuthor({ ...post, authorname: '' })).toBe('96 News Desk');
  expect(articleAuthor({ ...post, authorname: '96 نیوز ایچ ڈی' })).toBe('96 News Desk');
  expect(articleAuthor({ ...post, authorname: 'Rana Manzoor' })).toBe('Rana Manzoor');
  expect(articleSchema({ ...post, authorname: '96 نیوز ایچ ڈی' }).author).toEqual({ '@type': 'Organization', name: '96 News Desk', url: SITE_ORIGIN });
  expect(articleSchema({ ...post, authorname: 'Rana Manzoor' }).author).toEqual({ '@type': 'Person', name: 'Rana Manzoor', url: SITE_ORIGIN });
});
