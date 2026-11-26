import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import NewsCard, { NewsStatus } from './NewsCard';
import NewsSection from './NewsSection';
import LatestNewsSidebar from './LatestNewsSidebar';
import { categories, matchesCategory, postPath } from '../data/categories';

export default function Home({ news }) {
  return <div className="news-container home-page">
    <h1 className="sr-only">96 نیوز ایچ ڈی، پاکستان اور دنیا کی خبریں</h1>
    <div className="headline-strip"><Link className="headline-label" href="/page/latest-news">تازہ ترین</Link>
      {news[0] ? <Link href={postPath(news[0])} className="headline-text">{news[0].title}</Link>
        : <span>پاکستان اور دنیا کی خبریں</span>}
      <Link href="/page/latest-news" className="headline-arrow" aria-label="تمام تازہ خبریں"><ArrowLeft size={18} /></Link>
    </div>
    <div className="section-heading lead-heading"><h2>اہم خبریں</h2><span className="section-caption">96 نیوز ایچ ڈی</span></div>
    {!news.length ? <NewsStatus>ابھی کوئی خبر دستیاب نہیں۔</NewsStatus> : <>
        <section className="front-page-grid" aria-label="اہم خبریں">
          <NewsCard post={news[0]} variant="lead" excerpt priority />
          <div className="supporting-stories">{news.slice(1, 3).map(post => <NewsCard key={post._id} post={post} variant="supporting" />)}</div>
          <LatestNewsSidebar latestNews={news.slice(3, 9)} loading={false} />
        </section>
        <section className="news-around" aria-label="مزید خبریں">
          {news.slice(3, 7).map(post => <NewsCard key={post._id} post={post} />)}
        </section>
        <div className="category-columns">
          {categories.slice(1).map(category => <NewsSection key={category.slug}
            category={category.slug} section_name={category.label}
            news={news.filter(post => matchesCategory(post, category.slug))} />)}
        </div>
        <section className="app-download-banner" aria-label="موبائل ایپ ڈاؤن لوڈ کریں">
          <div className="app-download-content">
            <span className="app-badge-pill">اینڈرائیڈ ایپ</span>
            <h2>96 نیوز ایچ ڈی موبائل ایپ</h2>
            <p>ہر لمحہ باخبر رہیں! پاکستان اور دنیا بھر کی بریکنگ نیوز، لائیو نشریات اور باوثوق رپورٹس اپنے موبائل پر حاصل کریں۔</p>
            <a
              href="https://play.google.com/store/apps/details?id=com.ranareal.x96newshdapp&hl=ur"
              target="_blank"
              rel="noopener noreferrer"
              className="google-play-btn"
              aria-label="Google Play Store سے 96 نیوز ایچ ڈی ایپ ڈاؤن لوڈ کریں"
            >
              <svg viewBox="0 0 512 512" width="26" height="26" aria-hidden="true" fill="currentColor">
                <path d="M325.3 234.3L104.6 13l280.8 161.2-60.1 60.1zM47 0C34 6.8 25.3 19.2 25.3 35.3v441.3c0 16.1 8.7 28.5 21.7 35.3l256.6-256L47 0zm425.2 225.6l-58.9-34.1-65.7 64.5 65.7 64.5 60.1-34.1c18-14.3 18-46.5-1.2-60.8zM104.6 499l280.8-161.2-60.1-60.1L104.6 499z"/>
              </svg>
              <div>
                <small>GET IT ON</small>
                <strong>Google Play</strong>
              </div>
            </a>
          </div>
        </section>
        <div className="archive-link"><div><h2>خبروں کا سلسلہ جاری ہے</h2><p>مزید خبریں اور گزشتہ رپورٹس پڑھیں</p></div>
          <Link className="news-button" href="/page/latest-news">تمام خبریں <ArrowLeft size={17} /></Link>
        </div>
      </>}
  </div>;
}
