import { SITE_ORIGIN } from '../lib/seo';
const disallow = ['/search', '/live', '/api/', '/admin', '/portal', '/auth'];
export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: ['/', '/news/'], disallow },
      { userAgent: 'Googlebot', allow: ['/', '/news/'], disallow },
      { userAgent: 'Mediapartners-Google', allow: '/' },
    ],
    sitemap: SITE_ORIGIN + '/sitemap.xml',
    host: SITE_ORIGIN,
  };
}
