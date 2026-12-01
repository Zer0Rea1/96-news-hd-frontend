export const categories = [
  { slug: 'latest-news', label: 'تازہ ترین', description: '96 نیوز ایچ ڈی پر پاکستان اور دنیا بھر کی لمحہ بہ لمحہ تازہ ترین خبریں اور بریکنگ اپ ڈیٹس پڑھیں۔ مستند ذرائع سے تصدیق شدہ اہم حالاتِ حاضرہ کی کوریج ایک جگہ ملاحظہ کریں۔' },
  { slug: 'pakistan-news', label: 'پاکستان', description: 'وفاقی و صوبائی سیاست، معیشت، عدالتی فیصلوں اور ملک بھر کے اہم شہروں کی مستند خبریں یہاں پڑھیں۔ 96 نیوز ایچ ڈی آپ کو پاکستان کے ہر بڑے واقعے سے بروقت باخبر رکھتا ہے۔' },
  { slug: 'international-news', label: 'دنیا', description: 'عالمی سیاست، سفارتی سرگرمیوں، مشرقِ وسطیٰ، یورپ اور دنیا بھر کے اہم واقعات کی جامع کوریج پڑھیں۔ بین الاقوامی حالاتِ حاضرہ پر مستند اور بروقت رپورٹس حاصل کریں۔' },
  { slug: 'sports-news', label: 'کھیل', description: 'پاکستان کرکٹ ٹیم، پی ایس ایل، عالمی ٹورنامنٹس اور دیگر کھیلوں کی تازہ ترین خبریں اور میچ رپورٹس پڑھیں۔ اسکور، شیڈول اور کھلاڑیوں سے متعلق اہم اپ ڈیٹس سے باخبر رہیں۔' },
  { slug: 'business-news', label: 'کاروبار', description: 'پاکستان اسٹاک ایکسچینج، ڈالر ریٹ، سونے کی قیمتوں، بجٹ اور کاروباری پالیسیوں کی مستند خبریں پڑھیں۔ معاشی اشاریوں، بینکاری اور تجارتی منڈیوں کی تازہ صورتحال جانیے۔' },
  { slug: 'health-news', label: 'صحت', description: 'طبی تحقیق، موسمی امراض سے بچاؤ، غذائیت اور صحتِ عامہ سے متعلق مستند رہنمائی اور خبریں پڑھیں۔ ماہرین کے مشورے اور صحت کے شعبے میں نئی پیش رفت سے باخبر رہیں۔' },
  { slug: 'science-news', label: 'سائنس', description: 'جدید ٹیکنالوجی، خلائی تحقیق، مصنوعی ذہانت اور سائنسی دریافتوں کی دلچسپ اور مستند خبریں پڑھیں۔ ڈیجیٹل دنیا اور سائنسی ترقی کے اہم سنگِ میل اردو میں جانیے۔' },
];

export function matchesCategory(post, slug) {
  return slug === 'latest-news' || post.tags?.some(tag => tag.slug === slug || tag.legacy_category === slug) || (Array.isArray(post.category)
    ? post.category.includes(slug)
    : post.category === slug);
}

export function categoryLabel(category) {
  return categories.find(item => Array.isArray(category)
    ? category.includes(item.slug)
    : item.slug === category)?.label || 'خبریں';
}

export function mergePosts(existing, incoming) {
  return [...new Map([...existing, ...incoming].map(post => [post._id, post])).values()];
}

export function publishedDate(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return '';
  return new Intl.DateTimeFormat('ur-PK', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi',
  }).format(new Date(value));
}

export function postPath(post) {
  return `/news/${encodeURIComponent(post.slug || post._id)}`;
}

export function postLabel(post) {
  return post.tags?.[0]?.name || categoryLabel(post.category);
}
