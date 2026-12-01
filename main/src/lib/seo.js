import { articleText } from '../utils/article';
export const SITE_ORIGIN = 'https://www.96newshd.com';
export const CONTACT_EMAIL = 'contact@96newshd.com';
export const SITE_TITLE = '96 News HD | ہر خبر باوثوق';
export const SITE_DESCRIPTION = '96 نیوز ایچ ڈی پر پاکستان، دنیا، کھیل، کاروبار، صحت اور سائنس کی تازہ خبریں۔ ہر خبر باوثوق۔';
export function metadataFor(title, path, description = SITE_DESCRIPTION, image, noindex = false) {
  const fullTitle = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
  const url = new URL(path, SITE_ORIGIN).href;
  const images = image && /^https:\/\//.test(image) ? [{ url: image }] : [{ url: SITE_ORIGIN + '/96news.jpg', width: 1024, height: 1024, alt: '96 News HD' }];
  return {
    title: { absolute: fullTitle }, description, alternates: { canonical: url },
    openGraph: { title: fullTitle, description, url, siteName: '96 News HD', locale: 'ur_PK', type: 'website', images },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: images.map(item => item.url) },
    robots: { index: !noindex, follow: true, ...(noindex ? {} : { googleBot: { 'max-image-preview': 'large' } }) },
  };
}
export function articleMetadata(post) {
  const metadata = metadataFor(post.title.trim(), '/news/' + encodeURIComponent(post.slug || post._id), articleText(post.article, 160), post.thumbnailImage);
  metadata.openGraph.type = 'article';
  if (post.dateandtime && !Number.isNaN(Date.parse(post.dateandtime))) metadata.openGraph.publishedTime = new Date(post.dateandtime).toISOString();
  metadata.openGraph.tags = post.tags?.map(tag => tag.name) || [];
  return metadata;
}
export function articleAuthor(post) {
  const raw = typeof post?.authorname === 'string' ? post.authorname.trim() : '';
  return !raw || raw === '96 نیوز ایچ ڈی' ? '96 News Desk' : raw;
}
export function articleSchema(post) {
  const url = SITE_ORIGIN + '/news/' + encodeURIComponent(post.slug || post._id);
  const author = articleAuthor(post);
  return {
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: post.title.trim(), description: articleText(post.article, 160),
    mainEntityOfPage: url, url, inLanguage: 'ur-PK',
    ...(post.thumbnailImage?.startsWith('https://') ? { image: [post.thumbnailImage] } : {}),
    ...(post.dateandtime && !Number.isNaN(Date.parse(post.dateandtime)) ? { datePublished: new Date(post.dateandtime).toISOString() } : {}),
    author: { '@type': author === '96 News Desk' ? 'Organization' : 'Person', name: author, url: SITE_ORIGIN },
    publisher: { '@type': 'Organization', name: '96 News HD', url: SITE_ORIGIN, logo: { '@type': 'ImageObject', url: SITE_ORIGIN + '/96news.jpg' } },
  };
}
export const CEO_PHOTOS = [
  {
    src: '/ceo/rana-manzoor-ahmad-farooqi-founder-ceo-96-news-hd-desk.jpg',
    width: 720,
    height: 960,
    alt: 'Rana Manzoor Ahmad Farooqi, Founder and CEO of 96 News HD, working at the Central Newsroom Bureau desk in Lahore',
    caption: 'Rana Manzoor Ahmad Farooqi (Founder & CEO, 96 News HD) at the Central Newsroom Bureau in Lahore.',
  },
  {
    src: '/ceo/rana-manzoor-ahmad-farooqi-founder-ceo-96-news-hd-conference.jpg',
    width: 720,
    height: 720,
    alt: 'Rana Manzoor Ahmad Farooqi, Founder and Chief Executive Officer of 96 News HD, attending a conference',
    caption: 'Founder & CEO Rana Manzoor Ahmad during a media conference and seminar.',
  },
  {
    src: '/ceo/rana-manzoor-ahmad-farooqi-founder-ceo-96-news-hd-imran-khan.jpg',
    width: 720,
    height: 528,
    alt: 'Rana Manzoor Ahmad Farooqi, Founder and CEO of 96 News HD, during press coverage with Imran Khan',
    caption: 'Rana Manzoor Ahmad Farooqi (Founder & CEO, 96 News HD) during field press coverage with Imran Khan.',
  },
];
export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    '@id': SITE_ORIGIN + '/#organization',
    name: '96 News HD',
    legalName: '96 News HD Pakistan LIMITED',
    alternateName: '96 نیوز ایچ ڈی',
    url: SITE_ORIGIN,
    slogan: 'ہر خبر باوثوق',
    foundingDate: '2019-01',
    logo: SITE_ORIGIN + '/96news.jpg',
    founder: {
      '@type': 'Person',
      '@id': SITE_ORIGIN + '/about#ceo',
      name: 'Rana Manzoor Ahmad Farooqi',
      alternateName: ['Rana Manzoor Ahmad', 'Rana Manzoor'],
      url: SITE_ORIGIN + '/about#ceo',
    },
    sameAs: ['https://web.facebook.com/p/96-News-HD-100068920425494/', 'https://x.com/96NewsHD', 'https://www.youtube.com/@96NewsHDofficial'],
  };
}
export function ceoPersonSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': SITE_ORIGIN + '/about#ceo',
    name: 'Rana Manzoor Ahmad Farooqi',
    alternateName: ['Rana Manzoor Ahmad', 'Rana Manzoor'],
    jobTitle: 'Founder & Chief Executive Officer (CEO)',
    description: 'Founder and Chief Executive Officer of 96 News HD (96 News HD Pakistan LIMITED), launched in January 2019, overseeing editorial governance, independent Urdu journalism, and newsroom operations from Lahore, Pakistan.',
    url: SITE_ORIGIN + '/about#ceo',
    mainEntityOfPage: SITE_ORIGIN + '/about',
    email: 'mailto:' + CONTACT_EMAIL,
    telephone: '+92-300-8687435',
    image: CEO_PHOTOS.map((photo, index) => ({
      '@type': 'ImageObject',
      url: SITE_ORIGIN + photo.src,
      contentUrl: SITE_ORIGIN + photo.src,
      width: photo.width,
      height: photo.height,
      caption: photo.caption,
      representativeOfPage: index === 0,
    })),
    workLocation: {
      '@type': 'Place',
      name: 'Central Newsroom Bureau, Lahore',
      address: { '@type': 'PostalAddress', addressLocality: 'Lahore', addressRegion: 'Punjab', addressCountry: 'PK' },
    },
    worksFor: organizationSchema(),
    knowsAbout: ['Urdu Journalism', 'Digital News Publishing', 'Editorial Standards', 'Regional News Operations'],
  };
}
export function jsonLd(value) { return JSON.stringify(value).replace(/</g, '\\u003c'); }
